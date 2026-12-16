// Ctrl+C on the real command while a Rulebook is being read. Needs `next build` first.
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { startServer } from "../../src/server/app.ts";
import { fakeOllama } from "../fakes/ollama.ts";
import { fakeTools } from "../fakes/tools.ts";

const docling = [process.execPath, fileURLToPath(new URL("../fakes/docling.mjs", import.meta.url))];

async function freePort() {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "0.0.0.0", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

test("Ctrl+C while a Rulebook is being read leaves it to be read next time", async () => {
  test.setTimeout(120_000);
  const dataDir = await mkdtemp(join(tmpdir(), "gamenight-reading-"));
  const model = await fakeOllama();
  const tools = await fakeTools();
  const port = await freePort();
  // Docling's stand-in waits for a file that never comes.
  const hold = join(dataDir, "never");
  const env = { ...process.env, ...tools.env, OLLAMA_HOST: model.url, GAMENIGHT_DATA_DIR: dataDir, GAMENIGHT_PORT: String(port), GAMENIGHT_NAME: "testnight", GAMENIGHT_DOCLING: JSON.stringify(docling) };
  // In a process group of its own, so that it can be interrupted the way Terminal does it: all of the group at once.
  const command = spawn(process.execPath, ["bin/gamenight.js"], { env, stdio: ["ignore", "pipe", "pipe"], detached: true });
  let output = "";
  command.stdout.on("data", (chunk) => (output += chunk));
  command.stderr.on("data", (chunk) => (output += chunk));
  const exited = new Promise<number | null>((resolve) => command.once("exit", resolve));
  let cookie = "";
  const send = async (url: string, method: string, path: string, body?: string, type = "application/json") => {
    const response = await fetch(url + path, { method, body, headers: { cookie, ...(body ? { "content-type": type } : {}) } });
    cookie = response.headers.get("set-cookie")?.split(";")[0] ?? cookie;
    return response.json() as Promise<any>;
  };
  const running = `http://127.0.0.1:${port}`;

  try {
    await expect.poll(() => output, { timeout: 30_000 }).toContain("Press Ctrl+C to end the night.");
    await send(running, "POST", "/api/members", JSON.stringify({ name: "Maya", pin: "4711" }));
    const { game } = await send(running, "POST", "/api/games", JSON.stringify({ name: "Root", minPlayers: 2, maxPlayers: 4 }));
    await send(running, "POST", `/api/rulebooks?game=${game.id}&name=Law.pdf`, `%PDF-1.7\n${JSON.stringify({ pages: 7, hold })}`, "application/pdf");
    const documents = async (url: string) => (await send(url, "GET", `/api/rulebooks?game=${game.id}`)).documents;
    // Its page count is in: the reader is up and running.
    await expect.poll(async () => (await documents(running))[0].pages).toBe(7);

    process.kill(-command.pid!, "SIGINT");
    expect(await exited).toBe(0);

    const next = await startServer({ dataDir, host: "127.0.0.1", docling });
    try {
      expect((await documents(next.url))[0]).toMatchObject({ state: "reading", problem: null });
    } finally {
      await next.close();
    }
  } finally {
    if (command.exitCode === null && command.signalCode === null) process.kill(-command.pid!, "SIGKILL");
    await model.close();
    await tools.remove();
    await rm(dataDir, { recursive: true, force: true });
  }
});
