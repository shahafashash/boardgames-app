import "server-only";
import type { RuleDraft } from "./rules";

/**
 * Links between the Rules of one Rulebook (all its documents), found after the
 * Rules are built. Rule search (#29) uses them: a clause citing a candidate joins
 * the pool, and a general Rule brings the faction Rules that change it.
 *
 * - `reference`: the Rule's text cites a clause number ("see 1.1.2", "(4.3.5.II)").
 *   A sub-clause reference opens its clause; a numbered heading that is not a Rule
 *   of its own opens the Rules under it.
 * - `exception`: a faction or character Rule changes a general Rule.
 */

export type LinkKind = "reference" | "exception";
/** `from` and `to` index the Rules passed in. */
export type Link = { from: number; to: number; kind: LinkKind };

/** "9.2.9", "4.3", "G.4", also when followed by a sub-clause (".II.b"); not part of a longer number. */
const CITED = /(?<![\w.])((?:\d+|[A-Z])(?:\.\d+){1,2})(?![\d])/g;
/** A clause number opening a paragraph. */
const OPENING = /^((?:\d+|[A-Z])(?:\.\d+){1,2})\.?\s/;

export function linkRules(rules: (Pick<RuleDraft, "clause" | "path" | "paragraphs"> & { kind: string })[]): Link[] {
  // A clause Rule holds its own number, and those of clauses merged into it in review.
  const own = rules.map((r) =>
    r.clause ? [r.clause, ...r.paragraphs.flatMap((p) => OPENING.exec(p.text)?.[1] ?? [])] : [],
  );
  const byNumber = (number: string) => {
    const exact = own.flatMap((numbers, i) => (numbers.includes(number) ? [i] : []));
    return exact.length > 0 ? exact : own.flatMap((numbers, i) => (numbers.some((n) => n.startsWith(`${number}.`)) ? [i] : []));
  };
  const links: Link[] = [];
  const seen = new Set<string>();
  const add = (link: Link) => {
    const key = `${link.from} ${link.to} ${link.kind}`;
    if (link.from !== link.to && !seen.has(key)) {
      seen.add(key);
      links.push(link);
    }
  };

  rules.forEach((rule, from) => {
    for (const paragraph of rule.paragraphs) {
      for (const match of paragraph.text.matchAll(CITED)) {
        for (const to of byNumber(match[1])) add({ from, to, kind: "reference" });
      }
    }
  });

  // Exceptions: a faction Rule changes the general Rules it cites, or else the
  // general Rule most like it (when one is like it enough).
  const exceptions = rules.flatMap((r, i) => (isException(r) ? [i] : []));
  if (exceptions.length === 0) return links;
  const chapter = (r: { clause?: string }) => r.clause?.split(".")[0];
  // General Rules: the clauses before the first faction's chapter.
  const factionChapters = new Set(exceptions.map((i) => chapter(rules[i])));
  const general = rules.flatMap((r, i) =>
    r.clause && r.kind === "clause" && i < exceptions[0] && !factionChapters.has(chapter(r)) ? [i] : [],
  );
  const vectors = tfIdf(rules.map((r) => termsOf(r)));
  for (const from of exceptions) {
    const cited = links.filter((l) => l.from === from && l.kind === "reference" && general.includes(l.to)).map((l) => l.to);
    if (cited.length > 0) {
      for (const to of cited) add({ from, to, kind: "exception" });
      continue;
    }
    let best: { to: number; score: number } | undefined;
    for (const to of general) {
      const score = cosine(vectors[from], vectors[to]);
      if (score >= LIKE_ENOUGH && (!best || score > best.score)) best = { to, score };
    }
    if (best) add({ from, to: best.to, kind: "exception" });
  }
  return links;
}

/** A Rule under a "Faction Rules and Abilities" (or character …) heading. */
const EXCEPTION_HEADING = /\b(faction|character)s?\b.*\b(rules?|abilit(y|ies)|powers?)\b/i;
/** How alike (TF-IDF cosine) a faction Rule and a general Rule must be to link them. */
const LIKE_ENOUGH = 0.2;

export function isException(rule: Pick<RuleDraft, "clause" | "path">): boolean {
  return !!rule.clause && rule.path.slice(0, -1).some((heading) => EXCEPTION_HEADING.test(heading));
}

const STOP_WORDS = new Set(
  "the and for are but not you your yours their they them this that with from into onto than then when what which who whom any all each may must can one two its has have had was were will would also only other instead unlike".split(" "),
);

/** A Rule's words for comparing: its own title (counted twice) and text, lowercased, plurals folded. */
function termsOf(rule: Pick<RuleDraft, "path" | "paragraphs">): string[] {
  const words = (text: string) =>
    (text.toLowerCase().match(/\p{L}{3,}/gu) ?? []).filter((w) => !STOP_WORDS.has(w)).map((w) => w.replace(/(?<=\w{3})(es|s)$/, ""));
  const title = words(rule.path.at(-1)?.replace(/^\S+\s/, "") ?? "");
  return [...title, ...title, ...rule.paragraphs.flatMap((p) => words(p.text))];
}

function tfIdf(documents: string[][]): Map<string, number>[] {
  const df = new Map<string, number>();
  for (const terms of documents) for (const term of new Set(terms)) df.set(term, (df.get(term) ?? 0) + 1);
  return documents.map((terms) => {
    const vector = new Map<string, number>();
    for (const term of terms) vector.set(term, (vector.get(term) ?? 0) + 1);
    for (const [term, tf] of vector) vector.set(term, tf * Math.log(1 + documents.length / df.get(term)!));
    return vector;
  });
}

function cosine(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0;
  for (const [term, weight] of a) dot += weight * (b.get(term) ?? 0);
  const norm = (v: Map<string, number>) => Math.sqrt([...v.values()].reduce((n, w) => n + w * w, 0));
  return dot === 0 ? 0 : dot / (norm(a) * norm(b));
}
