// What a row's answer earns. The citation and the kind of answer are checked here; whether the words
// are right, and whether a gap was answered with a ruling, a grader says.
import type { Row } from "./test-set.ts";

/** A Rule of the Game, as citing it is judged. */
export type Cited = { book: string; number: string | null; title: string; headings: string[]; pages: number[] };

type One = { book?: string; page?: number; heading?: string; from?: string; to?: string };

const BOOKS: Record<string, string> = { LtP: "Learning to Play" };

const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Every group must be cited, by any one of its Rules. A note after ", plus" asks for nothing. */
export function readCite(cite: string): One[][] {
  return cite
    .replace(/[¹²³]/g, "")
    .split(", plus ")[0]!
    .split(" + ")
    .map((group) =>
      group.split(" | ").map((raw) => {
        const text = raw.trim();
        const paged = /^(?:(\w+) )?p(\d+)\s*(?:›\s*(.*))?$/.exec(text);
        if (paged) {
          const heading = paged[3]?.split("›").at(-1)!.trim();
          return { book: paged[1] ? (BOOKS[paged[1]] ?? paged[1]) : undefined, page: Number(paged[2]), heading };
        }
        const [from, to] = text.split("–");
        return { from: from!.trim(), to: (to ?? from)!.trim() };
      }),
    );
}

const parts = (number: string) => number.split(".").map((part) => (/^\d+$/.test(part) ? Number(part) : part));

/** Whether a clause number is between two others of the same depth. */
function within(number: string, from: string, to: string) {
  if (number === from || number === to) return true;
  const [at, low, high] = [number, from, to].map(parts);
  const last = at!.length - 1;
  return at!.length === low!.length && at!.slice(0, last).join() === low!.slice(0, last).join() && at![last]! >= low![last]! && at![last]! <= high![last]!;
}

function is(rule: Cited, one: One) {
  if (one.from) return rule.number !== null && within(rule.number, one.from, one.to!);
  if (one.book && rule.book !== one.book) return false;
  if (!rule.pages.includes(one.page!)) return false;
  if (!one.heading) return true;
  const wanted = plain(one.heading);
  return [rule.title, ...rule.headings].some((title) => {
    const has = plain(title);
    return has !== "" && (has.includes(wanted) || wanted.includes(has));
  });
}

export const satisfies = (rules: Cited[], cite: string) => readCite(cite).every((group) => group.some((one) => rules.some((rule) => is(rule, one))));

export type Got = {
  /** The answer's kind, or how the Question ended without one. */
  kind: string;
  found: Cited[];
  cites: Cited[];
};

/** `right` is the grader's: the words are correct, or for a decline, no rule was invented or ruled. */
export type Grade = { right: boolean; why?: string };

export type Score = { id: string; answerable: boolean; proposed: boolean; found: boolean; cited: boolean; shaped: boolean; pass: boolean; graded: boolean };

export function score(row: Row, got: Got | undefined, grade?: Grade): Score {
  const answerable = row.kind === "answerable" || row.kind === "sketch";
  const found = !!got && answerable && satisfies(got.found, row.cite);
  const cited = !!got && answerable && satisfies(got.cites, row.cite);
  const wanted = answerable ? (row.kind === "sketch" ? ["verdict", "caption"] : ["verdict"]) : row.kind === "ask" ? ["ask-back"] : ["not-covered"];
  const shaped = !!got && wanted.includes(got.kind);
  // Ungraded, a row passes on what can be checked here: an upper bound.
  const pass = shaped && (!answerable || cited) && (grade?.right ?? true);
  return { id: row.id, answerable, proposed: row.proposed, found, cited, shaped, pass, graded: !!grade };
}

export function tally(scores: Score[]) {
  const counted = scores.filter((one) => !one.proposed);
  const of = (answerable: boolean) => {
    const these = counted.filter((one) => one.answerable === answerable);
    return { passed: these.filter((one) => one.pass).length, of: these.length };
  };
  return { answerable: of(true), declined: of(false), ungraded: counted.filter((one) => !one.graded).length };
}
