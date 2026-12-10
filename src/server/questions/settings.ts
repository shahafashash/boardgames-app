import "server-only";

/**
 * The answer model and its call options, in one place (like search/settings.ts):
 * the values validated in the model-comparison prototype (#17, #18) for Gemma 4 12B.
 */
export type ModelSettings = {
  model: string;
  temperature: number;
  /** Context window, in tokens: the prompt (6–8 Rules) and the answer must fit. */
  numCtx: number;
  /** Most tokens an answer may take; an answer cut off there fails. */
  numPredict: number;
  /** How long Ollama keeps the model loaded after a call (loading takes seconds). */
  keepAlive: string;
};

export type AnswerSettings = ModelSettings & {
  /** How many of a Thread's earlier exchanges a follow-up carries (the spec says 2–3). */
  followUpExchanges: number;
};

export const DEFAULT_ANSWER: AnswerSettings = {
  model: "gemma4:12b",
  temperature: 0.2,
  numCtx: 8192,
  numPredict: 700,
  keepAlive: "30m",
  followUpExchanges: 3,
};

/**
 * The Sketch's second call (#34): the same model; a fill is longer than an
 * answer's JSON. Each kind's schema caps its lists and texts, so a fill can't
 * run on; even the largest the caps allow (about 1,100 tokens) fits in this.
 */
export const DEFAULT_SKETCH: ModelSettings = {
  model: DEFAULT_ANSWER.model,
  temperature: 0.2,
  numCtx: 8192,
  numPredict: 1600,
  keepAlive: DEFAULT_ANSWER.keepAlive,
};
