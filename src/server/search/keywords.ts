import "server-only";

/**
 * Keyword search: plain Okapi BM25 over one search's Rules, as the prototype
 * ran it. Lowercased `[a-z0-9]+` words, a short stop-word list, and plurals
 * folded ("boats" → "boat"; not "-ss" words, not words of 3 letters or fewer).
 */

const STOP_WORDS = new Set(
  "the a an of to and or in on is are be it you your i my can do does if for with at as this that what how when we our they their from by not".split(
    " ",
  ),
);

export function keywords(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => !STOP_WORDS.has(w)).map(stem);
}

function stem(word: string): string {
  return word.length > 3 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word;
}

/** A BM25 score for each document (higher is better; 0 shares no word with the Question). */
export function bm25(documents: string[][], question: string[], { k1, b }: { k1: number; b: number }): number[] {
  const n = documents.length;
  if (n === 0) return [];
  const average = documents.reduce((sum, d) => sum + d.length, 0) / n || 1;
  const df = new Map<string, number>();
  for (const d of documents) for (const term of new Set(d)) df.set(term, (df.get(term) ?? 0) + 1);
  return documents.map((d) => {
    let score = 0;
    for (const term of question) {
      const f = d.filter((t) => t === term).length;
      if (f === 0) continue;
      const idf = Math.log(1 + (n - df.get(term)! + 0.5) / (df.get(term)! + 0.5));
      score += (idf * f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.length) / average));
    }
    return score;
  });
}
