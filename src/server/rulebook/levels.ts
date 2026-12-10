import "server-only";

/**
 * Guessing how a document's headings nest (pure): the level of each heading,
 * 1 for the top, from what Docling's JSON gives. In order of trust:
 *
 * 1. A contents page or table listing at least two of the headings at more
 *    than one level: entries nest by indent (or by their numbering, "2.1"); a
 *    heading the contents leave out goes one level under the listed heading
 *    before it.
 * 2. Docling's section header `level`, when it gives more than one level.
 * 3. Heading size: each heading's box height per line stands in for its font
 *    size; sizes within 10% of each other are one size tier, bigger is
 *    higher. A tier only nests under the ones above it when the book shows it
 *    (see nestedTiers), and sizes nest at most three levels deep. A contents
 *    listing its entries at one level names the chapters (see withChapters).
 * 4. A contents page listing its entries at one level: listed headings are
 *    level 1, the others one level under the listed heading before them.
 *
 * When none of these tells headings apart, every heading is level 1 (a flat
 * outline). The document's title (Docling's "title", or a cover heading that
 * dwarfs every other) is TITLE_LEVEL: it heads no Rule and is no parent.
 */

/** What Docling says about one heading. */
export type HeadingFacts = {
  text: string;
  /** Docling labels a document title "title", other headings "section_header". */
  title: boolean;
  /** The page it is on. */
  page: number;
  /** Docling's section header level, if it gives one. */
  level?: number;
  /** Estimated font size (box height per line), if the heading has a box. */
  size?: number;
};

/** One line of a contents page or table: the heading it lists (page number left out) and its indent. */
export type ContentsEntry = { text: string; indent?: number };

/** Sizes within this share of a level's biggest heading belong to that level. */
const SAME_SIZE = 0.9;
/**
 * Sizes nest headings at most this deep: smaller sizes are run-in headings,
 * callouts and labels in pictures, which read best beside the third level.
 */
const MAX_SIZE_LEVEL = 3;
/** Indents within this many points are one level of a contents page. */
const SAME_INDENT = 4;

/** The level of the document's title: above every heading, yet the parent of none. */
export const TITLE_LEVEL = 0;
/** A first heading on page 1 at least this many times bigger than any other is the cover's title. */
const COVER_TITLE = 1.5;

export function headingLevels(headings: HeadingFacts[], contents: ContentsEntry[]): number[] {
  const cover = coverTitle(headings);
  const marked = cover === undefined ? headings : headings.map((h, i) => (i === cover ? { ...h, title: true } : h));
  const listed = contentsLevels(contents);
  // Contents listing every entry at one level only say which headings are chapters, not how the rest nest.
  const nests = [...listed.values()].some((level) => level > 1);
  const bySize = fromDocling(marked) ?? fromSizes(marked);
  const levels =
    (nests ? fromContents(marked, listed) : undefined) ??
    (bySize && withChapters(bySize, marked, contents)) ??
    fromContents(marked, listed) ??
    marked.map(() => 1);
  return levels.map((level, i) => (marked[i].title ? TITLE_LEVEL : level));
}

/**
 * Levels from sizes, with the headings a one-level contents lists as chapters
 * (level 1). Contents entries are often shortened ("FAQ" for "FAQs & Random
 * Rules", "Unlocks & Ascension" for "Unlocks"), so an entry names the first
 * heading after the previous entry's whose words start with its words, or
 * that it starts with.
 */
function withChapters(levels: number[], headings: HeadingFacts[], contents: ContentsEntry[]): number[] {
  const chapters = new Set<number>();
  let from = 0;
  // The same contents may be read twice (as lines of text and as a table): each entry counts once.
  const entries = [...new Map(contents.map((c) => [comparable(c.text), c])).values()];
  for (const entry of entries) {
    const words = wordsOf(entry.text);
    const found = headings.findIndex((h, i) => i >= from && !h.title && startsAlike(words, wordsOf(h.text)));
    if (found < 0) continue;
    chapters.add(found);
    from = found + 1;
  }
  return levels.map((level, i) => (chapters.has(i) ? 1 : level));
}

/** A heading's words as compared with a contents entry: numbering, case, punctuation and plural "s" ignored. */
function wordsOf(text: string): string[] {
  return comparable(text)
    .split(" ")
    .filter(Boolean)
    .map((w) => w.replace(/s$/, ""));
}

function startsAlike(a: string[], b: string[]): boolean {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length > 0 && short.every((w, i) => long[i] === w);
}

/** The cover's title: Docling often reads it as an ordinary heading, but it dwarfs every other one. */
function coverTitle(headings: HeadingFacts[]): number | undefined {
  const [first, ...rest] = headings;
  if (!first || first.title || first.page !== 1 || first.size === undefined) return undefined;
  const biggest = Math.max(0, ...rest.flatMap((h) => (h.size === undefined ? [] : [h.size])));
  return biggest > 0 && first.size >= biggest * COVER_TITLE ? 0 : undefined;
}

function fromContents(headings: HeadingFacts[], levels: Map<string, number>): number[] | undefined {
  const listed = headings.filter((h) => levels.has(comparable(h.text))).length;
  if (listed < 2) return undefined;
  let lastListed = 0;
  return headings.map((h) => {
    const level = levels.get(comparable(h.text));
    if (level !== undefined) return (lastListed = level);
    return h.title ? 1 : lastListed + 1;
  });
}

/** Contents entries by comparable heading text → level, from indents, else numbering ("2.1" is level 2). */
function contentsLevels(contents: ContentsEntry[]): Map<string, number> {
  const indents = tiers(
    contents.flatMap((c) => (c.indent === undefined ? [] : [c.indent])),
    (top, x) => x - top <= SAME_INDENT,
    "ascending",
  );
  const levels = new Map<string, number>();
  for (const entry of contents) {
    const numbering = /^(\d+(?:\.\d+)*)\.?\s/.exec(entry.text)?.[1];
    const level =
      indents.size > 1 && entry.indent !== undefined ? indents.get(entry.indent)! : numbering ? numbering.split(".").length : 1;
    const key = comparable(entry.text);
    if (key && !levels.has(key)) levels.set(key, level);
  }
  return levels;
}

function fromDocling(headings: HeadingFacts[]): number[] | undefined {
  const levels = new Set(headings.flatMap((h) => (h.title || h.level === undefined ? [] : [h.level])));
  if (levels.size < 2) return undefined;
  const ranked = [...levels].sort((a, b) => a - b);
  return headings.map((h) => (h.title || h.level === undefined ? 1 : ranked.indexOf(h.level) + 1));
}

function fromSizes(headings: HeadingFacts[]): number[] | undefined {
  const sizes = tiers(
    headings.flatMap((h) => (h.title || h.size === undefined ? [] : [h.size])),
    (top, x) => x >= top * SAME_SIZE,
    "descending",
  );
  if (sizes.size < 2) return undefined;
  const tierOf = headings.map((h) => (h.title || h.size === undefined ? undefined : sizes.get(h.size)!));
  const levelOf = nestedTiers(tierOf.filter((t) => t !== undefined));
  return tierOf.map((t) => (t === undefined ? 1 : levelOf.get(t)!));
}

/**
 * Which size tiers (1 = biggest) are levels of their own, from the headings'
 * tiers in reading order. A tier nests under the bigger ones above it only if
 * the book shows it: one of their headings is directly followed by one of its
 * own (a chapter opening its first section), and most of its headings come
 * after the first of theirs. Otherwise it is the same level: a second chapter
 * style, e.g. bigger banners on a few late pages.
 */
function nestedTiers(sequence: number[]): Map<number, number> {
  const levels = new Map<number, number>();
  let above = new Set<number>();
  let level = 0;
  for (const tier of [...new Set(sequence)].sort((a, b) => a - b)) {
    const own = sequence.flatMap((t, i) => (t === tier ? [i] : []));
    const firstAbove = sequence.findIndex((t) => above.has(t));
    const opened = sequence.some((t, i) => above.has(t) && sequence[i + 1] === tier);
    const nests = level === 0 || (level < MAX_SIZE_LEVEL && opened && own.filter((i) => i > firstAbove).length * 2 > own.length);
    if (nests) {
      level++;
      above = new Set();
    }
    above.add(tier);
    levels.set(tier, level);
  }
  return levels;
}

/** Groups values into numbered tiers (1 = first in `order`); a value joins the tier whose first value it is `close` to. */
function tiers(values: number[], close: (top: number, x: number) => boolean, order: "ascending" | "descending"): Map<number, number> {
  const sorted = [...new Set(values)].sort((a, b) => (order === "ascending" ? a - b : b - a));
  const tierOf = new Map<number, number>();
  let top: number | undefined;
  let tier = 0;
  for (const x of sorted) {
    if (top === undefined || !close(top, x)) {
      top = x;
      tier++;
    }
    tierOf.set(x, tier);
  }
  return tierOf;
}

/** A heading or contents entry as compared: numbering, case and punctuation ignored. */
function comparable(text: string): string {
  return text
    .replace(/^\d+(\.\d+)*\.?\s+/, "") // numbering
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * A heading's font size, estimated from its box: the box height divided by its
 * number of lines, guessed from how much text fits the box's width (a character
 * is about half as wide as the font size, a line about 1.2 times as tall).
 */
export function fontSize(text: string, box: { l: number; t: number; r: number; b: number }): number | undefined {
  const height = Math.abs(box.t - box.b);
  const width = Math.abs(box.r - box.l);
  if (!height || !width) return undefined;
  const lines = Math.max(1, Math.round(Math.sqrt((text.length * height) / (2.4 * width))));
  return Math.round((height / lines) * 10) / 10;
}
