// A fake model: just enough of Ollama's HTTP API, at Ollama's own process boundary.
// Tests start it in-process, and the fake `ollama serve` runs this file.
import { appendFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

export type Loaded = { keepAlive: unknown; numCtx?: unknown };

export async function fakeOllama({ port = 0, models = ["gemma4:12b", "qwen3-embedding:0.6b"], failLoad = false } = {}) {
  const loaded = new Map<string, Loaded>();
  const server = createServer(async (req, res) => {
    let text = "";
    for await (const chunk of req) text += chunk;
    const body = text ? JSON.parse(text) : {};
    const reply = (status: number, value: unknown) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(value));
    if (req.url === "/api/version") return reply(200, { version: "0.40.21" });
    if (req.url === "/api/tags") return reply(200, { models: models.map((name) => ({ name })) });
    if (req.url === "/api/generate" || req.url === "/api/embed") {
      if (!models.includes(body.model)) return reply(404, { error: "model not found" });
      if (body.keep_alive === 0) loaded.delete(body.model);
      else if (failLoad) return reply(500, { error: "model requires more system memory" });
      else loaded.set(body.model, { keepAlive: body.keep_alive, numCtx: body.options?.num_ctx });
      if (process.env.FAKE_LOG) appendFileSync(process.env.FAKE_LOG, `model ${body.model} keep_alive ${body.keep_alive}\n`);
      return reply(200, { done: true });
    }
    reply(404, {});
  });
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    loaded,
    close: () => new Promise((resolve) => (server.closeAllConnections(), server.close(resolve))),
  };
}

if (import.meta.main) {
  const [host, port] = (process.env.OLLAMA_HOST ?? "").replace(/^https?:\/\//, "").split(":");
  if (process.argv[2] !== "serve" || !host || !port) process.exit(2);
  await fakeOllama({ port: Number(port) });
}
