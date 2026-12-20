// A Tutorial as phones see it: what the model wrote from the Rulebook, after the app's checks.
import type { Flowchart } from "./sketches.ts";

export const LESSON_KINDS = ["overview", "setup", "turn", "concept", "end"] as const;
export type LessonKind = (typeof LESSON_KINDS)[number];

/** `cites` are Rule ids. A step with none is not from a Rule, and isn't shown as one. */
export type LessonStep = { say: string; cites: number[] };

/** `answer` is the text of one of the choices. */
export type Check = { question: string; choices: string[]; answer: string; why: string; cites: number[] };

export type Lesson = {
  title: string;
  teaches: string;
  kind: LessonKind;
  /** The ids of the Rules it was written from. */
  rules: number[];
  steps: LessonStep[];
  tryIt: string;
  /** Null when the model's answer matched no choice. */
  check: Check | null;
  notCovered: string;
};

/** A box of the round Sketch, with the Rule it reads. */
export type RoundStep = { label: string; rule: number; page: number };

/** The first round: a phase for each turn lesson, in their order, which is also the order it loops in. */
export type Round = { title: string; phases: { name: string; steps: RoundStep[] }[]; endsWhen: string };

/** Each part being written, in the order it is written: the plan, each lesson, then the round. */
export type Tutorial = {
  state: "writing" | "ready" | "failed";
  stages: string[];
  /** How many stages are written. */
  done: number;
  /** False while it waits behind other work. */
  working: boolean;
  /** Only while writing. */
  secondsLeft: number | null;
  /** How long it took, once ready. */
  seconds: number | null;
  goal: string;
  /** Empty until ready. */
  lessons: Lesson[];
  round: Round | null;
};

export const PLAN_STAGE = "Planning the lessons";
export const ROUND_STAGE = "Drawing the round";

/** The round as a flowchart Sketch, to draw. */
export const roundChart = ({ title, phases, endsWhen }: Round): Flowchart => ({
  kind: "flowchart",
  title,
  phases: phases.map(({ name, steps }) => ({ name, steps: steps.map(({ label, page }) => ({ label, decision: false, goTo: "", note: `p.${page}` })) })),
  repeats: phases[0]?.name ?? "",
  endsWhen,
});
