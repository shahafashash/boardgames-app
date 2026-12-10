import "server-only";
import { VISUAL_KINDS, type VisualKind } from "./prompt";

/**
 * Checking the model's answer against the Rules it was given (pure). The model
 * is schema-forced, but the app still trusts nothing it says about the Rules:
 * citations outside the supplied Rules are dropped, and whether the quote
 * really occurs in them is recorded.
 */

export const DECLINE_OPENING = "The rulebook doesn't cover this.";

/** How many of the best-matching supplied Rules a decline points to when the model cited none. */
export const CLOSEST_RULES = 3;

export type CheckedAnswer = {
  quote: string;
  answer: string;
  /** Indexes (from 0) into the supplied Rules, in the order the model cited them. */
  cited: number[];
  answerable: boolean;
  askBack: string;
  suggestion: string;
  /** Which Sketch would help (#34 draws it). */
  visual: { kind: VisualKind; brief: string };
  /** Whether the quote occurs word for word in the supplied Rules; null when there is no quote. */
  quoteFound: boolean | null;
  /** Numbers the model cited that name no supplied Rule (rejected). */
  rejectedCitations: unknown[];
};

/** `raw` is the model's parsed JSON; `supplied` the texts of the Rules it was given, best match first. */
export function checkAnswer(raw: unknown, supplied: string[]): CheckedAnswer {
  const a = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const quote = str(a.quote);
  const answerable = a.answerable === true;

  const cited: number[] = [];
  const rejectedCitations: unknown[] = [];
  for (const n of Array.isArray(a.cited) ? a.cited : []) {
    if (Number.isInteger(n) && (n as number) >= 1 && (n as number) <= supplied.length) {
      if (!cited.includes((n as number) - 1)) cited.push((n as number) - 1);
    } else rejectedCitations.push(n);
  }

  let answer = str(a.answer);
  if (!answerable) {
    // A decline always says so first, and points to the closest Rules.
    if (!wordsOf(answer).startsWith(wordsOf(DECLINE_OPENING))) answer = `${DECLINE_OPENING} ${answer}`.trim();
    if (cited.length === 0) cited.push(...supplied.slice(0, CLOSEST_RULES).map((_, i) => i));
  }

  const visual = (a.visual && typeof a.visual === "object" ? a.visual : {}) as Record<string, unknown>;
  const kind = VISUAL_KINDS.includes(visual.kind as VisualKind) ? (visual.kind as VisualKind) : "none";

  return {
    quote,
    answer,
    cited,
    answerable,
    askBack: str(a.ask_back),
    suggestion: str(a.suggestion),
    visual: { kind, brief: kind === "none" ? "" : str(visual.brief) },
    quoteFound: quote ? quoteOccurs(quote, supplied) : null,
    rejectedCitations,
  };
}

/**
 * Whether a quote occurs in the texts word for word, ignoring case, spacing
 * and punctuation. A quote may join sentences from different Rules, or skip
 * words with "…": each sentence or piece must occur in one of the texts.
 */
export function quoteOccurs(quote: string, texts: string[]): boolean {
  const haystacks = texts.map((t) => ` ${wordsOf(t)} `);
  const pieces = quote
    .split(/\.\.\.|…|(?<=[.!?;:])\s+/)
    .map(wordsOf)
    .filter((p) => p.length > 0);
  return pieces.length > 0 && pieces.every((p) => haystacks.some((h) => h.includes(` ${p} `)));
}

/** Lower-case words separated by single spaces ("Don’t move—yet!" → "don t move yet"). */
function wordsOf(text: string): string {
  return (text.normalize("NFKC").toLowerCase().replace(/\u00AD/g, "").match(/[\p{L}\p{N}]+/gu) ?? []).join(" ");
}
