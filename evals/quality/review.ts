import type { OutlineRule } from "./citations.ts";
import type { RunRecord } from "./run.ts";
import type { Score } from "./score.ts";
import type { TestRow } from "./testset.ts";

/**
 * review.md: each Question beside its expected answer, for the grader. It
 * holds the model's answers and quotes, which repeat Rulebook text, so it
 * stays out of git.
 */
export function reviewSheet(rows: TestRow[], records: RunRecord[], outlines: Record<string, OutlineRule[]>, score: Score): string {
  const byId = new Map(records.map((r) => [r.id, r]));
  const parts = [`# Review\n\nGrade in grades.md. Times: search, then first words and full answer from when the answer call starts.\n`];
  for (const row of rows) {
    const record = byId.get(row.id);
    const scored = score.rows.find((r) => r.id === row.id)!;
    const outline = new Map((outlines[row.game] ?? []).map((r) => [r.id, r]));
    const name = (id: number) => {
      const r = outline.get(id);
      return r ? `${r.path.join(" › ")} (p. ${r.pages.join(", ")})` : `Rule ${id}`;
    };
    const kind = row.answerable ? (row.sketch ? `answerable, Sketch: ${row.sketch}` : "answerable") : row.kind;
    const lines = [`## ${row.id} · ${row.game} · ${kind}`, ""];
    lines.push(`**Question:** ${row.question}${row.followUpOf ? ` (follow-up in ${row.followUpOf}'s Thread)` : ""}`);
    lines.push(`**Expected:** ${row.expected}`);
    const groups = scored.expected.groups.map((g) => (g.length ? g.map(name).join(" or ") : "–")).join(" **and** ");
    const missing = scored.expected.unresolved.length ? ` — not in the imported outline: ${scored.expected.unresolved.join("; ")}` : "";
    lines.push(`**${row.answerable ? "Expected Rules" : "Near misses"}:** ${row.cite} → ${groups || "–"}${missing}`);
    lines.push("");
    if (!record) {
      lines.push("_Not run._");
    } else if (!record.answer) {
      lines.push(`_Failed: ${record.problem}_`);
    } else {
      const a = record.answer;
      lines.push(`**Answer** (answerable: ${a.answerable ? "yes" : "no"}; quote found: ${a.quoteFound === null ? "no quote" : a.quoteFound ? "yes" : "NO"})`);
      if (a.quote) lines.push(`> ${a.quote}`);
      lines.push("", a.answer, "");
      if (a.askBack) lines.push(`**Question back:** ${a.askBack}`);
      if (a.suggestion) lines.push(`**Not from the Rulebook:** ${a.suggestion}`);
      const check = scored.citeAuto === null ? "?" : scored.citeAuto ? "✓" : "✗";
      lines.push(`**Cited:** ${record.cited.map((r) => r.citation).join("; ") || "nothing"}${row.answerable ? ` — automatic check: ${check}` : ""}`);
      if (row.answerable) lines.push(`**Search supplied a right Rule:** ${scored.rightRuleFound === null ? "?" : scored.rightRuleFound ? "yes" : "no"}`);
      lines.push(`**Sketch:** ${a.visual.kind}${a.visual.brief ? ` — ${a.visual.brief}` : ""}${row.sketch ? ` (expected: ${row.sketch})` : ""}`);
    }
    if (record) {
      const t = record.timing;
      const s = (ms: number | null) => (ms === null ? "–" : `${(ms / 1000).toFixed(1)} s`);
      lines.push(`**Time:** search ${s(t.search)}, first words ${s(t.firstWords)}, full answer ${s(t.full)}`);
    }
    parts.push(lines.join("\n"));
  }
  return `${parts.join("\n\n")}\n`;
}
