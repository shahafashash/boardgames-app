/**
 * The Question test set (evals/question-test-set.md), read from its Markdown
 * tables. Each `## <Game>` section holds an Answerable and an Unanswerable
 * table; the `## Sketch Questions` table names its Game in a column (by the
 * abbreviation the "How to read it" section defines, e.g. *StS*).
 */

export type SketchKind = "flowchart" | "scene" | "anatomy" | "grid";

/** What an unanswerable Question's answer should do after the decline. */
export type DeclineKind = "outside" | "gap" | "ask";

export type TestRow = {
  id: string;
  /** The Game as the test set names it (a section heading), e.g. "Slay the Spire". */
  game: string;
  question: string;
  /** The row whose Thread this Question continues (`↳ S05`), or null for a new Thread. */
  followUpOf: string | null;
  answerable: boolean;
  /** Unanswerable rows only. */
  kind: DeclineKind | null;
  /** The Sketch kind the model should choose (Sketch Questions only). */
  sketch: SketchKind | null;
  expected: string;
  /** The Rules a correct answer cites (answerable) or the near misses (unanswerable), as written: `A | B`, `A + B`. */
  cite: string;
};

const SKETCH_KINDS: Record<string, SketchKind> = {
  flowchart: "flowchart",
  "table scene": "scene",
  scene: "scene",
  "component anatomy": "anatomy",
  anatomy: "anatomy",
  grid: "grid",
};

const DECLINE_KINDS: DeclineKind[] = ["outside", "gap", "ask"];

/** A table row's cells; `\|` inside a cell is a literal `|`. */
function cells(line: string): string[] {
  const inner = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return inner.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
}

export function parseTestSet(markdown: string): TestRow[] {
  // "*StS* = *Slay the Spire* Rulebook": abbreviations the Sketch table uses for Games.
  const abbreviations = new Map<string, string>();
  for (const m of markdown.matchAll(/\*([^*\s]+)\* = \*([^*]+)\*/g)) abbreviations.set(m[1], m[2].trim());

  const rows: TestRow[] = [];
  let section = "";
  let table: "answerable" | "unanswerable" | null = null;
  let header: string[] | null = null;

  for (const line of markdown.split("\n")) {
    const h2 = /^## (.+)$/.exec(line);
    if (h2) {
      section = h2[1].trim();
      table = /sketch/i.test(section) ? "answerable" : null;
      header = null;
      continue;
    }
    const h3 = /^### (.+)$/.exec(line);
    if (h3) {
      table = /^unanswerable/i.test(h3[1].trim()) ? "unanswerable" : /^answerable/i.test(h3[1].trim()) ? "answerable" : null;
      header = null;
      continue;
    }
    if (!table || !line.startsWith("|")) continue;
    if (!header) {
      header = cells(line);
      continue;
    }
    if (/^\|[\s|:-]+\|?$/.test(line.trim())) continue; // the |---| line

    const values = cells(line);
    const cell = (...names: string[]) => {
      for (const name of names) {
        const i = header!.indexOf(name);
        if (i >= 0) return values[i] ?? "";
      }
      return "";
    };
    const id = cell("ID");
    if (!id) continue;

    const isSketch = /sketch/i.test(section);
    const game = isSketch ? gameNamed(cell("Game"), abbreviations) : section;
    const kindCell = cell("Kind").toLowerCase();
    const thread = cell("Thread").replace("↳", "").trim();
    rows.push({
      id,
      game,
      question: cell("Question"),
      followUpOf: thread || null,
      answerable: table === "answerable",
      kind: table === "unanswerable" ? (DECLINE_KINDS.find((k) => k === kindCell) ?? null) : null,
      sketch: isSketch ? (SKETCH_KINDS[kindCell] ?? null) : null,
      expected: cell("Expected answer", "Expected answer and Sketch", "Expected after the decline"),
      cite: table === "answerable" ? cell("Cite") : cell("Near miss"),
    });
  }
  return rows;
}

function gameNamed(value: string, abbreviations: Map<string, string>): string {
  return abbreviations.get(value) ?? value;
}

/**
 * The order to ask them in: test-set order, except that each follow-up is
 * asked right after the Question it continues (and that one's other follow-ups).
 */
export function runOrder(rows: TestRow[]): TestRow[] {
  const ids = new Set(rows.map((r) => r.id));
  const followUps = new Map<string, TestRow[]>();
  for (const row of rows) {
    if (row.followUpOf && ids.has(row.followUpOf)) {
      followUps.set(row.followUpOf, [...(followUps.get(row.followUpOf) ?? []), row]);
    }
  }
  const order: TestRow[] = [];
  const add = (row: TestRow) => {
    order.push(row);
    for (const next of followUps.get(row.id) ?? []) add(next);
  };
  for (const row of rows) if (!row.followUpOf || !ids.has(row.followUpOf)) add(row);
  return order;
}
