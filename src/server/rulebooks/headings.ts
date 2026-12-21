// Cutting a Rulebook organised by headings (#10, #14). One Rule per smallest section under a heading;
// glossary entries, FAQ answers and tables are Rules of their own; examples join the Rule before them.
// Docling gives every heading the same level, so the levels are guessed from the size of their type.
import type { Area } from "../../shared/rules.ts";
import type { Cut, CutNode, CutRule } from "./cut.ts";
import { BACK_MATTER, CONTENTS, HEADING_SIZE_MIN, NOISE, place, size } from "./cut.ts";
import type { Line } from "./docling.ts";

/** An outline has this many levels. */
export const LEVELS = 3;

/** Type this near the size of a chapter's heading is one too; this near, a section's. */
const CHAPTER = 0.88;
const SECTION = 0.68;
/** The chapters' size: headings this far up from the smallest. Above it is a cover or a banner. */
const CHAPTER_RANK = 0.85;

/** Words in a picture shorter than this are labels and card names, not the book's prose. */
const PICTURED_MIN = 60;
/** Unless they make a sentence of at least this many: a picture can hold a Rule of its own. */
const PICTURED_WORDS = 6;

const label = (text: string) => text.length < PICTURED_MIN && !(/\p{Ll}.*[.!?]["”')]?$/su.test(text) && text.split(/\s+/).length >= PICTURED_WORDS);

const EXAMPLE = /\bexamples?$/i;
const NOTE = /^(designer['’]?s note|tip)\b/i;
const GLOSSARY = /keyword|glossary|abilit|\bterms\b/i;
const FAQ_HEADING = /\bfaqs?\b|frequently asked/i;
/** "Ethereal - At end of turn..." */
const ENTRY = /^(\p{Lu}[^.?!:]{0,44}?)\s+[-–—]\s+(\S.*)$/su;
/** "Warriors, which can move...", in a glossary. */
const DEFINED = /^(\p{Lu}[^.?!:,]{0,30}),\s+((?:which|that)\s.*)$/su;
/** A line that starts like a sentence is a step or a case, not a term. */
const SENTENCE_START = /^(if|when|the|you|each|this|for)\s/i;
const FAQ = /^(.{8,250}?\?)\s+(\S.*)$/su;
/** A section runs long enough to be searched as one entry each. */
const LONG = 1200;
const ALPHABETICAL_MIN = 4;
const FAQ_MIN = 2;

type Body = Pick<CutRule, "areas" | "pages"> & { lines: Line[] };
type Section = Body & {
  title: string;
  /** Where the heading itself is printed. */
  head: Area | null;
  level: number;
};
type Item = Section & { examples: { title: string; page: number }[] };

const empty = (): Body => ({ areas: [], pages: [], lines: [] });

function add(body: Body, line: Line) {
  body.lines.push(line);
  place(body, line.area);
}

const heightOf = (line: Line) => (line.area ? line.area.y1 - line.area.y0 : 0);

/** The book's sections, each with its lines; examples and notes go to the one before. */
function sections(lines: Line[]): Item[] {
  const found: Item[] = [];
  let current: Item | undefined;
  /** The level of a heading being skipped, with all under it. */
  let skipping: number | null = null;

  const headings = lines.filter((line) => line.kind === "heading").map(heightOf);
  const chapter = [...headings].sort((a, b) => a - b)[Math.floor((headings.length - 1) * CHAPTER_RANK)]!;
  const levelOf = (height: number) => (height >= chapter * CHAPTER ? 1 : height >= chapter * SECTION ? 2 : LEVELS);

  for (const line of lines) {
    if (line.kind === "heading" && !NOTE.test(line.text)) {
      const title = line.text.replace(/^[·•\s]+/, "");
      const level = levelOf(heightOf(line));
      if (skipping !== null && level > skipping) continue;
      skipping = null;
      if (BACK_MATTER.test(title) || CONTENTS.test(title)) {
        skipping = level;
        continue;
      }
      if (EXAMPLE.test(title) && current) {
        current.examples.push({ title, page: line.area?.page ?? 1 });
        add(current, { ...line, kind: "text", text: `Example: ${title}` });
        continue;
      }
      current = { ...empty(), title, level, head: line.area, examples: [] };
      found.push(current);
      place(current, line.area);
      continue;
    }
    if (skipping !== null || !current) continue;
    if (line.kind !== "table" && (NOISE.test(line.text) || (line.pictured && label(line.text)))) continue;
    add(current, line);
  }
  return found;
}

/** Says something: enough words, or a whole sentence of them. */
function hasWords(title: string, lines: Line[]) {
  const own = lines.map((line) => line.text);
  return size([title, ...own].join(" ")) >= HEADING_SIZE_MIN || own.some((text) => /[.!?]["”')]?$/.test(text) && text.split(/\s+/).length >= 3);
}

type Part = Body & { title: string | null };

const entryOf = (line: Line, glossary: boolean) => {
  if (line.kind === "table" || /\d/.test(line.marker) || SENTENCE_START.test(line.text)) return null;
  return ENTRY.exec(line.text) ?? (glossary ? DEFINED.exec(line.text) : null);
};

/** A section's lines as its own words (`title` null) and the Rules of their own within it. */
function parts(section: Section): Part[] {
  const glossary = GLOSSARY.test(section.title);
  const entries = section.lines.flatMap((line) => entryOf(line, glossary)?.[1] ?? []);
  const long = section.lines.reduce((sum, line) => sum + line.text.length, 0) > LONG;
  const alphabetical = entries.length >= ALPHABETICAL_MIN && entries.every((term, i) => i === 0 || entries[i - 1]!.toLowerCase() <= term.toLowerCase());
  const split = glossary || alphabetical || (long && entries.length >= ALPHABETICAL_MIN);
  const asked = FAQ_HEADING.test(section.title) || section.lines.filter((line) => line.kind !== "table" && FAQ.test(line.text)).length >= FAQ_MIN;

  const own: Part = { title: null, ...empty() };
  const found: Part[] = [own];
  /** Where a line without a term or question of its own goes. */
  let into = own;
  for (const line of section.lines) {
    if (line.kind === "table") {
      if (!line.text) continue;
      const table: Part = { title: `${section.title}: table`, ...empty() };
      add(table, line);
      found.push(table);
      continue;
    }
    const match = (asked ? FAQ.exec(line.text) : null) ?? (split ? entryOf(line, glossary) : null);
    if (match) {
      into = { title: match[1]!, ...empty() };
      found.push(into);
      add(into, { ...line, text: match[2]! });
    } else add(into, line);
  }
  return found;
}

const textOf = (body: Body) => body.lines.map((line) => line.text).join("\n");

export function cutByHeadings(lines: Line[]): Cut {
  const rules: CutRule[] = [];
  const outline: CutNode[] = [];
  /** The headings still open, outermost first, with the level of each. */
  const open: { level: number; node: CutNode }[] = [];
  /** A heading with nothing to say, waiting to be part of the next one's name. */
  let bare: { level: number; page: number } | null = null;

  for (const section of sections(lines)) {
    const page = section.pages[0] ?? 1;
    const [own, ...more] = parts(section);
    // A bare heading the next can't sit under takes it in, if they share a page; else it names nothing.
    const level: number = bare && bare.page === page && section.level <= bare.level ? Math.min(bare.level + 1, LEVELS) : section.level;

    while (open.length > 0 && open.at(-1)!.level >= level) open.pop();
    const path = open.map(({ node }) => ({ number: null, title: node.title }));
    const node: CutNode = { number: null, title: section.title, page, rule: null, children: [] };
    const rule = (title: string, body: Body, within: CutRule["path"]) => {
      const pages = body.pages.length ? body.pages : [page];
      return rules.push({ number: null, title, path: within, page: pages[0]!, pages, text: textOf(body), subs: [], areas: body.areas }) - 1;
    };

    if (own!.lines.length > 0 && hasWords(section.title, own!.lines)) {
      // A Rule's area starts at its heading.
      const headed: Body = { lines: own!.lines, areas: [], pages: [] };
      place(headed, section.head);
      for (const line of own!.lines) place(headed, line.area);
      node.rule = rule(section.title, headed, path);
    }
    (open.at(-1)?.node.children ?? outline).push(node);
    for (const part of more) {
      const id = rule(part.title!, part, [...path, { number: null, title: section.title }]);
      node.children.push({ number: null, title: part.title!, page: rules[id]!.page, rule: id, children: [], entry: true });
    }
    for (const example of section.examples) node.children.push({ number: null, ...example, rule: null, children: [], example: true });
    open.push({ level, node });
    bare = node.rule === null && more.length === 0 ? { level, page } : null;
  }
  return { rules, outline, complete: false };
}
