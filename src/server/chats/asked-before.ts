// Which earlier answers are to what is being typed: by the embedding of the Questions, and only as
// close as these numbers. A follow-up counts only along with the Question it followed.
import type { openVectors } from "../search/vectors.ts";
import { dot } from "../search/vectors.ts";

export const ASKED = {
  /**
   * How alike two Questions are, by qwen3-embedding:0.6b, to be suggested. Set from 13 made-up pairs:
   * the closest two that ask different things scored 0.835, and 4 of 6 that ask the same passed.
   */
  similar: 0.84,
  /** To be called the same Question. */
  same: 0.92,
  shown: 3,
};

const INSTRUCT = "Instruct: Given a question asked while playing a board game, find an earlier question that asks the same thing\nQuery: ";

export type Vectors = ReturnType<typeof openVectors>;
/** A Question as it is matched; one with no id is still being typed. */
type Asked = { id?: number; text: string; parent: { id?: number; text: string } | null };
type VectorOf = (question: { id?: number; text: string }) => Float32Array | undefined;

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * Embeds what will be compared, keeping the embeddings of the Questions already asked. Without the
 * embedding model there are none, and only the same words match.
 */
export async function vectorsFor(questions: Asked[], vectors: Vectors, signal: AbortSignal): Promise<VectorOf> {
  const [typed, ...earlier] = questions;
  const kept = new Map<number, Float32Array>();
  let asked: Float32Array | undefined;
  try {
    const passages = new Map<number, string>();
    for (const one of [...earlier, ...questions.map((question) => question.parent)]) {
      if (one?.id !== undefined) passages.set(one.id, INSTRUCT + one.text);
    }
    const made = await vectors.of([...passages].map(([id, text]) => ({ id, text })), signal);
    [...passages.keys()].forEach((id, i) => kept.set(id, made[i]!));
    asked = await vectors.query(INSTRUCT + typed!.text, signal);
  } catch (error) {
    console.error(error);
  }
  return (question) => (question.id === undefined ? asked : kept.get(question.id));
}

/** The earlier Questions close enough to the typed one, the closest first and then the latest. */
export function matches<T extends Asked & { id: number; askedAt: string }>(typed: Asked, earlier: T[], vectorOf: VectorOf) {
  const alike = (a: { id?: number; text: string }, b: { id?: number; text: string }) => {
    if (plain(a.text) === plain(b.text)) return 1;
    const [x, y] = [vectorOf(a), vectorOf(b)];
    return x && y ? dot(x, y) : 0;
  };
  const seen = new Set<string>();
  return earlier
    .flatMap((one) => {
      if (one.parent && !typed.parent) return [];
      const score = Math.min(alike(typed, one), one.parent ? alike(typed.parent!, one.parent) : 1);
      return score >= ASKED.similar ? [{ one, score }] : [];
    })
    .sort((a, b) => b.score - a.score || b.one.askedAt.localeCompare(a.one.askedAt) || b.one.id - a.one.id)
    .filter(({ one }) => {
      // The same Question asked twice is suggested once.
      const words = JSON.stringify([one.parent && plain(one.parent.text), plain(one.text)]);
      return !seen.has(words) && !!seen.add(words);
    })
    .slice(0, ASKED.shown)
    .map(({ one, score }) => ({ one, same: score >= ASKED.same }));
}
