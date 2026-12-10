import type { OutlineRule } from "./citations.ts";
import type { TestRow } from "./testset.ts";

/**
 * Running the test set through a running app, as a Member's phone does: pick
 * a name, then ask each Question with `POST /api/games/:id/questions` (a new
 * Thread) or, for a follow-up, `POST /api/threads/:id/questions` in the Thread
 * its earlier Question opened. Each answer streams back as server-sent events;
 * the run keeps the last one and times the stream.
 */

/** One request to the app, keeping the phone's cookies. */
export type Send = (method: string, path: string, body?: unknown) => Promise<Response>;

type RuleRef = { id: number; label: string; citation: string };

/** What the run keeps of one Question (answers.jsonl). It quotes the model's answer, so it stays out of git. */
export type RunRecord = {
  id: string;
  gameId: number;
  threadId: number | null;
  questionId: number | null;
  question: string;
  askedAt: string;
  status: "answered" | "failed";
  problem: string | null;
  answer: {
    quote: string;
    answer: string;
    answerable: boolean;
    askBack: string;
    suggestion: string;
    visual: { kind: string; brief: string };
    quoteFound: boolean | null;
  } | null;
  cited: RuleRef[];
  /** The Rules search supplied to the model, best first. */
  supplied: RuleRef[];
  /**
   * Milliseconds, timed on the stream: `waited` until the app started on it,
   * `search` until the answer call began, then `firstWords` (first word of the
   * answer) and `full` (finished) from when the answer call began.
   */
  timing: { waited: number | null; search: number | null; firstWords: number | null; full: number | null };
};

/** A Library Game standing in for a test-set Game. */
export type LibraryGame = { id: number; name: string; outline: OutlineRule[] };

export class RunProblem extends Error {}

/** A `Send` over HTTP to the app at `base`, keeping its cookies like a phone. */
export function httpApp(base: string): Send {
  const cookies = new Map<string, string>();
  return async (method, path, body) => {
    const headers = new Headers();
    if (body !== undefined) headers.set("content-type", "application/json");
    if (cookies.size) headers.set("cookie", [...cookies].map(([k, v]) => `${k}=${v}`).join("; "));
    let response: Response;
    try {
      response = await fetch(new URL(path, base), {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (error) {
      throw new RunProblem(`Can't reach the app at ${base} (${(error as Error).message}). Start it with \`npm start\` first.`);
    }
    for (const header of response.headers.getSetCookie()) {
      const [pair] = header.split(";");
      const eq = pair.indexOf("=");
      const value = pair.slice(eq + 1).trim();
      if (value && !/max-age=0/i.test(header)) cookies.set(pair.slice(0, eq).trim(), value);
      else cookies.delete(pair.slice(0, eq).trim());
    }
    return response;
  };
}

async function json(send: Send, method: string, path: string, body?: unknown): Promise<any> {
  const response = await send(method, path, body);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new RunProblem(`${method} ${path}: ${data.error ?? response.status}`);
  return data;
}

/** The phone picks the Member's name (added the first time), so it may ask Questions tonight. */
export async function pickName(send: Send, name: string): Promise<void> {
  const { members } = await json(send, "GET", "/api/members");
  const member = (members as { id: number; name: string }[]).find((m) => m.name.toLowerCase() === name.toLowerCase());
  await json(send, "POST", "/api/me", member ? { memberId: member.id } : { name });
}

/**
 * The Library Game for each test-set Game, with its Rulebook's outline. A Game
 * is found by the name given in `chosen` (a Library name or id), else by its
 * test-set name: the same name, else the one Library Game whose name starts
 * with it or contains it. Every Game needs an accepted Rulebook.
 */
export async function findGames(send: Send, names: string[], chosen: Record<string, string> = {}): Promise<Map<string, LibraryGame>> {
  const { games } = (await json(send, "GET", "/api/games")) as { games: { id: number; name: string }[] };
  const found = new Map<string, LibraryGame>();
  const problems: string[] = [];
  for (const name of names) {
    const wanted = (chosen[name] ?? name).trim();
    const lower = wanted.toLowerCase();
    const candidates = /^\d+$/.test(wanted)
      ? games.filter((g) => g.id === Number(wanted))
      : [
          games.filter((g) => g.name.toLowerCase() === lower),
          games.filter((g) => g.name.toLowerCase().startsWith(lower)),
          games.filter((g) => g.name.toLowerCase().includes(lower)),
        ].find((list) => list.length > 0) ?? [];
    if (candidates.length !== 1) {
      const which = candidates.length ? `several Library Games match (${candidates.map((g) => g.name).join(", ")})` : "no Library Game matches";
      problems.push(`${name}: ${which}. Pass --game "${name}=<Library name or id>".`);
      continue;
    }
    const game = candidates[0];
    const { rulebook } = await json(send, "GET", `/api/games/${game.id}/rulebook`);
    if (!rulebook) {
      problems.push(`${name}: ${game.name} has no Rulebook. Import it first (open the Game in the Library).`);
      continue;
    }
    if (!rulebook.rulesFeatures) {
      problems.push(`${name}: ${game.name}'s Rulebook isn't accepted yet (it is ${rulebook.status}).`);
      continue;
    }
    const documents = new Map<number, string>(rulebook.documents.map((d: { id: number; name: string }) => [d.id, d.name]));
    const { rules } = await json(send, "GET", `/api/games/${game.id}/rules`);
    const outline: OutlineRule[] = rules.map((r: any) => ({
      id: r.id,
      document: documents.get(r.document) ?? "",
      path: r.path,
      clause: r.clause,
      pages: r.pages.map((p: { page: number }) => p.page),
    }));
    found.set(name, { id: game.id, name: game.name, outline });
  }
  if (problems.length) throw new RunProblem(problems.join("\n"));
  return found;
}

/** Ask one Question (in `thread`, or opening a new Thread) and wait for its answer. */
export async function askQuestion(
  send: Send,
  row: TestRow,
  game: LibraryGame,
  thread: number | null,
  clock: () => number = () => performance.now(),
): Promise<RunRecord> {
  const askedAt = new Date().toISOString();
  const path = thread === null ? `/api/games/${game.id}/questions` : `/api/threads/${thread}/questions`;
  const posted = clock();
  const response = await send("POST", path, { question: row.question });
  const record: RunRecord = {
    id: row.id,
    gameId: game.id,
    threadId: thread,
    questionId: null,
    question: row.question,
    askedAt,
    status: "failed",
    problem: null,
    answer: null,
    cited: [],
    supplied: [],
    timing: { waited: null, search: null, firstWords: null, full: null },
  };
  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => ({}));
    return { ...record, problem: `${response.status}: ${data.error ?? "the app refused the Question"}` };
  }

  let started: number | null = null;
  let answering: number | null = null;
  let firstWords: number | null = null;
  let finished: number | null = null;
  let last: any = null;
  for await (const view of questionEvents(response.body)) {
    const now = clock();
    last = view;
    if (started === null && view.status !== "waiting") started = now;
    if (answering === null && (view.status === "answering" || view.status === "answered")) answering = now;
    if (firstWords === null && view.status === "answering" && view.partial?.answer) firstWords = now;
    // The stream goes on while a Sketch is drawn (#34); the answer's own time ends when it is answered.
    if (finished === null && (view.status === "answered" || view.status === "failed")) finished = now;
  }
  const done = finished ?? clock();
  if (!last) return { ...record, problem: "The answer stream ended before it started" };

  const ms = (from: number | null, to: number | null) => (from === null || to === null ? null : Math.round(to - from));
  const answered = last.status === "answered" && last.answer;
  const ref = (r: RuleRef) => ({ id: r.id, label: r.label, citation: r.citation });
  return {
    ...record,
    threadId: last.threadId,
    questionId: last.id,
    status: answered ? "answered" : "failed",
    problem: answered ? null : (last.problem ?? `stopped while ${last.status}`),
    answer: answered
      ? {
          quote: last.answer.quote,
          answer: last.answer.answer,
          answerable: last.answer.answerable,
          askBack: last.answer.askBack,
          suggestion: last.answer.suggestion,
          visual: last.answer.visual,
          quoteFound: last.answer.quoteFound,
        }
      : null,
    cited: answered ? last.answer.cited.map(ref) : [],
    supplied: (last.rules ?? []).map(ref),
    timing: {
      waited: ms(posted, started),
      search: ms(started, answering),
      firstWords: ms(answering, firstWords ?? (answered && last.answer.answer ? done : null)),
      full: answered ? ms(answering, done) : null,
    },
  };
}

/** The `question` events of an answer stream, as they arrive. */
async function* questionEvents(body: NonNullable<Response["body"]>): AsyncGenerator<any> {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buffer += value;
    let end;
    while ((end = buffer.indexOf("\n\n")) >= 0) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      const data = /^data: (.*)$/m.exec(block)?.[1];
      if (data !== undefined && /^event: question$/m.test(block)) yield JSON.parse(data).question;
    }
  }
}

/** Stop after this many Questions fail in a row (the models are probably not running). */
const FAILURES_IN_A_ROW = 3;

/**
 * Ask the rows in order (follow-ups in the Thread their earlier Question
 * opened), skipping rows already answered in `done`. Calls `onRecord` after
 * each Question. A 401 (the Game Night rolled over at 06:00) picks the name again.
 */
export async function runQuestions(options: {
  send: Send;
  rows: TestRow[];
  games: Map<string, LibraryGame>;
  member: string;
  done?: Map<string, RunRecord>;
  onRecord: (record: RunRecord) => void;
  clock?: () => number;
}): Promise<void> {
  const threads = new Map<string, number | null>();
  for (const [id, record] of options.done ?? []) threads.set(id, record.threadId);
  let failures = 0;
  await pickName(options.send, options.member);
  for (const row of options.rows) {
    if (options.done?.get(row.id)?.status === "answered") continue;
    const game = options.games.get(row.game);
    if (!game) throw new RunProblem(`${row.id}: no Library Game for ${row.game}`);
    const thread = row.followUpOf ? (threads.get(row.followUpOf) ?? null) : null;
    let record = await askQuestion(options.send, row, game, thread, options.clock);
    if (record.problem?.startsWith("401")) {
      await pickName(options.send, options.member);
      record = await askQuestion(options.send, row, game, thread, options.clock);
    }
    threads.set(row.id, record.threadId);
    options.onRecord(record);
    failures = record.status === "failed" ? failures + 1 : 0;
    if (failures >= FAILURES_IN_A_ROW) {
      throw new RunProblem(`${FAILURES_IN_A_ROW} Questions failed in a row; the last: ${record.problem}. Fix it and run again to continue.`);
    }
  }
}
