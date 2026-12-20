// Chats: the Questions asked about a Game and their answers, kept for every Member. A Question is
// saved as it is asked and answered on the laptop, whether or not the phone that asked is still there.
import type { DatabaseSync } from "node:sqlite";
import { FOLLOW_EXCHANGES, headline, type Answer, type AnswerKind, type AskedBefore, type Chat, type ChatProblem, type ChatSummary, type CitedTonight, type Question, type QuestionState, type SketchKind, type Unfinished } from "../../shared/chats.ts";
import type { Earlier, openAnswers, Outcome } from "../answers/index.ts";
import type { Migration } from "../db.ts";
import type { openKeeper } from "../model/keeper.ts";
import type { openModelQueue } from "../queue/index.ts";
import type { openSketches } from "../sketches/index.ts";
import { matches, vectorsFor, type Vectors } from "./asked-before.ts";
import type { Flagged } from "./export.ts";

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
  // The answer a Question follows up on, if the Member left that on.
  { id: "chats-2", sql: "ALTER TABLE questions ADD COLUMN follows INTEGER" },
  // Who flagged the answer as wrong; whether it was written with what it follows; the Questions' embeddings.
  {
    id: "chats-3",
    sql: `
      ALTER TABLE questions ADD COLUMN flagged_by TEXT;
      ALTER TABLE questions ADD COLUMN followed INTEGER;
      CREATE TABLE question_vectors (
        question_id INTEGER PRIMARY KEY REFERENCES questions(id) ON DELETE CASCADE, model TEXT NOT NULL, vector BLOB NOT NULL
      );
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
  /** Whether the model is up, and starting it again when it is not. */
  keeper: Pick<ReturnType<typeof openKeeper>, "alive" | "start" | "awake" | "woke">;
  /** The pictures under answers. */
  sketches: ReturnType<typeof openSketches>;
  /** The Game's name, or nothing when it is gone. */
  nameOf: (gameId: number) => string | undefined;
  /** Something a phone may be showing is different. */
  changed: () => void;
  /** The Rules of a Game that read differently or were removed, and when. */
  changes: (gameId: number) => { rule: number; at: string }[];
  /** The embeddings of earlier Questions. */
  vectors: Vectors;
};

export type Asked = {
  gameId: number;
  text: string;
  chatId?: number;
  /** Start another Chat though tonight's is there; ignored with a `chatId`. */
  fresh?: boolean;
  /** The Question, in this Chat, whose answer this one follows up on. */
  follows?: number;
  expansions: { id: number; name: string }[];
};

export function openChats(db: DatabaseSync, now: () => Date, { answers, queue, keeper, sketches, nameOf, changed, changes, vectors }: Parts) {
  // A Question the last run didn't finish will get no answer now.
  db.prepare("UPDATE questions SET state = CASE WHEN partial IS NULL THEN 'failed' ELSE 'stopped' END WHERE state IN ('queued', 'searching', 'waking', 'writing')").run();

  const tonight = (time: number) => nightOf(time) === nightOf(now().getTime());

  /** What is being written, ahead of what is saved: the database takes it when the answer ends. */
  const writing = new Map<number, Unfinished>();
  /** The queue's number for each Question that has yet to end. */
  const jobs = new Map<number, number>();
  let telling: NodeJS.Timeout | undefined;
  const tellSoon = () => (telling ??= setTimeout(() => ((telling = undefined), changed()), TELL_MS));

  /** Says whether an answer rests on a Rule of the Game that has changed since it was asked. */
  function outdating(gameId: number) {
    const last = new Map<number, number>();
    for (const { rule, at } of changes(gameId)) last.set(rule, Math.max(Date.parse(at), last.get(rule) ?? 0));
    return (cites: number[], askedAt: number) => cites.some((rule) => (last.get(rule) ?? 0) > askedAt);
  }

  const question = (row: Row, outdated: ReturnType<typeof outdating>): Question => {
    const id = Number(row.id);
    const json = (column: string) => (row[column] === null ? null : JSON.parse(String(row[column])));
    // Only a Question still waiting has anything ahead of it; the queue numbers its jobs from 1.
    const before = queue.ahead(jobs.get(id) ?? 0);
    const last = before.at(-1);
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
      ahead: last ? { count: before.length, by: last.label ?? null } : null,
      follows: row.follows === null ? null : Number(row.follows),
      sketch: sketches.of(id),
      // Before it was recorded, a link is taken to have been a follow-up.
      followed: row.follows !== null && row.followed !== 0,
      flagged: row.flagged_by === null ? null : { by: String(row.flagged_by) },
      outdated: outdated((json("answer") as Answer | null)?.cites ?? [], Number(row.asked_at)),
    };
  };
  const unchanged = () => false;

  const set = (id: number, sql: string, ...values: (string | number | null)[]) => {
    db.prepare(`UPDATE questions SET ${sql} WHERE id = ?`).run(...values, id);
    changed();
  };

  function ended(id: number, seconds: number, outcome: Outcome) {
    const partial = writing.get(id);
    writing.delete(id);
    if ("answer" in outcome) set(id, "state = 'answered', answer = ?, partial = NULL, seconds = ?", JSON.stringify(outcome.answer), seconds);
    else if ("stopped" in outcome) set(id, "state = 'stopped', partial = ?, seconds = ?", partial ? JSON.stringify(partial) : null, seconds);
    else set(id, "state = 'failed', seconds = ?", seconds);
  }

  /** The exchanges a Question follows up on, the oldest first: the answer it follows and those it followed. */
  function earlier(follows: number | null): Earlier[] {
    const out: Earlier[] = [];
    for (let at = follows; at !== null && out.length < FOLLOW_EXCHANGES; ) {
      const row = db.prepare("SELECT * FROM questions WHERE id = ?").get(at) as Row | undefined;
      const before = row && question(row, unchanged);
      if (!before?.answer) break;
      out.unshift({ question: before.text, answer: before.answer, found: before.found.map((rule) => rule.id) });
      at = before.follows;
    }
    return out;
  }

  /** Asks the model, and once more after starting it again if it had stopped. */
  async function work(id: number, gameId: number, expansions: string[], text: string, follows: number | null, signal: AbortSignal) {
    const game = nameOf(gameId);
    if (!game) return; // Removed while the Question waited.
    const started = now().getTime();
    /** Waking: the first Question since the model started has it to do before it writes. */
    let waking = false;
    let outcome: Outcome;
    for (let attempt = 0; ; attempt++) {
      set(id, "state = 'searching'");
      outcome = await answers.answer({ gameId, game, expansions, text, history: earlier(follows) }, signal, {
        found: (rules, followed) => {
          waking = !keeper.awake();
          set(id, "state = ?, followed = ?, found = ?", waking ? "waking" : "writing", followed ? 1 : 0, JSON.stringify(rules.map(({ text: _, changes: __, ...rule }) => rule)));
        },
        writing: (partial) => {
          writing.set(id, partial);
          keeper.woke();
          if (waking) ((waking = false), set(id, "state = 'writing'"));
          tellSoon();
        },
      });
      if (signal.aborted || "answer" in outcome || (await keeper.alive())) break;
      // The model has stopped: it is started again, and the Question tried once more unless it had begun to write.
      const up = await keeper.start(signal);
      if (!up || "stopped" in outcome || attempt === 1) break;
    }
    if ("answer" in outcome) keeper.woke();
    // Stopped with the app: the database is closing, and the next start tidies up.
    if (signal.aborted && signal.reason !== "member" && !("answer" in outcome)) return;
    ended(id, Math.round((now().getTime() - started) / 1000), signal.aborted && !("answer" in outcome) ? { stopped: true } : outcome);
    // The answer is out: its Sketch follows.
    // Its Game may have been removed meanwhile, and the Question with it.
    const kept = db.prepare("SELECT * FROM questions WHERE id = ?").get(id) as Row | undefined;
    if ("answer" in outcome && kept) sketches.answered({ questionId: id, game, text, answer: outcome.answer, found: question(kept, unchanged).found });
  }

  function answer(id: number, gameId: number, expansions: string[], text: string, follows: number | null, by: string) {
    const job = queue.add(
      async (signal) => {
        try {
          await work(id, gameId, expansions, text, follows, signal);
        } finally {
          jobs.delete(id);
        }
      },
      { kind: "question", label: by },
    );
    jobs.set(id, job);
  }

  const chatRow = (id: number) => db.prepare("SELECT * FROM chats WHERE id = ?").get(id) as Row | undefined;
  const questionsOf = (chatId: number, gameId: number) => {
    const outdated = outdating(gameId);
    return (db.prepare("SELECT * FROM questions WHERE chat_id = ? ORDER BY id").all(chatId) as Row[]).map((row) => question(row, outdated));
  };

  /** Chats as the lists show them, read without opening every answer. */
  function summaries(where: string, ...values: number[]): ChatSummary[] {
    const chats = db.prepare(`SELECT * FROM chats ${where} ORDER BY last_at DESC, id DESC`).all(...values) as Row[];
    const asked = db
      .prepare(
        `SELECT chat_id, by_name, text, asked_at, flagged_by, json_extract(answer, '$.cites') AS cites, json_extract(answer, '$.kind') AS kind, json_extract(answer, '$.verdict') AS verdict,
          json_extract(answer, '$.caption') AS caption, json_extract(answer, '$.sketch.kind') AS sketch
         FROM questions WHERE chat_id IN (SELECT id FROM chats ${where}) ORDER BY id`,
      )
      .all(...values) as Row[];
    const byChat = Map.groupBy(asked, (row) => Number(row.chat_id));
    const games = new Map([...new Set(chats.map((row) => Number(row.game_id)))].map((id) => [id, outdating(id)]));
    return chats.map((row) => {
      const rows = byChat.get(Number(row.id))!;
      const last = rows.at(-1)!;
      const kind = last.kind as AnswerKind | null;
      const said = (one: Row) => (one.kind ? headline({ kind: one.kind as AnswerKind, verdict: String(one.verdict), caption: String(one.caption) }) : "");
      return {
        id: Number(row.id),
        gameId: Number(row.game_id),
        lastAt: new Date(Number(row.last_at)).toISOString(),
        tonight: tonight(Number(row.last_at)),
        questions: rows.length,
        last: { by: String(last.by_name), text: String(last.text), kind, headline: said(last), sketch: kind ? (last.sketch as SketchKind) : "none", flagged: last.flagged_by !== null, outdated: games.get(Number(row.game_id))!(JSON.parse(String(last.cites ?? "[]")), Number(last.asked_at)) },
        about: rows.flatMap((one) => [String(one.text), said(one)].filter(Boolean)),
      };
    });
  }

  return {
    /**
     * Keeps a Question and puts it in line for the model. With no Chat named, it goes to the Game's
     * most recent one from tonight, or starts one.
     */
    ask({ gameId, text, chatId, fresh, follows, expansions }: Asked, by: { id: number; name: string }): { chatId: number; questionId: number } | ChatProblem {
      const at = now().getTime();
      let chat: number;
      if (chatId !== undefined) {
        if (chatRow(chatId)?.game_id !== gameId) return { problem: "chat-gone" };
        chat = chatId;
      } else {
        const last = fresh ? undefined : (db.prepare("SELECT id, last_at FROM chats WHERE game_id = ? ORDER BY last_at DESC, id DESC LIMIT 1").get(gameId) as Row | undefined);
        chat = last && tonight(Number(last.last_at)) ? Number(last.id) : Number(db.prepare("INSERT INTO chats (game_id, started_at, last_at) VALUES (?, ?, ?)").run(gameId, at, at).lastInsertRowid);
      }
      db.prepare("UPDATE chats SET last_at = ? WHERE id = ?").run(at, chat);
      // Only an answer in this Chat can be followed up on.
      const before = follows === undefined ? undefined : (db.prepare("SELECT id FROM questions WHERE id = ? AND chat_id = ? AND answer IS NOT NULL").get(follows, chat) as Row | undefined);
      const id = Number(
        db
          .prepare("INSERT INTO questions (chat_id, by_id, by_name, asked_at, text, expansions, state, follows) VALUES (?, ?, ?, ?, ?, ?, 'queued', ?)")
          .run(chat, by.id, by.name, at, text, JSON.stringify(expansions), before ? Number(before.id) : null).lastInsertRowid,
      );
      answer(id, gameId, expansions.map((one) => one.name), text, before ? Number(before.id) : null, by.name);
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
        questions: questionsOf(chatId, Number(row.game_id)),
      };
    },

    /** A Game's Chats, the latest first. */
    of: (gameId: number): ChatSummary[] => summaries("WHERE game_id = ?", gameId),

    /** Every Game's Chats, the latest first. */
    all: (): ChatSummary[] => summaries(""),

    /** The Rules that answers rest on this Game Night, the most cited first, then the latest. */
    citedTonight(gameId: number): CitedTonight[] {
      const rows = db
        .prepare("SELECT questions.* FROM questions JOIN chats ON chats.id = chat_id WHERE game_id = ? AND answer IS NOT NULL ORDER BY questions.id DESC")
        .all(gameId) as Row[];
      const cited = new Map<number, CitedTonight>();
      for (const row of rows.filter((one) => tonight(Number(one.asked_at)))) {
        const { answer, found, text } = question(row, unchanged);
        // Where nothing was settled the Rules are only the closest, unless part of it was.
        if (answer!.kind === "not-covered" && answer!.coverage !== "part") continue;
        for (const { id, number, title } of found.filter((rule) => answer!.cites.includes(rule.id))) {
          const one = cited.get(id) ?? { rule: { id, number, title }, times: 0, question: text };
          cited.set(id, { ...one, times: one.times + 1 });
        }
      }
      return [...cited.values()].sort((a, b) => b.times - a.times);
    },

    /** Ends the answer being written, keeping what is written of it. Whether there was one to end. */
    stop(id: number): boolean {
      const job = jobs.get(id);
      const state = (db.prepare("SELECT state FROM questions WHERE id = ?").get(id) as Row | undefined)?.state;
      return job !== undefined && state !== "queued" && queue.cancel(job, "member") === "running";
    },

    /** Takes back a Question that is still waiting, if it is the Member's own. */
    cancel(id: number, by: number): "cancelled" | "gone" | "not-yours" {
      const row = db.prepare("SELECT chat_id, by_id, state FROM questions WHERE id = ?").get(id) as Row | undefined;
      const job = jobs.get(id);
      if (!row || row.state !== "queued" || job === undefined) return "gone";
      if (row.by_id !== by) return "not-yours";
      queue.cancel(job);
      jobs.delete(id);
      db.prepare("DELETE FROM questions WHERE id = ?").run(id);
      // A Chat with nothing left in it is gone too.
      db.prepare("DELETE FROM chats WHERE id = ? AND NOT EXISTS (SELECT 1 FROM questions WHERE chat_id = chats.id)").run(row.chat_id);
      return "cancelled";
    },

    /** Marks an answer as wrong, or takes that back. False when there is no such answer. */
    flag: (questionId: number, by: string | null) => db.prepare("UPDATE questions SET flagged_by = ? WHERE id = ? AND answer IS NOT NULL").run(by, questionId).changes > 0,

    /**
     * Earlier answers to what is being typed: of this Game, with these Expansions in play, never one
     * flagged or out of date. Nothing here asks the model that answers.
     */
    async askedBefore({ gameId, text, follows, expansions }: { gameId: number; text: string; follows?: number; expansions: number[] }, signal: AbortSignal): Promise<AskedBefore[]> {
      const rows = db.prepare("SELECT questions.*, chat_id FROM questions JOIN chats ON chats.id = chat_id WHERE game_id = ?").all(gameId) as Row[];
      const outdated = outdating(gameId);
      const all = new Map(rows.map((row) => [Number(row.id), { chatId: Number(row.chat_id), ...question(row, outdated) }]));
      const wanted = [...expansions].sort().join();
      const candidates = [...all.values()].flatMap((one) => {
        if (one.state !== "answered" || one.answer!.kind === "ask-back" || one.flagged || one.outdated) return [];
        if (one.expansions.map(({ id }) => id).sort().join() !== wanted) return [];
        const parent = one.followed ? all.get(one.follows!) : undefined;
        // A follow-up is nothing without what it followed.
        return one.followed && !parent ? [] : [{ ...one, parent: parent ?? null }];
      });
      if (!candidates.length) return [];
      const typed = { text, parent: (follows === undefined ? undefined : all.get(follows)) ?? null };
      const vectorOf = await vectorsFor([typed, ...candidates], vectors, signal);
      return matches(typed, candidates, vectorOf).map(({ one, same }) => ({
        chatId: one.chatId,
        questionId: one.id,
        by: one.by.name,
        askedAt: one.askedAt,
        question: one.text,
        kind: one.answer!.kind,
        headline: headline(one.answer!),
        sketch: one.answer!.sketch.kind,
        text: one.answer!.text,
        cite: one.found.find((rule) => one.answer!.cites.includes(rule.id)) ?? null,
        same,
        followed: one.followed,
      }));
    },

    /** The flagged answers, each with what it followed, for the Question test set. */
    flagged(): Flagged[] {
      const rows = db.prepare("SELECT questions.*, game_id FROM questions JOIN chats ON chats.id = chat_id ORDER BY questions.id").all() as Row[];
      const all = new Map(rows.map((row) => [Number(row.id), { game: nameOf(Number(row.game_id)) ?? "", ...question(row, unchanged) }]));
      const wanted = new Set<number>();
      for (const one of all.values()) {
        if (!one.flagged) continue;
        for (let at: typeof one | undefined = one; at; at = at.followed ? all.get(at.follows!) : undefined) wanted.add(at.id);
      }
      return [...all.values()].filter((one) => wanted.has(one.id));
    },

    close: () => clearTimeout(telling),
  };
}
