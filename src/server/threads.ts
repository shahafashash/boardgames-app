import "server-only";
import { ApiError } from "./http";
import type { Member } from "./members";
import { requireGame } from "./library";
import { askQuestion, questionsOfThread, questionView, readQuestion, type Exchange, type QuestionView } from "./questions";
import { DEFAULT_ANSWER } from "./questions/settings";
import { onRulesChanged } from "./rule-events";
import { isRunning, runtime, type Runtime } from "./runtime";
import { checkScope } from "./search";
import { askForSketch } from "./sketches";

/**
 * Threads: every Question opens a Thread ("new question") or follows up in
 * one. A follow-up carries the Thread's last few exchanges to the model and is
 * searched together with the Question before it. Threads belong to a Game,
 * are kept permanently, and any Member can read or continue any of them, on
 * any Game Night.
 */

/**
 * A Thread as phones see it. `questions` are oldest first: the first is the
 * opening Question (the Thread's headline), the rest are its follow-ups.
 */
export type ThreadView = {
  id: number;
  gameId: number;
  startedAt: string;
  /** When its latest Question was asked; the Game's list is ordered by it, latest first. */
  lastAskedAt: string;
  /** "May be out of date": an answer in it cites a Rule that changed since, and it hasn't been asked again since. */
  outOfDate: boolean;
  questions: QuestionView[];
};

type ThreadRow = { id: number; game_id: number; started_at: string };

/** Start a Thread with a Member's Question (`{ question, expansions?: [id] }`). Returns the Question's id. */
export function startThread(member: Member, gameId: number, body: Record<string, unknown>): number {
  const { question, expansions = [] } = readQuestion(body);
  const scope = { game: gameId, expansions };
  checkScope(scope, { accepted: true });
  const rt = runtime();
  const { id: thread } = rt.storage
    .prepare("INSERT INTO thread (game_id, started_at) VALUES (?, ?) RETURNING id")
    .get(gameId, rt.now().toISOString()) as { id: number };
  return ask(member, thread, question, scope);
}

/**
 * A follow-up Question in a Thread (`{ question, expansions?: [id] }`). Without
 * `expansions`, the Expansions in play stay those of the Thread's last Question.
 */
export function followUp(member: Member, threadId: number, body: Record<string, unknown>): number {
  const { question, expansions } = readQuestion(body);
  const thread = requireThread(threadId);
  const scope = { game: thread.game_id, expansions: expansions ?? lastInPlay(thread) };
  checkScope(scope, { accepted: true });
  return ask(member, thread.id, question, scope);
}

/**
 * "Re-ask": ask a Question again, word for word, as a follow-up in its Thread
 * (e.g. once its answer may be out of date), with the Expansions it was asked
 * with that are still in the Library. The earlier answer is kept.
 */
export function reask(member: Member, questionId: number): number {
  const earlier = questionView(questionId);
  const thread = requireThread(earlier.threadId);
  const scope = { game: thread.game_id, expansions: stillInLibrary(thread, earlier.expansions) };
  checkScope(scope, { accepted: true });
  return ask(member, thread.id, earlier.question, scope);
}

function ask(member: Member, thread: number, question: string, scope: { game: number; expansions: number[] }): number {
  const rt = runtime();
  const id = askQuestion(member, question, {
    thread,
    scope,
    earlier: (id) => exchangesBefore(thread, id),
    onChange: () => threadChanged(thread, rt),
  });
  threadChanged(thread);
  return id;
}

/**
 * A Member asks for a Sketch of an answered Question (`{ kind?, brief? }`),
 * e.g. one the answer didn't offer, or again after one failed. It waits its
 * turn in the model queue; its Thread is pushed as it is drawn.
 */
export function sketchAnswer(_member: Member, questionId: number, body: Record<string, unknown>): QuestionView {
  const rt = runtime();
  const thread = askForSketch(rt, questionId, body, (thread) => threadChanged(thread, rt));
  threadChanged(thread);
  return questionView(questionId);
}

/**
 * Push a Thread to every phone: `thread` → `{ thread }`, the whole Thread.
 * Sent when it starts, when a follow-up is asked, and as each of its
 * Questions moves on (waiting → searching → answering → answered | failed;
 * not for each streamed word: the asking phone has its own stream). Later
 * changes to a Thread (flags, out-of-date marks, Sketches) should push it too.
 */
export function threadChanged(thread: number, rt: Runtime = runtime()): void {
  if (!isRunning(rt)) return; // the server stopped meanwhile
  const view = findThread(thread);
  if (view) rt.live.publish("thread", { thread: view });
}

/**
 * Rules changed or were removed (a re-import, new errata, a later outline
 * review): push every Thread with an answer citing one of them, now marked
 * "may be out of date". Rulebooks tell us through rule-events.ts.
 */
function pushThreadsCiting(ruleIds: number[], rt: Runtime): void {
  if (ruleIds.length === 0 || !isRunning(rt)) return;
  const threads = rt.storage
    .prepare(
      `SELECT DISTINCT q.thread_id AS id FROM question q, json_each(q.answer, '$.cited') c
       WHERE c.value IN (${ruleIds.map(() => "?").join(", ")}) ORDER BY q.thread_id`,
    )
    .all(...ruleIds) as { id: number }[];
  for (const { id } of threads) threadChanged(id, rt);
}
onRulesChanged("threads", pushThreadsCiting);

export function threadView(id: number): ThreadView {
  const view = findThread(id);
  if (!view) throw new ApiError(404, "No such Thread");
  return view;
}

function findThread(id: number): ThreadView | undefined {
  const row = runtime().storage.prepare("SELECT * FROM thread WHERE id = ?").get(id) as ThreadRow | undefined;
  return row && toView(row);
}

/** A Game's Threads, the one with the latest Question first. */
export function gameThreads(gameId: number): ThreadView[] {
  requireGame(gameId);
  const rows = runtime().storage.prepare("SELECT * FROM thread WHERE game_id = ?").all(gameId) as ThreadRow[];
  return rows.map(toView).sort((a, b) => b.lastAskedAt.localeCompare(a.lastAskedAt) || b.id - a.id);
}

/** For a Game's removal confirmation: each of its Threads by its opening Question, oldest first. (They go with the Game by cascade.) */
export function threadsGoingWith(gameId: number): { id: number; question: string }[] {
  return runtime()
    .storage.prepare(
      `SELECT t.id, (SELECT q.text FROM question q WHERE q.thread_id = t.id ORDER BY q.id LIMIT 1) AS question
       FROM thread t WHERE t.game_id = ? ORDER BY t.id`,
    )
    .all(gameId) as { id: number; question: string }[];
}

function toView(row: ThreadRow): ThreadView {
  const questions = questionsOfThread(row.id);
  return {
    id: row.id,
    gameId: row.game_id,
    startedAt: row.started_at,
    lastAskedAt: questions.at(-1)?.askedAt ?? row.started_at,
    outOfDate: questions.some((q) => q.outOfDate && q.outOfDate.reasked === null),
    questions,
  };
}

/**
 * The Thread's Questions whose exchanges are carried with Question `id`: its
 * last answered ones before it (at most `followUpExchanges`), oldest first.
 */
export function carriedBefore(thread: number, id: number): QuestionView[] {
  return questionsOfThread(thread)
    .filter((q) => q.id < id && q.status === "answered" && q.answer)
    .slice(-DEFAULT_ANSWER.followUpExchanges);
}

function exchangesBefore(thread: number, id: number): Exchange[] {
  return carriedBefore(thread, id).map((q) => ({ question: q.question, answer: q.answer!, outOfDate: q.outOfDate !== null }));
}

/** The Expansions in play with the Thread's last Question, still in the Library. */
function lastInPlay(thread: ThreadRow): number[] {
  return stillInLibrary(thread, questionsOfThread(thread.id).at(-1)?.expansions ?? []);
}

/** Those of these Expansions of the Thread's Game that are still in the Library. */
function stillInLibrary(thread: ThreadRow, expansions: { id: number }[]): number[] {
  const game = checkScope({ game: thread.game_id, expansions: [] }).game;
  return expansions.map((e) => e.id).filter((id) => game.expansions.some((e) => e.id === id));
}

function requireThread(id: number): ThreadRow {
  const row = runtime().storage.prepare("SELECT * FROM thread WHERE id = ?").get(id) as ThreadRow | undefined;
  if (!row) throw new ApiError(404, "No such Thread");
  return row;
}
