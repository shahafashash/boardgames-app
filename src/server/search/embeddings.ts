import "server-only";
import { stopwatch, type Runtime } from "../runtime";
import { embed } from "./models";
import type { SearchSettings } from "./settings";

/**
 * Rules' embeddings, computed once and kept in storage: when a Rulebook is
 * accepted (a warm-up), or else by the first search that needs them. A Rule is
 * embedded again only when the text searched for it changes (a re-import,
 * errata, a review edit) or the embedding model does.
 */

export type Searchable = { id: number; text: string };

type SearchedRule = { id: number; label: string; text: string; errata: { text: string }[]; corrects: unknown };

/**
 * What search reads for a Rule: its label (heading or clause path, so a clause
 * carries its chapter title) and text, then its errata, which win over the text.
 */
export function searchedText(rule: Omit<SearchedRule, "id" | "corrects">): string {
  return [`${rule.label}\n${rule.text}`, ...rule.errata.map((e) => `Errata: ${e.text}`)].join("\n");
}

/**
 * Embed an accepted Rulebook's Rules ahead of the first search (errata linked to
 * a Rule are searched with it). Best effort: if Ollama isn't running now, the
 * first search embeds them instead. Resolves to the milliseconds it took
 * (waiting for other embedding work included), or null if it failed.
 */
export function warmUp(rt: Runtime, rules: SearchedRule[], settings: SearchSettings): Promise<number | null> {
  const searched = rules.filter((r) => !r.corrects).map((r) => ({ id: r.id, text: searchedText(r) }));
  const took = stopwatch(rt);
  return ruleEmbeddings(rt, searched, settings).then(took, () => null);
}

type Row = { rule_id: number; model: string; text: string; vector: Uint8Array };

// Embedding runs one job at a time, so a search and a warm-up never embed the same Rules twice.
const queue = globalThis as { embeddingQueue?: Promise<unknown> };

/** Each Rule's embedding (in the order given), computing only the missing ones. */
export function ruleEmbeddings(rt: Runtime, rules: Searchable[], settings: SearchSettings): Promise<Float32Array[]> {
  const run = (queue.embeddingQueue ?? Promise.resolve()).catch(() => undefined).then(() => embedMissing(rt, rules, settings));
  queue.embeddingQueue = run;
  return run;
}

async function embedMissing(rt: Runtime, rules: Searchable[], settings: SearchSettings): Promise<Float32Array[]> {
  const stored = new Map<number, Float32Array>();
  const select = rt.storage.prepare("SELECT * FROM rule_embedding WHERE rule_id = ?");
  for (const rule of rules) {
    const row = select.get(rule.id) as Row | undefined;
    if (row && row.model === settings.embedModel && row.text === embeddedText(rule, settings)) {
      stored.set(rule.id, new Float32Array(new Uint8Array(row.vector).buffer));
    }
  }
  const missing = rules.filter((r) => !stored.has(r.id));
  const save = rt.storage.prepare(
    "INSERT INTO rule_embedding (rule_id, model, text, vector) VALUES (?, ?, ?, ?) ON CONFLICT (rule_id) DO UPDATE SET model = excluded.model, text = excluded.text, vector = excluded.vector",
  );
  for (let i = 0; i < missing.length; i += settings.embedBatch) {
    const batch = missing.slice(i, i + settings.embedBatch);
    const vectors = await embed(rt, batch.map((r) => embeddedText(r, settings)), settings);
    batch.forEach((rule, j) => {
      stored.set(rule.id, vectors[j]);
      // The Rule may have gone meanwhile (a re-import); its embedding is simply not kept.
      try {
        save.run(rule.id, settings.embedModel, embeddedText(rule, settings), new Uint8Array(vectors[j].buffer));
      } catch {
        // foreign key: Rule removed
      }
    });
  }
  return rules.map((r) => stored.get(r.id)!);
}

function embeddedText(rule: Searchable, settings: SearchSettings) {
  return rule.text.slice(0, settings.embedChars);
}

/** The Question's embedding, with the search instruction (and "Query:" format) the embedding model expects. */
export async function questionEmbedding(rt: Runtime, question: string, settings: SearchSettings): Promise<Float32Array> {
  const [vector] = await embed(rt, [`Instruct: ${settings.questionInstruction}\nQuery: ${question}`], settings);
  return vector;
}

export function dot(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}
