/**
 * The flowchart kind of Sketch (pure; used by the server for the second model
 * call and by phones to lay it out): phases in order, each with its steps, a
 * phase the process returns to ("next round"), and what ends it.
 */

import { emptyDrawing, heightFor, textHeight, titleHeight, type Arrow, type Box, type Color, type Drawing } from "./drawing";

export type FlowchartStep = {
  label: string;
  decision: boolean;
  ifYesGoTo: string;
  /** Where a decision goes on "no" when that isn't the next step (set by the app, see `readFlowchart`). */
  ifNoGoTo?: string;
};
export type FlowchartSketch = {
  title: string;
  phases: { name: string; steps: FlowchartStep[] }[];
  /** The phase the process returns to after its last step, or "" if it doesn't repeat. */
  repeats: string;
  /** What ends the whole process, or "". */
  endsWhen: string;
};

/** The JSON Schema forced on the model (the spec's flowchart schema). */
export const flowchartSchema = {
  type: "object",
  required: ["title", "phases", "repeats"],
  properties: {
    title: { type: "string", maxLength: 80 },
    phases: {
      type: "array",
      maxItems: 6,
      items: {
        type: "object",
        required: ["name", "steps"],
        properties: {
          name: { type: "string", maxLength: 60 },
          steps: {
            type: "array",
            maxItems: 6,
            items: {
              type: "object",
              // Every step says whether it branches: left optional, the model skipped "decision" and drew questions as plain steps.
              required: ["label", "decision", "if_yes_go_to"],
              properties: {
                label: { type: "string", maxLength: 80 },
                decision: { type: "boolean", description: 'true if this step is a yes/no question (its label ends with "?")' },
                if_yes_go_to: {
                  type: "string",
                  maxLength: 80,
                  description: 'for a decision: the exact label of another step (not the next one) to go to on yes; on no it goes on to the next step. "" for other steps',
                },
              },
            },
          },
        },
      },
    },
    repeats: { type: "string", maxLength: 60, description: 'name of the phase the process returns to after the last step, or "" if it does not repeat' },
    ends_when: { type: "string", maxLength: 100, description: 'short condition that ends the whole process, or ""' },
  },
};

/** What the model is told about drawing a flowchart. */
export const flowchartGuide = `Draw a flowchart as phases in order, each with its steps in order (1-5 steps each, labels under 6 words, the Rules' own wording). Cover every phase the brief asks for.
Each step says what is done, taken from the Rules (e.g. "Draw one card"); never a placeholder like "Perform actions" or "At start of Birdsong". Don't repeat the phase name as a step.
Use "decision" only for a real yes/no question in the Rules, and word its label as that question, ending with "?" (e.g. "Draw pile empty?").
On "no" a decision goes on to the next step. "if_yes_go_to" is the exact label of the step to go to on "yes": another step, never the next one (e.g. a step further on, or one to do again).
"repeats": the phase the process starts again from, e.g. the first phase when turns or rounds follow one another; "" only if it happens once. "ends_when": what ends it, if the Rules say, else "".`;

const str = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/**
 * The model's fill, tidied: blank steps and empty phases dropped. A decision
 * whose "yes" names a step the model never listed (Gemma often does: "Draw
 * pile empty?" → "Shuffle discard pile") gets that step right after it as its
 * "yes" branch, and "no" skips it to the step that came next. A decision that
 * still can't branch (see `branches`) is kept as a plain step. Null when there
 * is nothing to draw.
 */
export function readFlowchart(raw: unknown): FlowchartSketch | null {
  const a = obj(raw);
  const phases = list(a.phases)
    .map((p) => ({
      name: str(obj(p).name),
      steps: list(obj(p).steps)
        .map((s): FlowchartStep => {
          const step = obj(s);
          const decision = step.decision === true;
          return { label: str(step.label), decision, ifYesGoTo: decision ? str(step.if_yes_go_to) : "" };
        })
        .filter((s) => s.label),
    }))
    .filter((p) => p.steps.length > 0);
  if (phases.length === 0) return null;
  const sketch: FlowchartSketch = { title: str(a.title), phases, repeats: str(a.repeats), endsWhen: str(a.ends_when) };

  for (const phase of phases) {
    for (let j = 0; j < phase.steps.length; j++) {
      const step = phase.steps[j];
      const steps = flat(sketch);
      const i = steps.findIndex((s) => s.step === step);
      const listed = steps.some((s) => same(s.step.label, step.ifYesGoTo));
      if (!step.decision || !step.label.endsWith("?") || !step.ifYesGoTo || listed || i === steps.length - 1) continue;
      step.ifNoGoTo = steps[i + 1].step.label;
      phase.steps.splice(j + 1, 0, { label: step.ifYesGoTo, decision: false, ifYesGoTo: "" });
    }
  }

  const { branch } = branches(sketch);
  flat(sketch).forEach(({ step }, i) => {
    const to = branch.get(i);
    if (!step.decision) return;
    if (!to) {
      Object.assign(step, { decision: false, ifYesGoTo: "" });
      delete step.ifNoGoTo;
    } else {
      step.ifYesGoTo = flat(sketch)[to.yes].step.label;
      if (step.ifNoGoTo !== undefined && typeof to.no === "number") step.ifNoGoTo = flat(sketch)[to.no].step.label;
    }
  });
  return sketch;
}

/** Every step in order, with its phase. */
const flat = (sketch: FlowchartSketch) => sketch.phases.flatMap((p, phase) => p.steps.map((step) => ({ step, phase })));

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Where the process goes from its steps (indexes into the steps in order):
 * the step the last one loops back to ("next round"), and where each decision
 * goes on "yes" and on "no". "No" goes on to the next step (or the one its
 * `ifNoGoTo` names), or, from the last step, round the loop or to the end. A
 * decision that isn't a yes/no question, or whose "yes" goes nowhere, back to
 * itself or where "no" goes, or whose "no" goes nowhere, can't branch: it has
 * no branches, and a warning says why.
 */
function branches(sketch: FlowchartSketch) {
  const steps = flat(sketch);
  const warnings: string[] = [];
  const last = steps.length - 1;
  let loopTo: number | null = null;
  if (sketch.repeats) {
    let phase = sketch.phases.findIndex((p) => same(p.name, sketch.repeats));
    if (phase < 0) {
      warnings.push(`It repeats "${sketch.repeats}", which is not a phase: looped to the first phase`);
      phase = 0;
    }
    const first = steps.findIndex((s) => s.phase === phase);
    if (first !== last) loopTo = first;
  }
  const branch = new Map<number, { yes: number; no: number | "end" }>();
  const find = (label: string) => steps.findIndex((s) => same(s.step.label, label));
  steps.forEach(({ step }, i) => {
    if (!step.decision) return;
    const to = step.ifYesGoTo ? find(step.ifYesGoTo) : -1;
    const no = step.ifNoGoTo ? find(step.ifNoGoTo) : i < last ? i + 1 : (loopTo ?? (sketch.endsWhen ? "end" : null));
    const problem = !step.label.endsWith("?")
      ? "is no yes/no question"
      : !step.ifYesGoTo
        ? "goes nowhere on yes"
        : to < 0
          ? `goes to "${step.ifYesGoTo}" on yes, which is not a step`
          : to === i
            ? "goes back to itself on yes"
            : no === -1
              ? `goes to "${step.ifNoGoTo}" on no, which is not a step`
              : to === no
                ? `goes to "${steps[to].step.label}" on yes and on no`
                : no === null
                  ? "goes nowhere on no"
                  : null;
    if (problem || no === null) warnings.push(`The decision "${step.label}" ${problem}: drawn as a step`);
    else branch.set(i, { yes: to, no });
  });
  return { steps, loopTo, branch, warnings };
}

const PHASE_COLORS: Color[] = ["blue", "red", "green", "violet", "orange", "light-blue"];
const W = 210; // step width
const PAD = 14; // inside a lane
const NAME_W = 96; // the phase name, left of the steps
const STEP_X = PAD + NAME_W + 12; // the steps' left edge
const LANE_W = STEP_X + W + PAD;
const STEP_GAP = 34;
const BRANCH_GAP = 46; // after a decision, room for "yes" or "no"
const LANE_GAP = 26;
const END_GAP = 30;
const BRANCH_BULGE = 34; // how far a branch that skips steps curves out right of them
const LOOP_BULGE = 64; // the "next round" loop, outside every branch

/**
 * One column, narrow enough to read on a phone: each phase a lane, top to
 * bottom in order, named on its left; its steps stacked in the column (each
 * box as tall as its label needs), a decision as a diamond. Arrows join the
 * steps in order straight down the column, across phases too; after a
 * decision the arrow on is "no" (or "yes", see `readFlowchart`), and the
 * other branch curves round the right of the column to the step it names,
 * clear of every step. The last step loops back to the first step of
 * the repeated phase ("next round"), further out on the right, and what ends
 * the process is an oval below. Names are matched ignoring case; what doesn't
 * fit the schema becomes a warning, never a crash (see `branches`).
 */
export function layoutFlowchart(sketch: FlowchartSketch): Drawing {
  const d = emptyDrawing();
  const { loopTo, branch, warnings } = branches(sketch);
  d.warnings.push(...warnings);
  const top = titleHeight(sketch.title, LANE_W);
  const base = { fill: "solid", dash: "draw", size: "s", verticalAlign: "middle" } as const;

  const boxes: Box[] = [];
  let y = top;
  let n = 0;
  sketch.phases.forEach((phase, i) => {
    const color = PHASE_COLORS[i % PHASE_COLORS.length];
    const laneY = y;
    let stepY = laneY + PAD + 4;
    const placed = phase.steps.map((step) => {
      const index = n++;
      const branching = branch.has(index);
      const box: Box = branching
        ? {
            ...base,
            id: `step-${index}`,
            role: "step",
            shape: "diamond",
            x: STEP_X,
            y: stepY,
            w: W,
            h: Math.max(110, Math.ceil(heightFor(step.label, W * 0.6, 0) * 1.7)),
            label: step.label,
            color,
            fill: "semi",
          }
        : { ...base, id: `step-${index}`, role: "step", shape: "rectangle", x: STEP_X, y: stepY, w: W, h: heightFor(step.label, W, 56), label: step.label, color };
      stepY += box.h + (branching ? BRANCH_GAP : STEP_GAP);
      return box;
    });
    const last = placed.at(-1)!;
    const nameH = textHeight(phase.name, NAME_W, "s");
    const h = Math.max(last.y + last.h + PAD - laneY, nameH + 20);
    d.boxes.push({ ...base, id: `lane-${i}`, role: "lane", shape: "rectangle", x: 0, y: laneY, w: LANE_W, h, label: "", color, fill: "semi", dash: "dashed" });
    d.texts.push({ id: `lane-name-${i}`, role: "lane-name", x: PAD - 6, y: laneY + 10, w: NAME_W, text: phase.name, color, size: "s" });
    boxes.push(...placed);
    y = laneY + h + LANE_GAP;
  });
  d.boxes.push(...boxes);

  const arrow = (from: Box, to: Box, label: string, more: Partial<Arrow> = {}) =>
    d.arrows.push({ id: `arrow-${d.arrows.length}`, from: from.id, to: to.id, label, bend: 0, color: "black", dash: "draw", ...more });
  // Round the right of the column: a negative bend curves a downward arrow right, a positive one an upward arrow.
  const around = (from: Box, to: Box, bulge: number) => ({ side: "right" as const, bend: to.y > from.y ? -bulge : bulge });

  const last = boxes.length - 1;
  // Each step to the next, unless it is a decision going elsewhere both ways.
  boxes.slice(1).forEach((box, k) => {
    const to = branch.get(k);
    if (!to) arrow(boxes[k], box, "");
    else if (to.yes === k + 1 || to.no === k + 1) arrow(boxes[k], box, to.yes === k + 1 ? "yes" : "no");
  });
  // A branch that skips steps (or goes back) curves round them; "no" from the last step is the loop or the end.
  for (const [from, to] of branch) {
    if (to.yes !== from + 1) arrow(boxes[from], boxes[to.yes], "yes", around(boxes[from], boxes[to.yes], BRANCH_BULGE));
    if (typeof to.no === "number" && to.no !== from + 1 && from !== last) arrow(boxes[from], boxes[to.no], "no", around(boxes[from], boxes[to.no], BRANCH_BULGE));
  }
  if (loopTo !== null) {
    const label = branch.has(last) ? "no: next round" : "next round";
    arrow(boxes[last], boxes[loopTo], label, { ...around(boxes[last], boxes[loopTo], LOOP_BULGE), color: "grey", dash: "dashed" });
  }
  if (sketch.endsWhen) {
    const label = `Ends: ${sketch.endsWhen}`;
    const end: Box = { ...base, id: "end", role: "end", shape: "oval", x: STEP_X, y: y - LANE_GAP + END_GAP, w: W, h: heightFor(label, W - 30, 60), label, color: "black", fill: "none" };
    d.boxes.push(end);
    arrow(boxes[last], end, branch.has(last) && loopTo === null ? "no" : "", { color: "grey", dash: "dotted" });
  }
  if (sketch.title) d.texts.push({ id: "title", role: "title", x: 0, y: 0, w: LANE_W, text: sketch.title, color: "black", size: "l" });
  return d;
}
