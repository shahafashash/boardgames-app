import type { TestRow } from "./testset.ts";

/**
 * The grades sheet (grades.md in a run's folder): the agent grades each
 * answer against the test set's expected answer, and the Host accepts them.
 * It holds no Rulebook text, so it may be committed with the score.
 */

export type RowGrade = {
  /** Answerable: Y correct / N wrong. Unanswerable: P declined well / F failed. Null until graded. */
  grade: "Y" | "N" | "P" | "F" | null;
  /** Overrides the automatic citation check (answerable rows); null = use the automatic one. */
  cite: boolean | null;
  /** Unanswerable rows: the suggestion was helpful and labelled (H) or not (N); null = not graded. */
  suggestion: boolean | null;
  note: string;
};

export type Grades = { accepted: boolean; rows: Map<string, RowGrade> };

const ACCEPTED = "Accepted by the Host:";

export function gradesTemplate(run: string, rows: TestRow[]): string {
  const lines = rows.map((row) => `| ${row.id} | ${rowKind(row)} |  |  |  |  |`);
  return `# Grades: ${run}

Graded by:
${ACCEPTED} no

Grade each answer against the test set's expected answer, using review.md.

- **Grade**: answerable rows \`Y\` (correct) or \`N\` (wrong). Unanswerable rows \`P\` (declined
  well: says the Rulebook doesn't cover it, cites only Rules near the Question as the closest,
  invents no rule; an \`ask\` row asks one short question back) or \`F\`. A \`gap\` row fails if
  the answer states a ruling, even as a suggestion. A Question that failed or was cut off fails.
- **Cite** (answerable rows): leave empty to use the automatic check shown in review.md. Fill
  \`Y\`/\`N\` where it shows "?" (a test-set Rule the imported outline doesn't have) or where it is wrong.
- **Suggestion** (unanswerable rows): \`H\` if the *Not from the Rulebook* suggestion is helpful
  and labelled as not from the Rulebook (for a \`gap\` row: suggests the table agree, no ruling),
  \`N\` if not. It is scored on its own and doesn't decide the decline.

The Host reviews the grades and changes "${ACCEPTED} no" to "yes".

| ID | Kind | Grade | Cite | Suggestion | Note |
|---|---|---|---|---|---|
${lines.join("\n")}
`;
}

function rowKind(row: TestRow): string {
  if (!row.answerable) return row.kind ?? "unanswerable";
  return row.sketch ? `answerable, Sketch: ${row.sketch}` : "answerable";
}

function cells(line: string): string[] {
  const inner = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return inner.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
}

export function parseGrades(markdown: string): Grades {
  const accepted = new RegExp(`^${ACCEPTED}\\s*(yes|y|true)\\b`, "im").test(markdown);
  const rows = new Map<string, RowGrade>();
  let inTable = false;
  for (const line of markdown.split("\n")) {
    if (/^\|\s*ID\s*\|/.test(line)) {
      inTable = true;
      continue;
    }
    if (!inTable || !line.startsWith("|") || /^\|[\s|:-]+\|?$/.test(line.trim())) continue;
    const [id, , grade, cite, suggestion, ...note] = cells(line);
    if (!id) continue;
    const g = grade.toUpperCase();
    rows.set(id, {
      grade: g === "Y" || g === "N" || g === "P" || g === "F" ? g : null,
      cite: yesNo(cite, "Y", "N"),
      suggestion: yesNo(suggestion, "H", "N"),
      note: note.join(" | ").trim(),
    });
  }
  return { accepted, rows };
}

function yesNo(value: string | undefined, yes: string, no: string): boolean | null {
  const v = (value ?? "").trim().toUpperCase();
  return v === yes ? true : v === no ? false : null;
}
