import "server-only";
import { ApiError } from "./http";
import { gameNightAt, type Member } from "./members";
import { questionView, type QuestionView } from "./questions";
import { runtime } from "./runtime";
import { carriedBefore, threadChanged } from "./threads";

/**
 * Wrong-answer flags: any Member can flag an answer as wrong and any Member
 * can unflag it. A flagged answer stays in its Thread (phones show a warning
 * with it), is no longer suggested while typing, and is exported for the
 * Question test set.
 */

const MAX_NOTE = 500;

/** Flag a Question's answer as wrong (`{ note? }`: what is wrong). Flagging again replaces the flag. */
export function flagAnswer(member: Member, questionId: number, body: Record<string, unknown>): QuestionView {
  const { note } = body;
  if (note !== undefined && note !== null && typeof note !== "string") throw new ApiError(400, "The note is text");
  const trimmed = typeof note === "string" ? note.trim().replace(/\s+/g, " ") : "";
  if (trimmed.length > MAX_NOTE) throw new ApiError(400, `Keep the note under ${MAX_NOTE} characters`);
  const question = questionView(questionId);
  if (question.status !== "answered") throw new ApiError(409, "Only an answer can be flagged");

  const rt = runtime();
  rt.storage
    .prepare(
      `INSERT INTO answer_flag (question_id, member_id, member_name, note, flagged_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (question_id) DO UPDATE SET member_id = excluded.member_id, member_name = excluded.member_name,
         note = excluded.note, flagged_at = excluded.flagged_at`,
    )
    .run(questionId, member.id, member.name, trimmed || null, rt.now().toISOString());
  threadChanged(question.threadId);
  return questionView(questionId);
}

/** Take a wrong-answer flag away (any Member; nothing happens if it wasn't flagged). */
export function unflagAnswer(questionId: number): QuestionView {
  const question = questionView(questionId);
  runtime().storage.prepare("DELETE FROM answer_flag WHERE question_id = ?").run(questionId);
  threadChanged(question.threadId);
  return questionView(questionId);
}

/** A flagged answer as exported: its Game, the flagged Question, and the earlier exchanges its Thread carried with it (oldest first). */
export type FlaggedAnswer = { game: { id: number; name: string }; question: QuestionView; earlier: QuestionView[] };

/** Every flagged answer, by Game name, then in the order asked. */
export function flaggedAnswers(): FlaggedAnswer[] {
  const rows = runtime()
    .storage.prepare(
      `SELECT q.id, q.thread_id, g.id AS game_id, g.name AS game_name
       FROM answer_flag f JOIN question q ON q.id = f.question_id JOIN game g ON g.id = q.game_id
       ORDER BY g.name COLLATE NOCASE, q.id`,
    )
    .all() as { id: number; thread_id: number; game_id: number; game_name: string }[];
  return rows.map((r) => ({
    game: { id: r.game_id, name: r.game_name },
    question: questionView(r.id),
    earlier: carriedBefore(r.thread_id, r.id),
  }));
}

/**
 * Flagged answers as draft rows for the Question test set
 * (`evals/question-test-set.md`): one table per Game in the test set's
 * columns, IDs `F<Question id>`. A flagged follow-up comes after the earlier
 * Questions its Thread carried (rows of their own, marked "not flagged"), its
 * Thread column pointing at the row before it (`↳ F12`). The Host fills in the
 * expected answer, the Rules to cite and Valid.
 */
export function flaggedAnswersMarkdown(): string {
  const flagged = flaggedAnswers();
  const lines = [
    "# Flagged answers",
    "",
    `Exported ${gameNightAt(runtime().now())}. Answers Members flagged as wrong, as draft rows for the Question test set (evals/question-test-set.md). Fill in Expected answer, Cite and Valid. Run a row with ↳ in the same Thread, right after the row it names.`,
    "",
  ];
  if (flagged.length === 0) return [...lines, "No answers are flagged.", ""].join("\n");

  for (const game of [...new Map(flagged.map((f) => [f.game.id, f.game])).values()]) {
    lines.push(`## ${game.name}`, "", "| ID | Style | Thread | Question | Expected answer | Cite | Valid | Host Note |", "|---|---|---|---|---|---|---|---|");
    // Each Thread's rows together, in the order asked: the flagged Questions and the exchanges carried with them.
    const threads = new Map<number, Map<number, QuestionView>>();
    for (const f of flagged.filter((f) => f.game.id === game.id)) {
      const rows = threads.get(f.question.threadId) ?? new Map<number, QuestionView>();
      for (const q of [...f.earlier, f.question]) rows.set(q.id, q);
      threads.set(f.question.threadId, rows);
    }
    const groups = [...threads.values()].map((rows) => [...rows.values()].sort((a, b) => a.id - b.id));
    for (const group of groups.sort((a, b) => a[0].id - b[0].id)) {
      group.forEach((q, i) => {
        const thread = i === 0 ? "" : `↳ F${group[i - 1].id}`;
        lines.push(`| ${["F" + q.id, "table", thread, q.question, "", "", "", hostNote(q)].map(cell).join(" | ")} |`);
      });
    }
    lines.push("");
  }
  return lines.join("\n");
}

function hostNote(q: QuestionView): string {
  const flag = q.flag
    ? `Flagged as wrong by ${q.flag.member.name} on ${gameNightAt(new Date(q.flag.flaggedAt))}${q.flag.note ? `: ${q.flag.note}` : "."}`
    : "Earlier in the Thread (not flagged).";
  const a = q.answer!;
  return [
    flag,
    q.expansions.length > 0 && `Asked with ${q.expansions.map((e) => e.name).join(", ")}.`,
    "The app answered:",
    a.quote && `Quote: "${a.quote}"`,
    a.answer,
    a.askBack && `Question back: ${a.askBack}`,
    a.suggestion && `Not from the Rulebook: ${a.suggestion}`,
    a.cited.length > 0 && `Cited: ${a.cited.map((r) => r.citation).join("; ")}.`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** A Markdown table cell: one line, `|` escaped. */
const cell = (text: string) => text.replace(/\s+/g, " ").trim().replace(/\|/g, "\\|");
