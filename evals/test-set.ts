// The Question test set (question-test-set.md), read as it is written.

/** "outside", "gap" and "ask" are the ways of not answering; the others have an answer. */
export type Kind = "answerable" | "sketch" | "outside" | "gap" | "ask";

export type Row = {
  id: string;
  game: string;
  kind: Kind;
  /** The row whose Thread this one continues. */
  follows: string | null;
  question: string;
  expected: string;
  /** The Cite column of an answerable row. */
  cite: string;
  /** Awaiting the Host: run and shown, never counted against the bars. */
  proposed: boolean;
};

const GAMES: Record<string, string> = { StS: "Slay the Spire" };

/** A table line's cells; "\|" is a pipe within one. */
const cells = (line: string) =>
  line
    .split(/(?<!\\)\|/)
    .slice(1, -1)
    .map((cell) => cell.replace(/\\\|/g, "|").trim());

export function readTestSet(markdown: string): Row[] {
  const rows: Row[] = [];
  let game = "";
  let columns: string[] = [];
  for (const line of markdown.split("\n")) {
    if (line.startsWith("## ")) game = line.slice(3).trim();
    if (!line.startsWith("|")) {
      columns = [];
      continue;
    }
    const values = cells(line);
    if (values[0] === "ID") {
      columns = values;
      continue;
    }
    if (!columns.length || /^-*$/.test(values[0]!)) continue;
    const at = (name: string) => values[columns.indexOf(name)] ?? "";
    const sketch = columns.includes("Game");
    const answerable = columns.includes("Cite") && !sketch;
    rows.push({
      id: at("ID"),
      game: sketch ? (GAMES[at("Game")] ?? at("Game")) : game,
      kind: sketch ? "sketch" : answerable ? "answerable" : (at("Kind") as Kind),
      follows: /↳\s*(\w+)/.exec(at("Thread"))?.[1] ?? null,
      question: at("Question"),
      expected: at("Expected answer") || at("Expected answer and Sketch") || at("Expected after the decline"),
      cite: at("Cite"),
      proposed: at("Valid").startsWith("proposed"),
    });
  }
  return rows;
}

/** The rows asked for, with the ones their Threads start from, in the set's order. */
export function select(rows: Row[], only: string[]) {
  if (!only.length) return rows;
  const wanted = new Set<string>();
  const add = (id: string | null) => {
    const row = rows.find((one) => one.id === id);
    if (!row) return;
    wanted.add(row.id);
    add(row.follows);
  };
  only.forEach(add);
  return rows.filter((row) => wanted.has(row.id));
}
