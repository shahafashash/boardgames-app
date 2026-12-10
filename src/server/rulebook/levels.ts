import "server-only";

/**
 * Guessing how a document's headings nest (pure): the level of each heading,
 * 1 for the top, from what Docling's JSON gives. In order of trust:
 *
 * 1. A contents page or table listing at least two of the headings: entries
 *    nest by indent (or by their numbering, "2.1"); a heading the contents
 *    leave out goes one level under the listed heading before it.
 * 2. Docling's section header `level`, when it gives more than one level.
 * 3. Heading size: each heading's box height per line stands in for its font
 *    size; sizes within 10% of each other are one level, bigger is higher.
 *
 * When none of these tells headings apart, every heading is level 1 (a flat
 * outline). A document title is always level 1, never a parent of everything.
 */

/** What Docling says about one heading. */
export type HeadingFacts = {
  text: string;
  /** Docling labels a document title "title", other headings "section_header". */
  title: boolean;
  /** Docling's section header level, if it gives one. */
  level?: number;
  /** Estimated font size (box height per line), if the heading has a box. */
  size?: number;
};

/** One line of a contents page or table: the heading it lists (page number left out) and its indent. */
export type ContentsEntry = { text: string; indent?: number };

/** Sizes within this share of a level's biggest heading belong to that level. */
const SAME_SIZE = 0.9;
/** Indents within this many points are one level of a contents page. */
const SAME_INDENT = 4;

export function headingLevels(headings: HeadingFacts[], contents: ContentsEntry[]): number[] {
  return fromContents(headings, contents) ?? fromDocling(headings) ?? fromSizes(headings) ?? headings.map(() => 1);
}

function fromContents(headings: HeadingFacts[], contents: ContentsEntry[]): number[] | undefined {
  const levels = contentsLevels(contents);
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
  return headings.map((h) => (h.title || h.size === undefined ? 1 : sizes.get(h.size)!));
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
