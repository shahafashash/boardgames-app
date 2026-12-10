import "server-only";

/**
 * The answer model and its call options, in one place (like search/settings.ts):
 * the values validated in the model-comparison prototype (#17, #18) for Gemma 4 12B.
 */
export type AnswerSettings = {
  model: string;
  temperature: number;
  /** Context window, in tokens: the prompt (6–8 Rules) and the answer must fit. */
  numCtx: number;
  /** Most tokens an answer may take; an answer cut off there fails. */
  numPredict: number;
  /** How long Ollama keeps the model loaded after a call (loading takes seconds). */
  keepAlive: string;
};

export const DEFAULT_ANSWER: AnswerSettings = {
  model: "gemma4:12b",
  temperature: 0.2,
  numCtx: 8192,
  numPredict: 700,
  keepAlive: "30m",
};
