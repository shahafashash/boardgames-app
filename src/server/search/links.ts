// Which Rules come along with which: one that refers to a Rule, and a chapter a Question names.
import { sought, stem, words } from "../../shared/words.ts";

export type Linkable = { id: number; number: string | null; path: { title: string }[]; text: string };

/** "4.2.1", "M.3.2" or "9.2" inside a Rule's words. */
const REFERENCE = /(?<![\w.])(?:\d{1,3}|[A-Z])(?:\.\d{1,3}){1,2}(?![\w]|\.\d)/g;

/** For each Rule of one book, those that refer to it by its number. */
export function referrers(rules: Linkable[]) {
  const byNumber = new Map(rules.flatMap((rule) => (rule.number ? [[rule.number, rule.id] as const] : [])));
  const found = new Map<number, number[]>();
  for (const rule of rules) {
    for (const [number] of rule.text.matchAll(REFERENCE)) {
      const to = byNumber.get(number);
      if (to !== undefined && to !== rule.id) found.set(to, [...(found.get(to) ?? []), rule.id]);
    }
  }
  return found;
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
