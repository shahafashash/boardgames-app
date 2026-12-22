// The model's guards: nothing it writes reaches a phone before passing here. A citation outside the
// Rules it was given is dropped, a quote has to be in one of them, and only an answer the Rulebook
// settles keeps a Verdict. Held to a higher mutation score than the rest (scripts/guard-score.mjs).
import { COVERAGES, SKETCH_KINDS, type Answer, type Coverage } from "../../shared/chats.ts";

import { cases, formOf, PLAIN } from "./forms.ts";
import { cited, clean, type Supplied } from "./support.ts";
import type { Shown } from "../sketches/kinds.ts";

export { clean, type Supplied };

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

/** A question back is one short thing: longer than this isn't. */
const ASK_BACK_MAX = 140;

/** The model's one question, or "" when it wrote something longer than that. */
function oneQuestion(text: string) {
  const first = /^[^?]*\?/.exec(text)?.[0] ?? text;
  return first.length <= ASK_BACK_MAX ? first.trim() : "";
}

/** A Verdict of "Depends" is the one that shows a box per case. */
const DEPENDS = /^depends\b/i;

/** What the phone asking knows that the model can't be trusted with. */
export type Context = {
  /** The Question answers a question back: there is no asking back twice. */
  replying?: boolean;
  /** An Expansion is in play, so the base game has something to disagree with. */
  expansions?: boolean;
  /** The Question asks to be shown something, or what a word means; null or absent for any other. */
  shows?: Shown | null;
};

/** How the prompt tells the model to begin a decline. */
export const DECLINE = "The Rulebook doesn't cover this.";
/** The same words as the model may write them: either apostrophe, any case, no matter how it goes on. */
const DECLINES = new RegExp(`^${DECLINE.slice(0, -1).replace("'", "['’]")}`, "i");

/** What heads a settled answer the model gave no words to head. */
const NO_HEADLINE = "See the Rule";

/** What a Verdict reads like when it only says what is drawn, not what is ruled. */
const NAMES_A_PICTURE = /^(an? |the )?(flow ?chart|diagram|chart|sketch|picture|drawing|comparison|table|grid|scene)( (of|for|showing) [^.]+)?\.?$/i;

/**
 * The answer a phone may see, from what the model wrote. Null when it isn't the shape asked for, or
 * says nothing at all.
 */
export function checkAnswer(written: string, rules: Supplied[], { replying = false, expansions = false, shows = null }: Context = {}): Answer | null {
  let said: Record<string, unknown>;
  try {
    // `null` or a bare number has none of the fields, like an empty object.
    said = Object(JSON.parse(written)) as Record<string, unknown>;
  } catch {
    return null;
  }

  const text = clean(said.answer);
  const suggestion = clean(said.suggestion);
  // What the model says the Rulebook covers; a missing or unknown word says nothing.
  const says: Coverage | undefined = COVERAGES.find((one) => one === said.coverage);
  // Declining with a suggestion is an answer of its own: nothing hangs on a reply. Nor does a
  // Question the Rulebook is known to be silent on, or only partly answers.
  const declined = (said.answerable === false && !!suggestion) || (says !== undefined && says !== "full");
  const askBack = declined || replying ? "" : oneQuestion(clean(said.ask_back));
  if (!text && !askBack) return null;

  const quote = findQuote(typeof said.quote === "string" ? said.quote : "", rules);
  const form = formOf(said, rules, expansions);
  const sidesRules = [form.sides?.base.rule, form.sides?.expansion.rule].filter((id) => id !== null && id !== undefined);
  // A Rule quoted is a Rule relied on, and so is one an Expansion is set beside.
  const cites = withTheirs([...cited(said.cited, rules), ...(quote ? [quote.rule] : []), ...sidesRules], rules);
  // What only has to be shown needs no ruling, so it stands though the model saw none to give,
  // unless the model also says the Rulebook falls short.
  const shown = shows !== null && !suggestion && !DECLINES.test(text);
  // Settled means the model can show a Rule for it, and says it answers or there is nothing to rule on.
  const settled = (said.answerable === true || shown) && (says === undefined || says === "full") && cites.length > 0;
  const spoken = clean(said.verdict);
  // A "Verdict" that only names the picture ("Flowchart") rules on nothing: it is what is shown.
  const naming = NAMES_A_PICTURE.test(spoken);
  // Where nothing is ruled, no Verdict.
  const verdict = naming || said.answerable !== true ? "" : spoken;
  // Something asked to be shown is headed by its name when nothing else heads it.
  const caption = clean(said.caption) || (naming ? spoken : "") || (verdict || !shows ? "" : (shows.name ?? NO_HEADLINE));
  const kind = askBack ? "ask-back" : !settled ? "not-covered" : verdict || !caption ? "verdict" : "caption";

  // Only where nothing is ruled is the Rulebook partly, or not at all, the answer.
  const coverage: Coverage = kind !== "not-covered" ? "full" : says === "part" ? "part" : says === "gap" || !suggestion ? "gap" : "outside";

  const visual = (typeof said.visual === "object" && said.visual !== null ? said.visual : {}) as Record<string, unknown>;
  const laid = kind === "verdict" || kind === "caption" ? form : PLAIN;
  return {
    kind,
    // A settled answer always leads with something.
    verdict: kind === "verdict" ? verdict || NO_HEADLINE : "",
    caption: kind === "caption" ? caption : "",
    // Quoting a Rule under "not in the Rulebook" would read as a ruling.
    quote: settled ? quote : null,
    text: text || askBack,
    ...laid,
    cases: kind === "verdict" && DEPENDS.test(verdict) ? cases(said.cases) : [],
    coverage,
    cites: cites.length || kind !== "not-covered" ? cites : rules.slice(0, CLOSEST).map((rule) => rule.id),
    // Only where the Rulebook is silent on the Question, but not on the table's rules: a gap has
    // nothing to suggest but agreeing.
    suggestion: kind === "not-covered" && coverage !== "gap" ? suggestion : "",
    askBack,
    sketch: { kind: oneOf(SKETCH_KINDS, visual.kind), brief: clean(visual.brief) },
  };
}
