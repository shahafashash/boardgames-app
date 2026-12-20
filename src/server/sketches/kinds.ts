// The kinds of Sketch the app can draw: when one is wanted, what the model is asked to fill, and the
// check of what it filled. Another kind is another entry in SHAPES with its check in `checks`.
import type { Answer } from "../../shared/chats.ts";
import type { Drawing, Flowchart, Grid, Step } from "../../shared/sketches.ts";
import { clean } from "../guards/index.ts";

export type Drawn = Drawing["kind"];

const string = { type: "string" };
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

/** Whether it asks to be shown what was said before, so that it can't be read on its own. */
export const pointsBack = (text: string) => asksForSketch(text) && /\b(it|that|this|those|them|these)\b/i.test(text);

/** The kind of Sketch to draw under an answer, if any: only where something is ruled or shown. */
export function wanted(question: string, { kind, sketch }: Pick<Answer, "kind" | "sketch">): Drawn | null {
  if (kind !== "verdict" && kind !== "caption") return null;
  if (sketch.kind === "flowchart" || sketch.kind === "grid") return sketch.kind;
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

const checks: Record<Drawn, (said: Record<string, unknown>) => Drawing | null> = { flowchart, grid };

/** What may be drawn of what the model wrote; null when it isn't a drawing. */
export function checkDrawing(kind: Drawn, written: string): Drawing | null {
  try {
    return checks[kind](fields(JSON.parse(written)));
  } catch {
    return null;
  }
}
