import "server-only";
import { ApiError } from "./http";
import { requireGame } from "./library";
import { inModelQueue } from "./model-queue";
import { acceptedRules, type GameOrExpansion, type RuleView } from "./rulebooks";
import { isRunning, type Runtime } from "./runtime";
import { chat } from "./questions/chat";
import { gameName, ruleText, type PromptRule } from "./questions/prompt";
import { DEFAULT_SKETCH } from "./questions/settings";
import { isSketchKind, SKETCH_KINDS, type SketchContent, type SketchKindName } from "@/sketch/kinds";

/**
 * Sketches: a picture under an answer. When the answer's `visual.kind` names a
 * kind the app draws, or a Member asks for one, a second model call fills that
 * kind's schema with game objects (never coordinates), from the Rules the
 * answer cites. It waits its turn in the model queue behind whatever is
 * already waiting, so the answer text always comes first. The fill is stored
 * on the Question; phones lay it out and draw it (src/sketch/, tldraw).
 */

export type SketchStatus = "waiting" | "drawing" | "drawn" | "failed";

export type SketchView = {
  [K in SketchKindName]: {
    kind: K;
    /** One sentence saying what the picture must show. */
    brief: string;
    status: SketchStatus;
    /** Why it couldn't be drawn. */
    problem: string | null;
    /** The model's fill (game objects), once drawn. */
    content: SketchContent[K] | null;
  };
}[SketchKindName];

type StoredSketch = SketchView & { timing?: { waited: number; total: number } };

type QuestionRow = {
  id: number;
  thread_id: number;
  game_id: number;
  expansions: string;
  member_name: string;
  text: string;
  status: string;
  rules: string | null;
  answer: string | null;
  sketch: string | null;
};

type StoredAnswer = { answer: string; cited: number[]; answerable: boolean; visual: { kind: string; brief: string } };

// Questions whose Sketch this server is drawing or has queued (one set per runtime).
const working = new WeakMap<Runtime, Set<number>>();

function workingOn(rt: Runtime): Set<number> {
  let set = working.get(rt);
  if (!set) working.set(rt, (set = new Set()));
  return set;
}

/**
 * Whether an answer can have a Sketch: a Sketch illustrates the Rules an answer
 * cites, so a decline ("the Rulebook doesn't cover this") or an answer citing
 * no Rule has none.
 */
export function canHaveSketch(answer: { answerable: boolean; cited: unknown[] }): boolean {
  return answer.answerable && answer.cited.length > 0;
}

/** The kind of Sketch an answer asks for in its `visual`, if it can have one and the app draws that kind. */
export function sketchKindOf(answer: { answerable: boolean; cited: unknown[]; visual: { kind: string } }): SketchKindName | null {
  return canHaveSketch(answer) && isSketchKind(answer.visual.kind) ? answer.visual.kind : null;
}

// "Can you sketch …?": these verbs always ask for a picture.
const PICTURE_VERBS = /^(sketch|diagram|picture|illustrate|chart|visuali[sz]e|map out)$/i;
// "Can you draw/show …?" asks for a picture only when what follows is a thing to
// picture ("the start of a turn", "me how …", "that"), not when a player draws
// or shows something ("two cards", "again", "your hand", "during …").
const THING_TO_PICTURE = /^(the|a|an|that|this|these|those|it|me|us|how|what|where|which|out)$/i;
const GAME_THINGS = /\b(cards?|hand|decks?|piles?|tiles?|tokens?|again|more|extra|another|until)\b/i;
const REQUEST = /(?:\b(?:can|could|would|will)\s+you\s+(?:please\s+)?|^\s*please\s+|^\s*(?=\w+\s+(?:me|us)\b))(map out|\w+)\b\s*(.*)$/i;

/**
 * The verb with which a Question asks the app for a picture ("Can you draw the
 * start of a turn?" → "draw"), or null. In a card game "draw" usually means
 * drawing cards, so "Can you draw two cards?" is a rules Question, not a request.
 */
export function pictureAsked(question: string): string | null {
  const match = REQUEST.exec(question);
  if (!match) return null;
  const [, verb, rest] = match;
  if (PICTURE_VERBS.test(verb)) return verb.toLowerCase();
  if (!/^(draw|show)$/i.test(verb)) return null;
  const words = rest.split(/[^\w']+/).filter(Boolean);
  if (!words[0] || !THING_TO_PICTURE.test(words[0])) return null;
  if (/^(me|us)$/i.test(words[0])) return verb.toLowerCase(); // "show me …" is always for the asker to see
  return GAME_THINGS.test(words.slice(0, 4).join(" ")) ? null : verb.toLowerCase();
}

/** What the answer model is told after a Question asking for a picture, so it doesn't read "draw" as drawing cards. */
export function pictureNote(verb: string): string {
  return `(Here "${verb}" means a picture: answer from the Rules as usual, and set "visual" to the kind of picture that shows it, not "none".)`;
}

/**
 * The Sketch to draw under an answer: the one its `visual` chose, else, when
 * the Question asked for a picture, the kind its words suggest (a process by
 * default) with the Question as the brief. Null when there is none to draw.
 */
export function sketchFor(
  answer: { answerable: boolean; cited: unknown[]; visual: { kind: string; brief: string } },
  question: string,
): { kind: SketchKindName; brief: string } | null {
  const chosen = sketchKindOf(answer);
  if (chosen) return { kind: chosen, brief: answer.visual.brief || question };
  if (!canHaveSketch(answer) || !pictureAsked(question)) return null;
  const kind: SketchKindName = /\b(compar\w*|differen\w*|versus|vs)\b/i.test(question)
    ? "grid"
    : /\b(set ?up|layout|lay(?:s|ing)? out|laid out|where|placed?)\b/i.test(question)
      ? "scene"
      : /\b(parts|anatomy|icons?|symbols?)\b/i.test(question)
        ? "anatomy"
        : "flowchart";
  return { kind, brief: question };
}

/**
 * Queue the Sketch for Question `id` (its answer is stored, or will be by the
 * time the model is free). Stored as waiting at once; `notify` is called as it
 * starts drawing and when it is drawn or failed. Resolves when it is finished.
 */
export function startSketch(rt: Runtime, id: number, kind: SketchKindName, brief: string, notify: () => void): Promise<void> {
  const row = questionRow(rt, id);
  const base = { kind, brief, problem: null, content: null };
  store(rt, id, { ...base, status: "waiting" } as StoredSketch);
  workingOn(rt).add(id);
  const queued = rt.elapsed();
  const item = {
    work: "sketch" as const,
    question: id,
    gameId: row.game_id,
    game: requireGame(row.game_id).name,
    member: row.member_name,
    text: row.text,
  };
  return inModelQueue(item, async () => {
    if (!isRunning(rt)) throw new Error("The server stopped");
    const started = rt.elapsed();
    store(rt, id, { ...base, status: "drawing" } as StoredSketch);
    notify();
    const content = await fill(rt, questionRow(rt, id), kind, brief);
    if (!isRunning(rt)) throw new Error("The server stopped");
    const timing = { waited: Math.round(started - queued), total: Math.round(rt.elapsed() - started) };
    store(rt, id, { ...base, status: "drawn", content, timing } as StoredSketch);
  })
    .catch((error) => {
      if (!isRunning(rt) || !rowExists(rt, id)) return;
      const problem = sentence(error instanceof ApiError ? error.message : `Something went wrong drawing the Sketch: ${(error as Error).message}`);
      store(rt, id, { ...base, status: "failed", problem } as StoredSketch);
    })
    .finally(() => {
      workingOn(rt).delete(id);
      if (isRunning(rt) && rowExists(rt, id)) notify();
    });
}

/**
 * A Member asks for a Sketch of an answered Question (`{ kind?, brief? }`):
 * without `kind`, the kind the answer chose. Returns the Question's Thread.
 */
export function askForSketch(rt: Runtime, id: number, body: Record<string, unknown>, notify: (thread: number) => void): number {
  const row = rowExists(rt, id) ? questionRow(rt, id) : undefined;
  if (!row) throw new ApiError(404, "No such Question");
  if (row.status !== "answered" || !row.answer) throw new ApiError(409, "Only an answered Question can have a Sketch");
  const current = sketchView(rt, id, row.sketch);
  if (current && (current.status === "waiting" || current.status === "drawing")) {
    throw new ApiError(409, "The Sketch is already being drawn");
  }
  const answer = JSON.parse(row.answer) as StoredAnswer;
  if (!canHaveSketch(answer)) {
    throw new ApiError(409, answer.answerable ? "The answer cites no Rule to draw" : "The Rulebook doesn't cover this, so there is nothing to draw");
  }
  const kind = body.kind === undefined ? sketchKindOf(answer) : body.kind;
  if (!isSketchKind(kind)) {
    throw new ApiError(400, `Say which kind of Sketch to draw: ${Object.keys(SKETCH_KINDS).join(" or ")}`);
  }
  const asked = typeof body.brief === "string" ? body.brief.trim().replace(/\s+/g, " ") : "";
  const brief = asked || (answer.visual.kind === kind && answer.visual.brief) || row.text;
  void startSketch(rt, id, kind, brief, () => notify(row.thread_id));
  return row.thread_id;
}

/** A Question's Sketch as phones see it; one left unfinished by a restart reads as failed. */
export function sketchView(rt: Runtime, id: number, stored: string | null): SketchView | null {
  if (!stored) return null;
  const { timing: _, ...sketch } = JSON.parse(stored) as StoredSketch;
  const unfinished = sketch.status === "waiting" || sketch.status === "drawing";
  if (unfinished && !workingOn(rt).has(id)) {
    return { ...sketch, status: "failed", problem: "The app stopped before the Sketch was drawn: ask for it again." };
  }
  return sketch;
}

/** The second model call: the kind's schema, filled from the Rules the answer cites. */
async function fill(rt: Runtime, row: QuestionRow, kind: SketchKindName, brief: string) {
  const answer = JSON.parse(row.answer ?? "{}") as Partial<StoredAnswer>;
  const expansions = JSON.parse(row.expansions) as { id: number; name: string }[];
  // Only the cited Rules: the Sketch shows what they say, nothing more.
  const rules = currentRules(row.game_id, expansions, answer.cited ?? []);
  if (rules.length === 0) throw new ApiError(409, "The Rules this answer cites are gone: the Sketch has nothing to draw from");
  const playing = gameName(requireGame(row.game_id).name, expansions.map((e) => e.name));
  const earlier = rt.storage
    .prepare("SELECT text FROM question WHERE thread_id = ? AND id < ? AND status = 'answered' ORDER BY id DESC LIMIT 1")
    .get(row.thread_id, row.id) as { text: string } | undefined;

  const { schema, guide, read } = SKETCH_KINDS[kind];
  const system = `You draw a Sketch for a board game group's chat: a picture that goes under an answer about ${playing}.
${guide}
Name game things only; the app does all the layout, so never give positions or sizes.
Be faithful to the Rules below; never add things they don't say.

Rules:
${rules.map((r) => `${r.label}${r.expansion ? ` (${r.expansion} expansion)` : ""}\n${ruleText(r)}`).join("\n\n")}`;
  const user = [
    earlier && `Earlier Question: ${earlier.text}`,
    `Question: ${row.text}`,
    answer.answer && `Answer: ${answer.answer}`,
    `What to draw: ${brief}`,
  ]
    .filter(Boolean)
    .join("\n");
  const raw = await chat(rt.ollama, DEFAULT_SKETCH, [{ role: "system", content: system }, { role: "user", content: user }], schema, () => {}, "Sketch");
  const content = read(raw);
  if (!content) throw new ApiError(502, "The model's Sketch had nothing to draw");
  return content;
}

/** The Rules with these ids, as they read now (a Rule removed since is left out), in the order given. */
function currentRules(gameId: number, expansions: { id: number; name: string }[], ids: number[]): PromptRule[] {
  const inPlay: [GameOrExpansion, string | null][] = [
    [{ game: gameId }, null],
    ...expansions.map((e): [GameOrExpansion, string] => [{ expansion: e.id }, e.name]),
  ];
  const found = new Map<number, PromptRule>();
  for (const [whose, expansion] of inPlay) {
    let rules: RuleView[];
    try {
      rules = acceptedRules(whose);
    } catch {
      continue; // no accepted Rulebook (any more)
    }
    for (const r of rules) {
      if (ids.includes(r.id)) found.set(r.id, { label: r.label, text: r.text, errata: r.errata.map((e) => e.text), expansion });
    }
  }
  return ids.flatMap((id) => found.get(id) ?? []);
}

function questionRow(rt: Runtime, id: number): QuestionRow {
  return rt.storage.prepare("SELECT * FROM question WHERE id = ?").get(id) as QuestionRow;
}

function rowExists(rt: Runtime, id: number): boolean {
  return rt.storage.prepare("SELECT 1 FROM question WHERE id = ?").get(id) !== undefined;
}

/** A reason is shown on its own, before "Try again": it ends with a full stop. */
function sentence(text: string): string {
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

function store(rt: Runtime, id: number, sketch: StoredSketch) {
  rt.storage.prepare("UPDATE question SET sketch = ? WHERE id = ?").run(JSON.stringify(sketch), id);
}
