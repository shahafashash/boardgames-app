// Cutting a numbered Rulebook into Rules (#15). One Rule per three-level clause ("9.2.9"), with its
// sub-clauses (I, II, a, b) and tables inside it; a two-level number with nothing under it is a clause
// too ("G.4"); a heading is a Rule when it has words of its own. The numbers give the outline.
import type { Area, Heading, OutlineNode, Rule } from "../../shared/rules.ts";
import type { Line } from "./docling.ts";
import { cutByHeadings } from "./headings.ts";

/** A Rule before it is saved: the outline points at it by its place in the list. */
export type CutRule = Omit<Rule, "id" | "documentId">;

/** A place in the outline as cut: `rule` is the Rule's place in the list. */
export type CutNode = OutlineNode & {
  /** A glossary entry, FAQ answer or table: it goes wherever its heading goes. */
  entry?: true;
  /** A heading that only marks an example, which is part of the Rule before it. */
  example?: true;
  children: CutNode[];
};

export type Cut = {
  rules: CutRule[];
  outline: CutNode[];
  /** Whether the numbers form a complete tree, so nobody need check the outline. */
  complete: boolean;
};

/**
 * A numbered heading smaller than this, its own line included, is only a label. #15 measured
 * "about 20 tokens" with a model's tokenizer; our coarser count gives the same headings at 18.
 */
export const HEADING_SIZE_MIN = 18;
/** A clause's opening words up to a full stop are its name, when they are this short. */
const TITLE_MAX = 60;

/** "9. Vagabond" or "A. Advanced Setup", on a heading. */
const SECTION = /^(\d{1,3}|[A-Z])\.\s+(\S.*)$/s;
/** "9.2", "9.2.9" or "G.4". */
export const DOTTED = /^((?:\d{1,3}|[A-Z])(?:\.\d{1,3}){1,2})\.?\s+(\S.*)$/s;
/** "II Agitate" or "b The Vagabond", under the clause before. */
const SUB = /^([IVX]{1,5}|[a-z])[.)]?\s+(\S.*)$/s;
const QUESTION = /^Q\d+[.:]\s*(\S.*)$/s;
/** Pages that only list or repeat other Rules. */
export const BACK_MATTER = /^(credits|index|key rules)\b/i;
export const CONTENTS = /^(table of )?contents$/i;
/** A stray icon or page number. */
export const NOISE = /^[\W\d_]{0,6}$/;

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX"];
const LETTERS = "abcdefghijklmnopqrstuvwxyz";

type Unit = {
  number: string | null;
  title: string;
  /** Printed as a heading, as far as Docling could tell. */
  heading: boolean;
  text: string[];
  subs: { mark: string; text: string }[];
  areas: Area[];
  pages: number[];
};

/** Roughly tokens: words, digits and marks. */
export const size = (text: string) => text.match(/\p{L}+|\p{N}|[^\s\p{L}\p{N}]/gu)?.length ?? 0;

/** Splits a clause's line into its name and the rest. */
function named(line: string): { title: string; rest: string } {
  // "Step 5: Count Hits" is all one name; any other colon ends it ("Burrow: home").
  const end = line.search(/([.?]|(?<!^Step \d+):)(\s|$)/);
  if (end > 0 && end <= TITLE_MAX) return { title: line.slice(0, line[end] === "?" ? end + 1 : end), rest: line.slice(end + 1).trim() };
  if (line.length <= TITLE_MAX) return { title: line, rest: "" };
  return { title: `${line.split(/\s+/).slice(0, 6).join(" ")}…`, rest: line };
}

/** Faction sections print their icon after the name, which comes out as a doubled letter. */
const withoutIcon = (title: string) => title.replace(/\s+([A-Z])\1$/, "");

/** Adds a line's place to a Rule's, joining it to what is already in the same column. */
export function place(unit: { areas: Area[]; pages: number[] }, area: Area | null) {
  if (!area) return;
  if (!unit.pages.includes(area.page)) unit.pages.push(area.page);
  const column = unit.areas.find((a) => a.page === area.page && Math.min(a.x1, area.x1) - Math.max(a.x0, area.x0) > Math.min(a.x1 - a.x0, area.x1 - area.x0) / 2);
  if (!column) return void unit.areas.push({ ...area });
  column.x0 = Math.min(column.x0, area.x0);
  column.y0 = Math.min(column.y0, area.y0);
  column.x1 = Math.max(column.x1, area.x1);
  column.y1 = Math.max(column.y1, area.y1);
}

/** The next sub-clause mark this line starts with, if it does. */
function subMark(unit: Unit, line: Line) {
  const match = line.kind === "item" && SUB.exec(line.text);
  if (!match) return null;
  const [, mark, text] = match;
  const roman = unit.subs.findLastIndex((sub) => ROMAN.includes(sub.mark));
  if (mark === ROMAN[unit.subs.filter((sub) => ROMAN.includes(sub.mark)).length]) return { mark, text: text! };
  // "a" is also a word: without a numeral before it, only Docling's own marker says it is a mark.
  if (mark === LETTERS[unit.subs.length - roman - 1] && (roman >= 0 || line.marker)) return { mark: mark!, text: text! };
  return null;
}

/** The book as the run of things that could each be a Rule. */
function units(lines: Line[]): Unit[] {
  const found: Unit[] = [];
  const seen = new Set<string>();
  let current: Unit | undefined;
  let dropping = false;

  const start = (number: string | null, title: string, heading: boolean, area: Area | null) => {
    current = { number, title, heading, text: [], subs: [], areas: [], pages: [] };
    found.push(current);
    if (number) seen.add(number);
    place(current, area);
  };
  const add = (text: string, area: Area | null) => {
    current!.text.push(text);
    place(current!, area);
  };

  for (const line of lines) {
    const { kind, text, area } = line;
    const section = kind === "heading" ? SECTION.exec(text) : null;
    const dotted = kind === "table" ? null : DOTTED.exec(text);
    // A number seen before is a reference that happens to start a line.
    if (section && !seen.has(section[1]!)) {
      dropping = false;
      start(section[1]!, withoutIcon(section[2]!), true, area);
      continue;
    }
    if (kind === "heading" && !dotted && BACK_MATTER.test(text)) dropping = true;
    if (dropping) continue;
    if (dotted && !seen.has(dotted[1]!)) {
      const number = dotted[1]!;
      if (kind === "heading") start(number, dotted[2]!, true, area);
      else {
        const { title, rest } = named(dotted[2]!);
        start(number, title, false, area);
        if (rest) current!.text.push(rest);
      }
      continue;
    }
    const question = kind === "table" ? null : QUESTION.exec(text);
    if (question) {
      const { title, rest } = named(question[1]!);
      start(null, title, false, area);
      if (rest) current!.text.push(rest);
      continue;
    }
    if (kind === "heading") {
      start(null, text, true, area);
      continue;
    }
    if (!current || (kind !== "table" && NOISE.test(text))) continue;
    const sub = current.number ? subMark(current, line) : null;
    if (sub) {
      current.subs.push(sub);
      place(current, area);
    } else if (current.subs.length > 0 && kind !== "table") {
      current.subs.at(-1)!.text += ` ${text}`;
      place(current, area);
    } else add(text, area);
  }
  return found;
}

const parentOf = (number: string) => number.slice(0, Math.max(number.lastIndexOf("."), 0));

/** Every dotted number has its parent, and none is skipped among its neighbours. */
function completeTree(numbers: string[]) {
  const all = new Set(numbers);
  const children = new Map<string, number[]>();
  for (const number of numbers) {
    const parent = parentOf(number);
    if (!parent) continue;
    if (!all.has(parent)) return false;
    children.set(parent, [...(children.get(parent) ?? []), Number(number.slice(parent.length + 1))]);
  }
  return children.size > 0 && [...children.values()].every((ends) => ends.sort((a, b) => a - b).every((end, i) => end === i + 1));
}

/** A Rulebook with its clauses numbered is cut at its numbers, any other at its headings. */
export function cutBook(lines: Line[]): Cut {
  const all = units(lines);
  const dotted = all.filter((unit) => unit.number?.includes(".")).length;
  const bare = all.filter((unit) => !unit.number && unit.heading).length;
  return dotted > 0 && dotted >= bare ? cut(all) : cutByHeadings(lines);
}

/** The Rules and outline of a numbered Rulebook (#15). */
function cut(all: Unit[]): Cut {
  const numbers = all.flatMap((unit) => (unit.number ? [unit.number] : []));
  const hasChildren = new Set(numbers.map(parentOf));

  const rules: CutRule[] = [];
  const outline: OutlineNode[] = [];
  const nodes = new Map<string, { node: OutlineNode; path: Heading[] }>();
  /** The last numbered heading, which anything without a number sits under. */
  let under: string | null = null;

  for (const unit of all) {
    const { number, title, text, subs, areas, pages } = unit;
    const depth = number ? number.split(".").length : 0;
    const heading = depth === 1 || (depth === 2 && (unit.heading || hasChildren.has(number!))) || (!number && unit.heading);
    const own = [...text, ...subs.map((sub) => sub.text)].join(" ");
    // A clause is always a Rule. A heading needs words of its own: enough of them when it is numbered.
    const isRule = !CONTENTS.test(title) && (!heading || (own !== "" && (!number || size(`${number} ${title} ${own}`) >= HEADING_SIZE_MIN)));

    const parent = nodes.get(number ? parentOf(number) : (under ?? ""));
    const path = parent ? [...parent.path, { number: parent.node.number, title: parent.node.title }] : [];
    const page = pages[0] ?? 1;
    const node: OutlineNode = { number, title, page, rule: isRule ? rules.length : null, children: [] };
    if (isRule) rules.push({ number, title, path, page, pages, text: text.join("\n"), subs, areas });
    // An empty banner without a number names nothing.
    if (!number && !isRule) continue;
    (parent?.node.children ?? outline).push(node);
    if (number) {
      nodes.set(number, { node, path });
      if (heading) under = number;
    }
  }
  return { rules, outline, complete: completeTree(numbers) };
}
