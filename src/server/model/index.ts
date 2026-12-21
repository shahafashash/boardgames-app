// The model, which runs in Ollama. Everything that talks to Ollama goes through here.
import type { Env } from "../data-dir.ts";
import { blankRun } from "../guards/tutorial.ts";

export const MODEL = "gemma4:12b";
export const EMBED_MODEL = "qwen3-embedding:0.6b";
/** Every request to MODEL must ask for this context size, or Ollama loads the model a second time. */
export const NUM_CTX = 8192;
/** Every request must send this: any other value, or none, lets Ollama drop the model mid-evening. */
export const KEEP_ALIVE = -1;

export type Models = { model: string; embedModel: string };

export const modelsFrom = (env: Env): Models => ({
  model: env.GAMENIGHT_MODEL || MODEL,
  embedModel: env.GAMENIGHT_EMBED_MODEL || EMBED_MODEL,
});

/** Where Ollama is, read from OLLAMA_HOST the way Ollama itself reads it. */
export function ollamaUrl(host = "") {
  const url = new URL(host.includes("://") ? host : `http://${host || "127.0.0.1"}`);
  if (!url.port && !host.includes("://")) url.port = "11434";
  if (url.hostname === "0.0.0.0") url.hostname = "127.0.0.1";
  return url.origin;
}

export type Message = { role: "system" | "user" | "assistant"; content: string };
/** `cutBlank` ends the writing at a long run of blank, which the model sometimes never leaves. */
export type Ask = { messages: Message[]; format: object; maxTokens: number; cutBlank?: boolean };

/** No dice in a ruling: the same Question is answered the same way, and the quality check can tell a change from luck (#110). */
const TEMPERATURE = 0;
/** The longest an answer may take before it counts as none. */
const ANSWER_MS = 3 * 60 * 1000;
const LOAD_MS = 5 * 60 * 1000;
const UNLOAD_MS = 10 * 1000;

export function openOllama(url: string, { model, embedModel }: Models) {
  async function send(path: string, body: unknown, signal: AbortSignal) {
    const response = await fetch(url + path, { method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined, signal });
    if (!response.ok) throw new Error(`Ollama answered ${response.status} to ${path}: ${await response.text()}`);
    return response.json();
  }

  /** A request with nothing to answer only loads the model, or with keep_alive 0 unloads it. */
  async function hold(keepAlive: number, signal: AbortSignal) {
    await send("/api/generate", { model, keep_alive: keepAlive, options: { num_ctx: NUM_CTX } }, signal);
    await send("/api/embed", { model: embedModel, input: "ready", keep_alive: keepAlive }, signal);
  }

  return {
    async reachable() {
      return send("/api/version", undefined, AbortSignal.timeout(2000)).then(
        () => true,
        () => false,
      );
    },

    /** Whether the model is in Ollama's memory now: one that has stopped is not listed. */
    async loaded(signal = AbortSignal.timeout(2000)) {
      const { models } = (await send("/api/ps", undefined, signal).catch(() => ({ models: [] }))) as { models?: { name?: string; model?: string }[] };
      return (models ?? []).some((one) => [one.name, one.model].some((name) => name === model || name === `${model}:latest`));
    },

    /** The models that have yet to be downloaded. */
    async missing(signal: AbortSignal) {
      const { models } = (await send("/api/tags", undefined, signal)) as { models: { name: string }[] };
      const here = new Set(models.map((m) => m.name));
      return [model, embedModel].filter((name) => !here.has(name.includes(":") ? name : `${name}:latest`));
    },

    load: (signal: AbortSignal) => hold(KEEP_ALIVE, AbortSignal.any([signal, AbortSignal.timeout(LOAD_MS)])),

    /** A vector for each text, from the embedding model. */
    async embed(input: string[], signal: AbortSignal) {
      const body = { model: embedModel, input, keep_alive: KEEP_ALIVE };
      const { embeddings } = (await send("/api/embed", body, AbortSignal.any([signal, AbortSignal.timeout(LOAD_MS)]))) as { embeddings: number[][] };
      return embeddings;
    },

    /**
     * Asks the model for JSON of a given shape and gives all it wrote, telling `onText` as it grows.
     * Thinking is off and the answer is kept close to the Rules.
     */
    async chat({ messages, format, maxTokens, cutBlank }: Ask, signal: AbortSignal, onText: (soFar: string) => void) {
      const response = await fetch(`${url}/api/chat`, {
        method: "POST",
        body: JSON.stringify({
          model,
          messages,
          format,
          stream: true,
          think: false,
          keep_alive: KEEP_ALIVE,
          options: { temperature: TEMPERATURE, num_ctx: NUM_CTX, num_predict: maxTokens },
        }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(ANSWER_MS)]),
      });
      if (!response.ok) throw new Error(`Ollama answered ${response.status} to /api/chat: ${await response.text()}`);

      let written = "";
      let buffer = "";
      let done = false;
      const text = new TextDecoder();
      // Leaving the loop early drops the connection, and Ollama stops writing.
      reading: for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
        const lines = (buffer += text.decode(chunk, { stream: true })).split("\n");
        buffer = lines.pop()!;
        for (const line of lines) {
          if (!line) continue;
          const event = JSON.parse(line) as { message?: { content?: string }; done?: boolean; error?: string };
          if (event.error) throw new Error(`Ollama: ${event.error}`);
          if (event.done) done = true;
          if (!event.message?.content) continue;
          written += event.message.content;
          onText(written);
          if (cutBlank && blankRun(written)) {
            done = true;
            break reading;
          }
        }
      }
      if (!done) throw new Error("The model stopped before it finished.");
      return written;
    },

    /** Frees the memory. Quietly does nothing if Ollama has gone, as its memory is free then too. */
    unload: () => hold(0, AbortSignal.timeout(UNLOAD_MS)).catch(() => {}),
  };
}
