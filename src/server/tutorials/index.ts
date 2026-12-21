// Tutorials: written once from a Game's Rulebook after it is read. A plan from the Rule headings,
// one call for each lesson, then the round's Sketch: one job in the model's line for each, so that
// Questions and Sketches go first, and each saved as it is written, so that a restart goes on.
import type { DatabaseSync } from "node:sqlite";
import { PLAN_STAGE, ROUND_STAGE, type Lesson, type Round, type Tutorial } from "../../shared/tutorials.ts";
import type { Migration } from "../db.ts";
import { checkLesson, checkPlan, checkRound, needed, underSetup, type Plan, type Teachable } from "../guards/tutorial.ts";
import type { openOllama } from "../model/index.ts";
import type { openModelQueue } from "../queue/index.ts";
import type { openRulebooks } from "../rulebooks/index.ts";
import { lessonAsk, outline, planAsk, roundAsk, type Taught } from "./prompts.ts";

export const tutorialsMigrations: Migration[] = [
  {
    id: "tutorials-1",
    // A Tutorial goes with its Game. `sources` are the documents it was written from.
    sql: `
      CREATE TABLE tutorials (
        id INTEGER PRIMARY KEY AUTOINCREMENT, game_id INTEGER NOT NULL UNIQUE REFERENCES games(id) ON DELETE CASCADE,
        state TEXT NOT NULL DEFAULT 'writing', sources TEXT NOT NULL,
        plan TEXT, lessons TEXT NOT NULL DEFAULT '[]', round TEXT, seconds REAL NOT NULL DEFAULT 0
      );
    `,
  },
];

/** Fewer Rules than this can't make five lessons. */
export const MIN_RULES = 10;
/** A heading with fewer characters under it than this says nothing to plan from. */
const WORDS_MIN = 25;
/** Measured on the Host's laptop (#83), until a stage has been timed here. */
const STAGE_SECONDS = { plan: 50, lesson: 45, round: 60 };
const LESSONS_GUESS = 6;
const LEAST_SECONDS = 5;
/** A stage the model got wrong is asked for once more. */
const TRIES = 2;
/** While Ollama can't be reached, as when the app has only just started it. */
const AWAY = { everyMs: 10_000, times: 30 };

type Row = { id: number; game_id: number; state: Tutorial["state"]; sources: string; plan: string | null; lessons: string; round: string | null; seconds: number };

type Parts = {
  queue: ReturnType<typeof openModelQueue>;
  ollama: Pick<ReturnType<typeof openOllama>, "chat" | "reachable">;
  rulebooks: Pick<ReturnType<typeof openRulebooks>, "list" | "searchable" | "links" | "gamesWithOne">;
  nameOf: (gameId: number) => string | undefined;
  /** Something a phone may be showing is different. */
  changed: () => void;
  /** How long to wait for a model that can't be reached. */
  awayMs?: number;
};

export function openTutorials(db: DatabaseSync, now: () => Date, { queue, ollama, rulebooks, nameOf, changed, awayMs = AWAY.everyMs }: Parts) {
  /** The Games with a stage in the model's line, or waiting for the model to be back. */
  const lined = new Set<number>();
  /** When the stage being written now was begun, by Tutorial. */
  const began = new Map<number, number>();
  const timers = new Set<NodeJS.Timeout>();
  let closed = false;

  const find = (gameId: number) => db.prepare("SELECT * FROM tutorials WHERE game_id = ?").get(gameId) as Row | undefined;
  const planOf = (row: Row) => (row.plan === null ? null : (JSON.parse(row.plan) as Plan));
  const lessonsOf = (row: Row) => JSON.parse(row.lessons) as Lesson[];
  const set = (id: number, sql: string, ...values: (string | number | null)[]) => {
    db.prepare(`UPDATE tutorials SET ${sql} WHERE id = ?`).run(...values, id);
    changed();
  };

  /** The documents a Tutorial teaches from: every one that was read, but for errata. */
  const teachingDocuments = (gameId: number) => rulebooks.list(gameId).filter((document) => document.state === "ready" && document.kind !== "errata");

  /** A Game's Rules as the model is given them, the errata on each with its words. */
  function rulesOf(gameId: number, sources: number[]): Taught[] {
    const links = rulebooks.links(gameId);
    return rulebooks
      .searchable(gameId)
      .filter((book) => sources.includes(book.id))
      .flatMap((book) =>
        book.rules.map((rule) => {
          const text = [rule.text, ...rule.subs.map((sub) => `${sub.mark} ${sub.text}`)].filter(Boolean).join("\n");
          const errata = (links.get(rule.id)?.correctedBy ?? []).map((note) => `Corrected by errata, which wins over the words above: ${note.text}`);
          const title = [rule.number, rule.title].filter(Boolean).join(" ");
          return { id: rule.id, documentId: book.id, title, path: rule.path.map((one) => one.title), page: rule.page, text, words: [text, ...errata].join("\n") };
        }),
      );
  }

  /** The Rules worth planning from: a heading with nothing to say is left out. */
  function teachable(rules: Taught[]) {
    const heads = new Set(needed(rules).flatMap(({ found }) => found.map((rule) => rule.id)));
    return rules.filter((rule) => heads.has(rule.id) || rule.words.length >= WORDS_MIN || underSetup(rule));
  }

  /**
   * Writes the next stage, and gives what to save. Null when the model didn't write it, or there is
   * nothing left to write it from.
   */
  async function stage(row: Row, signal: AbortSignal): Promise<{ sql: string; values: (string | null)[] } | null> {
    const game = nameOf(row.game_id)!;
    const rules = rulesOf(row.game_id, JSON.parse(row.sources));
    const plan = planOf(row);
    const written = lessonsOf(row);
    const ask = async <T>({ prompt, format, maxTokens }: { prompt: string; format: object; maxTokens: number }, check: (text: string) => T | null) => {
      for (let tries = 0; tries < TRIES; tries++) {
        const found = check(await ollama.chat({ messages: [{ role: "user", content: prompt }], format, maxTokens, cutBlank: true }, signal, () => {}));
        if (found !== null) return found;
      }
      return null;
    };

    if (!plan) {
      const all = teachable(rules);
      const parts = needed(all).map((one) => one.main.rules);
      const must = parts.map((part) => part[0]!);
      // However long the book, the Setup and what must be taught stay in sight.
      const shown = outline(all, new Set([...all.filter(underSetup), ...parts.flat()].map((rule) => rule.id)));
      // Numbered as shown; a heading left out of a long book comes back with the Setup or a forced one.
      const found = await ask(planAsk(game, shown, must), (text) => checkPlan(text, shown));
      return found && { sql: "plan = ?", values: [JSON.stringify(found)] };
    }
    const next = plan.lessons[written.length];
    if (next) {
      const given = next.rules.flatMap((id) => rules.find((rule) => rule.id === id) ?? []);
      if (!given.length) return null;
      const found = await ask(lessonAsk(game, next, given), (text) => checkLesson(text, given));
      return found && { sql: "lessons = ?", values: [JSON.stringify([...written, { ...next, rules: given.map((rule) => rule.id), ...found }])] };
    }
    const turns = plan.lessons.filter((lesson) => lesson.kind === "turn");
    const given = rules.filter((rule) => turns.some((lesson) => lesson.rules.includes(rule.id)));
    // A round that can't be drawn is left out; the lessons stand without it.
    let round: Round | null = null;
    if (given.length) await ask(roundAsk(game, turns, given), (text) => (round = checkRound(text, given, turns)));
    return { sql: "round = ?, state = 'ready'", values: [round && JSON.stringify(round)] };
  }

  /** Puts a Tutorial's next stage in the model's line. */
  function write(gameId: number, away = 0) {
    if (closed) return;
    lined.add(gameId);
    queue.add(
      async (signal) => {
        const row = find(gameId);
        if (row?.state !== "writing") return void lined.delete(gameId);
        const giveWay = new AbortController();
        // Questions come first, however long that keeps the Tutorial waiting.
        const stopWatching = queue.watch(() => queue.has("question") && giveWay.abort());
        const started = now().getTime();
        began.set(row.id, started);
        changed();
        try {
          const saved = await stage(row, AbortSignal.any([signal, giveWay.signal]));
          if (closed) return;
          began.delete(row.id);
          // Gone with its Game or its Rulebook while it was written.
          if (find(gameId)?.id !== row.id) return next(gameId);
          if (!saved) return fail(row);
          set(row.id, `${saved.sql}, seconds = seconds + ?`, ...saved.values, (now().getTime() - started) / 1000);
          next(gameId);
        } catch (error) {
          // The app is closing: the next start goes on from what was saved.
          if (closed) return;
          began.delete(row.id);
          if (giveWay.signal.aborted) return (changed(), write(gameId));
          if (away < AWAY.times && !(await ollama.reachable())) return later(gameId, away + 1);
          if (closed) return;
          console.error(error);
          fail(row);
        } finally {
          stopWatching();
        }
      },
      { kind: "tutorial" },
    );
  }

  function later(gameId: number, away: number) {
    changed();
    const timer = setTimeout(() => {
      timers.delete(timer);
      write(gameId, away);
    }, awayMs);
    timers.add(timer);
  }

  function fail(row: Row) {
    lined.delete(row.game_id);
    if (find(row.game_id)?.id === row.id) set(row.id, "state = 'failed'");
  }

  function next(gameId: number) {
    if (find(gameId)?.state === "writing") return write(gameId);
    lined.delete(gameId);
    // What replaced a Tutorial's Rulebook while its last stage was written.
    consider(gameId);
  }

  /** Starts, or starts again, the Tutorial of a Game whose Rulebook is all read. */
  function consider(gameId: number) {
    const documents = rulebooks.list(gameId);
    let row = find(gameId);
    // Written from a Rulebook that has since been replaced or taken away.
    if (row && !(JSON.parse(row.sources) as number[]).some((id) => documents.some((document) => document.id === id))) {
      db.prepare("DELETE FROM tutorials WHERE id = ?").run(row.id);
      row = undefined;
      changed();
    }
    if (!row) {
      // One still to be read, or to have its outline checked, is waited for.
      if (documents.some((document) => document.state === "waiting" || document.state === "reading" || document.state === "check")) return;
      const sources = teachingDocuments(gameId);
      if (sources.reduce((sum, document) => sum + document.rules, 0) < MIN_RULES) return;
      db.prepare("INSERT INTO tutorials (game_id, sources) VALUES (?, ?)").run(gameId, JSON.stringify(sources.map((document) => document.id)));
      changed();
      row = find(gameId)!;
    }
    if (row.state === "writing" && !lined.has(gameId)) write(gameId);
  }

  function secondsLeft(row: Row, plan: Plan | null) {
    const lessons = plan?.lessons.length ?? LESSONS_GUESS;
    const written = lessonsOf(row).length;
    // What was timed on this laptop says how fast it is beside the measured one.
    const measured = plan ? STAGE_SECONDS.plan + written * STAGE_SECONDS.lesson : 0;
    const pace = measured ? row.seconds / measured || 1 : 1;
    const left = (plan ? 0 : STAGE_SECONDS.plan) + (lessons - written) * STAGE_SECONDS.lesson + STAGE_SECONDS.round;
    const spent = began.has(row.id) ? (now().getTime() - began.get(row.id)!) / 1000 : 0;
    return Math.max(Math.round(left * pace - spent), LEAST_SECONDS);
  }

  return {
    /** Looks at every Game with a Rulebook, as when something was read, replaced or removed. */
    look() {
      if (closed) return;
      const games = db.prepare("SELECT game_id FROM tutorials").all().map((row) => Number(row.game_id));
      new Set([...games, ...rulebooks.gamesWithOne()]).forEach(consider);
    },

    /** A Game's Tutorial as far as it has come; null when it has none. */
    of(gameId: number): Tutorial | null {
      const row = find(gameId);
      if (!row) return null;
      const plan = planOf(row);
      const ready = row.state === "ready";
      return {
        state: row.state,
        stages: [PLAN_STAGE, ...(plan?.lessons.map((lesson) => lesson.title) ?? []), ROUND_STAGE],
        done: ready ? (plan!.lessons.length + 2) : plan ? 1 + lessonsOf(row).length : 0,
        working: began.has(row.id),
        secondsLeft: row.state === "writing" ? secondsLeft(row, plan) : null,
        seconds: ready ? Math.round(row.seconds) : null,
        goal: plan?.goal ?? "",
        lessons: ready ? lessonsOf(row) : [],
        round: row.round === null ? null : (JSON.parse(row.round) as Round),
      };
    },

    /** The row a Game's Tutorial is kept in, for what is made on it. */
    idOf: (gameId: number) => find(gameId)?.id ?? null,

    /** Writes a failed one again, from the stage it failed at. False when none has failed. */
    retry(gameId: number) {
      const row = find(gameId);
      if (row?.state !== "failed") return false;
      set(row.id, "state = 'writing'");
      consider(gameId);
      return true;
    },

    close() {
      closed = true;
      timers.forEach(clearTimeout);
    },
  };
}
