// The quality check (spec #20, Testing Decisions, Mode 2): manual, on the
// Host's laptop, with the real models. Not part of CI. See README.md,
// "Quality check".
//
//   npm run quality -- run   [--app URL] [--run DIR] [--only ID,ID] [--game "Test-set name=Library name or id"]
//   npm run quality -- score [--run DIR]

import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { OutlineRule } from "./citations.ts";
import { gradesTemplate, parseGrades } from "./grades.ts";
import { reviewSheet } from "./review.ts";
import { findGames, httpApp, runQuestions, RunProblem, type RunRecord } from "./run.ts";
import { formatScore, scoreRun } from "./score.ts";
import { parseTestSet, runOrder, type TestRow } from "./testset.ts";

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    app: { type: "string", default: "http://localhost:3000" },
    run: { type: "string" },
    only: { type: "string" },
    game: { type: "string", multiple: true, default: [] },
    member: { type: "string", default: "Quality check" },
    "test-set": { type: "string", default: "evals/question-test-set.md" },
  },
});

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const dir = values.run ?? join("evals", "runs", today());
const files = {
  answers: join(dir, "answers.jsonl"),
  outline: join(dir, "outline.json"),
  review: join(dir, "review.md"),
  grades: join(dir, "grades.md"),
  score: join(dir, "score.md"),
};

const allRows = runOrder(parseTestSet(readFileSync(values["test-set"]!, "utf8")));

function readRecords(): RunRecord[] {
  if (!existsSync(files.answers)) return [];
  const latest = new Map<string, RunRecord>();
  for (const line of readFileSync(files.answers, "utf8").split("\n")) {
    if (!line.trim()) continue;
    const record = JSON.parse(line) as RunRecord;
    latest.set(record.id, record); // a Question asked again replaces its earlier attempt
  }
  return [...latest.values()];
}

function readOutlines(): Record<string, OutlineRule[]> {
  if (!existsSync(files.outline)) return {};
  const saved = JSON.parse(readFileSync(files.outline, "utf8")) as Record<string, { rules: OutlineRule[] }>;
  return Object.fromEntries(Object.entries(saved).map(([game, g]) => [game, g.rules]));
}

/** Score what there is, refresh review.md and score.md, and print the score. */
function score() {
  const records = readRecords();
  const outlines = readOutlines();
  if (!existsSync(files.grades)) writeFileSync(files.grades, gradesTemplate(dir, allRows));
  const grades = parseGrades(readFileSync(files.grades, "utf8"));
  const result = scoreRun({ rows: allRows, records, outlines, grades });
  writeFileSync(files.review, reviewSheet(allRows, records, outlines, result));
  const report = formatScore(result);
  writeFileSync(files.score, `# Quality check: ${dir}\n\n${report}`);
  console.log(`\n${report}\nWrote ${files.score}, ${files.review} and ${files.grades}.`);
}

/** The rows to ask: all, or those named with --only plus the Questions their Threads start with. */
function selectedRows(): TestRow[] {
  if (!values.only) return allRows;
  const wanted = new Set(values.only.split(",").map((s) => s.trim()).filter(Boolean));
  const unknown = [...wanted].filter((id) => !allRows.some((r) => r.id === id));
  if (unknown.length) throw new RunProblem(`Not in the test set: ${unknown.join(", ")}`);
  for (let added = true; added; ) {
    added = false;
    for (const row of allRows) {
      if (wanted.has(row.id) && row.followUpOf && !wanted.has(row.followUpOf)) {
        wanted.add(row.followUpOf);
        added = true;
      }
    }
  }
  return allRows.filter((r) => wanted.has(r.id));
}

async function run() {
  const rows = selectedRows();
  const chosen = Object.fromEntries(
    (values.game ?? []).map((g) => {
      const eq = g.indexOf("=");
      if (eq < 0) throw new RunProblem(`--game takes "Test-set name=Library name or id", not "${g}"`);
      return [g.slice(0, eq).trim(), g.slice(eq + 1).trim()];
    }),
  );
  const send = httpApp(values.app!);
  const names = [...new Set(rows.map((r) => r.game))];
  const games = await findGames(send, names, chosen);
  mkdirSync(dir, { recursive: true });

  const saved = existsSync(files.outline) ? JSON.parse(readFileSync(files.outline, "utf8")) : {};
  for (const [name, game] of games) saved[name] = { gameId: game.id, name: game.name, rules: game.outline };
  writeFileSync(files.outline, JSON.stringify(saved, null, 1));
  for (const [name, game] of games) console.log(`${name}: Library Game "${game.name}" (${game.outline.length} Rules)`);

  const done = new Map(readRecords().map((r) => [r.id, r]));
  const toAsk = rows.filter((r) => done.get(r.id)?.status !== "answered");
  console.log(`Asking ${toAsk.length} Questions (${rows.length - toAsk.length} already answered in ${dir}), one at a time.\n`);

  await runQuestions({
    send,
    rows,
    games,
    member: values.member!,
    done,
    onRecord(record) {
      appendFileSync(files.answers, `${JSON.stringify(record)}\n`);
      const t = record.timing;
      const s = (ms: number | null) => (ms === null ? "  –  " : `${(ms / 1000).toFixed(1).padStart(5)}s`);
      const what = record.answer ? (record.answer.answerable ? "answered" : "declined") : `FAILED: ${record.problem}`;
      console.log(`${record.id.padEnd(5)} search ${s(t.search)}  first words ${s(t.firstWords)}  full ${s(t.full)}  ${what}`);
    },
  });
}

async function main() {
  const command = positionals[0];
  if (command === "run") {
    try {
      await run();
    } finally {
      if (existsSync(dir)) score();
    }
  } else if (command === "score") {
    if (!existsSync(files.answers)) throw new RunProblem(`No answers in ${dir}: run first, or pass --run DIR`);
    score();
  } else {
    console.log("Usage: npm run quality -- run [--app URL] [--run DIR] [--only ID,ID] [--game \"Name=Library name or id\"]\n       npm run quality -- score [--run DIR]");
    process.exitCode = 2;
  }
}

main().catch((error) => {
  console.error(error instanceof RunProblem ? `\n${error.message}` : error);
  process.exitCode = 1;
});
