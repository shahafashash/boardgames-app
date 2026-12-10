// Stand-ins for the local models rule search reaches over HTTP: Ollama's
// /api/embed (qwen3-embedding) and the reranker sidecar's /rerank. Real HTTP
// servers on ephemeral ports, so nothing inside the app is mocked.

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
  close(): Promise<void>;
};

/** One server speaking both Ollama's /api/embed and the reranker's /rerank, like two local models. */
export async function startModels(): Promise<ModelStub> {
  const calls: Call[] = [];
  let score = overlap;
  let failing = 0;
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
    if (req.url === "/health") return json(res, { ok: true });
    res.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    calls,
    scoreWith: (next) => void (score = next ?? overlap),
    failWith: (status) => void (failing = status),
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
