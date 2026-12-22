// What phones and the laptop both need to know about reading Rulebooks and their Rules.

export const DOCUMENT_KINDS = ["rulebook", "learn-to-play", "errata"] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

/** The stages a reading goes through, in order. */
export const STAGES = ["pages", "clauses", "rules"] as const;
export type Stage = (typeof STAGES)[number];

/** Why a document couldn't be read. */
export type ReadingProblem = "locked" | "damaged" | "no-rules" | "no-reader";

/** One PDF of a Game's Rulebook, as far as its reading has come. */
export type RulebookDocument = {
  id: number;
  gameId: number;
  name: string;
  fileName: string;
  kind: DocumentKind;
  /** The Expansion it belongs to; null for the Game's own. */
  expansionId: number | null;
  /** "check": read, but its outline needs a look before its Rules open. */
  state: "waiting" | "reading" | "ready" | "check" | "failed";
  /** Only while reading. */
  stage: Stage | null;
  secondsLeft: number | null;
  /** How much of it is done, from 0 to 1, by the clock. */
  progress: number | null;
  /** Null until the PDF has been opened. */
  pages: number | null;
  rules: number;
  problem: ReadingProblem | null;
  /** The pages nothing could be made out on. */
  unread: number[];
  /** The document this one takes the place of, once it is read. */
  replaces: number | null;
};

/** A place in the book's outline. `rule` is the id of the Rule there; a heading may be one too. */
export type OutlineNode = { number: string | null; title: string; page: number; rule: number | null; children: OutlineNode[] };

/** A part of a page, as fractions of the page's size from its top left corner. */
export type Area = { page: number; x0: number; y0: number; x1: number; y1: number };

export type Heading = { number: string | null; title: string };

/** The smallest citable unit of a Rulebook. */
export type Rule = {
  id: number;
  documentId: number;
  /** The clause number, where the Rulebook numbers it. */
  number: string | null;
  title: string;
  /** The headings it sits under, outermost first. */
  path: Heading[];
  page: number;
  pages: number[];
  /** Its own words, without its number and title. Paragraphs and table rows are lines. */
  text: string;
  /** Sub-clauses, in order; a `mark` is "II", or "b" under the one before. */
  subs: { mark: string; text: string }[];
  /** Where it is printed, one for each column of each page. */
  areas: Area[];
};

/** One document's Rules, by its own outline. */
export type Book = { id: number; name: string; kind: DocumentKind; pages: number; rules: number; outline: OutlineNode[] };

/** A Rule as far as going to it needs. */
export type RuleStep = { id: number; number: string | null; title: string };

/** A page of the book, with every Rule printed on it and where on it. */
export type PageOfRules = { page: number; rules: (RuleStep & { areas: Area[] })[] };

export type RuleWithBook = {
  rule: Rule;
  book: { id: number; name: string };
  gameId: number;
  /** The Rules before and after it in book order. */
  prev: RuleStep | null;
  next: RuleStep | null;
  /** The pages it is printed on. */
  sheets: PageOfRules[];
  links: RuleLinks;
};

/** A Rule somewhere in the Game's documents. */
export type LinkedRule = RuleStep & { book: string };

/** What ties a Rule to others. */
export type RuleLinks = {
  /** The references printed in its words: the words, the Rule they lead to, and the sub-clause's place. */
  refs: { text: string; rule: number; sub: number | null }[];
  /** An errata or FAQ note corrects these Rules; a Rule's `correctedBy` notes win over its words. */
  corrects: LinkedRule[];
  correctedBy: (LinkedRule & { text: string })[];
  /** A faction's or character's Rule changes these general ones for it. */
  changes: LinkedRule[];
  changedBy: LinkedRule[];
};

/** A Rule that reads differently, or is gone, since a document was added, replaced or removed. */
export type RuleChange = {
  rule: number;
  number: string | null;
  title: string;
  /** The document it was in. */
  document: string;
  change: "changed" | "gone";
  /** When, in ISO 8601. */
  at: string;
};

export type UploadProblem = { problem: "not-a-pdf" | "too-big" | "game-gone" | "draft-gone" | "document-gone" | "expansion-gone" };

/** A line of the outline check: a heading a Member can move, or an example that joins the Rule above. */
export type OutlineRow = { title: string; number: string | null; page: number; level: number; example: boolean };

/** `numbered`: it numbers some of its clauses, but not as a whole tree. */
export type OutlineCheck = { gameId: number; name: string; numbered: boolean; rows: OutlineRow[] };

export const PDF_MAX_BYTES = 200 * 1024 * 1024;
