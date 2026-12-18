// What a phone gets when it looks up a word or a number among a Game's Rules.
import type { Heading, RuleStep } from "./rules.ts";

/** A Rule found, with enough of it to choose by. */
export type RuleHit = RuleStep & {
  path: Heading[];
  page: number;
  book: { id: number; name: string };
  /** Its words around the first one found; an errata note's, where one corrects it. */
  snippet: string;
  /** The document whose note corrects it, which the snippet is from. */
  correctedBy?: string;
};

/** An entry of a Rulebook's own index, with the Rules it points at. */
export type IndexTerm = { term: string; book: { id: number; name: string }; refs: RuleStep[] };

export type Search = {
  terms: IndexTerm[];
  /** The best of them, best first. */
  rules: RuleHit[];
  /** How many there are in all. */
  total: number;
  /** No Rule has all of the words: these have some. */
  partial: boolean;
  /** The Rules were found by their number: there are no words to mark. */
  byNumber: boolean;
  /** Whether the Game's books number their clauses, so a number can be looked up. */
  numbered: boolean;
};
