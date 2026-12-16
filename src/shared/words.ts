// How words are matched when Rules are looked up: by the server to find them, and by phones to mark them.

/** A run of letters and digits; "can't" and "Vagabond's" are one word. */
const WORD = /[\p{L}\p{N}]+(?:['’]\p{L}+)*/gu;

/** Words that say nothing about which Rule is meant. */
const SMALL = new Set("a an and are as at be but by can do does for from has have how i if in is it its my of off on or our so that the their them then there they this to was we what when where which who will with you your".split(" "));

const IRREGULAR: Record<string, string> = { dice: "die" };

/** A word as it is compared: lower case, with a plural the same as its singular. */
export function stem(word: string) {
  let out = word.toLowerCase().replace(/['’]s$/, "").replace(/['’]/g, "");
  out = IRREGULAR[out] ?? out;
  if (out.length > 3 && out.endsWith("s") && !out.endsWith("ss")) out = out.slice(0, -1);
  // "allies" and "ally", "movies" and "movie"; "boxes" and "box", "phases" and "phase".
  out = out.replace(/ie$/, "y");
  return out.length > 3 ? out.replace(/e$/, "") : out;
}

export const words = (text: string): string[] => text.match(WORD) ?? [];

/** What is looked for. `start` is a last word still being typed, which longer words may begin with. */
export type Sought = { stem: string; start: string | null };

export function sought(query: string): Sought[] {
  const all = words(query);
  const typing = /[\p{L}\p{N}]$/u.test(query);
  const telling = all.filter((word, i) => !SMALL.has(word.toLowerCase()) || (typing && i === all.length - 1 && all.length === 1));
  // A query of small words only is taken at its word.
  return (telling.length ? telling : all).map((word) => ({
    stem: stem(word),
    start: typing && word === all.at(-1) && word.length > 1 ? word.toLowerCase() : null,
  }));
}

export const matches = (word: string, { stem: wanted, start }: Sought) => stem(word) === wanted || (start !== null && word.toLowerCase().startsWith(start));

/** A text in pieces, saying which of them were looked for. */
export function marked(text: string, query: string): { text: string; found: boolean }[] {
  const wanted = sought(query);
  const pieces: { text: string; found: boolean }[] = [];
  let at = 0;
  for (const match of text.matchAll(WORD)) {
    if (!wanted.some((one) => matches(match[0], one))) continue;
    if (match.index > at) pieces.push({ text: text.slice(at, match.index), found: false });
    pieces.push({ text: match[0], found: true });
    at = match.index + match[0].length;
  }
  if (at < text.length) pieces.push({ text: text.slice(at), found: false });
  return pieces;
}
