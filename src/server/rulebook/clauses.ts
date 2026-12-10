import "server-only";
import type { Item } from "./docling";
import { EXAMPLE_HEADING, EXAMPLE_TEXT, EXCLUDED_HEADING, headingRules, isContentsTable, paragraphs, type RuleDraft } from "./rules";

/**
 * Rulebooks that number their clauses (e.g. the *Law of Root*): one Rule per
 * three-level clause ("9.2.9"), labelled with its number and the titles above it
 * ("9 Vagabond › 9.2 Faction Rules and Abilities › 9.2.9 Relationships").
 *
 * - Sub-clauses (I, II, a, b) and anything else unnumbered that follows a clause,
 *   tables included, stay in it.
 * - A numbered heading ("9.2 …", "9. …") is a Rule of its own only with about 20
 *   tokens or more of intro text; a shorter intro joins the first Rule under it.
 *   A numbered heading with nothing numbered under it is a Rule like a clause.
 * - Two-level numbers that Docling does not mark as headings and that have no
 *   clauses under them ("G.4" in a glossary appendix) are clauses too.
 * - Unnumbered stretches (front matter, Q&As) are built like heading-scoped
 *   Rulebooks; index, credits and key-rules pages after the clauses are dropped.
 */

export type ClauseOutline = {
  rules: RuleDraft[];
  /** Every clause number's parent is in the document: the outline needs no review. */
  completeTree: boolean;
};

/** This many clause starts make a document a numbered one. */
const MIN_CLAUSES = 2;
/** A numbered heading with fewer tokens of its own intro is only a label. */
const INTRO_TOKENS = 20;

const SECTION = /^([A-Z]|\d+)\.\s+(\S.*)$/; // "9. Vagabond", "A. Advanced Setup"
const NUMBERED = /^((?:\d+|[A-Z])(?:\.\d+){1,2})\.?\s+(\S.*)$/; // "9.2 …", "9.2.9 …", "G.4 …"
/** Faction titles end with a doubled icon letter in Docling's text ("Vagabond VV"). */
const ICON_LETTERS = /\s+([A-Z])\1$/;

type Numbered = { number: string; level: number; rest: string };
type Unit =
  | { kind: "numbered"; number: string; level: number; title: string; heading: boolean; items: Item[]; example?: boolean[] }
  | { kind: "plain"; items: Item[] };

function numberOf(item: Item): Numbered | undefined {
  if (item.kind === "table") return undefined;
  const section = item.kind === "heading" ? SECTION.exec(item.text) : null;
  if (section) return { number: section[1], level: 1, rest: section[2] };
  const match = NUMBERED.exec(item.text);
  if (!match) return undefined;
  const level = match[1].split(".").length;
  // A two-level number in plain text is too likely to be a quantity ("1.5 times").
  if (level === 2 && item.kind === "text") return undefined;
  return { number: match[1], level, rest: match[2] };
}

/** The clause-numbered Rules of a document, or undefined if it doesn't number its clauses. */
export function clauseRules(items: Item[]): ClauseOutline | undefined {
  const numbers = items.map(numberOf);
  const clauseStarts = numbers.filter((n) => n?.level === 3).length;
  if (clauseStarts < MIN_CLAUSES) return undefined;

  const all = new Set(numbers.flatMap((n) => (n ? [n.number] : [])));
  const hasChildren = (number: string) => [...all].some((n) => n.startsWith(`${number}.`));

  const units: Unit[] = [];
  let current: Unit | undefined;
  let excluding = false;
  let inExample = false;
  items.forEach((item, i) => {
    if (item.kind === "table" && isContentsTable(item)) return;
    const n = numbers[i];
    if (n) {
      const heading = n.level === 1 || (n.level === 2 && (item.kind === "heading" || hasChildren(n.number)));
      current = { kind: "numbered", number: n.number, level: n.level, title: titleOf(n, heading), heading, items: [item], example: [false] };
      units.push(current);
      excluding = inExample = false;
      return;
    }
    const seenNumbers = units.some((u) => u.kind === "numbered");
    if (item.kind === "heading" && seenNumbers) {
      inExample = false;
      // Back matter (index, credits, key rules) lasts until the clauses resume:
      // its own headings ("Move (4.2)") only point back into them.
      if (excluding || EXCLUDED_HEADING.test(item.text)) {
        excluding = true;
        return;
      }
      if (current?.kind === "numbered" && EXAMPLE_HEADING.test(item.text)) {
        inExample = true;
        return pushTo(current, { ...item, kind: "text" }, true);
      }
      current = { kind: "plain", items: [item] };
      units.push(current);
      return;
    }
    if (excluding) return;
    if (!current) {
      current = { kind: "plain", items: [] };
      units.push(current);
    }
    pushTo(current, item, inExample || (item.kind !== "table" && EXAMPLE_TEXT.test(item.text)));
  });

  const labels = new Map<string, string>();
  for (const unit of units) if (unit.kind === "numbered") labels.set(unit.number, `${unit.number} ${unit.title}`.trim());
  const pathOf = (number: string) => {
    const parts = number.split(".");
    return parts.map((_, i) => parts.slice(0, i + 1).join(".")).flatMap((n) => (labels.has(n) ? [labels.get(n)!] : []));
  };

  const rules: RuleDraft[] = [];
  let intro: { items: Item[]; example: boolean[] } = { items: [], example: [] };
  let plain: Item[] = [];
  const flushPlain = () => {
    if (plain.length > 0) rules.push(...headingRules(plain));
    plain = [];
  };
  for (const unit of units) {
    if (unit.kind === "plain") {
      plain.push(...unit.items);
      continue;
    }
    flushPlain();
    const example = unit.example ?? unit.items.map(() => false);
    if (unit.heading) {
      const own = unit.items.slice(1);
      const leaf = !hasChildren(unit.number);
      if (own.length === 0) continue;
      if (!leaf && tokens(own) < INTRO_TOKENS) {
        intro = { items: [...intro.items, ...own], example: [...intro.example, ...example.slice(1)] };
        continue;
      }
      rules.push(draft(unit.number, pathOf(unit.number), [...intro.items, ...own], [...intro.example, ...example.slice(1)], "heading"));
    } else {
      rules.push(draft(unit.number, pathOf(unit.number), [...intro.items, ...unit.items], [...intro.example, ...example], "clause"));
    }
    intro = { items: [], example: [] };
  }
  flushPlain();

  const completeTree = [...all].every((n) => {
    const parent = n.split(".").slice(0, -1).join(".");
    return parent === "" || all.has(parent);
  });
  return { rules: rules.filter((r) => r.paragraphs.length > 0), completeTree };
}

function pushTo(unit: Unit, item: Item, example: boolean) {
  unit.items.push(item);
  if (unit.kind === "numbered") (unit.example ??= []).push(example);
}

function draft(clause: string, path: string[], items: Item[], example: boolean[], kind: "heading" | "clause"): RuleDraft {
  return { path, kind, clause, paragraphs: paragraphs(items.map((item, i) => (example[i] ? { ...item, example: true } : item))) };
}

/** A heading's title is its text; a clause's is its opening words up to the first full stop. */
function titleOf(n: Numbered, heading: boolean): string {
  if (heading) return n.rest.replace(ICON_LETTERS, "").trim();
  const sentence = /^(.{1,60}?)[.:](\s|$)/.exec(n.rest);
  if (sentence) return sentence[1].trim();
  if (n.rest.length <= 60) return n.rest.trim();
  return `${n.rest.slice(0, 60).replace(/\s+\S*$/, "")}…`;
}

/** About how many model tokens: words and punctuation marks. */
function tokens(items: Item[]): number {
  return items.reduce((n, i) => n + (i.kind === "table" ? 0 : (i.text.match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) ?? []).length), 0);
}
