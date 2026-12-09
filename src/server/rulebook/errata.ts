import "server-only";
import type { Item } from "./docling";
import type { Paragraph, RuleDraft, RuleKind } from "./rules";

/**
 * Errata: notes that correct a Rule of the Rulebook. Each note is a Rule of its
 * own (kind "errata"), linked automatically to the Rule it corrects; the errata
 * wins over that Rule.
 *
 * Where errata come from:
 * - a document named as errata or corrections ("Spire Errata.pdf"): every note in it;
 * - a section headed "Errata" or "Corrections" in any other document (e.g. in a FAQ).
 *
 * A note names what it corrects by heading or clause number, and may give a page:
 * a heading over it ("Setup", then the correction), or a lead before a colon or
 * dash ("Setup (p. 1): Deal six cards…", "Page 2 – Combat: …", "9.2.9: …").
 */

export type StoredKind = RuleKind | "errata";
export type Draft = { path: string[]; kind: StoredKind; paragraphs: Paragraph[]; clause?: string };

const ERRATA = /\berrat(a|um)\b|\bcorrections?\b/i;

/** A document of errata, by its name. */
export function isErrataDocument(name: string): boolean {
  return ERRATA.test(name);
}

/** What a note says it corrects, before its colon or dash: short, starting with a capital or a number. */
const LEAD = /^([A-Z0-9][^:–—]{0,59}?)\s*(?::|\s[-–—])\s+\S/;
const NOT_A_LEAD = /^(note|important|example|errata|corrections?)\b/i;

function lead(text: string): string | undefined {
  const match = LEAD.exec(text);
  return match && !NOT_A_LEAD.test(match[1]) ? match[1].trim() : undefined;
}

/**
 * The notes of an errata document. A heading names what the notes under it
 * correct; a heading straight after another adds to its path. Each paragraph
 * with a lead starts a note of its own; other paragraphs continue the note
 * before them. Text before the first heading or lead is cover matter.
 */
export function errataNotes(items: Item[]): Draft[] {
  const notes: Draft[] = [];
  let headings: string[] = [];
  let fresh = false; // a heading came, and no paragraph yet
  let current: Draft | undefined;
  for (const item of items) {
    if (item.kind === "heading") {
      headings = fresh ? [...headings, item.text] : [item.text];
      fresh = true;
      current = undefined;
      continue;
    }
    const text = item.kind === "table" ? item.rows.map((row) => row.join(" | ")).join("\n") : item.text;
    const named = item.kind === "table" ? undefined : lead(text);
    if (named || !current) {
      if (!named && headings.length === 0) continue;
      current = { path: named ? [...headings, named] : headings, kind: "errata", paragraphs: [] };
      notes.push(current);
    }
    current.paragraphs.push({ text, page: item.page });
    fresh = false;
  }
  return notes;
}

/**
 * Marks the errata sections of an ordinary document's Rules, one note per lead
 * (text before the first lead stays the section's own Rule).
 */
export function markErrataSections(drafts: RuleDraft[]): Draft[] {
  return drafts.flatMap((draft): Draft[] => {
    if (!draft.path.some((h) => ERRATA.test(h)) || (draft.kind !== "section" && draft.kind !== "entry")) return [draft];
    if (draft.kind === "entry") return [{ ...draft, kind: "errata" }];
    const intro: Paragraph[] = [];
    const notes: Draft[] = [];
    for (const paragraph of draft.paragraphs) {
      const named = paragraph.example ? undefined : lead(paragraph.text);
      if (named) notes.push({ path: [...draft.path, named], kind: "errata", paragraphs: [paragraph] });
      else if (notes.length > 0) notes.at(-1)!.paragraphs.push(paragraph);
      else intro.push(paragraph);
    }
    if (notes.length === 0) return [{ ...draft, kind: "errata" }];
    return intro.length > 0 ? [{ ...draft, paragraphs: intro }, ...notes] : notes;
  });
}

export type Candidate = { id: number; path: string[]; pages: number[] };

/**
 * The Rule an errata note corrects, or undefined when nothing fits or two Rules
 * fit equally well (a wrong link would win over the right Rule, so none is better).
 *
 * The note's reference is its path (without words like "Errata"), or its first
 * sentence when the path names nothing else. A Rule whose last heading (or clause
 * number) appears there fits; more matching headings and a matching page fit better.
 * A page alone fits only when one Rule is on it.
 */
export function correctedRule(note: Draft, candidates: Candidate[]): number | undefined {
  const named = note.path.filter((h) => !ERRATA.test(h));
  const reference = named.length > 0 ? named.join(" \n ") : (note.paragraphs[0]?.text.split(/(?<=[.!?])\s/)[0] ?? "");
  const pages = [...reference.matchAll(/\b(?:pp?|pages?)\.?\s*(\d+)/gi)].map((m) => Number(m[1]));
  const onPage = (c: Candidate) => c.pages.some((p) => pages.includes(p));

  const scored = candidates
    .map((c) => {
      const matched = c.path.map((h) => mentions(reference, h));
      if (!matched.at(-1)) return { id: c.id, score: 0 };
      return { id: c.id, score: 100 + 10 * matched.filter(Boolean).length + (onPage(c) ? 5 : 0) };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);
  if (scored.length > 0) return scored.length === 1 || scored[0].score > scored[1].score ? scored[0].id : undefined;

  const pageOnly = pages.length > 0 ? candidates.filter(onPage) : [];
  return pageOnly.length === 1 ? pageOnly[0].id : undefined;
}

/** Whether `text` mentions `phrase` as whole words (a clause number "9.2" is not in "9.2.9"). */
function mentions(text: string, phrase: string): boolean {
  const words = phrase.trim().replace(/\s+/g, " ");
  if (!words) return false;
  const escaped = words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+");
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}]|\\.\\d)`, "iu").test(text);
}
