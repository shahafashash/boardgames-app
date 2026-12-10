import "server-only";

/**
 * Rule search's numbers and model names, in one place: the spec keeps them open
 * (#19 may change how citations and search work), so change them here, or per
 * call with `searchRules(..., { settings })`, or for the whole app with the
 * runtime's `search` (the test harness: `createTestApp({ search })`), without
 * restructuring anything.
 * Defaults are the values validated in the model-comparison prototype (#17, #18).
 */
export type SearchSettings = {
  /** Candidates kept after fusing keyword and embedding rankings. */
  candidates: number;
  /** How deep into each ranking (keyword, embedding) fusion looks. */
  fusionDepth: number;
  /** Reciprocal-rank fusion constant: a Rule at rank r (from 0) adds 1 / (fusionK + r). */
  fusionK: number;
  /** Rules taken by rerank score alone. */
  topK: number;
  /** Extra slots after the top K, for linked or exception Rules the reranker scored at least `extraMin`. */
  extraSlots: number;
  extraMin: number;
  /** When a Question names a faction, its best-matching Rules (besides its exception Rules) that join the pool. */
  factionMatches: number;
  /** Okapi BM25 parameters. */
  bm25: { k1: number; b: number };
  embedModel: string;
  /** Instruction the Question is embedded with (Rules are embedded without one). */
  questionInstruction: string;
  /** Rules embedded per Ollama call, and how much of each Rule's text is embedded. */
  embedBatch: number;
  embedChars: number;
  /** How much of each Rule's text the reranker reads. */
  rerankChars: number;
  /** How long Ollama keeps the embedding model loaded after a call. */
  keepAlive: string;
};

export const DEFAULT_SEARCH: SearchSettings = {
  candidates: 20,
  fusionDepth: 50,
  fusionK: 60,
  topK: 6,
  extraSlots: 2,
  extraMin: 0.5,
  factionMatches: 5,
  bm25: { k1: 1.2, b: 0.75 },
  embedModel: "qwen3-embedding:0.6b",
  questionInstruction: "Given a question asked while playing a board game, retrieve the rulebook passages that answer it",
  embedBatch: 32,
  embedChars: 2000,
  rerankChars: 1500,
  keepAlive: "30m",
};
