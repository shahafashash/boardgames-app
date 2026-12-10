// Stands in for python/reranker.py with the same contract: started as
// `fake-reranker.mjs --port 0`, prints one line `{"port": N}` once serving, and
// answers POST /rerank {query, documents} → {scores} (here: the share of the
// query's words found in each document) and GET /health.

import { createServer } from "node:http";

const port = Number(process.argv[process.argv.indexOf("--port") + 1] ?? 0);
const words = (s) => new Set((s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => w.length > 2));

const server = createServer(async (req, res) => {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  res.setHeader("content-type", "application/json");
  if (req.method === "GET" && req.url === "/health") return res.end(JSON.stringify({ ok: true }));
  if (req.method === "POST" && req.url === "/rerank") {
    const { query, documents } = JSON.parse(raw);
    const q = words(query);
    const scores = documents.map((d) => {
      const doc = words(d);
      return q.size === 0 ? 0 : [...q].filter((w) => doc.has(w)).length / q.size;
    });
    return res.end(JSON.stringify({ scores }));
  }
  res.statusCode = 404;
  res.end(JSON.stringify({ error: "not found" }));
});

server.listen(port, "127.0.0.1", () => {
  console.log(JSON.stringify({ port: server.address().port }));
});
