import "server-only";
import { ApiError } from "./http";
import { eventStream } from "./live";
import type { Member } from "./members";
import { inModelQueue, placeInQueue, type QueueItem } from "./model-queue";
import { isRunning, runtime, type Runtime } from "./runtime";
import { ruleChangesSince } from "./rulebooks";
import { checkScope, searchRules, type FoundRule, type SearchScope } from "./search";
import { chat, type ChatMessage } from "./questions/chat";
import { checkAnswer, type CheckedAnswer } from "./questions/check";
import { answerSchema, exchangeText, gameName, ruleText, systemPrompt, type PromptRule } from "./questions/prompt";
import { DEFAULT_ANSWER } from "./questions/settings";
import { pictureAsked, pictureNote, sketchFor, sketchView, startSketch, type SketchView } from "./sketches";

/**
 * Questions: a Member asks about a Game and the Expansions in play, opening a
 * Thread or following up in one (threads.ts decides which and supplies the
 * Thread's earlier exchanges). In the model queue (one answer at a time), the
 * Rules are searched, the answer model answers from them in the schema-forced
 * shape, the app checks the answer, and the asking phone sees it stream in.
 * Every Question and its answer is stored. When the answer says a picture
 * would help, its Sketch is drawn after it (sketches.ts), and the asking
 * phone's stream stays open until the Sketch is finished too.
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
  /** The Thread it belongs to: it opened it, or follows up in it. */
  threadId: number;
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
  /** The Sketch under the answer (shown after it), or null. */
  sketch: SketchView | null;
  /** Set while a Member says the answer is wrong: phones keep showing it, with a warning. */
  flag: Flag | null;
  /**
   * "May be out of date": Rules the answer cites changed or were removed (by a
   * re-import, new errata or a later outline review) after it was asked. The
   * answer is kept as it was. Null while nothing it cites has changed.
   */
  outOfDate: OutOfDate | null;
};

export type OutOfDate = {
  /** The cited Rules that changed, as the answer cited them, with their latest change. */
  rules: (Pick<AnswerRule, "id" | "label" | "citation"> & { change: "changed" | "removed"; at: string })[];
  /** The Question asked again later in the Thread, answered from the changed Rules; null until then. */
  reasked: number | null;
};

/** A wrong-answer flag; `member.id` is null once that Member has been removed. */
export type Flag = { member: { id: number | null; name: string }; flaggedAt: string; note: string | null };

type QuestionRow = {
  id: number;
  thread_id: number;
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
  sketch: string | null;
  // from answer_flag
  flag_member_id: number | null;
  flag_member_name: string | null;
  flag_note: string | null;
  flagged_at: string | null;
};

const SELECT_QUESTION = `SELECT q.*, f.member_id AS flag_member_id, f.member_name AS flag_member_name, f.note AS flag_note, f.flagged_at
  FROM question q LEFT JOIN answer_flag f ON f.question_id = q.id`;

/** Stored answer: like CheckedAnswer, with Rule ids for `cited`. */
type StoredAnswer = Omit<CheckedAnswer, "cited"> & { cited: number[] };

type Timing = { waited: number; search: number; firstWords: number | null; total: number };

/**
 * Questions being worked on by this server: the answer so far, the phones
 * watching, and the Sketch being drawn after the answer (watched until done).
 */
type Active = { partial: QuestionView["partial"]; watchers: Set<(view: QuestionView) => void>; sketch?: Promise<void> };
const working = new WeakMap<Runtime, Map<number, Active>>();

function activeOf(rt: Runtime): Map<number, Active> {
  let map = working.get(rt);
  if (!map) working.set(rt, (map = new Map()));
  return map;
}

const MAX_QUESTION = 1000;

/** A Question as a phone sends it: `{ question, expansions?: [id] }`; `expansions` is undefined when not sent. */
export function readQuestion(body: Record<string, unknown>): { question: string; expansions: number[] | undefined } {
  const question = typeof body.question === "string" ? body.question.trim().replace(/\s+/g, " ") : "";
  if (!question) throw new ApiError(400, "Type your Question");
  if (question.length > MAX_QUESTION) throw new ApiError(400, `Keep the Question under ${MAX_QUESTION} characters`);
  const ids = body.expansions;
  if (ids !== undefined && (!Array.isArray(ids) || ids.some((id) => !Number.isInteger(id) || id <= 0))) {
    throw new ApiError(400, "Expansions in play are listed by id");
  }
  return { question, expansions: ids as number[] | undefined };
}

/** An earlier exchange of a Thread, carried to the model with a follow-up. */
export type Exchange = { question: string; answer: Answer; outOfDate: boolean };

export type Asking = {
  thread: number;
  /** The Game and Expansions in play; checked with `checkScope(scope, { accepted: true })` before. */
  scope: SearchScope;
  /**
   * The Thread's earlier exchanges to carry with this Question (by id), oldest
   * first. Read when the model is free, so a Question answered just ahead of
   * it in the same Thread counts.
   */
  earlier: (question: number) => Exchange[];
  /** Called when the Question's status changes (not for each streamed word) and once it is finished. */
  onChange: () => void;
};

/** Ask a Question in a Thread; it waits its turn in the model queue. Returns the Question's id at once. */
export function askQuestion(member: Member, question: string, asking: Asking): number {
  const { game, inPlay } = checkScope(asking.scope, { accepted: true });
  const rt = runtime();
  const { id } = rt.storage
    .prepare(
      `INSERT INTO question (thread_id, game_id, expansions, member_id, member_name, text, asked_at, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'waiting') RETURNING id`,
    )
    .get(
      asking.thread,
      game.id,
      JSON.stringify(inPlay.map((e) => ({ id: e.id, name: e.name }))),
      member.id,
      member.name,
      question,
      rt.now().toISOString(),
    ) as { id: number };
  activeOf(rt).set(id, { partial: null, watchers: new Set() });

  const playing = gameName(game.name, inPlay.map((e) => e.name));
  const item: QueueItem = { work: "answer", question: id, gameId: game.id, game: game.name, member: member.name, text: question };
  const queued = rt.elapsed();
  inModelQueue(item, () => answer(rt, id, question, asking, playing, queued))
    .catch((error) => {
      if (!isRunning(rt)) return;
      const problem = error instanceof ApiError ? error.message : `Something went wrong: ${(error as Error).message}`;
      rt.storage.prepare("UPDATE question SET status = 'failed', problem = ? WHERE id = ?").run(problem, id);
    })
    .finally(() => {
      if (!isRunning(rt)) return;
      const active = activeOf(rt).get(id);
      if (active?.sketch) active.sketch.finally(() => activeOf(rt).delete(id));
      else activeOf(rt).delete(id);
      const view = findQuestion(id);
      if (!view) return; // its Game was removed meanwhile
      for (const watch of active?.watchers ?? []) watch(view);
      asking.onChange();
    });
  return id;
}

/** Search, then answer from the Rules found; runs when the model is free. */
async function answer(rt: Runtime, id: number, question: string, asking: Asking, playing: string, queued: number) {
  const started = rt.elapsed();
  const update = (status: QuestionStatus, more: Partial<Record<"rules" | "answer" | "timing", string>> = {}) => {
    if (!isRunning(rt)) throw new Error("The server stopped");
    const sets = Object.keys(more).map((k) => `, ${k} = ?`).join("");
    rt.storage.prepare(`UPDATE question SET status = ?${sets} WHERE id = ?`).run(status, ...Object.values(more), id);
    changed(rt, id);
    if (status !== "answered") asking.onChange(); // answered: told once it is finished
  };

  update("searching");
  const exchanges = asking.earlier(id);
  // A follow-up is searched together with the Question before it.
  const found = await searchRules(asking.scope, question, { previous: exchanges.at(-1)?.question });
  const searched = rt.elapsed();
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
  // "Can you draw the start of a turn?" asks for a picture, not about drawing cards.
  const picture = pictureAsked(question);
  const raw =
    prompt.length === 0
      ? {} // Nothing to answer from: a decline, without asking the model.
      : await chat(
          rt.ollama,
          DEFAULT_ANSWER,
          [
            { role: "system", content: systemPrompt(playing, prompt) },
            // The Thread so far: each earlier exchange as the Member's Question and the app's answer.
            ...exchanges.flatMap((e): ChatMessage[] => [
              { role: "user", content: e.question },
              { role: "assistant", content: exchangeText(e.answer, e.outOfDate) },
            ]),
            { role: "user", content: picture ? `${question}\n${pictureNote(picture)}` : question },
          ],
          answerSchema(prompt.length),
          ({ strings }) => {
            const active = activeOf(rt).get(id);
            if (!active || !isRunning(rt)) return;
            if (firstWords === null && strings.answer) firstWords = rt.elapsed();
            active.partial = { quote: strings.quote ?? "", answer: strings.answer ?? "" };
            changed(rt, id);
          },
        );

  const checked = checkAnswer(raw, prompt.map(ruleText));
  const stored: StoredAnswer = { ...checked, cited: checked.cited.map((i) => supplied[i].id) };
  const done = rt.elapsed();
  const timing: Timing = {
    waited: Math.round(started - queued),
    search: Math.round(searched - started),
    firstWords: firstWords === null ? null : Math.round(firstWords - started),
    total: Math.round(done - started),
  };
  const active = activeOf(rt).get(id);
  if (active) active.partial = null;
  // The Sketch waits its turn after the answer; it is stored as waiting before the answer shows.
  const sketch = sketchFor(checked, question);
  if (sketch && active) {
    active.sketch = startSketch(rt, id, sketch.kind, sketch.brief, () => {
      changed(rt, id);
      asking.onChange();
    });
  }
  update("answered", { answer: JSON.stringify(stored), timing: JSON.stringify(timing) });
}

/** Tell the phones watching a Question what it looks like now. */
function changed(rt: Runtime, id: number) {
  const active = activeOf(rt).get(id);
  if (!active || active.watchers.size === 0) return;
  const view = findQuestion(id);
  if (!view) return;
  for (const watch of active.watchers) watch(view);
}

export function questionView(id: number): QuestionView {
  const view = findQuestion(id);
  if (!view) throw new ApiError(404, "No such Question");
  return view;
}

export function findQuestion(id: number): QuestionView | undefined {
  const row = runtime().storage.prepare(`${SELECT_QUESTION} WHERE q.id = ?`).get(id) as QuestionRow | undefined;
  return row && toView(row);
}

/** A Thread's Questions, oldest first. */
export function questionsOfThread(thread: number): QuestionView[] {
  const rows = runtime().storage.prepare(`${SELECT_QUESTION} WHERE q.thread_id = ? ORDER BY q.id`).all(thread) as QuestionRow[];
  return rows.map(toView);
}

function toView(row: QuestionRow): QuestionView {
  const active = activeOf(runtime()).get(row.id);
  const rules = row.rules ? (JSON.parse(row.rules) as AnswerRule[]) : null;
  const stored = row.answer ? (JSON.parse(row.answer) as StoredAnswer) : null;
  const cited = stored ? stored.cited.flatMap((ruleId) => rules?.find((r) => r.id === ruleId) ?? []) : [];
  // A Question left unfinished by a restart is not being worked on any more.
  const interrupted = !active && row.status !== "answered" && row.status !== "failed";
  return {
    id: row.id,
    threadId: row.thread_id,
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
    answer: stored && { ...stored, cited },
    sketch: sketchView(runtime(), row.id, row.sketch),
    flag:
      row.flagged_at === null
        ? null
        : { member: { id: row.flag_member_id, name: row.flag_member_name! }, flaggedAt: row.flagged_at, note: row.flag_note },
    outOfDate: outOfDate(row, cited),
  };
}

/** Which of the Rules an answer cites changed after the Question was asked. */
function outOfDate(row: QuestionRow, cited: AnswerRule[]): OutOfDate | null {
  const changes = ruleChangesSince(
    cited.map((r) => r.id),
    new Date(row.asked_at),
  );
  if (changes.length === 0) return null;
  const latest = changes.map((c) => c.at).sort().at(-1)!;
  // Asked again: the same Question, later in the Thread, asked after the latest change and answered.
  const reasked = runtime()
    .storage.prepare(
      `SELECT id FROM question WHERE thread_id = ? AND id > ? AND text = ? COLLATE NOCASE AND asked_at > ? AND status = 'answered'
       ORDER BY id LIMIT 1`,
    )
    .get(row.thread_id, row.id, row.text, latest) as { id: number } | undefined;
  return {
    rules: changes.map(({ rule, change, at }) => {
      const { id, label, citation } = cited.find((r) => r.id === rule)!;
      return { id, label, citation, change, at };
    }),
    reasked: reasked?.id ?? null,
  };
}

const sketching = (view: QuestionView) => view.sketch?.status === "waiting" || view.sketch?.status === "drawing";
const finished = (view: QuestionView) => view.status === "failed" || (view.status === "answered" && !sketching(view));

/**
 * The asking phone's stream (server-sent events): `question` → `{ question }`
 * with the whole Question each time it changes (waiting, searching, the answer
 * growing word by word, answered or failed, then any Sketch waiting, drawing,
 * and drawn or failed); the stream ends once it is done.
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
