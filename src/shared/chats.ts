// Questions, their answers and the Chats they are kept in, as the laptop sends them to phones.
import type { Area } from "./rules.ts";
import type { Sketch } from "./sketches.ts";

/** A Rule a Question's search found, as it was then: a citation stays readable if the Rulebook changes. */
export type FoundRule = {
  id: number;
  number: string | null;
  title: string;
  book: { id: number; name: string };
  page: number;
  /** Where on that page it is printed. */
  areas: Area[];
  /** The errata notes that correct it: they win over its words. */
  correctedBy: { id: number; book: string; text: string }[];
};

/** The one headline every answer has. Only the Rulebook earns a Verdict. */
export type AnswerKind = "verdict" | "caption" | "not-covered" | "ask-back";

export const BODIES = ["text", "steps", "sum", "table", "base_vs_expansion"] as const;
export type Body = (typeof BODIES)[number];

export const SKETCH_KINDS = ["none", "flowchart", "scene", "anatomy", "grid"] as const;
export type SketchKind = (typeof SKETCH_KINDS)[number];

/** One line of a worked sum; `value` is "" for a line that only says what comes next. */
export type SumLine = { line: string; value: string };
export type Table = { cols: string[]; rows: string[][] };
/** What the base game says beside what the Expansion says; `rule` is the Rule it cites, if one was supplied. */
export type Sides = { base: { text: string; rule: number | null }; expansion: { text: string; rule: number | null } };
/** One box of a "Depends" answer. */
export type Case = { when: string; then: string };

/**
 * How much of a Question the Rulebook answers. "full": all of it. "part": some of it. "gap": it is
 * silent, so the table agrees. "outside": the Question isn't about the rules at all.
 */
export const COVERAGES = ["full", "part", "gap", "outside"] as const;
export type Coverage = (typeof COVERAGES)[number];

/** An answer as the model's guards let it through. */
export type Answer = {
  kind: AnswerKind;
  /** "" unless the kind is "verdict". */
  verdict: string;
  /** "" unless the kind is "caption". */
  caption: string;
  /** The deciding words, exactly as a Rule it cites has them. */
  quote: { text: string; rule: number } | null;
  text: string;
  body: Body;
  /** The body's form; every one but the chosen is empty. */
  steps: string[];
  sum: SumLine[];
  table: Table | null;
  sides: Sides | null;
  /** One box per case, only for a Verdict of "Depends". */
  cases: Case[];
  /** "full" for every kind but "not-covered". */
  coverage: Coverage;
  /** Ids of the found Rules it rests on; where nothing is ruled on, the closest ones. */
  cites: number[];
  /** "Not from the Rulebook": never cites, and only where the Rulebook doesn't answer. */
  suggestion: string;
  /** One short question back, or "". */
  askBack: string;
  /** The picture that would help, for its Sketch (#111). */
  sketch: { kind: SketchKind; brief: string };
};

/**
 * "queued": waiting for the model. "searching": finding its Rules. "waking": the Rules are found and the
 * model, only just started, has yet to write. "writing": the Rules are found and
 * the answer is on its way. "stopped": it broke off partway. "failed": none came at all.
 */
export type QuestionState = "queued" | "searching" | "waking" | "writing" | "answered" | "stopped" | "failed";

/** What of an answer can be shown while it is written: its words, and a quote already checked. */
export type Unfinished = { quote: Answer["quote"]; text: string };

export type Question = {
  id: number;
  by: { id: number; name: string };
  askedAt: string;
  text: string;
  /** The Expansions in play when it was asked. */
  expansions: { id: number; name: string }[];
  state: QuestionState;
  found: FoundRule[];
  answer: Answer | null;
  /** While writing, and kept when it stopped. */
  partial: Unfinished | null;
  /** How long the answer took, once it ended. */
  seconds: number | null;
  /** While it waits for the model: how many Questions and other work come first, and whose Question is next ahead. */
  ahead: { count: number; by: string | null } | null;
  /** The earlier Question whose answer this one follows up on, if the Member kept that link. */
  follows: number | null;
  /** The picture drawn under the answer, or being drawn; null when it has none. */
  sketch: Sketch | null;
  /** Whether the answer was written with what it follows: then it means little without it. */
  followed: boolean;
  /** Who flagged the answer as wrong, while it is flagged. */
  flagged: { by: string } | null;
  /** A Rule the answer cites has changed or been removed since. */
  outdated: boolean;
};

/** An earlier answer to what is being typed. */
export type AskedBefore = {
  chatId: number;
  questionId: number;
  by: string;
  askedAt: string;
  question: string;
  kind: AnswerKind;
  headline: string;
  sketch: SketchKind;
  text: string;
  /** The first Rule it cites. */
  cite: { number: string | null; page: number } | null;
  /** So close that it reads as the same Question. */
  same: boolean;
  /** It was a follow-up itself. */
  followed: boolean;
};

/** The fewest letters that are looked for among earlier Questions. */
export const ASKED_FROM = 8;

/** How many linked exchanges the model is given of a follow-up. */
export const FOLLOW_EXCHANGES = 3;

/** The live topic "chat:<id>"; null when there is no such Chat. */
export type Chat = { id: number; gameId: number; startedAt: string; tonight: boolean; questions: Question[] };

export type ChatSummary = {
  id: number;
  gameId: number;
  lastAt: string;
  /** From this Game Night, so "Ask" carries on with it. */
  tonight: boolean;
  questions: number;
  /** The latest Question and, once it is answered, its headline. */
  last: { by: string; text: string; kind: AnswerKind | null; headline: string; sketch: SketchKind; flagged: boolean; outdated: boolean };
  /** Every Question's words and every headline, for searching. */
  about: string[];
};

/** A Rule cited by answers this Game Night, the most cited first. */
export type CitedTonight = { rule: { id: number; number: string | null; title: string }; times: number; question: string };

export const QUESTION_MAX = 300;

export type ChatProblem = { problem: "game-gone" | "chat-gone" | "no-rulebook" | "too-long" | "question-gone" | "not-yours" };

const NOT_COVERED = "Not in the Rulebook";

/** The words an answer leads with. */
export const headline = ({ kind, verdict, caption }: Pick<Answer, "kind" | "verdict" | "caption">) =>
  kind === "verdict" ? verdict : kind === "caption" ? caption : kind === "ask-back" ? "A question back" : NOT_COVERED;
