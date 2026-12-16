// A Rulebook's own index, kept as search terms pointing at Rules (#15). It is not cut into Rules. Its
// entries are "Rivers, 2.3", sometimes several to a line; one in small letters ("on lake map, M.3.2")
// belongs under the last one with a capital.
import { BACK_MATTER } from "../rulebooks/cut.ts";
import type { Line } from "../rulebooks/docling.ts";

export type Entry = { term: string; refs: string[] };

const INDEX = /^index$/i;
/** "9. Vagabond": the book has gone on to a chapter. */
const CHAPTER = /^(\d+|[A-Z])\.\s/;
/** A clause's number, with any sub-clause, or a whole "Appendix A". */
const NUMBER = String.raw`(?:Appendix [A-Z]\b|(?:\d{1,3}|[A-Z])(?:\.\d{1,3}){1,2}(?:\.(?:[IVX]+|[a-z])\b)*)`;
/** One number, or the range it opens: "3.3.1.I–II". */
const RANGE = `${NUMBER}(?:\\s*[-–—]\\s*(?:${NUMBER}|[IVX]+|\\d+))?`;
/** The numbers after an entry's name; the comma sets them apart from a number in a sentence. */
const REFS = new RegExp(`,\\s*(${RANGE}(?:\\s*[,;&]\\s*${RANGE})*)`, "g");
/** A name over its subentries, with no number of its own: "Winning". */
const GROUP = /^\p{Lu}[\p{L}'’]*(?: [\p{L}'’]+)?$/u;
const SMALL_LETTER = /^\p{Ll}/u;

/** The clause a number is, or is part of: what is left once a sub-clause's letters are off. */
export const clauseOf = (number: string) => /^\w+(?:\.\d+)*/.exec(number.replace("Appendix ", ""))![0];

/** The clauses of one list, with both ends of each range. */
const clauses = (list: string) =>
  list.split(/[,;&]/).flatMap((one) => {
    const [from, to] = one.trim().split(/\s*[-–—]\s*/) as [string, string?];
    return [from, ...(to?.includes(".") ? [to] : [])].map(clauseOf);
  });

export function indexEntries(lines: Line[]): Entry[] {
  const found: Entry[] = [];
  let inside = false;
  let group = "";
  for (const { kind, text } of lines) {
    if (kind === "heading") {
      if (INDEX.test(text)) inside = true;
      else if (CHAPTER.test(text) || BACK_MATTER.test(text)) inside = false;
    }
    if (!inside) continue;
    for (const row of text.split("\n")) {
      const entry = row.replaceAll(" | ", ", ");
      if (GROUP.test(entry)) group = entry;
      let from = 0;
      for (const match of entry.matchAll(REFS)) {
        const name = entry.slice(from, match.index).trim();
        from = match.index + match[0].length;
        if (!name) continue;
        const under = SMALL_LETTER.test(name) && group;
        if (!under) group = name;
        found.push({ term: under ? `${group}, ${name}` : name, refs: [...new Set(clauses(match[1]!))] });
      }
    }
  }
  return found;
}
