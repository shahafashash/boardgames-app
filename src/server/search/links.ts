// Which Rules come along with which: one that refers to a Rule, and a chapter a Question names.
import type { RuleLinks } from "../../shared/rules.ts";
import { sought, stem, words } from "../../shared/words.ts";

export type Linkable = { id: number; path: { title: string }[] };

/** For each Rule, those that come along with it: notes that correct it, Rules that change it or refer to it. */
export function alongWith(links: Map<number, RuleLinks>) {
  const along = new Map<number, number[]>();
  const add = (to: number, id: number) => along.set(to, [...(along.get(to) ?? []), id]);
  for (const [id, { refs, correctedBy, changedBy }] of links) {
    for (const ref of refs) add(ref.rule, id);
    for (const one of [...correctedBy, ...changedBy]) add(id, one.id);
  }
  return along;
}

/** Words of a chapter's name that don't single it out. */
const GENERIC = new Set(["rule", "game", "setup", "play", "playing", "turn", "phase", "action", "part", "appendix"].map(stem));

/**
 * The Rules of each chapter the Question names, as a faction or character is named: by a word of the
 * chapter's title that no other chapter of the book has.
 */
export function namedChapters(rules: Linkable[], question: string) {
  const asked = new Set(sought(`${question} `).map((one) => one.stem));
  const chapters = [...new Set(rules.flatMap((rule) => rule.path[0]?.title ?? []))];
  const stems = chapters.map((title) => new Set(words(title).map(stem)));
  const inHowMany = (word: string) => stems.filter((set) => set.has(word)).length;
  const named = chapters.filter((_, i) => [...stems[i]!].some((word) => word.length > 2 && !GENERIC.has(word) && asked.has(word) && inHowMany(word) === 1));
  return named.map((title) => rules.filter((rule) => rule.path[0]?.title === title).map((rule) => rule.id));
}
