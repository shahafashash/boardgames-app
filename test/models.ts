// Stand-ins for the local models the app reaches over HTTP: Ollama's
// /api/embed (qwen3-embedding) and /api/chat (Gemma 4 12B answering
// Questions), and the reranker sidecar's /rerank. Real HTTP servers on
// ephemeral ports, so nothing inside the app is mocked.

import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

export type Call = { path: string; body: any };

export type ModelStub = {
  url: string;
  calls: Call[];
  /** Score a document for a query (0–1); default: share of the query's words in the document. */
  scoreWith(score?: (query: string, document: string) => number): void;
  /** Answer every request with this status from now on (e.g. 500 for a broken model). */
  failWith(status: number): void;
  /**
   * What the chat model answers: a value (sent as its JSON text) or raw text,
   * or a function of the request body returning one. Default: a decline.
   */
  answerWith(answer?: unknown | ((body: any) => unknown)): void;
  /**
   * Hold the next chat answers: each one streams its first fragment and then
   * waits until `release()` lets one of them finish (oldest first).
   */
  hold(): { release(): void };
  /** End chat answers with this reason ("length" = cut off at num_predict), or a function of the request body giving it. */
  doneReason(reason?: string | ((body: any) => string)): void;
  /** Back to the defaults: no calls recorded, nothing failing or held. */
  reset(): void;
  close(): Promise<void>;
};

/** What the stand-in chat model answers when a test hasn't said: the Rules don't cover it. */
export const DECLINE = {
  quote: "",
  answer: "The rulebook doesn't cover this.",
  cited: [],
  answerable: false,
  ask_back: "",
  suggestion: "",
  visual: { kind: "none", brief: "" },
};

/** One server speaking both Ollama's /api/embed and the reranker's /rerank, like two local models. */
export async function startModels(): Promise<ModelStub> {
  const calls: Call[] = [];
  let score = overlap;
  let failing = 0;
  let answer: unknown = DECLINE;
  let reason: string | ((body: any) => string) = "stop";
  let holding = false;
  const held: (() => void)[] = [];
  let released = 0; // releases given before the answer they let through arrived
  const server: Server = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : {};
    calls.push({ path: req.url ?? "", body });
    if (failing) return res.writeHead(failing, { "content-type": "application/json" }).end(JSON.stringify({ error: "broken" }));
    if (req.url === "/api/embed") {
      const input: string[] = [].concat(body.input);
      return json(res, { model: body.model, embeddings: input.map(bagOfWords) });
    }
    if (req.url === "/rerank") {
      return json(res, { scores: (body.documents as string[]).map((d) => score(body.query, d)) });
    }
    if (req.url === "/api/chat") {
      const reply = typeof answer === "function" ? answer(body) : answer;
      const content = typeof reply === "string" ? reply : JSON.stringify(reply);
      const line = (value: unknown) => res.write(JSON.stringify(value) + "\n");
      const piece = (text: string) => line({ model: body.model, message: { role: "assistant", content: text }, done: false });
      res.writeHead(200, { "content-type": "application/x-ndjson" });
      // Streamed in small fragments that cut through keys and words, as Ollama does.
      const pieces = content.match(/[\s\S]{1,7}/g) ?? [];
      piece(pieces.shift() ?? "");
      if (holding) {
        if (released > 0) released--;
        else await new Promise<void>((resolve) => held.push(resolve));
      }
      for (const p of pieces) piece(p);
      line({ model: body.model, message: { role: "assistant", content: "" }, done: true, done_reason: typeof reason === "function" ? reason(body) : reason, eval_count: pieces.length + 1 });
      return res.end();
    }
    if (req.url === "/health") return json(res, { ok: true });
    res.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    calls,
    scoreWith: (next) => void (score = next ?? overlap),
    failWith: (status) => void (failing = status),
    reset() {
      calls.length = 0;
      score = overlap;
      failing = 0;
      answer = DECLINE;
      reason = "stop";
      holding = false;
      released = 0;
      for (const next of held.splice(0)) next();
    },
    answerWith: (next) => void (answer = next === undefined ? DECLINE : next),
    hold() {
      holding = true;
      return {
        release: () => {
          const next = held.shift();
          if (next) next();
          else released++;
        },
      };
    },
    doneReason: (next) => void (reason = next ?? "stop"),
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}

function json(res: import("node:http").ServerResponse, value: unknown) {
  res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(value));
}

const wordsOf = (s: string) => (s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => w.length > 2);

/** Query words found in the document, as a share of the query's words. */
export function overlap(query: string, document: string): number {
  const q = new Set(wordsOf(query.replace(/^Instruct:.*\nQuery: /s, "")));
  const d = new Set(wordsOf(document));
  return q.size === 0 ? 0 : [...q].filter((w) => d.has(w)).length / q.size;
}

/** A deterministic stand-in embedding: hashed bag of words, L2-normalized (1024 dimensions, as qwen3-embedding). */
export function bagOfWords(text: string): number[] {
  const v = new Array(1024).fill(0);
  for (const w of wordsOf(text.replace(/^Instruct:.*\nQuery: /s, ""))) {
    v[[...w].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 1024, 7)] += 1;
  }
  const n = Math.hypot(...v) || 1;
  return v.map((x) => x / n);
}
