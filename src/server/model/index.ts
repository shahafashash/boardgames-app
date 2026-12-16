// The model, which runs in Ollama. Everything that talks to Ollama goes through here.
import type { Env } from "../data-dir.ts";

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

    /** The models that have yet to be downloaded. */
    async missing(signal: AbortSignal) {
      const { models } = (await send("/api/tags", undefined, signal)) as { models: { name: string }[] };
      const here = new Set(models.map((m) => m.name));
      return [model, embedModel].filter((name) => !here.has(name.includes(":") ? name : `${name}:latest`));
    },

    load: (signal: AbortSignal) => hold(KEEP_ALIVE, AbortSignal.any([signal, AbortSignal.timeout(LOAD_MS)])),

    /** Frees the memory. Quietly does nothing if Ollama has gone, as its memory is free then too. */
    unload: () => hold(0, AbortSignal.timeout(UNLOAD_MS)).catch(() => {}),
  };
}
