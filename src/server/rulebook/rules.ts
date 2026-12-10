import "server-only";
import { clauseRules } from "./clauses";
import type { Item } from "./docling";
import { TITLE_LEVEL } from "./levels";

/**
 * Building Rules from one document's Items: the app's guess at the outline,
 * which Members then review.
 *
 * The pipeline is: sections (one per heading) → clean-up (excluded sections,
 * folding short headings, example sections) → units within each section → Rules.
 * Rulebooks that number their clauses get their own splitter over the same Items
 * (clauses.ts); errata (#28) link Rules across documents after this step.
 */

export type Paragraph = { text: string; page: number; example?: boolean };
export type RuleKind = "heading" | "clause" | "table" | "entry" | "faq";
/** `clause`: the clause or numbered heading number ("9.2.9", "9.2") in a numbered Rulebook. */
export type RuleDraft = { path: string[]; kind: RuleKind; paragraphs: Paragraph[]; clause?: string };

/** A heading with about this many words of its own or fewer folds into the next label. */
const FOLD_WORDS = 20;

/** Headings whose section illustrates the Rule before it rather than being a Rule. */
export const EXAMPLE_HEADING = /\bexamples?\b|designer'?s'? notes?|\bsidebar\b/i;
/** Paragraphs inside a section that are worked examples. */
export const EXAMPLE_TEXT = /^(example|for example)\b/i;

/** An Item as placed in a section; examples are kept apart from the Rule's own text. */
type Piece = Item & { example?: boolean };
/** `last`: no section follows to fold into (the end, or an excluded page comes next). */
type Section = { path: string[]; items: Piece[]; last?: boolean; title?: string };

/** Headings of pages that are not Rules: contents, index, credits, key-rules summaries. */
export const EXCLUDED_HEADING = /^(contents|table of contents|index|credits|key rules|rules summary|summary of (the )?rules)\b|\btable of contents$/i;

/**
 * The Rules of one document, and whether a Member needs to review the outline:
 * a document that numbers its clauses is cut at its clause numbers, and needs no
 * review when the numbers form a complete tree; any other is heading-scoped.
 */
export function buildOutline(items: Item[]): { rules: RuleDraft[]; needsReview: boolean } {
  const numbered = clauseRules(items);
  return numbered ? { rules: numbered.rules, needsReview: !numbered.completeTree } : { rules: headingRules(items), needsReview: true };
}

/** The Rules of one document. */
export function buildRules(items: Item[]): RuleDraft[] {
  return buildOutline(items).rules;
}

export function headingRules(items: Item[]): RuleDraft[] {
  return fold(attachExamples(sections(items)))
    .flatMap(sectionRules)
    .filter((rule) => rule.paragraphs.length > 0);
}

// ---- Splitting a section into Rules ----

/** A run of a section's pieces that may become a Rule of its own. */
type Unit = { kind: "text" | "table" | "entry" | "faq"; name?: string; items: Piece[] };

/**
 * A section becomes one Rule for its own text, plus one per reference table,
 * per FAQ answer, and per glossary or keyword entry when the section is a glossary.
 * Anything else (procedure steps, text after a table) stays in the section's Rule.
 */
function sectionRules(section: Section): RuleDraft[] {
  const units: Unit[] = [];
  let open: Unit | undefined; // the table/entry/FAQ unit that following text continues
  const add = (item: Piece) => {
    if (open) open.items.push(item);
    else if (units.at(-1)?.kind === "text") units.at(-1)!.items.push(item);
    else units.push({ kind: "text", items: [item] });
  };
  const faqSection = FAQ_HEADING.test(section.path.join(" "));
  for (const item of section.items.flatMap(splitNumberedQuestions)) {
    if (item.kind === "table") {
      if (item.example) add(item);
      else {
        units.push({ kind: "table", items: [item] });
        open = undefined;
      }
      continue;
    }
    const question = item.example ? undefined : faqQuestion(item, faqSection);
    const term = item.example || question ? undefined : entryTerm(item.text);
    if (question || term) {
      open = { kind: question ? "faq" : "entry", name: question ?? term, items: [item] };
      units.push(open);
    } else add(item);
  }

  // Entries are only split out of a glossary, or out of a section too long to search
  // as one; otherwise (e.g. procedure steps "Reset - …", "Draw - …") they stay put.
  const entries = units.filter((u) => u.kind === "entry");
  if (!isGlossary(section, entries)) {
    for (const unit of entries) unit.kind = "text";
  }

  const tables = units.filter((u) => u.kind === "table").length;
  let tableNo = 0;
  const own: Piece[] = [];
  const split: RuleDraft[] = [];
  for (const unit of units) {
    if (unit.kind === "text") own.push(...unit.items);
    else if (unit.kind === "table") {
      tableNo++;
      split.push({ path: [...section.path, tables > 1 ? `Table ${tableNo}` : "Table"], kind: "table", paragraphs: paragraphs(unit.items) });
    } else split.push({ path: [...section.path, unit.name!], kind: unit.kind, paragraphs: paragraphs(unit.items) });
  }
  return [{ path: section.path, kind: "heading", paragraphs: paragraphs(own) }, ...split];
}

const GLOSSARY_HEADING = /glossary|keywords?|abilities|terms/i;
/** A section longer than this many characters is too long to search as one Rule. */
const LONG_SECTION = 1200;
/** "Term - definition" or "Term: definition"; terms are short and capitalised. */
const ENTRY = /^([A-Z][\w&/()'’" ,.]{0,44}?)\s*(?:\s[-–—]|:)\s+\S/;
const NOT_A_TERM = /^(if|when|the|you|each|this|for|then|note|important|example|step|phase)\b/i;

function entryTerm(text: string): string | undefined {
  const match = ENTRY.exec(text);
  return match && !NOT_A_TERM.test(match[1]) ? match[1].trim() : undefined;
}

function isGlossary(section: Section, entries: Unit[]): boolean {
  if (entries.length === 0) return false;
  if (GLOSSARY_HEADING.test(section.path.join(" "))) return true;
  const names = entries.map((e) => e.name!.toLowerCase());
  const alphabetical = names.every((name, i) => i === 0 || names[i - 1].localeCompare(name) <= 0);
  if (entries.length >= 4 && alphabetical) return true;
  const length = section.items.reduce((n, i) => n + (i.kind === "table" ? 0 : i.text.length), 0);
  return entries.length >= 2 && length > LONG_SECTION;
}

const FAQ_HEADING = /\bfaq\b|frequently asked|questions/i;
/** A question and its answer in one piece of text, e.g. a list item "Can I…? No, …". */
const INLINE_QA = /^(.{8,200}?\?)\s+\S/;
/** Numbered FAQ entries run together in one text: "Q1. …? … Q2. …? …". */
const NUMBERED_QUESTION = /(?=\bQ\d+[.:)]\s)/;

function splitNumberedQuestions(item: Piece): Piece[] {
  if (item.kind === "table") return [item];
  const parts = item.text.split(NUMBERED_QUESTION).map((t) => t.trim()).filter(Boolean);
  return parts.length > 1 ? parts.map((text) => ({ ...item, text })) : [item];
}

/** The question an FAQ answer starts with, if this piece starts one. */
function faqQuestion(item: Piece & { text: string }, faqSection: boolean): string | undefined {
  if (/^Q\d+[.:)]\s/.test(item.text)) return /^(.*?\?)/.exec(item.text)?.[1] ?? item.text.split(/(?<=\.)\s/)[0];
  const inline = INLINE_QA.exec(item.text);
  if (inline && (item.kind === "list_item" || faqSection) && inline[1].trim().split(/\s+/).length >= 3) return inline[1];
  if (faqSection && item.text.endsWith("?") && item.text.length <= 200) return item.text;
  return undefined;
}

/**
 * One section per heading, named by its heading path: the headings above it
 * (by their guessed levels) and its own (text before the first heading is cover
 * matter and dropped). The document's title heads no path: its section has an
 * empty path and its words open the next section. Excluded sections are left
 * out; a section left without a next one to fold into is marked `last`, so it
 * stays a Rule of its own.
 */
function sections(items: Item[]): Section[] {
  const all: Section[] = [];
  const open: { level: number; text: string }[] = []; // the headings the next section is under
  for (const item of items) {
    if (item.kind === "heading" && item.level === TITLE_LEVEL) {
      open.length = 0;
      all.push({ path: [], title: item.text, items: [] });
    } else if (item.kind === "heading") {
      while (open.length > 0 && open.at(-1)!.level >= item.level) open.pop();
      open.push({ level: item.level, text: item.text });
      all.push({ path: open.map((h) => h.text), items: [] });
    } else if (item.kind === "table" && isContentsTable(item)) continue;
    else all.at(-1)?.items.push(item.kind !== "table" && EXAMPLE_TEXT.test(item.text) ? { ...item, example: true } : item);
  }
  const result: Section[] = [];
  let excluding = false;
  for (const section of all) {
    const headings = section.title === undefined ? section.path : [section.title];
    excluding = headings.some((h) => EXCLUDED_HEADING.test(h)) || (excluding && looksLikeIndex(section));
    if (!excluding) result.push(section);
    else if (result.length > 0) result[result.length - 1].last = true;
  }
  return result;
}

/** Index pages continue under letter headings ("A", "B") with entries ending in page numbers. */
function looksLikeIndex(section: Section): boolean {
  if ((section.path.at(-1) ?? section.title ?? "").length <= 2) return true;
  const texts = section.items.flatMap((i) => (i.kind === "table" ? [] : [i.text]));
  return texts.length > 0 && texts.every((t) => /\d+\s*$/.test(t));
}

/** A contents table: early in the document, and mostly page numbers. */
export function isContentsTable(item: Item & { kind: "table" }): boolean {
  const cells = item.rows.flat().filter(Boolean);
  const numeric = cells.filter((c) => /\d+\s*$/.test(c)).length;
  return item.page <= 2 && cells.length > 0 && numeric / cells.length >= 0.35;
}

/** "… Example" sections, designer's notes and sidebars join the section before them, as examples. */
function attachExamples(list: Section[]): Section[] {
  const result: Section[] = [];
  for (const section of list) {
    const previous = result.at(-1);
    const heading = section.path.at(-1);
    if (!previous || heading === undefined || !EXAMPLE_HEADING.test(heading)) {
      result.push(section);
      continue;
    }
    if (section.last) previous.last = true;
    section.items.forEach((item, i) => {
      if (item.kind === "table") previous.items.push({ ...item, example: true });
      else previous.items.push({ ...item, text: i === 0 ? `${heading}\n${item.text}` : item.text, example: true });
    });
  }
  return result;
}

/**
 * Fold each short section (heading and words) into the next one's label and
 * text, when the next one is under it or beside it (the same heading above
 * both); a short section closing its chapter stays a Rule of its own.
 */
function fold(list: Section[]): Section[] {
  const result: Section[] = [];
  // `pending`: the short sections folded so far; `own`: the path of the last of them, as its heading placed it.
  let pending: Section | undefined;
  let own: string[] = [];
  list.forEach((section, i) => {
    const merged = pending
      ? { ...section, path: [...pending.path, ...section.path.slice(sharedHeadings(own, section.path))], items: [...pending.items, ...section.items] }
      : section;
    pending = undefined;
    own = section.path;
    const next = list[i + 1];
    const foldsInto = next && sharedHeadings(section.path, next.path) >= section.path.length - 1 && next.path.length >= section.path.length;
    // The title's words open the first section, however many they are; the title names nothing.
    if (!section.last && foldsInto && (merged.path.length === 0 || isShort(section))) pending = merged;
    else result.push(merged.path.length === 0 ? { ...merged, path: [section.title ?? ""] } : merged);
  });
  return result;
}

/** How many headings two paths share from the top. */
function sharedHeadings(a: string[], b: string[]): number {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n;
}

function isShort(section: Section): boolean {
  if (section.items.some((i) => i.kind === "table" || i.example)) return false;
  return wordCount(section.items) <= FOLD_WORDS;
}

function wordCount(items: Item[]): number {
  return items.reduce((n, i) => n + (i.kind === "table" ? 0 : i.text.split(/\s+/).filter(Boolean).length), 0);
}

export function paragraphs(items: Piece[]): Paragraph[] {
  return items.map((i) => {
    const text = i.kind === "table" ? i.rows.map((row) => row.join(" | ")).join("\n") : i.text;
    return i.example ? { text, page: i.page, example: true } : { text, page: i.page };
  });
}
