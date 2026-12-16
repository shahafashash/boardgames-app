// Keyword search over passages: BM25, with plurals alike. A Member's search and the model's (#105) share it.
import { matches, stem, words, type Sought } from "../../shared/words.ts";

/** BM25's usual settings, as the prototype's pipeline ran it. */
const K1 = 1.2;
const B = 0.75;

export type Ranked = {
  /** The passage's place in the list given. */
  at: number;
  /** How many of the words looked for it has. */
  has: number;
  score: number;
};

/** The passages with any of the words, each scored; in the order given. */
export function rank(passages: string[], wanted: Sought[]): Ranked[] {
  const all = passages.map((passage) => words(passage));
  const stems = all.map((list) => list.map(stem));
  const usual = stems.reduce((sum, list) => sum + list.length, 0) / (passages.length || 1);
  // How often each word looked for is in each passage.
  const counts = wanted.map((one) => all.map((list, i) => list.filter((word, j) => stems[i]![j] === one.stem || matches(word, one)).length));
  const rarity = counts.map((count) => {
    const withIt = count.filter(Boolean).length;
    return Math.log(1 + (passages.length - withIt + 0.5) / (withIt + 0.5));
  });

  return passages.flatMap((_, at) => {
    let has = 0;
    let score = 0;
    wanted.forEach((__, w) => {
      const count = counts[w]![at]!;
      if (!count) return;
      has += 1;
      score += (rarity[w]! * count * (K1 + 1)) / (count + K1 * (1 - B + (B * all[at]!.length) / usual));
    });
    return has ? [{ at, has, score }] : [];
  });
}
