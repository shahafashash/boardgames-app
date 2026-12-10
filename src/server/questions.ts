import "server-only";
import { ApiError } from "./http";
import { eventStream } from "./live";
import type { Member } from "./members";
import { inModelQueue, placeInQueue, type QueueItem } from "./model-queue";
import { isRunning, runtime, type Runtime } from "./runtime";
import { checkScope, searchRules, type FoundRule } from "./search";
import { chat } from "./questions/chat";
import { checkAnswer, type CheckedAnswer } from "./questions/check";
import { answerSchema, gameTitle, ruleText, systemPrompt, type PromptRule } from "./questions/prompt";
import { DEFAULT_ANSWER } from "./questions/settings";

/**
 * Questions: a Member asks about a Game and the Expansions in play. In the
 * model queue (one answer at a time), the Rules are searched, the answer model
 * answers from them in the schema-forced shape, the app checks the answer, and
 * the asking phone sees it stream in. Every Question and its answer is stored
 * (Threads, #31, build on them).
 */

export type QuestionStatus = "waiting" | "searching" | "answering" | "answered" | "failed";

/** A Rule as an answer shows it: label + pages (tap opens the page image), with any errata that win over it. */
export type AnswerRule = {
  id: number;
  label: string;
  citation: string;
  pages: { page: number; image: string }[];
  from: FoundRule["from"];
  errata: { id: number; label: string; citation: string; text: string }[];
};

export type Answer = Omit<CheckedAnswer, "cited"> & {
  /** The Rules the answer rests on (for a decline, the closest Rules), in the order cited. */
  cited: AnswerRule[];
};

export type QuestionView = {
  id: number;
  gameId: number;
  expansions: { id: number; name: string }[];
  /** Who asked; `id` is null once that Member has been removed. */
  member: { id: number | null; name: string };
  question: string;
  askedAt: string;
  status: QuestionStatus;
  /** While waiting: how many Questions are answered before this one. */
  waitingBehind: number | null;
  /** Why it failed (e.g. Ollama isn't running). */
  problem: string | null;
  /** The quote and answer so far, while the answer streams in. */
  partial: { quote: string; answer: string } | null;
  /** The Rules the model was given, best match first (once searched). */
  rules: AnswerRule[] | null;
  answer: Answer | null;
};

type QuestionRow = {
  id: number;
  game_id: number;
  expansions: string;
  member_id: number | null;
  member_name: string;
  text: string;
  asked_at: string;
  status: QuestionStatus;
  problem: string | null;
  rules: string | null;
  answer: string | null;
};

/** Stored answer: like CheckedAnswer, with Rule ids for `cited`. */
type StoredAnswer = Omit<CheckedAnswer, "cited"> & { cited: number[] };

type Timing = { waited: number; search: number; firstWords: number | null; total: number };

/** Questions being worked on by this server: the answer so far, and the phones watching. */
type Active = { partial: QuestionView["partial"]; watchers: Set<(view: QuestionView) => void> };
const working = new WeakMap<Runtime, Map<number, Active>>();

function activeOf(rt: Runtime): Map<number, Active> {
  let map = working.get(rt);
  if (!map) working.set(rt, (map = new Map()));
  return map;
}

const MAX_QUESTION = 1000;

/** Ask a Question; it waits its turn in the model queue. Returns the Question's id at once. */
export function askQuestion(member: Member, gameId: number, body: Record<string, unknown>): number {
  const question = typeof body.question === "string" ? body.question.trim().replace(/\s+/g, " ") : "";
  if (!question) throw new ApiError(400, "Type your Question");
  if (question.length > MAX_QUESTION) throw new ApiError(400, `Keep the Question under ${MAX_QUESTION} characters`);
  const ids = body.expansions ?? [];
  if (!Array.isArray(ids) || ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    throw new ApiError(400, "Expansions in play are listed by id");
  }
  const scope = { game: gameId, expansions: ids as number[] };
  const { game, inPlay } = checkScope(scope, { accepted: true });

  const rt = runtime();
  const { id } = rt.storage
    .prepare(
      `INSERT INTO question (game_id, expansions, member_id, member_name, text, asked_at, status)
       VALUES (?, ?, ?, ?, ?, ?, 'waiting') RETURNING id`,
    )
    .get(game.id, JSON.stringify(inPlay.map((e) => ({ id: e.id, name: e.name }))), member.id, member.name, question, rt.now().toISOString()) as {
    id: number;
  };
  activeOf(rt).set(id, { partial: null, watchers: new Set() });

  const title = gameTitle(game.name, inPlay.map((e) => e.name));
  const item: QueueItem = { question: id, gameId: game.id, game: game.name, member: member.name, text: question };
  const queued = performance.now();
  inModelQueue(item, () => answer(rt, id, scope, question, title, queued))
    .catch((error) => {
      if (!isRunning(rt)) return;
      const problem = error instanceof ApiError ? error.message : `Something went wrong: ${(error as Error).message}`;
      rt.storage.prepare("UPDATE question SET status = 'failed', problem = ? WHERE id = ?").run(problem, id);
    })
    .finally(() => {
      if (!isRunning(rt)) return;
      const active = activeOf(rt).get(id);
      activeOf(rt).delete(id);
      const view = questionView(id);
      for (const watch of active?.watchers ?? []) watch(view);
    });
  return id;
}

/** Search, then answer from the Rules found; runs when the model is free. */
async function answer(rt: Runtime, id: number, scope: { game: number; expansions: number[] }, question: string, title: string, queued: number) {
  const started = performance.now();
  const update = (status: QuestionStatus, more: Partial<Record<"rules" | "answer" | "timing", string>> = {}) => {
    if (!isRunning(rt)) throw new Error("The server stopped");
    const sets = Object.keys(more).map((k) => `, ${k} = ?`).join("");
    rt.storage.prepare(`UPDATE question SET status = ?${sets} WHERE id = ?`).run(status, ...Object.values(more), id);
    changed(rt, id);
  };

  update("searching");
  const found = await searchRules(scope, question);
  const searched = performance.now();
  const supplied: AnswerRule[] = found.map((r) => ({
    id: r.id,
    label: r.label,
    citation: r.citation,
    pages: r.pages,
    from: r.from,
    errata: r.errata,
  }));
  update("answering", { rules: JSON.stringify(supplied) });

  const prompt: PromptRule[] = found.map((r) => ({
    label: r.label,
    text: r.text,
    errata: r.errata.map((e) => e.text),
    expansion: r.from.expansionId !== null ? r.from.name : null,
  }));
  let firstWords: number | null = null;
  const raw =
    prompt.length === 0
      ? {} // Nothing to answer from: a decline, without asking the model.
      : await chat(
          rt.ollama,
          DEFAULT_ANSWER,
          [
            { role: "system", content: systemPrompt(title, prompt) },
            { role: "user", content: question },
          ],
          answerSchema(prompt.length),
          ({ strings }) => {
            const active = activeOf(rt).get(id);
            if (!active || !isRunning(rt)) return;
            if (firstWords === null && strings.answer) firstWords = performance.now();
            active.partial = { quote: strings.quote ?? "", answer: strings.answer ?? "" };
            changed(rt, id);
          },
        );

  const checked = checkAnswer(raw, prompt.map(ruleText));
  const stored: StoredAnswer = { ...checked, cited: checked.cited.map((i) => supplied[i].id) };
  const done = performance.now();
  const timing: Timing = {
    waited: Math.round(started - queued),
    search: Math.round(searched - started),
    firstWords: firstWords === null ? null : Math.round(firstWords - started),
    total: Math.round(done - started),
  };
  const active = activeOf(rt).get(id);
  if (active) active.partial = null;
  update("answered", { answer: JSON.stringify(stored), timing: JSON.stringify(timing) });
}

/** Tell the phones watching a Question what it looks like now. */
function changed(rt: Runtime, id: number) {
  const active = activeOf(rt).get(id);
  if (!active || active.watchers.size === 0) return;
  const view = questionView(id);
  for (const watch of active.watchers) watch(view);
}

export function questionView(id: number): QuestionView {
  const rt = runtime();
  const row = rt.storage.prepare("SELECT * FROM question WHERE id = ?").get(id) as QuestionRow | undefined;
  if (!row) throw new ApiError(404, "No such Question");
  const active = activeOf(rt).get(id);
  const rules = row.rules ? (JSON.parse(row.rules) as AnswerRule[]) : null;
  const stored = row.answer ? (JSON.parse(row.answer) as StoredAnswer) : null;
  // A Question left unfinished by a restart is not being worked on any more.
  const interrupted = !active && row.status !== "answered" && row.status !== "failed";
  return {
    id: row.id,
    gameId: row.game_id,
    expansions: JSON.parse(row.expansions),
    member: { id: row.member_id, name: row.member_name },
    question: row.text,
    askedAt: row.asked_at,
    status: interrupted ? "failed" : row.status,
    waitingBehind: row.status === "waiting" ? placeInQueue(row.id) : null,
    problem: interrupted ? "The app stopped before this Question was answered: ask it again" : row.problem,
    partial: active?.partial ?? null,
    rules,
    answer: stored && {
      ...stored,
      cited: stored.cited.flatMap((ruleId) => rules?.find((r) => r.id === ruleId) ?? []),
    },
  };
}

const finished = (view: QuestionView) => view.status === "answered" || view.status === "failed";

/**
 * The asking phone's stream (server-sent events): `question` → `{ question }`
 * with the whole Question each time it changes (waiting, searching, the answer
 * growing word by word, answered or failed); the stream ends once it is done.
 */
export function questionStream(request: Request, id: number): Response {
  const rt = runtime();
  return eventStream(request, (send, end) => {
    const push = (view: QuestionView) => {
      send("question", { question: view });
      if (finished(view)) end();
    };
    const active = activeOf(rt).get(id);
    active?.watchers.add(push);
    push(questionView(id));
    return () => active?.watchers.delete(push);
  });
}
