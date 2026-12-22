// The kinds of Sketch the app can draw: when one is wanted, what the model is asked to fill, and the
// check of what it filled. Another kind is another entry in SHAPES with its check in `checks`.
import type { Answer } from "../../shared/chats.ts";
import { OBJECT_TYPES, REGIONS, type Anatomy, type Drawing, type Flowchart, type Grid, type ObjectType, type Region, type Scene, type Step } from "../../shared/sketches.ts";
import { clean } from "../guards/index.ts";

export type Drawn = Drawing["kind"];

const string = { type: "string" };
const integer = { type: "integer" };
const array = (items: object) => ({ type: "array", items });
const object = (properties: Record<string, object>, ...required: string[]) => ({ type: "object", properties, required });

export const SHAPES: Record<Drawn, { guide: string; format: object }> = {
  flowchart: {
    guide:
      'Draw a flowchart as phases in order, each with its steps in order (2-5 steps each, labels under 6 words, the Rules\' own wording). Don\'t repeat the phase name as a step. Use "decision" only for a real yes/no question in the Rules. "repeats": the phase it loops back to if the process repeats. "ends_when": what ends it, if the Rules say.',
    format: object(
      {
        title: string,
        phases: array(object({ name: string, steps: array(object({ label: string, decision: { type: "boolean" }, if_yes_go_to: string }, "label")) }, "name", "steps")),
        repeats: string,
        ends_when: string,
      },
      "title",
      "phases",
      "repeats",
    ),
  },
  grid: {
    guide: "Make a small comparison table: 2-5 columns, 2-8 rows, cells under 8 words. First column names the things compared.",
    format: object({ title: string, columns: array(string), rows: array(array(string)) }, "title", "columns", "rows"),
  },
  scene: {
    guide: `Draw the table as rows of the things the Rules put there (${OBJECT_TYPES.join(", ")}). Each thing has a short id, a type, a label of a few words and a count when the Rules give one. 1-4 rows, up to 6 things in a row. Arrows join two things by id, for what moves from one to the other ("label": what moves). Draw only what the Rules say is there.`,
    format: object(
      {
        title: string,
        rows: array(object({ name: string, objects: array(object({ id: string, type: { type: "string", enum: [...OBJECT_TYPES] }, label: string, count: integer }, "id", "type", "label")) }, "objects")),
        arrows: array(object({ from: string, to: string, label: string }, "from", "to")),
      },
      "title",
      "rows",
      "arrows",
    ),
  },
  anatomy: {
    guide: `Draw one component and its parts: 2-8 parts, each with a label of a few words, the region of the component it is in (${REGIONS.join(", ")}) and a note on what the Rules say it does. Draw only what the Rules say is there.`,
    format: object({ title: string, parts: array(object({ label: string, region: { type: "string", enum: [...REGIONS] }, note: string }, "label", "region")) }, "title", "parts"),
  },
};

// Games are full of drawing and showing cards, so those words ask for a picture only as a request.
const ASKED = [
  /\b(flow ?chart|diagram)\b/i,
  /\ba (sketch|chart|picture|drawing)\b/i,
  /^\s*((please|can you|could you) )?(draw|sketch|show) (me|us|it|that|this)\b/i,
  /^\s*((please|can you|could you) )?(draw|sketch) (a|an|the|how)\b(?!.*\b(card|tile|die|dice|token)s?\b)/i,
];
const COMPARING = /\b(compar\w*|versus|vs|differ\w*|side by side)\b/i;

/** Whether the Member's words ask to be shown something. */
export const asksForSketch = (text: string) => ASKED.some((one) => one.test(text));

/** Where a sentence begins, and what may come before what it asks. */
const BEGINS = String.raw`(?:^|[.!?]\s+)\s*(?:(?:so|and|but|ok|okay),? )?`;
const POLITE = String.raw`(?:(?:please|can you|could you|would you),? )?`;
const PICTURE = "(?:flow ?chart|diagram|sketch|chart|picture|drawing)";

/**
 * The words that ask to be shown something: stricter than `ASKED`, which only decides what to draw
 * under an answer already given. "Show me whether I can" asks for a ruling.
 */
const REQUESTS = [
  `${POLITE}(?:show|draw|sketch) (?:me|us|it|that|this)\\b(?! (?:whether|if|how (?:many|much))\\b)`,
  `${POLITE}(?:draw|sketch) (?:a|an|the|how)\\b(?!.*\\b(?:card|tile|die|dice|token)s?\\b)`,
  `(?:(?:can|could|may) (?:i|we) (?:see|have|get)|(?:(?:can|could) you )?(?:please )?(?:give|make) (?:me|us)|i(?:'d| would) like|i want) an? ${PICTURE}\\b`,
  `an? ${PICTURE} (?:of|for|showing)\\b`,
].map((words) => new RegExp(BEGINS + words, "i"));

/** Words that make "what is …" a ruling about the game in hand, not a term to be explained. */
const NOT_A_TERM = String.raw`(?!(?:the|a|an|my|our|your|his|her|their|its|this|that|these|those|them|it|next|there|up|allowed|left|wrong|new|different|happening|maximum|minimum|limit|most|least|best|how|why|when|where|what|which|who|whether|if|in|on|of|for|to|with)\b)`;
const WORD = `${NOT_A_TERM}[\\p{L}'’-]+`;
/** One or two words. More is a whole question. */
const TERM = `${WORD}(?: (?!(?:limit|maximum|minimum)\\b)${WORD})?`;

/** The words that ask what something means; the group is what is asked about. */
const MEANINGS = [
  String.raw`what (?:does|do) (.+?) mean\b`,
  // Only "a" or nothing before the term: "what is the …" mostly asks for a ruling.
  `what(?: is|['’]s) ((?:an? )?${TERM}) ?\\?*$`,
  `${POLITE}explain ((?:an? |the )?${TERM})(?: to (?:me|us))? ?[.?!]*$`,
].map((words) => new RegExp(String.raw`^\s*(?:(?:so|and|but|ok|okay),? )?` + words, "iu"));

const SHOWING = /\b(?:show|draw|sketch)(?: (?:me|us))?\b(.*)$/i;
/** Words that point at something and don't name it. */
const UNNAMED = /^(it|that|this|those|them|these)\b/i;
/** Longer than this it is a whole question, and no heading. */
const NAME_MAX = 60;

/** A request to be shown something, or to have it explained. `name` is null when the words don't name it. */
export type Shown = { name: string | null };

/** What a Question asks to be shown or explained, as the Member wrote it; null for any other Question. */
export function shows(text: string): Shown | null {
  const meant = MEANINGS.map((one) => one.exec(text)).find(Boolean);
  if (!meant && !REQUESTS.some((one) => one.test(text))) return null;
  const written = (meant ?? SHOWING.exec(text))?.[1] ?? "";
  const name = written.replace(/["“”]/g, "").replace(/[\s.?!]+$/, "").trim();
  return { name: !name || UNNAMED.test(name) || name.length > NAME_MAX ? null : name[0]!.toUpperCase() + name.slice(1) };
}

/** Whether it asks to be shown what was said before, so that it can't be read on its own. */
export const pointsBack = (text: string) => asksForSketch(text) && /\b(it|that|this|those|them|these)\b/i.test(text);

/** The kind of Sketch to draw under an answer, if any: only where something is ruled or shown. */
export function wanted(question: string, { kind, sketch }: Pick<Answer, "kind" | "sketch">): Drawn | null {
  if (kind !== "verdict" && kind !== "caption") return null;
  if (sketch.kind !== "none") return sketch.kind;
  // Asked for, though the model saw no use in one.
  return sketch.kind === "none" && asksForSketch(question) ? (COMPARING.test(question) ? "grid" : "flowchart") : null;
}

/** Longer than this, a label is prose that no box should hold, or the model running away. */
const LABEL_MAX = 90;
const PHASES = 6;
const STEPS = 8;
const COLUMNS = 5;
const ROWS = 8;

const short = (value: unknown) => {
  const text = clean(value);
  return text.length > LABEL_MAX ? `${text.slice(0, LABEL_MAX - 1).trimEnd()}…` : text;
};
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const fields = (value: unknown) => Object(value) as Record<string, unknown>;
/** The one of `names` this is, whatever its case, or "". */
const named = (value: unknown, names: string[]) => names.find((name) => name.toLowerCase() === short(value).toLowerCase()) ?? "";

function flowchart(said: Record<string, unknown>): Flowchart | null {
  const phases = list(said.phases)
    .map(fields)
    .map((phase) => ({
      name: short(phase.name),
      steps: list(phase.steps)
        .map(fields)
        .map((step) => ({ label: short(step.label), decision: step.decision === true, goTo: step.if_yes_go_to }))
        .filter((step) => step.label)
        .slice(0, STEPS),
    }))
    .filter((phase) => phase.steps.length)
    .slice(0, PHASES);
  // One step is no order of anything.
  if (phases.flatMap((phase) => phase.steps).length < 2) return null;
  const names = phases.map((phase) => phase.name).filter(Boolean);
  const targets = [...names, ...phases.flatMap((phase) => phase.steps.map((step) => step.label))];
  return {
    kind: "flowchart",
    title: short(said.title),
    // An arrow that leads to nothing drawn is left out.
    phases: phases.map(({ name, steps }) => ({ name, steps: steps.map((step): Step => ({ ...step, goTo: step.decision ? named(step.goTo, targets) : "" })) })),
    repeats: named(said.repeats, names),
    endsWhen: short(said.ends_when),
  };
}

function grid(said: Record<string, unknown>): Grid | null {
  const columns = list(said.columns).map(short);
  if (columns.length < 2 || columns.length > COLUMNS) return null;
  // A row that doesn't fit the columns would put its cells under the wrong ones.
  const rows = list(said.rows)
    .map((row) => list(row).map(short))
    .filter((row) => row.length === columns.length && row.some(Boolean))
    .slice(0, ROWS);
  return rows.length ? { kind: "grid", title: short(said.title), columns, rows } : null;
}

const OBJECTS_IN_A_ROW = 6;
const ROWS_ON_A_TABLE = 4;
const ARROWS = 8;
const PARTS = 8;

const count = (value: unknown) => (typeof value === "number" && value >= 1 ? Math.floor(value) : 0);

function scene(said: Record<string, unknown>): Scene | null {
  const rows = list(said.rows)
    .map(fields)
    .map((row) => ({
      name: short(row.name),
      objects: list(row.objects)
        .map(fields)
        .map((one) => ({ id: short(one.id).toLowerCase(), type: (OBJECT_TYPES.find((type) => type === short(one.type).toLowerCase()) ?? "other") as ObjectType, label: short(one.label), count: count(one.count) }))
        .filter((one) => one.label)
        .slice(0, OBJECTS_IN_A_ROW),
    }))
    .filter((row) => row.objects.length)
    .slice(0, ROWS_ON_A_TABLE);
  const things = rows.flatMap((row) => row.objects);
  if (!things.length) return null;
  // An arrow names its ends by id, or by label; the first thing with the name is the one.
  const find = (name: unknown) => {
    const by = short(name).toLowerCase();
    return by ? (things.find((one) => one.id === by) ?? things.find((one) => one.label.toLowerCase() === by)) : undefined;
  };
  const arrows: Scene["arrows"] = [];
  for (const arrow of list(said.arrows).map(fields)) {
    const [from, to] = [find(arrow.from), find(arrow.to)];
    // An arrow that leads to nothing drawn, or back to where it began, is left out, and so is one said twice.
    if (!from || !to || from === to) continue;
    const one = { from: from.label, to: to.label, label: short(arrow.label) };
    if (!arrows.some((other) => other.from === one.from && other.to === one.to && other.label === one.label)) arrows.push(one);
  }
  return {
    kind: "scene",
    title: short(said.title),
    rows: rows.map(({ name, objects }) => ({ name, objects: objects.map(({ type, label, count }) => ({ type, label, count })) })),
    arrows: arrows.slice(0, ARROWS),
  };
}

function anatomy(said: Record<string, unknown>): Anatomy | null {
  const parts = list(said.parts)
    .map(fields)
    .map((part) => ({ label: short(part.label), region: (REGIONS.find((region) => region === short(part.region).toLowerCase()) ?? "center") as Region, note: short(part.note) }))
    .filter((part) => part.label)
    .slice(0, PARTS);
  // One part is no anatomy.
  return parts.length < 2 ? null : { kind: "anatomy", title: short(said.title), parts };
}

const checks: Record<Drawn, (said: Record<string, unknown>) => Drawing | null> = { flowchart, grid, scene, anatomy };

/** What may be drawn of what the model wrote; null when it isn't a drawing. */
export function checkDrawing(kind: Drawn, written: string): Drawing | null {
  try {
    return checks[kind](fields(JSON.parse(written)));
  } catch {
    return null;
  }
}
