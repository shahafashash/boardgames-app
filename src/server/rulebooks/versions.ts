// What stays the same Rule when a Game's documents change, and which Rules read differently after.
import type { Heading, RuleLinks } from "../../shared/rules.ts";

type Version = { number: string | null; title: string; path: Heading[]; text: string; subs: { mark: string; text: string }[] };

const words = (rule: Version) => JSON.stringify([rule.title, rule.text, rule.subs]);
/** How a Rule is named: its number, or else its headings and title. */
const name = (rule: Version) => rule.number ?? JSON.stringify([...rule.path.map((heading) => heading.title), rule.title]);

/**
 * The old Rule each new one is, so that it keeps its id: first one with the same name and words, then
 * the same words moved elsewhere, then the same name with new words.
 */
export function same(old: (Version & { id: number })[], next: Version[]): (number | null)[] {
  const ids: (number | null)[] = next.map(() => null);
  const left = new Set(old);
  for (const key of [(rule: Version) => `${name(rule)} ${words(rule)}`, words, name]) {
    const waiting = new Map<string, (Version & { id: number })[]>();
    for (const rule of left) waiting.set(key(rule), [...(waiting.get(key(rule)) ?? []), rule]);
    next.forEach((rule, i) => {
      const match = ids[i] === null ? waiting.get(key(rule))?.shift() : undefined;
      if (!match) return;
      ids[i] = match.id;
      left.delete(match);
    });
  }
  return ids;
}

/** Everything a Rule says as it stands: its own words, and whatever corrects them. */
export const stands = (rule: Version, links: RuleLinks) => JSON.stringify([rule.number, words(rule), links.correctedBy.map((note) => [note.title, note.text])]);
