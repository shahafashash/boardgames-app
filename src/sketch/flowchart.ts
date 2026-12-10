/**
 * The flowchart kind of Sketch (pure; used by the server for the second model
 * call and by phones to lay it out): phases in order, each with its steps, a
 * phase the process returns to ("next round"), and what ends it.
 */

import { emptyDrawing, heightFor, textHeight, type Arrow, type Box, type Color, type Drawing } from "./drawing";

export type FlowchartStep = { label: string; decision: boolean; ifYesGoTo: string };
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
    title: { type: "string" },
    phases: {
      type: "array",
      items: {
        type: "object",
        required: ["name", "steps"],
        properties: {
          name: { type: "string" },
          steps: {
            type: "array",
            items: {
              type: "object",
              required: ["label"],
              properties: {
                label: { type: "string" },
                decision: { type: "boolean", description: "true if this step is a yes/no question" },
                if_yes_go_to: { type: "string", description: "for a decision: label of the step to go to on yes (else continue)" },
              },
            },
          },
        },
      },
    },
    repeats: { type: "string", description: 'name of the phase the process returns to after the last step, or "" if it does not repeat' },
    ends_when: { type: "string", description: 'short condition that ends the whole process, or ""' },
  },
};

/** What the model is told about drawing a flowchart. */
export const flowchartGuide = `Draw a flowchart as phases in order, each with its steps in order (1-5 steps each, labels under 6 words, the Rules' own wording).
Each step says what is done, taken from the Rules (e.g. "Draw one card"); never a placeholder like "Perform actions" or "At start of Birdsong". Don't repeat the phase name as a step.
Use "decision" only for a real yes/no question in the Rules.
"repeats": the phase the process starts again from, e.g. the first phase when turns or rounds follow one another; "" only if it happens once. "ends_when": what ends it, if the Rules say, else "".`;

const str = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** The model's fill, tidied (blank steps and empty phases dropped); null when there is nothing to draw. */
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
  return { title: str(a.title), phases, repeats: str(a.repeats), endsWhen: str(a.ends_when) };
}

const PHASE_COLORS: Color[] = ["blue", "red", "green", "violet", "orange", "light-blue"];
const W = 190; // step width
const STEP_GAP = 34;
const LANE_PAD = 18;
const LANE_GAP = 56;
const NAME_H = 40; // room for the phase name at the top of its lane (more if it wraps)
const TITLE_H = 60;
const LOOP_H = 50;

/**
 * The bend of the "next round" arrow from `from` back to `to`, so that its arc
 * peaks at height `peak` (above the lanes) or, within one lane, swings out to
 * the right of it. tldraw offsets the arc's middle from the middle of the line
 * between the two centres by `bend` along (-dy, dx) / length.
 */
function loopBend(from: Box, to: Box, peak: number): number {
  const a = { x: from.x + from.w / 2, y: from.y + from.h / 2 };
  const b = { x: to.x + to.w / 2, y: to.y + to.h / 2 };
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const length = Math.hypot(dx, dy) || 1;
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  if (Math.abs(dx) < W) return Math.round((W / 2 + LANE_PAD + 20) / (-dy / length || 1)); // out to the right
  return Math.round((peak - mid.y) / (dx / length));
}

/**
 * Swimlanes: one column per phase, left to right; its steps stacked top to
 * bottom (each box as tall as its label needs), a decision as a diamond.
 * Arrows join the steps in order, across phases too; after a decision the
 * arrow on is "no", and a curved "yes" goes to the step it names. The last
 * step loops back to the first step of the repeated phase ("next round"), and
 * what ends the process is an oval below. Names are matched ignoring case;
 * a name that matches nothing becomes a warning, never a crash.
 */
export function layoutFlowchart(sketch: FlowchartSketch): Drawing {
  const d = emptyDrawing();
  const stepCount = sketch.phases.reduce((n, p) => n + p.steps.length, 0);
  const loops = sketch.repeats !== "" && stepCount > 1;
  // Under the title, a band for the "next round" loop to arc through.
  const top = (sketch.title ? TITLE_H : 0) + (loops ? LOOP_H : 0);
  const nameW = W + 2 * LANE_PAD - 16;
  const nameH = Math.max(NAME_H, ...sketch.phases.map((p) => textHeight(p.name, nameW, "m") + 12));
  const firstStep = top + nameH + LANE_PAD;
  const laneX = (i: number) => i * (W + 2 * LANE_PAD + LANE_GAP);
  const base = { fill: "solid", dash: "draw", size: "s", verticalAlign: "middle" } as const;

  const steps: { box: Box; step: FlowchartStep; phase: number }[] = [];
  let bottom = firstStep;
  sketch.phases.forEach((phase, i) => {
    const color = PHASE_COLORS[i % PHASE_COLORS.length];
    const x = laneX(i) + LANE_PAD;
    let y = firstStep;
    phase.steps.forEach((step, j) => {
      const box: Box = step.decision
        ? {
            ...base,
            id: `step-${i}-${j}`,
            role: "step",
            shape: "diamond",
            x: x - 10,
            y,
            w: W + 20,
            h: Math.max(110, Math.ceil(heightFor(step.label, W * 0.6, 0) * 1.7)),
            label: step.label,
            color,
            fill: "semi",
          }
        : { ...base, id: `step-${i}-${j}`, role: "step", shape: "rectangle", x, y, w: W, h: heightFor(step.label, W, 56), label: step.label, color };
      steps.push({ box, step, phase: i });
      y += box.h + STEP_GAP;
    });
    bottom = Math.max(bottom, y - STEP_GAP);
  });

  // Lanes behind the steps, all as deep as the longest phase.
  sketch.phases.forEach((phase, i) => {
    const color = PHASE_COLORS[i % PHASE_COLORS.length];
    d.boxes.push({
      ...base,
      id: `lane-${i}`,
      role: "lane",
      shape: "rectangle",
      x: laneX(i),
      y: top,
      w: W + 2 * LANE_PAD,
      h: bottom + LANE_PAD - top,
      label: "",
      color,
      fill: "semi",
      dash: "dashed",
    });
    d.texts.push({ id: `lane-name-${i}`, role: "lane-name", x: laneX(i) + 8, y: top + 6, w: nameW, text: phase.name, color, size: "m" });
  });
  d.boxes.push(...steps.map((s) => s.box));

  const arrow = (from: Box, to: Box, label: string, more: Partial<Arrow> = {}) =>
    d.arrows.push({ id: `arrow-${d.arrows.length}`, from: from.id, to: to.id, label, bend: 0, color: "black", dash: "draw", ...more });
  steps.slice(1).forEach((s, k) => arrow(steps[k].box, s.box, steps[k].step.decision ? "no" : ""));
  for (const { box, step } of steps) {
    if (!step.decision || !step.ifYesGoTo) continue;
    const target = steps.find((s) => s.step.label.toLowerCase() === step.ifYesGoTo.toLowerCase());
    if (target) arrow(box, target.box, "yes", { bend: 60 });
    else d.warnings.push(`The decision "${step.label}" goes to "${step.ifYesGoTo}", which is not a step`);
  }

  const last = steps.at(-1);
  if (sketch.repeats && last) {
    let phase = sketch.phases.findIndex((p) => p.name.toLowerCase() === sketch.repeats.toLowerCase());
    if (phase < 0) {
      d.warnings.push(`It repeats "${sketch.repeats}", which is not a phase: looped to the first phase`);
      phase = 0;
    }
    const first = steps.find((s) => s.phase === phase);
    if (first && first !== last) arrow(last.box, first.box, "next round", { bend: loopBend(last.box, first.box, top - LOOP_H / 2), color: "grey", dash: "dashed" });
  }
  if (sketch.endsWhen && last) {
    const label = `Ends: ${sketch.endsWhen}`;
    const end: Box = {
      ...base,
      id: "end",
      role: "end",
      shape: "oval",
      x: laneX(last.phase) + LANE_PAD,
      y: bottom + LANE_PAD + 30,
      w: W,
      h: heightFor(label, W - 30, 60),
      label,
      color: "black",
      fill: "none",
    };
    d.boxes.push(end);
    arrow(last.box, end, "", { color: "grey", dash: "dotted" });
  }
  if (sketch.title) {
    d.texts.push({ id: "title", role: "title", x: 0, y: 0, w: laneX(sketch.phases.length) - LANE_GAP, text: sketch.title, color: "black", size: "l" });
  }
  return d;
}
