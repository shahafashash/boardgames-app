import "server-only";
import { ApiError } from "../http";
import type { ModelSettings } from "./settings";

/**
 * The answer model, reached through Ollama's `POST /api/chat`: streamed
 * (NDJSON lines, each carrying a fragment of the JSON answer), schema-forced,
 * thinking off. While it streams, the string values of the top-level keys
 * (e.g. `quote` and `answer`) are read out of the growing JSON text, so phones
 * see the words as they come.
 */

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type ChatProgress = {
  /** Top-level string values so far (unescaped; the last one may still be growing). */
  strings: Record<string, string>;
};

/**
 * Streams one schema-forced answer and returns the parsed JSON. Fails with 503
 * when Ollama can't answer, 502 when the JSON is cut off or unreadable; the
 * reasons name `what` the model was writing (an answer or a Sketch).
 */
export async function chat(
  ollama: string,
  settings: ModelSettings,
  messages: ChatMessage[],
  format: object,
  onProgress: (progress: ChatProgress) => void,
  what: "answer" | "Sketch" = "answer",
): Promise<unknown> {
  const needs = what === "answer" ? "Questions need" : "Sketches need";
  const doing = what === "answer" ? "answer" : "draw the Sketch";
  let response: Response;
  try {
    response = await fetch(new URL("/api/chat", ollama), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: settings.model,
        messages,
        stream: true,
        think: false,
        format,
        options: { temperature: settings.temperature, num_ctx: settings.numCtx, num_predict: settings.numPredict },
        keep_alive: settings.keepAlive,
      }),
    });
  } catch {
    throw new ApiError(503, `${needs} Ollama: it isn't running at ${ollama}`);
  }
  if (!response.ok || !response.body) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(503, `Ollama could not ${doing} with ${settings.model}: ${body.error ?? `status ${response.status}`}`);
  }

  let content = "";
  let shown = "";
  let doneReason: string | undefined;
  let pending = "";
  const decoder = new TextDecoder();
  const read = (line: string) => {
    if (!line.trim()) return;
    const event = JSON.parse(line) as { message?: { content?: string }; done?: boolean; done_reason?: string; error?: string };
    if (event.error) throw new ApiError(503, `Ollama could not ${doing} with ${settings.model}: ${event.error}`);
    content += event.message?.content ?? "";
    if (event.done) doneReason = event.done_reason ?? "stop";
  };
  for await (const chunk of response.body) {
    pending += decoder.decode(chunk, { stream: true });
    const lines = pending.split("\n");
    pending = lines.pop() ?? "";
    for (const line of lines) read(line);
    const strings = topLevelStrings(content);
    const now = JSON.stringify(strings);
    if (now !== shown) {
      shown = now;
      onProgress({ strings });
    }
  }
  read(pending + decoder.decode());

  if (doneReason === "length") throw new ApiError(502, `The ${what} was cut off before it was finished`);
  try {
    return JSON.parse(content);
  } catch {
    throw new ApiError(502, `The model's ${what} was not readable`);
  }
}

/**
 * The string values of a JSON object's top-level keys, read from the start of
 * its text (which may stop anywhere): a value still being written comes back
 * as far as it goes. Nested values are skipped.
 */
export function topLevelStrings(json: string): Record<string, string> {
  const found: Record<string, string> = {};
  let i = json.indexOf("{");
  if (i < 0) return found;
  i++;
  let depth = 1;
  let key: string | null = null;
  let expectingKey = true;
  while (i < json.length) {
    const c = json[i];
    if (c === '"') {
      const { value, end } = readString(json, i + 1);
      if (depth === 1 && expectingKey) {
        key = value;
      } else if (depth === 1 && key !== null) {
        found[key] = value;
        key = null;
      }
      if (end < 0) break;
      i = end + 1;
      continue;
    }
    if (c === "{" || c === "[") depth++;
    else if (c === "}" || c === "]") depth--;
    else if (depth === 1 && c === ":") expectingKey = false;
    else if (depth === 1 && c === ",") {
      expectingKey = true;
      key = null;
    }
    i++;
  }
  return found;
}

/** A JSON string's value from just after its opening quote; `end` is its closing quote, or -1 if not there yet. */
function readString(json: string, start: number): { value: string; end: number } {
  let value = "";
  for (let i = start; i < json.length; i++) {
    const c = json[i];
    if (c === '"') return { value, end: i };
    if (c !== "\\") {
      value += c;
      continue;
    }
    const next = json[i + 1];
    if (next === undefined) break;
    if (next === "u") {
      const hex = json.slice(i + 2, i + 6);
      if (hex.length < 4) break;
      value += String.fromCharCode(parseInt(hex, 16));
      i += 5;
      continue;
    }
    value += ({ n: "\n", t: "\t", r: "\r", b: "\b", f: "\f" } as Record<string, string>)[next] ?? next;
    i++;
  }
  return { value, end: -1 };
}
