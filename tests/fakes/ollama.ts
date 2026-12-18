// A fake model: just enough of Ollama's HTTP API, at Ollama's own process boundary.
// Tests start it in-process, and the fake `ollama serve` runs this file.
import { appendFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

export type Loaded = { keepAlive: unknown; numCtx?: unknown };

/** What the fake writes for a Question: an answer in the app's shape, or any text in its place. */
export type Reply = object | string;
export type ChatBody = { model: string; messages: { role: string; content: string }[]; format: any; think: unknown; stream: unknown; keep_alive: unknown; options: Record<string, unknown> };

/** An answer citing the first Rule, unless a test says otherwise. */
const plainAnswer = { quote: "", verdict: "Yes", answer: "It does.", body: "text", cited: [1], answerable: true, ask_back: "", suggestion: "", visual: { kind: "none", brief: "" } };

type Options = {
  port?: number;
  models?: string[];
  failLoad?: boolean;
  /** Answers a Question; `done: false` breaks the stream off before its end. */
  write?: (body: ChatBody) => Reply | Promise<Reply>;
  /** Held after the first half of an answer is sent, until it resolves. */
  halfway?: (body: ChatBody) => Promise<void> | void;
  done?: boolean;
  /** Called for each Question asked; true cuts the connection and takes the model out of memory, as a crash does. */
  crash?: (body: ChatBody, asked: number) => boolean;
};

/** Words as directions, so that texts sharing words are near each other. */
function vector(text: string) {
  const out = Array.from({ length: 64 }, () => 0);
  // The real model reads an instruction before a text; here it would only make everything alike.
  for (const word of text.replace(/^Instruct:[^\n]*asks the same thing\nQuery: /, "").toLowerCase().match(/[a-z]{3,}/g) ?? []) {
    let at = 0;
    for (const letter of word.replace(/s$/, "")) at = (at * 31 + letter.charCodeAt(0)) % 64;
    out[at]! += 1;
  }
  return out;
}

export async function fakeOllama({ port = 0, models = ["gemma4:12b", "qwen3-embedding:0.6b"], failLoad = false, write = () => plainAnswer, halfway, done = true, crash }: Options = {}) {
  /** Everything asked of the model, and every batch embedded. */
  const chats: ChatBody[] = [];
  const embedded: string[][] = [];
  const loaded = new Map<string, Loaded>();
  /** What is in memory: a Question loads its model, a crash empties it. */
  const resident = new Set<string>();
  let loading = !failLoad;
  const server = createServer(async (req, res) => {
    let text = "";
    for await (const chunk of req) text += chunk;
    const body = text ? JSON.parse(text) : {};
    const reply = (status: number, value: unknown) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(value));
    if (req.url === "/api/version") return reply(200, { version: "0.40.21" });
    if (req.url === "/api/tags") return reply(200, { models: models.map((name) => ({ name })) });
    if (req.url === "/api/ps") return reply(200, { models: [...resident].map((name) => ({ name, model: name })) });
    if (req.url === "/api/chat") {
      chats.push(body);
      if (crash?.(body, chats.length)) return void (resident.clear(), loaded.clear(), req.socket.destroy());
      resident.add(body.model);
      const reply = await write(body);
      const written = typeof reply === "string" ? reply : JSON.stringify(reply);
      res.writeHead(200, { "content-type": "application/x-ndjson" });
      const line = (content: string) => res.write(JSON.stringify({ message: { role: "assistant", content }, done: false }) + "\n");
      const pieces = written.match(/[\s\S]{1,9}/g) ?? [];
      const half = Math.ceil(pieces.length / 2);
      pieces.slice(0, half).forEach(line);
      await halfway?.(body);
      pieces.slice(half).forEach(line);
      return void res.end(done ? JSON.stringify({ done: true }) + "\n" : "");
    }
    if (req.url === "/api/embed" && Array.isArray(body.input)) {
      if (!models.includes(body.model)) return reply(404, { error: "model not found" });
      embedded.push(body.input);
      return reply(200, { embeddings: body.input.map(vector) });
    }
    if (req.url === "/api/generate" || req.url === "/api/embed") {
      if (!models.includes(body.model)) return reply(404, { error: "model not found" });
      if (body.keep_alive === 0) (loaded.delete(body.model), resident.delete(body.model));
      else if (!loading) return reply(500, { error: "model requires more system memory" });
      else (loaded.set(body.model, { keepAlive: body.keep_alive, numCtx: body.options?.num_ctx }), resident.add(body.model));
      if (process.env.FAKE_LOG) appendFileSync(process.env.FAKE_LOG, `model ${body.model} keep_alive ${body.keep_alive}\n`);
      return reply(200, { done: true });
    }
    reply(404, {});
  });
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    loaded,
    resident,
    /** Loading the model works, or fails as it does when there is no memory for it. */
    canLoad: (yes: boolean) => void (loading = yes),
    chats,
    embedded,
    close: () => new Promise((resolve) => (server.closeAllConnections(), server.close(resolve))),
  };
}

if (import.meta.main) {
  const [host, port] = (process.env.OLLAMA_HOST ?? "").replace(/^https?:\/\//, "").split(":");
  if (process.argv[2] !== "serve" || !host || !port) process.exit(2);
  await fakeOllama({ port: Number(port) });
}
