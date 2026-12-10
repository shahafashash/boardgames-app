import "server-only";
import { requireGame } from "./library";
import { runtime } from "./runtime";
import { bm25, keywords } from "./search/keywords";
import { DEFAULT_SEARCH } from "./search/settings";

/**
 * Suggesting earlier exchanges while a Member types a Question: the Game's
 * earlier answered Questions whose words match what is typed so far. Cheap
 * and local (the Rule search's keyword pieces over the Questions' own words,
 * no model call), so phones can ask on every keystroke. Opening a suggestion
 * is opening its Thread (`GET /api/threads/:id`), which calls no model either.
 * Flagged answers are never suggested.
 */

/** One suggestion: an earlier exchange, opened inside its Thread. */
export type EarlierExchange = {
  threadId: number;
  questionId: number;
  question: string;
  /** The answer's text, to show beneath the Question. */
  answer: string;
  /** The Expansions in play when it was asked. */
  expansions: { id: number; name: string }[];
  member: string;
  askedAt: string;
};

export const DEFAULT_SUGGEST = {
  /** At most this many suggestions, best first. */
  limit: 3,
  /** Words typed before suggestions start (not counting stop words). */
  minWords: 1,
  /** A word still being typed counts (as a prefix) from this many letters. */
  minPrefix: 3,
  /** A match shares at least this many of the typed words (or all of them, if fewer were typed)… */
  minShared: 2,
  /** …and at least this share of them. */
  minCoverage: 0.5,
  bm25: DEFAULT_SEARCH.bm25,
};

type Row = {
  id: number;
  thread_id: number;
  text: string;
  answer: string;
  expansions: string;
  member_name: string;
  asked_at: string;
};

/** Earlier exchanges of a Game matching what a Member has typed so far, best first. */
export function earlierExchanges(gameId: number, typed: string, settings = DEFAULT_SUGGEST): EarlierExchange[] {
  requireGame(gameId);
  const { whole, partial } = typedWords(typed, settings.minPrefix);
  const wanted = partial === undefined ? whole.length : whole.length + 1;
  if (wanted < settings.minWords) return [];

  const rows = runtime()
    .storage.prepare(
      `SELECT q.id, q.thread_id, q.text, q.answer, q.expansions, q.member_name, q.asked_at
       FROM question q
       WHERE q.game_id = ? AND q.status = 'answered' AND q.answer IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM answer_flag f WHERE f.question_id = q.id)
       ORDER BY q.id DESC`,
    )
    .all(gameId) as Row[];
  const documents = rows.map((r) => keywords(r.text));
  const scores = bm25(documents, whole, settings.bm25);

  const matches = rows
    .map((row, i) => {
      const words = new Set(documents[i]);
      const shared =
        whole.filter((w) => words.has(w)).length + (partial !== undefined && [...words].some((w) => w.startsWith(partial)) ? 1 : 0);
      return { row, shared, score: scores[i] };
    })
    .filter((m) => m.shared >= Math.min(settings.minShared, wanted) && m.shared / wanted >= settings.minCoverage)
    // Most typed words shared first, then the closer match, then the newer one (rows are newest first; sort is stable).
    .sort((a, b) => b.shared - a.shared || b.score - a.score);

  const seen = new Set<string>();
  const found: EarlierExchange[] = [];
  for (const { row } of matches) {
    // The same Question asked again: suggest only its latest answer.
    const same = documents[rows.indexOf(row)].join(" ");
    if (seen.has(same)) continue;
    seen.add(same);
    found.push({
      threadId: row.thread_id,
      questionId: row.id,
      question: row.text,
      answer: (JSON.parse(row.answer) as { answer: string }).answer,
      expansions: JSON.parse(row.expansions),
      member: row.member_name,
      askedAt: row.asked_at,
    });
    if (found.length === settings.limit) break;
  }
  return found;
}

/**
 * The typed words (as the keyword search reads them), with the last one apart
 * while it is still being typed (no space or punctuation after it yet): it
 * matches any word it starts, once it has `minPrefix` letters.
 */
function typedWords(typed: string, minPrefix: number): { whole: string[]; partial: string | undefined } {
  const words = keywords(typed);
  const lastTyped = /([a-z0-9]+)$/i.exec(typed)?.[1].toLowerCase();
  if (lastTyped === undefined || words.length === 0) return { whole: unique(words), partial: undefined };
  // The word being typed may be a stop word or too short so far; then it isn't among `words`.
  const whole = keywords(typed.slice(0, typed.length - lastTyped.length));
  const partial = lastTyped.length >= minPrefix ? keywords(lastTyped)[0] : undefined;
  return { whole: unique(whole), partial: partial !== undefined && whole.includes(partial) ? undefined : partial };
}

const unique = (words: string[]) => [...new Set(words)];
