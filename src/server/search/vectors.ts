// The embedding of every Rule, kept beside it in the database so a book is embedded once.
import type { DatabaseSync } from "node:sqlite";
import type { Migration } from "../db.ts";

export const searchMigrations: Migration[] = [
  {
    id: "search-1",
    sql: `
      CREATE TABLE rule_vectors (
        rule_id INTEGER PRIMARY KEY REFERENCES rules(id) ON DELETE CASCADE, model TEXT NOT NULL, vector BLOB NOT NULL
      );
    `,
  },
];

/** Rules sent to the embedding model at once, and how much of each. */
const BATCH = 32;
const EMBED_CHARS = 2000;

export type Embed = (input: string[], signal: AbortSignal) => Promise<number[][]>;

/** Of length 1, so that a dot product is the cosine. */
function unit(vector: number[]) {
  const length = Math.hypot(...vector) || 1;
  return Float32Array.from(vector, (x) => x / length);
}

export const dot = (a: Float32Array, b: Float32Array) => a.reduce((sum, x, i) => sum + x * (b[i] ?? 0), 0);

export function openVectors(db: DatabaseSync, model: string, embed: Embed) {
  const read = db.prepare("SELECT vector FROM rule_vectors WHERE rule_id = ? AND model = ?");
  const write = db.prepare(
    // The Rule may be gone by now.
    "INSERT OR REPLACE INTO rule_vectors (rule_id, model, vector) SELECT id, ?, ? FROM rules WHERE id = ?",
  );
  const stored = (id: number) => {
    const row = read.get(id, model) as { vector: Uint8Array } | undefined;
    return row && new Float32Array(row.vector.slice().buffer);
  };

  return {
    /** A vector for each passage, in order, embedding those not embedded yet. */
    async of(passages: { id: number; text: string }[], signal: AbortSignal) {
      const missing = passages.filter(({ id }) => !stored(id));
      for (let at = 0; at < missing.length; at += BATCH) {
        const batch = missing.slice(at, at + BATCH);
        const made = await embed(batch.map((one) => one.text.slice(0, EMBED_CHARS)), signal);
        if (signal.aborted) break;
        batch.forEach(({ id }, i) => write.run(model, new Uint8Array(unit(made[i]!).buffer), id));
      }
      return passages.map(({ id }) => stored(id) ?? new Float32Array());
    },

    query: async (text: string, signal: AbortSignal) => unit((await embed([text], signal))[0]!),
  };
}
