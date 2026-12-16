// The links among a Game's Rules (#10): printed references to their Rule, errata to the Rule it
// corrects, and a faction's or character's Rules to the general Rule they change. Worked out from the
// words each time, so they always match the documents there are.
import type { DocumentKind, Heading, LinkedRule, RuleLinks } from "../../shared/rules.ts";

export type LinkRule = { id: number; number: string | null; title: string; path: Heading[]; page: number; text: string; subs: { mark: string; text: string }[] };
export type LinkBook = { name: string; kind: DocumentKind; rules: LinkRule[] };

/** "9.2.9", "9.2.9.II" or "4.3.1.IIb". */
const NUMBER = /(?<![\w.])((?:\d{1,3}|[A-Z])(?:\.\d{1,3}){1,2})(?:\.([IVX]{1,5})([a-z])?(?!\w))?(?!\w|\.\d)/g;
/** "section 9", "see G": a bare number is only a reference when said to be one. */
const SECTION = /(?:\b(?:section|see)|§)\s*(\d{1,3}|[A-Z])(?!\w|\.\w)/g;
const PAGE = /\b(?:pages?|pp?\.)\s*(\d{1,3})\b/gi;
const SEE = /\bsee (?:the )?["“]?/gi;

const SPECIAL_TOP = /\b(faction|character)s?\b/i;
const OWN_RULES = /\b(faction|character|class|hero) (rules|abilities)\b/i;
const OWN_PART = /\b(faction|character|class|hero) (rules|abilities|setup)\b/i;
/** Words that say a general Rule doesn't hold here. */
const EXCEPTION = /\b(instead|unlike|except|ignor\w*|rather than|regardless|even if|cannot|can't|does not|doesn't|never|treats?)\b/i;

const same = (a: string) => a.trim().toLowerCase();
const strings = (rule: LinkRule) => [rule.text, ...rule.subs.map((sub) => sub.text)];
const sentences = (rule: LinkRule) => strings(rule).flatMap((text) => text.split(/(?<=[.!?])\s+|\n/));

/** Where to look, in order: a Rulebook's words settle what a reference means. */
const ORDER: DocumentKind[] = ["rulebook", "learn-to-play", "errata"];

function numbered(books: LinkBook[], number: string) {
  for (const book of books) {
    // A section's heading may have no words of its own: then its first Rule.
    const found = book.rules.find((rule) => rule.number === number) ?? book.rules.find((rule) => rule.number?.startsWith(`${number}.`));
    if (found) return found;
  }
}

function subAt(rule: LinkRule, numeral?: string, letter?: string) {
  if (!numeral) return null;
  let at = rule.subs.findIndex((sub) => sub.mark === numeral);
  if (at >= 0 && letter) {
    const under = rule.subs.findIndex((sub, i) => i > at && sub.mark === letter);
    if (under >= 0) at = under;
  }
  return at < 0 ? null : at;
}

/** The references in some words, in order, with the Rules they lead to. `within` is where to look. */
function references(words: string, within: LinkBook[]) {
  const found: { at: number; text: string; to: LinkRule; sub: number | null }[] = [];
  const add = (at: number, text: string, to: LinkRule | undefined, sub: number | null = null) => {
    if (to && !found.some((other) => at < other.at + other.text.length && other.at < at + text.length)) found.push({ at, text, to, sub });
  };
  for (const match of words.matchAll(NUMBER)) {
    const to = numbered(within, match[1]!);
    if (to) add(match.index, match[0], to, subAt(to, match[2], match[3]));
  }
  for (const match of words.matchAll(SECTION)) add(match.index, match[0], numbered(within, match[1]!));
  // Pages and headings are the book's own.
  const own = within[0]?.rules ?? [];
  for (const match of words.matchAll(PAGE)) add(match.index, match[0], own.find((rule) => rule.page === Number(match[1])));
  for (const match of words.matchAll(SEE)) {
    const rest = words.slice(match.index + match[0].length);
    const named = own
      .filter((rule) => rule.title.length > 2 && same(rest.slice(0, rule.title.length)) === same(rule.title) && !/^\w/.test(rest.slice(rule.title.length)))
      .sort((a, b) => b.title.length - a.title.length)[0];
    if (named) add(match.index, match[0] + rest.slice(0, named.title.length), named);
  }
  return found.sort((a, b) => a.at - b.at);
}

export function linkRules(books: LinkBook[]) {
  const sorted = [...books].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  const printed = sorted.filter((book) => book.kind !== "errata");
  const links = new Map<number, RuleLinks>(books.flatMap((book) => book.rules.map((rule) => [rule.id, { refs: [], corrects: [], correctedBy: [], changes: [], changedBy: [] }])));
  const bookOf = new Map(books.flatMap((book) => book.rules.map((rule) => [rule.id, book.name])));
  const linked = ({ id, number, title }: LinkRule): LinkedRule => ({ id, number, title, book: bookOf.get(id)! });

  /** Its own book first; a note's references are to what it is a note on. */
  const lookIn = (book: LinkBook) => (book.kind === "errata" ? printed : [book, ...printed.filter((other) => other !== book)]);

  for (const book of books) {
    for (const rule of book.rules) {
      const refs = links.get(rule.id)!.refs;
      for (const words of strings(rule)) {
        for (const { text, to, sub } of references(words, lookIn(book))) {
          if (to.id !== rule.id && !refs.some((ref) => ref.text === text)) refs.push({ text, rule: to.id, sub });
        }
      }
    }
  }

  /** The Rule called this: by its own title, or the first under a heading of that name. */
  const titled = (within: LinkRule[], title: string) =>
    within.find((rule) => same(rule.title) === same(title)) ?? within.find((rule) => rule.path.some((heading) => same(heading.title) === same(title)));

  for (const book of books.filter((one) => one.kind === "errata")) {
    for (const note of book.rules) {
      const numbers = (words: string) => references(words, printed).filter((ref) => ref.text.match(NUMBER));
      let targets = numbers(note.title).map((ref) => ref.to);
      if (targets.length === 0) targets = numbers(note.text).slice(0, 1).map((ref) => ref.to);
      if (targets.length === 0) {
        const names = [note.title, ...note.path.map((heading) => heading.title).reverse()];
        const page = [...`${note.title} ${note.text}`.matchAll(PAGE)][0]?.[1];
        for (const other of printed) {
          // With a page given, a Rule there whose name the note's name holds ("p. 3, Ambush").
          const found =
            (page && other.rules.find((rule) => rule.page === Number(page) && same(note.title).includes(same(rule.title)))) ||
            names.map((name) => titled(other.rules, name)).find(Boolean);
          if (found) {
            targets = [found];
            break;
          }
        }
      }
      for (const target of new Set(targets)) {
        links.get(note.id)!.corrects.push(linked(target));
        links.get(target.id)!.correctedBy.push({ ...linked(note), text: strings(note).filter(Boolean).join("\n") });
      }
    }
  }

  /** The top heading a Rule sits under. */
  const top = (rule: LinkRule) => rule.path[0]?.title ?? rule.title;
  const headings = (rule: LinkRule) => [...rule.path.map((heading) => heading.title), rule.title];
  const special = new Map(
    printed.map((book) => [book, new Set(book.rules.filter((rule) => SPECIAL_TOP.test(top(rule)) || headings(rule).some((title) => OWN_PART.test(title))).map(top))]),
  );
  const general = printed.map((book) => ({ ...book, rules: book.rules.filter((rule) => !special.get(book)!.has(top(rule))) }));
  const isGeneral = new Set(general.flatMap((book) => book.rules.map((rule) => rule.id)));

  for (const book of printed) {
    for (const rule of book.rules.filter((one) => special.get(book)!.has(top(one)))) {
      const targets = new Set<LinkRule>();
      const namesake = general.map((other) => titled(other.rules, rule.title)).find(Boolean);
      if (namesake) targets.add(namesake);
      // Among a faction's own abilities every general Rule named is one it bends; elsewhere the words must say so.
      const abilities = headings(rule).some((title) => OWN_RULES.test(title));
      for (const sentence of sentences(rule)) {
        if (!abilities && !EXCEPTION.test(sentence)) continue;
        for (const { to } of references(sentence, lookIn(book))) if (isGeneral.has(to.id)) targets.add(to);
      }
      for (const target of targets) {
        links.get(rule.id)!.changes.push(linked(target));
        links.get(target.id)!.changedBy.push(linked(rule));
      }
    }
  }
  return links;
}
