// The model's guards: nothing it writes reaches a phone before passing here. A citation outside the
// Rules it was given is dropped, a quote has to be in one of them, and only an answer the Rulebook
// settles keeps a Verdict. Held to a higher mutation score than the rest (scripts/guard-score.mjs).
import { BODIES, SKETCH_KINDS, type Answer } from "../../shared/chats.ts";

/**
 * A Rule as the model was given it, in the order it was numbered from 1, with the errata on it and
 * the general Rules it changes.
 */
export type Supplied = { id: number; text: string; correctedBy?: { id: number }[]; changes?: { id: number }[] };

/** Fewer words than this are in too many Rules to show that one of them was quoted. */
const QUOTE_MIN_WORDS = 3;

const WORD = /[\p{L}\p{N}]+/gu;
const words = (text: string) => [...text.matchAll(WORD)].map((match) => ({ word: match[0].toLowerCase(), from: match.index, to: match.index + match[0].length }));

/**
 * The quote as a supplied Rule has it: its words, all of them, in order and unbroken. Case,
 * punctuation and line breaks may differ, so what is shown is the Rule's own text.
 */
export function findQuote(quote: string, rules: Supplied[]): Answer["quote"] {
  const wanted = words(quote).map((one) => one.word);
  if (wanted.length < QUOTE_MIN_WORDS) return null;
  for (const rule of rules) {
    const has = words(rule.text);
    for (let at = 0; at + wanted.length <= has.length; at++) {
      if (!wanted.every((word, i) => has[at + i]!.word === word)) continue;
      const end = has[at + wanted.length - 1]!.to;
      // Its closing stop or bracket belongs to it.
      const tail = /^[.!?)\]"”’]*/.exec(rule.text.slice(end))![0];
      return { text: (rule.text.slice(has[at]!.from, end) + tail).replace(/\s+/g, " "), rule: rule.id };
    }
  }
  return null;
}

/** "[2]" or "[1, 3]": the prompt's numbering, which means nothing on a phone. */
const MARKS = /\s*\[\s*\d+(?:\s*[,;–-]\s*\d+)*\s*\]/g;

/** The model's words without the numbers it was given the Rules under. */
export const clean = (text: unknown) => (typeof text === "string" ? text.replace(MARKS, "").trim() : "");

/** What the model cited, as ids: only numbers of Rules it was given, each once. */
function cited(numbers: unknown, rules: Supplied[]) {
  if (!Array.isArray(numbers)) return [];
  const ids = numbers.flatMap((n) => (Number.isInteger(n) && rules[(n as number) - 1] ? [rules[(n as number) - 1]!.id] : []));
  return [...new Set(ids)];
}

/**
 * Each cited Rule with what must be cited beside it: the general Rule it changes, and the errata
 * that wins over either. Only Rules the model was given.
 */
function withTheirs(ids: number[], rules: Supplied[]) {
  const given = new Map(rules.map((rule) => [rule.id, rule]));
  const all = new Set<number>();
  const add = (id: number) => {
    const rule = given.get(id);
    if (!rule || all.has(id)) return;
    all.add(id);
    for (const other of [...(rule.changes ?? []), ...(rule.correctedBy ?? [])]) add(other.id);
  };
  ids.forEach(add);
  return [...all];
}

const oneOf = <T extends string>(allowed: readonly T[], value: unknown) => allowed.find((one) => one === value) ?? allowed[0]!;

/** How many of the closest Rules are shown when the answer cites none. */
const CLOSEST = 3;

/**
 * The answer a phone may see, from what the model wrote. Null when it isn't the shape asked for, or
 * says nothing at all.
 */
export function checkAnswer(written: string, rules: Supplied[]): Answer | null {
  let said: Record<string, unknown>;
  try {
    // `null` or a bare number has none of the fields, like an empty object.
    said = Object(JSON.parse(written)) as Record<string, unknown>;
  } catch {
    return null;
  }

  const text = clean(said.answer);
  const suggestion = clean(said.suggestion);
  // Declining with a suggestion is an answer of its own: nothing hangs on a reply.
  const askBack = said.answerable === false && suggestion ? "" : clean(said.ask_back);
  if (!text && !askBack) return null;

  const quote = findQuote(typeof said.quote === "string" ? said.quote : "", rules);
  // A Rule quoted is a Rule relied on.
  const cites = withTheirs([...cited(said.cited, rules), ...(quote ? [quote.rule] : [])], rules);
  // Settled means the model says so and can show a Rule for it.
  const settled = said.answerable === true && cites.length > 0;
  const caption = clean(said.caption);
  const verdict = clean(said.verdict);
  const kind = askBack ? "ask-back" : !settled ? "not-covered" : verdict || !caption ? "verdict" : "caption";

  const visual = (typeof said.visual === "object" && said.visual !== null ? said.visual : {}) as Record<string, unknown>;
  return {
    kind,
    // A settled answer always leads with something.
    verdict: kind === "verdict" ? verdict || "See the Rule" : "",
    caption: kind === "caption" ? caption : "",
    // Quoting a Rule under "not in the Rulebook" would read as a ruling.
    quote: settled ? quote : null,
    text: text || askBack,
    body: oneOf(BODIES, said.body),
    cites: cites.length || kind !== "not-covered" ? cites : rules.slice(0, CLOSEST).map((rule) => rule.id),
    suggestion: settled ? "" : suggestion,
    askBack,
    sketch: { kind: oneOf(SKETCH_KINDS, visual.kind), brief: clean(visual.brief) },
  };
}
