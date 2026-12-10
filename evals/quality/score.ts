import { citesMet, resolveCites, type OutlineRule } from "./citations.ts";
import type { Grades, RowGrade } from "./grades.ts";
import type { RunRecord } from "./run.ts";
import type { TestRow } from "./testset.ts";

/**
 * Scoring a graded run against the bars in the spec (Testing Decisions, Mode 2):
 * - ≥80% of answerable Questions correct AND citing a right Rule;
 * - ≥80% of unanswerable Questions correctly declined (the decline only; a
 *   `gap` row fails if it states a ruling);
 * plus, on their own: helpful-and-labelled suggestions, median speed
 * (search / first words / full answer) and the Sketch kind chosen.
 * Denominators are the whole test set: a Question not run counts against.
 */

export const BAR_PERCENT = 80;

export type Bar = {
  percent: number;
  /** Null while some Questions are not run, not graded, or need their citation graded by hand. */
  met: boolean | null;
  undecided: string[];
};

export type RowScore = {
  id: string;
  game: string;
  answerable: boolean;
  ran: boolean;
  grade: RowGrade["grade"];
  /** Expected Rules (answerable) or near misses (unanswerable), matched in the imported outline. */
  expected: { groups: number[][]; unresolved: string[] };
  /** The automatic citation check; null when it can't tell (answerable rows only). */
  citeAuto: boolean | null;
  /** The grader's Cite if given, else the automatic check. */
  citeRight: boolean | null;
  /** Search supplied a right Rule to the model (answerable rows only). */
  rightRuleFound: boolean | null;
  /** The model said the Rulebook doesn't cover it. */
  declined: boolean | null;
};

export type Score = {
  accepted: boolean;
  rows: RowScore[];
  notRun: string[];
  ungraded: string[];
  /** Answerable rows whose citation the automatic check can't tell and the grader hasn't. */
  citesToGrade: string[];
  answerable: {
    total: number;
    correct: number;
    correctAndCited: number;
    rightRuleFound: number;
    wronglyDeclined: number;
    failed: number;
    bar: Bar;
  };
  unanswerable: {
    total: number;
    declined: number;
    gap: { total: number; declined: number };
    failed: number;
    bar: Bar;
  };
  suggestions: { graded: number; helpful: number };
  /** Medians in seconds over answered Questions; first words and full answer are timed from when the answer call starts. */
  speed: { answered: number; search: number | null; firstWords: number | null; full: number | null };
  sketches: { id: string; expected: string; chosen: string | null }[];
};

export function scoreRun(input: {
  rows: TestRow[];
  records: RunRecord[];
  outlines: Record<string, OutlineRule[]>;
  grades: Grades;
}): Score {
  const records = new Map(input.records.map((r) => [r.id, r]));
  const gradeOf = (id: string): RowGrade => input.grades.rows.get(id) ?? { grade: null, cite: null, suggestion: null, note: "" };

  const rows: RowScore[] = input.rows.map((row) => {
    const record = records.get(row.id);
    const expected = resolveCites(row.cite, input.outlines[row.game] ?? []);
    const grade = gradeOf(row.id);
    const cited = record?.cited.map((r) => r.id) ?? [];
    const citeAuto = row.answerable && record ? citesMet(expected, cited) : null;
    return {
      id: row.id,
      game: row.game,
      answerable: row.answerable,
      ran: record !== undefined,
      grade: grade.grade,
      expected,
      citeAuto,
      citeRight: row.answerable ? (grade.cite ?? citeAuto) : null,
      rightRuleFound: row.answerable && record ? citesMet(expected, record.supplied.map((r) => r.id)) : null,
      declined: record?.answer ? !record.answer.answerable : null,
    };
  });

  const answerable = rows.filter((r) => r.answerable);
  const unanswerable = rows.filter((r) => !r.answerable);
  const failed = (r: RowScore) => records.get(r.id)?.status === "failed";
  const notRun = rows.filter((r) => !r.ran).map((r) => r.id);
  const ungraded = rows.filter((r) => r.ran && r.grade === null).map((r) => r.id);
  const citesToGrade = answerable.filter((r) => r.ran && r.grade !== "N" && r.citeRight === null).map((r) => r.id);

  const correctAndCited = answerable.filter((r) => r.grade === "Y" && r.citeRight === true).length;
  const answerableUndecided = answerable
    .filter((r) => !r.ran || r.grade === null || (r.grade === "Y" && r.citeRight === null))
    .map((r) => r.id);
  const declined = unanswerable.filter((r) => r.grade === "P").length;
  const unanswerableUndecided = unanswerable.filter((r) => !r.ran || r.grade === null).map((r) => r.id);
  const gap = unanswerable.filter((r) => input.rows.find((t) => t.id === r.id)?.kind === "gap");

  const suggestionGrades = unanswerable.map((r) => gradeOf(r.id).suggestion).filter((s) => s !== null);

  const answered = input.records.filter((r) => r.status === "answered");
  const seconds = (values: (number | null)[]) => {
    const known = values.filter((v): v is number => v !== null);
    return known.length ? median(known) / 1000 : null;
  };

  const sketches = input.rows
    .filter((r) => r.sketch)
    .map((r) => ({ id: r.id, expected: r.sketch!, chosen: records.get(r.id)?.answer?.visual.kind ?? null }));

  return {
    accepted: input.grades.accepted,
    rows,
    notRun,
    ungraded,
    citesToGrade,
    answerable: {
      total: answerable.length,
      correct: answerable.filter((r) => r.grade === "Y").length,
      correctAndCited,
      rightRuleFound: answerable.filter((r) => r.rightRuleFound === true).length,
      wronglyDeclined: answerable.filter((r) => r.declined === true).length,
      failed: answerable.filter(failed).length,
      bar: bar(correctAndCited, answerable.length, answerableUndecided),
    },
    unanswerable: {
      total: unanswerable.length,
      declined,
      gap: { total: gap.length, declined: gap.filter((r) => r.grade === "P").length },
      failed: unanswerable.filter(failed).length,
      bar: bar(declined, unanswerable.length, unanswerableUndecided),
    },
    suggestions: { graded: suggestionGrades.length, helpful: suggestionGrades.filter((s) => s === true).length },
    speed: {
      answered: answered.length,
      search: seconds(answered.map((r) => r.timing.search)),
      firstWords: seconds(answered.map((r) => r.timing.firstWords)),
      full: seconds(answered.map((r) => r.timing.full)),
    },
    sketches,
  };
}

/** The prototype's median: the middle value, the upper one of an even count. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function bar(count: number, total: number, undecided: string[]): Bar {
  const percent = total ? Math.round((count / total) * 100) : 0;
  const met = undecided.length > 0 ? null : total > 0 && (count / total) * 100 >= BAR_PERCENT;
  return { percent, met, undecided };
}

const verdict = (b: Bar) =>
  b.met === null ? `undecided until ${b.undecided.length} more are run and graded` : b.met ? "met" : "not met";

const s = (value: number | null) => (value === null ? "–" : `${value.toFixed(1)} s`);

/** The score as Markdown, for score.md and the terminal. */
export function formatScore(score: Score): string {
  const a = score.answerable;
  const u = score.unanswerable;
  const rightSketches = score.sketches.filter((k) => k.chosen === k.expected);
  const wrongSketches = score.sketches
    .filter((k) => k.chosen !== k.expected)
    .map((k) => (score.notRun.includes(k.id) ? `${k.id} not run` : `${k.id} chose ${k.chosen ?? "nothing"}, not ${k.expected}`));
  const lines = [
    `- Correct and cited (bar ${BAR_PERCENT}%): ${a.correctAndCited}/${a.total} = ${a.bar.percent}%, ${verdict(a.bar)}`,
    `- Correctly declined (bar ${BAR_PERCENT}%): ${u.declined}/${u.total} = ${u.bar.percent}%, ${verdict(u.bar)}`,
    `- Correct (citations aside): ${a.correct}/${a.total}; search supplied a right Rule: ${a.rightRuleFound}/${a.total}; answerable but declined: ${a.wronglyDeclined}; failed: ${a.failed + u.failed}`,
    `- Gap rows declined without a ruling: ${u.gap.declined}/${u.gap.total}`,
    `- Helpful and labelled suggestions: ${score.suggestions.helpful}/${score.suggestions.graded} graded`,
    `- Median search ${s(score.speed.search)}, first words ${s(score.speed.firstWords)}, full answer ${s(score.speed.full)} (${score.speed.answered} answered)`,
    `- Sketch kind chosen right: ${rightSketches.length}/${score.sketches.length}${wrongSketches.length ? ` (${wrongSketches.join("; ")})` : ""}`,
  ];
  if (score.notRun.length) lines.push(`- Not run: ${score.notRun.join(", ")}`);
  if (score.ungraded.length) lines.push(`- Not graded: ${score.ungraded.join(", ")}`);
  if (score.citesToGrade.length) lines.push(`- Citations to grade by hand: ${score.citesToGrade.join(", ")}`);
  lines.push(`- Grades accepted by the Host: ${score.accepted ? "yes" : "no"}`);
  return `${lines.join("\n")}\n\nFirst words and full answer are timed from when the answer call starts (after search), as in the prototype.\n`;
}
