/**
 * Checking citations automatically: the test set names the Rules a correct
 * answer cites (`p12 › Player Turn › Start of Turn`, `LtP p5 › …`, `9.2.9`,
 * `7.7.1–7.7.4`; `A | B` either, `A + B` both). They are matched against the
 * outline of the Rulebook the Host imported (Rule ids, heading paths, clause
 * numbers, pages: no Rule text), the way the prototype matched them.
 */

/** A Rule of the imported Rulebook, as the run saves it. */
export type OutlineRule = {
  id: number;
  /** The document's file name, e.g. "Root Learning to Play.pdf". */
  document: string;
  path: string[];
  clause: string | null;
  pages: number[];
};

/** Each group lists the Rules any one of which counts; every group must be cited. */
export type ResolvedCites = { groups: number[][]; unresolved: string[] };

/** How a *Learning to Play* reference (`LtP p5 › …`) finds its document. */
const LEARNING_TO_PLAY = /learn|\bltp\b/i;

export function resolveCites(raw: string, outline: OutlineRule[]): ResolvedCites {
  const text = raw
    .replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰]/g, "")
    .replace(/,\s*plus\s+/gi, " + ")
    .replace(/\s+for the [^|+]*? part\b/gi, "");
  const groups: number[][] = [];
  const unresolved: string[] = [];
  for (const part of text.split(" + ")) {
    if (!part.trim()) continue;
    const found = new Set<number>();
    for (const alternative of part.split(" | ")) {
      const reference = alternative.trim();
      if (!reference) continue;
      const hits = matchReference(reference, outline);
      if (hits.length === 0) unresolved.push(reference);
      for (const id of hits) found.add(id);
    }
    groups.push(outline.filter((r) => found.has(r.id)).map((r) => r.id));
  }
  return { groups, unresolved };
}

/**
 * Whether the cited Rules include one of each group; null when it can't be
 * told automatically (a referenced Rule isn't in the outline: the grader decides).
 */
export function citesMet(resolved: ResolvedCites, cited: number[]): boolean | null {
  if (resolved.groups.length === 0 || resolved.unresolved.length > 0) return null;
  return resolved.groups.every((group) => group.some((id) => cited.includes(id)));
}

function matchReference(reference: string, outline: OutlineRule[]): number[] {
  const range = /^([A-Z]?\.?\d+(?:\.\d+)*)\s*[–-]\s*[A-Z]?\.?\d+(?:\.\d+)*$/.exec(reference);
  if (range) {
    const parent = range[1].split(".").slice(0, -1).join(".");
    return outline.filter((r) => r.clause?.startsWith(`${parent}.`)).map((r) => r.id);
  }

  const number = /^([A-Z]?\.?\d+(?:\.\d+)*)(?:\s|$)/.exec(reference);
  if (number && !/^p\d/.test(reference)) {
    const exact = outline.filter((r) => r.clause === number[1]);
    // A heading number without a Rule of its own names the clauses under it.
    return (exact.length ? exact : outline.filter((r) => r.clause?.startsWith(`${number[1]}.`))).map((r) => r.id);
  }

  const page = /^(LtP\s+)?p(\d+)(?:\s*\([^)]*\))?(?:\s*›\s*(.*))?$/.exec(reference);
  if (!page) return [];
  const onPage = outline.filter(
    (r) => r.pages.includes(Number(page[2])) && (!page[1] || LEARNING_TO_PLAY.test(r.document)),
  );
  const segments = (page[3] ?? "")
    .split("›")
    .map((s) => normal(withoutNote(s)))
    .filter(Boolean);
  for (const segment of segments.reverse()) {
    // The exact heading first (Weak, not Weak vs Vulnerable), with the entries split out of it.
    const exact = onPage.filter((r) => normal(withoutNote(r.path.at(-1) ?? "")) === segment);
    if (exact.length) {
      return onPage.filter((r) => exact.some((e) => r === e || startsWith(r.path, e.path))).map((r) => r.id);
    }
    const near = onPage.filter((r) => {
      const last = normal(withoutNote(r.path.at(-1) ?? ""));
      return normal(r.path.join(" ")).includes(segment) || (last.length >= 8 && segment.includes(last));
    });
    if (near.length) return near.map((r) => r.id);
  }
  return onPage.map((r) => r.id); // the page alone
}

const withoutNote = (s: string) => s.replace(/\s*\(.*$/, "");

const normal = (s: string) =>
  s
    .toLowerCase()
    .replace(/-/g, " ")
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const startsWith = (path: string[], prefix: string[]) =>
  path.length > prefix.length && prefix.every((p, i) => path[i] === p);
