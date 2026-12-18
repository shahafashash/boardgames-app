// Rule search: finds a Game's Rules by a word or a number, without the model. The model's search
// (#105) starts from the same passages and ranking.
import type { IndexTerm, RuleHit, Search } from "../../shared/search.ts";
import { matches, sought, words, type Sought } from "../../shared/words.ts";
import type { openRulebooks } from "../rulebooks/index.ts";
import { rank } from "./keyword.ts";
import { clauseOf, indexEntries, type Entry } from "./terms.ts";

type Rulebooks = ReturnType<typeof openRulebooks>;
type Book = ReturnType<Rulebooks["searchable"]>[number];
type Found = { book: Book; rule: Book["rules"][number] };

/** How many Rules a phone is sent, and how many are offered when none has all the words. */
const MOST = 20;
const MOST_PARTIAL = 4;
const MOST_TERMS = 6;
/** About two lines of a phone, and how much of them comes before the word found. */
const SNIPPET = 200;
const LEAD = 60;

/** "4.3", "§ 4.3.5.II" or "G.4". */
const ASKED_NUMBER = /^§?\s*(\d+(?:\.\w+)*|[a-z](?:\.\w+)+)\.?$/i;

const bodyOf = ({ text, subs }: Found["rule"]) => [text, ...subs.map((sub) => sub.text)].join(" ").replaceAll("\n", " ");

/** A Rule as its words are searched: with the headings it sits under, and any errata on it. */
export const passage = (rule: Found["rule"], errata: { text: string }[] = []) =>
  [rule.number, rule.title, ...rule.path.map((h) => h.title), bodyOf(rule), ...errata.map((note) => note.text.replaceAll("\n", " "))].join(" ");

function snippet(body: string, wanted: Sought[]) {
  if (body.length <= SNIPPET) return body;
  const first = [...body.matchAll(/\S+/g)].find((match) => words(match[0]).some((word) => wanted.some((one) => matches(word, one))));
  const at = Math.max((first?.index ?? 0) - LEAD, 0);
  const from = at === 0 ? 0 : body.indexOf(" ", at) + 1;
  const to = from + SNIPPET >= body.length ? body.length : body.lastIndexOf(" ", from + SNIPPET);
  return `${from ? "…" : ""}${body.slice(from, to)}${to < body.length ? "…" : ""}`;
}

const hit = ({ book, rule }: Found, wanted: Sought[], errata: { book: string; text: string }[]): RuleHit => ({
  id: rule.id,
  number: rule.number,
  title: rule.title,
  path: rule.path,
  page: rule.page,
  book: { id: book.id, name: book.name },
  // Errata wins: the old words aren't shown as what the Rule says.
  snippet: snippet(errata.length ? errata.map((note) => note.text).join(" ").replaceAll("\n", " ") : bodyOf(rule), wanted),
  ...(errata.length && { correctedBy: errata[0]!.book }),
});

export function openRuleSearch(rulebooks: Rulebooks) {
  // A document's id is never used again and what was read of it never changes.
  const indexes = new Map<number, Entry[]>();
  const indexOf = (book: Book) => {
    let entries = indexes.get(book.id);
    if (!entries) indexes.set(book.id, (entries = indexEntries(book.lines())));
    return entries;
  };

  /** The clause asked for, and those under it. */
  function byNumber(all: Found[], asked: string) {
    const number = clauseOf(asked.toUpperCase());
    const exact = all.filter(({ rule }) => rule.number === number);
    return [...exact, ...all.filter(({ rule }) => rule.number?.startsWith(`${number}.`))];
  }

  /** The index entries with every word, the shortest first, each with the Rules it points at. */
  function terms(books: Book[], wanted: Sought[]): IndexTerm[] {
    const found = books.flatMap((book) => {
      const all = book.rules.map((rule) => ({ book, rule }));
      return indexOf(book).flatMap(({ term, refs }) => {
        const named = words(term);
        if (!wanted.every((one) => named.some((word) => matches(word, one)))) return [];
        // A heading that isn't a Rule itself is read from the first one under it.
        const to = refs.flatMap((ref) => byNumber(all, ref).slice(0, 1).map(({ rule }) => ({ id: rule.id, number: ref, title: rule.title })));
        return to.length ? [{ term, book: { id: book.id, name: book.name }, refs: to }] : [];
      });
    });
    return found.sort((a, b) => words(a.term).length - words(b.term).length);
  }

  return {
    look(gameId: number, query: string): Search {
      const books = rulebooks.searchable(gameId);
      const all: Found[] = books.flatMap((book) => book.rules.map((rule) => ({ book, rule })));
      const numbered = all.some(({ rule }) => rule.number !== null);
      const links = rulebooks.links(gameId);
      const errata = ({ rule }: Found) => links.get(rule.id)?.correctedBy ?? [];
      const results = (found: Found[], wanted: Sought[], more: { terms?: IndexTerm[]; partial?: boolean; byNumber?: boolean } = {}): Search => ({
        terms: more.terms ?? [],
        rules: found.slice(0, more.partial ? MOST_PARTIAL : MOST).map((one) => hit(one, wanted, errata(one))),
        total: more.partial ? Math.min(found.length, MOST_PARTIAL) : found.length,
        partial: more.partial ?? false,
        byNumber: more.byNumber ?? false,
        numbered,
      });

      const number = ASKED_NUMBER.exec(query.trim())?.[1];
      const clauses = number ? byNumber(all, number) : [];
      if (clauses.length) return results(clauses, [], { byNumber: true });

      const wanted = sought(query);
      if (!wanted.length) return results([], wanted);
      const pointed = terms(books, wanted);
      const fromIndex = new Set(pointed.flatMap((term) => term.refs.map((ref) => ref.id)));

      /** Where the words are says most: the index's choice, then the name, then the words. */
      const tier = ({ rule }: Found) => {
        if (fromIndex.has(rule.id)) return 2;
        const name = words(rule.title);
        return wanted.every((one) => name.some((word) => matches(word, one))) ? 1 : 0;
      };
      const ranked = new Map(rank(all.map((one) => passage(one.rule, errata(one))), wanted).map((one) => [one.at, one]));
      const scored = all.flatMap((found, at) => {
        const own = ranked.get(at);
        const whole = own?.has === wanted.length || fromIndex.has(found.rule.id);
        return own || whole ? [{ found, whole, has: own?.has ?? 0, tier: tier(found), score: own?.score ?? 0 }] : [];
      });
      const whole = scored.filter((one) => one.whole);
      const chosen = whole.length ? whole : scored;
      chosen.sort((a, b) => (whole.length ? b.tier - a.tier : b.has - a.has) || b.score - a.score);
      return results(chosen.map((one) => one.found), wanted, { terms: pointed.slice(0, MOST_TERMS), partial: !whole.length && chosen.length > 0 });
    },
  };
}
