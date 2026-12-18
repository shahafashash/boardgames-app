// Chats: the Questions asked about a Game and their answers, kept for every Member. A Question is
// saved as it is asked and answered on the laptop, whether or not the phone that asked is still there.
import type { DatabaseSync } from "node:sqlite";
import { headline, type Chat, type ChatProblem, type ChatSummary, type CitedTonight, type Question, type QuestionState, type Unfinished } from "../../shared/chats.ts";
import type { openAnswers, Outcome } from "../answers/index.ts";
import type { Migration } from "../db.ts";
import type { openModelQueue } from "../queue/index.ts";

export const chatsMigrations: Migration[] = [
  {
    id: "chats-1",
    // A Chat goes with its Game. AUTOINCREMENT: a removed Chat's id is never another's.
    sql: `
      CREATE TABLE chats (
        id INTEGER PRIMARY KEY AUTOINCREMENT, game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
        started_at INTEGER NOT NULL, last_at INTEGER NOT NULL
      );
      CREATE INDEX chats_game ON chats(game_id, last_at);
      CREATE TABLE questions (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
        by_id INTEGER NOT NULL, by_name TEXT NOT NULL, asked_at INTEGER NOT NULL, text TEXT NOT NULL,
        expansions TEXT NOT NULL, state TEXT NOT NULL, found TEXT NOT NULL DEFAULT '[]', answer TEXT,
        partial TEXT, seconds REAL
      );
      CREATE INDEX questions_chat ON questions(chat_id);
    `,
  },
];

/** A Game Night runs past midnight: it ends at six in the morning. */
const NIGHT_ENDS_HOUR = 6;
const HOUR = 3_600_000;
/** How often open pages are told of an answer being written. */
const TELL_MS = 150;

const nightOf = (time: number) => new Date(time - NIGHT_ENDS_HOUR * HOUR).toDateString();

type Row = Record<string, string | number | null>;

type Parts = {
  answers: ReturnType<typeof openAnswers>;
  queue: ReturnType<typeof openModelQueue>;
  /** The Game's name, or nothing when it is gone. */
  nameOf: (gameId: number) => string | undefined;
  /** Something a phone may be showing is different. */
  changed: () => void;
};

export type Asked = { gameId: number; text: string; chatId?: number; expansions: { id: number; name: string }[] };

export function openChats(db: DatabaseSync, now: () => Date, { answers, queue, nameOf, changed }: Parts) {
  // A Question the last run didn't finish will get no answer now.
  db.prepare("UPDATE questions SET state = CASE WHEN partial IS NULL THEN 'failed' ELSE 'stopped' END WHERE state IN ('queued', 'searching', 'writing')").run();

  const tonight = (time: number) => nightOf(time) === nightOf(now().getTime());

  /** What is being written, ahead of what is saved: the database takes it when the answer ends. */
  const writing = new Map<number, Unfinished>();
  let telling: NodeJS.Timeout | undefined;
  const tellSoon = () => (telling ??= setTimeout(() => ((telling = undefined), changed()), TELL_MS));

  const question = (row: Row): Question => {
    const id = Number(row.id);
    const json = (column: string) => (row[column] === null ? null : JSON.parse(String(row[column])));
    return {
      id,
      by: { id: Number(row.by_id), name: String(row.by_name) },
      askedAt: new Date(Number(row.asked_at)).toISOString(),
      text: String(row.text),
      expansions: json("expansions"),
      state: row.state as QuestionState,
      found: json("found"),
      answer: json("answer"),
      partial: writing.get(id) ?? json("partial"),
      seconds: row.seconds as number | null,
    };
  };

  const set = (id: number, sql: string, ...values: (string | number | null)[]) => {
    db.prepare(`UPDATE questions SET ${sql} WHERE id = ?`).run(...values, id);
    changed();
  };

  function ended(id: number, seconds: number, outcome: Outcome) {
    const partial = writing.get(id);
    writing.delete(id);
    if ("answer" in outcome) set(id, "state = 'answered', answer = ?, partial = NULL, seconds = ?", JSON.stringify(outcome.answer), seconds);
    else if ("stopped" in outcome) set(id, "state = 'stopped', partial = ?, seconds = ?", JSON.stringify(partial), seconds);
    else set(id, "state = 'failed', seconds = ?", seconds);
  }

  /** The question back this Question answers: the one before it in its Chat, if that was one. */
  function repliedTo(id: number): { question: string; askBack: string } | undefined {
    const row = db.prepare("SELECT * FROM questions WHERE chat_id = (SELECT chat_id FROM questions WHERE id = ?) AND id < ? ORDER BY id DESC LIMIT 1").get(id, id) as Row | undefined;
    const before = row && question(row);
    return before?.answer?.kind === "ask-back" ? { question: before.text, askBack: before.answer.askBack } : undefined;
  }

  function answer(id: number, gameId: number, expansions: string[], text: string) {
    queue.add(async (signal) => {
      const game = nameOf(gameId);
      if (!game) return; // Removed while the Question waited.
      const started = now().getTime();
      set(id, "state = 'searching'");
      const outcome = await answers.answer({ gameId, game, expansions, text, replyTo: repliedTo(id) }, signal, {
        found: (rules) => set(id, "state = 'writing', found = ?", JSON.stringify(rules.map(({ text: _, changes: __, ...rule }) => rule))),
        writing: (partial) => (writing.set(id, partial), tellSoon()),
      });
      // Stopped with the app: the database is closing, and the next start tidies up.
      if (signal.aborted) return;
      ended(id, Math.round((now().getTime() - started) / 1000), outcome);
    });
  }

  const chatRow = (id: number) => db.prepare("SELECT * FROM chats WHERE id = ?").get(id) as Row | undefined;
  const questionsOf = (chatId: number) => (db.prepare("SELECT * FROM questions WHERE chat_id = ? ORDER BY id").all(chatId) as Row[]).map(question);

  return {
    /**
     * Keeps a Question and puts it in line for the model. With no Chat named, it goes to the Game's
     * most recent one from tonight, or starts one.
     */
    ask({ gameId, text, chatId, expansions }: Asked, by: { id: number; name: string }): { chatId: number; questionId: number } | ChatProblem {
      const at = now().getTime();
      let chat: number;
      if (chatId !== undefined) {
        if (chatRow(chatId)?.game_id !== gameId) return { problem: "chat-gone" };
        chat = chatId;
      } else {
        const last = db.prepare("SELECT id, last_at FROM chats WHERE game_id = ? ORDER BY last_at DESC, id DESC LIMIT 1").get(gameId) as Row | undefined;
        chat = last && tonight(Number(last.last_at)) ? Number(last.id) : Number(db.prepare("INSERT INTO chats (game_id, started_at, last_at) VALUES (?, ?, ?)").run(gameId, at, at).lastInsertRowid);
      }
      db.prepare("UPDATE chats SET last_at = ? WHERE id = ?").run(at, chat);
      const id = Number(
        db
          .prepare("INSERT INTO questions (chat_id, by_id, by_name, asked_at, text, expansions, state) VALUES (?, ?, ?, ?, ?, ?, 'queued')")
          .run(chat, by.id, by.name, at, text, JSON.stringify(expansions)).lastInsertRowid,
      );
      answer(id, gameId, expansions.map((one) => one.name), text);
      return { chatId: chat, questionId: id };
    },

    get(chatId: number): Chat | null {
      const row = chatRow(chatId);
      if (!row) return null;
      return {
        id: chatId,
        gameId: Number(row.game_id),
        startedAt: new Date(Number(row.started_at)).toISOString(),
        tonight: tonight(Number(row.last_at)),
        questions: questionsOf(chatId),
      };
    },

    /** A Game's Chats, the latest first. */
    of(gameId: number): ChatSummary[] {
      const rows = db.prepare("SELECT * FROM chats WHERE game_id = ? ORDER BY last_at DESC, id DESC").all(gameId) as Row[];
      return rows.map((row) => {
        const questions = questionsOf(Number(row.id));
        const last = questions.at(-1)!;
        return {
          id: Number(row.id),
          gameId,
          lastAt: new Date(Number(row.last_at)).toISOString(),
          tonight: tonight(Number(row.last_at)),
          questions: questions.length,
          last: { by: last.by.name, text: last.text, kind: last.answer?.kind ?? null, headline: last.answer ? headline(last.answer) : "", sketch: last.answer?.sketch.kind ?? "none" },
        };
      });
    },

    /** The Rules that answers rest on this Game Night, the most cited first, then the latest. */
    citedTonight(gameId: number): CitedTonight[] {
      const rows = db
        .prepare("SELECT questions.* FROM questions JOIN chats ON chats.id = chat_id WHERE game_id = ? AND answer IS NOT NULL ORDER BY questions.id DESC")
        .all(gameId) as Row[];
      const cited = new Map<number, CitedTonight>();
      for (const row of rows.filter((one) => tonight(Number(one.asked_at)))) {
        const { answer, found, text } = question(row);
        // Where nothing was settled the Rules are only the closest, unless part of it was.
        if (answer!.kind === "not-covered" && answer!.coverage !== "part") continue;
        for (const { id, number, title } of found.filter((rule) => answer!.cites.includes(rule.id))) {
          const one = cited.get(id) ?? { rule: { id, number, title }, times: 0, question: text };
          cited.set(id, { ...one, times: one.times + 1 });
        }
      }
      return [...cited.values()].sort((a, b) => b.times - a.times);
    },

    close: () => clearTimeout(telling),
  };
}
