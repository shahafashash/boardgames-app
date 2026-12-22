// The third test seam: the command, on a temporary data folder, with a fake model and fake Mac programs.
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { checkBuilt, startGamenight, Stop, type Options } from "../../src/server/gamenight/index.ts";
import { fakeOllama } from "../fakes/ollama.ts";
import { freePort, onFreePort } from "../fakes/ports.ts";
import { fakeTools, running, type Tool } from "../fakes/tools.ts";
import { askAndHear, law } from "./chat.ts";
import { fakeReranker, freshDataDir, phone } from "./phone.ts";
import { attach, fakeDocling, read, rulebook } from "./rulebook.ts";

const wifi = (address: string) => ({ en0: [{ address, family: "IPv4" as const, internal: false }] });

/** `fixedPort`: for a test that makes the port taken, so a start must not move to another. */
async function laptop({ tools: installed, ollama, fixedPort = false }: { tools?: Tool[]; ollama?: Parameters<typeof fakeOllama>[0] | "not running"; fixedPort?: boolean } = {}) {
  const tools = await fakeTools(installed);
  onTestFinished(tools.remove);
  let model;
  let host = `127.0.0.1:${await freePort()}`;
  if (ollama !== "not running") {
    model = await fakeOllama(ollama);
    onTestFinished(() => void model!.close());
    host = model.url;
  }
  const said: string[] = [];
  const options: Options = {
    dataDir: await freshDataDir(),
    env: { ...tools.env, OLLAMA_HOST: host },
    port: await freePort(),
    name: "testnight",
    interfaces: () => wifi("192.168.1.20"),
    // Never the project's real reranker, which loads where tools/.venv is installed.
    reranker: fakeReranker,
    say: (line) => void said.push(line),
    watchEveryMs: 20,
  };
  const begin = async (more: Partial<Options>) => {
    const app = await startGamenight({ ...options, ...more });
    onTestFinished(app.close);
    return app;
  };
  // Another process may take the port between looking for it and listening: then another is tried.
  const start = (more: Partial<Options> = {}) =>
    fixedPort
      ? begin(more)
      : onFreePort((port) => {
          options.port = port;
          return begin(more);
        });
  return { tools, model: model!, said, options, start, url: () => `http://127.0.0.1:${options.port}` };
}

// macOS is slow to run a script it has never seen, so these waits are generous.
const eventually = (check: () => unknown) => vi.waitFor(check, { timeout: 10_000 });

/** Waits for a fake program to have noted its run. */
const ran = (tools: Awaited<ReturnType<typeof fakeTools>>, tool: Tool, times = 1) =>
  vi.waitFor(async () => {
    const runs = await tools.runs(tool);
    expect(runs).toHaveLength(times);
    return runs;
  }, { timeout: 10_000 });

describe("gamenight", { timeout: 30_000 }, () => {
  test("starts the app with the models loaded to stay, then opens the laptop's page", async () => {
    const { start, model, tools, options, url, said } = await laptop();

    const app = await start();

    expect(model.loaded.get("gemma4:12b")).toEqual({ keepAlive: -1, numCtx: 8192 });
    expect(model.loaded.get("qwen3-embedding:0.6b")).toMatchObject({ keepAlive: -1 });
    expect((await ran(tools, "open"))[0]!.args).toBe(`http://localhost:${options.port}/laptop`);
    expect((await phone(url())("GET", "/api/members")).status).toBe(200);
    expect(app.pageUrl).toBe(`http://localhost:${options.port}/laptop`);
    expect(said.join("\n")).toContain("Press Ctrl+C to end the night.");
  });

  test("keeps the laptop awake and offers it by name", async () => {
    const { start, tools, options } = await laptop();

    await start();

    expect((await ran(tools, "caffeinate"))[0]!.args).toBe(`-dims -w ${process.pid}`);
    expect((await ran(tools, "dns-sd"))[0]!.args).toBe(`-P Game Night _http._tcp local ${options.port} testnight.local 192.168.1.20`);
  });

  test("on stopping, frees the model's memory and leaves nothing running", async () => {
    const { start, model, tools, url, options, said } = await laptop();
    const app = await start();
    const pids = [...(await ran(tools, "caffeinate")), ...(await ran(tools, "dns-sd"))].map((r) => r.pid);
    expect(pids.map(running)).toEqual([true, true]);

    await app.close();
    await app.close();

    expect([...model.loaded.keys()]).toEqual([]);
    expect(pids.map(running)).toEqual([false, false]);
    await expect(fetch(url())).rejects.toThrow();
    // Programs we stopped ourselves aren't reported as missing.
    expect(said.filter((line) => /^(Couldn't|Open this)/.test(line))).toEqual([]);
    // An Ollama that was running before us is left running.
    expect((await fetch(`${options.env!.OLLAMA_HOST}/api/version`)).status).toBe(200);
  });

  test("offers the name at the new address when the laptop's address changes", async () => {
    const { start, tools } = await laptop();
    let interfaces = wifi("192.168.1.20") as ReturnType<NonNullable<Options["interfaces"]>>;
    await start({ interfaces: () => interfaces });
    const [first] = await ran(tools, "dns-sd");

    interfaces = wifi("10.0.0.7");

    const [, second] = await ran(tools, "dns-sd", 2);
    expect(second!.args).toContain("testnight.local 10.0.0.7");
    await eventually(() => expect(running(first!.pid)).toBe(false));
    expect(running(second!.pid)).toBe(true);
  });

  test("stops offering the name without Wi-Fi, and offers it again when Wi-Fi is back", async () => {
    const { start, tools } = await laptop();
    let interfaces = {} as ReturnType<NonNullable<Options["interfaces"]>>;
    await start({ interfaces: () => interfaces });
    expect(await tools.runs("dns-sd")).toEqual([]);

    interfaces = wifi("192.168.1.20");
    const [first] = await ran(tools, "dns-sd");
    interfaces = {};
    await eventually(() => expect(running(first!.pid)).toBe(false));
    interfaces = wifi("192.168.1.20");

    await ran(tools, "dns-sd", 2);
  });

  test("starts Ollama itself when it isn't running, and stops it again", async () => {
    const { start, tools, options, said } = await laptop({ tools: ["open", "caffeinate", "dns-sd", "ollama"], ollama: "not running" });

    const app = await start();
    const [serve] = await ran(tools, "ollama");
    expect(serve!.args).toBe("serve");
    expect(said).toContain("Starting Ollama.");
    expect(await tools.lines()).toContain("model gemma4:12b keep_alive -1");

    await app.close();

    expect(running(serve!.pid)).toBe(false);
    expect(await tools.lines()).toContain("model gemma4:12b keep_alive 0");
    await expect(fetch(`http://${options.env!.OLLAMA_HOST}/api/version`)).rejects.toThrow();
  });

  test("starts Ollama again when it has gone in the night, and stops that one at the end too", async () => {
    const { start, tools, url, said } = await laptop({ tools: ["open", "caffeinate", "dns-sd", "ollama"], ollama: "not running" });
    const app = await start({ docling: fakeDocling });
    const maya = phone(url());
    await maya("POST", "/api/members", { name: "Maya", pin: "4711" });
    const { game } = (await maya("POST", "/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4 })).body;
    await attach(maya, game.id, rulebook(law));
    await read(maya, game.id);
    const [first] = await ran(tools, "ollama");
    process.kill(first!.pid, "SIGKILL");
    await eventually(() => expect(running(first!.pid)).toBe(false));

    const question = await askAndHear(maya, game.id, "Who rules a burrow when moles are tied?");

    expect(question.state).toBe("answered");
    expect(said).toContain("Starting Ollama again.");
    const serves = await ran(tools, "ollama", 2);
    expect(running(serves[1]!.pid)).toBe(true);
    await app.close();
    expect(running(serves[1]!.pid)).toBe(false);
  });

  test("says how to get Ollama when the laptop hasn't got it", async () => {
    const { start, url } = await laptop({ ollama: "not running" });

    await expect(start()).rejects.toThrow("Ollama isn't on this laptop. Install it from https://ollama.com/download");
    await expect(fetch(url())).rejects.toThrow();
  });

  test.each([
    ["stops at once", "exit 1", 30_000],
    ["never answers", "exec /bin/sleep 600", 300],
  ])("says so when the Ollama it starts %s", async (_, script, ollamaWaitMs) => {
    // Every look at the clock is a second later, so the wait runs out without waiting.
    let at = 0;
    const now = () => new Date((at += 1000));
    const { start, tools } = await laptop({ ollama: "not running" });
    await writeFile(join(tools.env.PATH, "ollama"), `#!/bin/sh\n${script}\n`, { mode: 0o755 });

    await expect(start({ ollamaWaitMs, now })).rejects.toThrow("Ollama didn't start. Open the Ollama app");
  });

  test("says which command downloads a model that's missing", async () => {
    const { start, model, url } = await laptop({ ollama: { models: ["qwen3-embedding:0.6b"] } });

    await expect(start()).rejects.toThrow(/The model isn't on this laptop yet[\s\S]*\n  ollama pull gemma4:12b$/);
    expect([...model.loaded.keys()]).toEqual([]);
    await expect(fetch(url())).rejects.toThrow();
  });

  test("lists every missing model, using the names it was given", async () => {
    const { options } = await laptop({ ollama: { models: ["other:latest"] } });
    const env = { ...options.env, GAMENIGHT_MODEL: "other", GAMENIGHT_EMBED_MODEL: "small:1b" };

    await expect(startGamenight({ ...options, env })).rejects.toThrow(/again:\n  ollama pull small:1b$/);
  });

  test("gives each missing model its own command", async () => {
    const { start } = await laptop({ ollama: { models: [] } });

    await expect(start()).rejects.toThrow(/again:\n  ollama pull gemma4:12b\n  ollama pull qwen3-embedding:0\.6b$/);
  });

  test("stops watching for a new address once stopped", async () => {
    const { start, tools } = await laptop();
    let interfaces = wifi("192.168.1.20") as ReturnType<NonNullable<Options["interfaces"]>>;
    const app = await start({ interfaces: () => interfaces });
    await ran(tools, "dns-sd");
    await app.close();

    interfaces = wifi("10.0.0.7");
    await new Promise((resolve) => setTimeout(resolve, 1000));

    expect(await tools.runs("dns-sd")).toHaveLength(1);
  });

  test("says so when the model won't load", async () => {
    const { start, said } = await laptop({ ollama: { failLoad: true } });

    await expect(start()).rejects.toThrow("The model didn't load. Close other apps");
    expect(said.join("\n")).toContain("model requires more system memory");
  });

  test("a second start says it is already running and leaves the first one alone", async () => {
    const { start, model, tools, url } = await laptop({ fixedPort: true });
    await start();
    await ran(tools, "open");

    const second = start();

    await expect(second).rejects.toThrow(/^Game Night is already running\. Its page is at http:\/\/localhost:\d+\/laptop\nTo stop it, press Ctrl\+C/);
    await expect(second).rejects.toBeInstanceOf(Stop);
    expect(model.loaded.size).toBe(2);
    expect((await phone(url())("GET", "/api/members")).status).toBe(200);
    expect(await tools.runs("open")).toHaveLength(1);
  });

  test.each(["127.0.0.1", "0.0.0.0", "::1"])("says so when another app has the port on %s", async (address) => {
    const { start, model, options } = await laptop({ fixedPort: true });
    const other = createServer((socket) => socket.on("error", () => {}).end("HTTP/1.1 200 OK\r\nconnection: close\r\n\r\nhello"));
    await new Promise<void>((resolve) => other.listen(options.port, address, resolve));
    onTestFinished(() => void other.close());

    await expect(start()).rejects.toThrow(`Another app is using port ${options.port}, which Game Night needs.`);
    expect(model.loaded.size).toBe(0);
  });

  test("Ctrl+C while the model is still waking stops everything", async () => {
    const { start, model, tools, url } = await laptop();
    const stopping = new AbortController();

    const starting = start({ signal: stopping.signal, say: (line) => line === "Waking the model." && stopping.abort() });

    await expect(starting).rejects.toThrow();
    expect(model.loaded.size).toBe(0);
    expect(await tools.runs("caffeinate")).toEqual([]);
    await expect(fetch(url())).rejects.toThrow();
  });

  test("Ctrl+C while waiting for Ollama stops the Ollama it started", async () => {
    const { start, tools } = await laptop({ ollama: "not running" });
    await writeFile(join(tools.env.PATH, "ollama"), `#!/bin/sh\necho "$$ ollama $*" >> "${tools.env.FAKE_LOG}"\nexec /bin/sleep 600\n`, { mode: 0o755 });
    const stopping = new AbortController();

    const starting = start({ signal: stopping.signal });
    const [serve] = await ran(tools, "ollama");
    stopping.abort();

    await expect(starting).rejects.toThrow();
    expect(running(serve!.pid)).toBe(false);
  });

  test("says what to open and do when the Mac's programs are missing", async () => {
    const { start, said, options } = await laptop({ tools: [] });

    await start();

    await eventually(() => {
      expect(said).toContain(`Open this on the laptop: http://localhost:${options.port}/laptop`);
      expect(said).toContain("Couldn't keep the laptop awake. Turn off sleep in System Settings for tonight.");
      expect(said).toContain("Couldn't offer the name testnight.local. Friends can use the number address.");
    });
  });

  test("stopping at once signals nothing else when the Mac's programs are missing", async () => {
    const { start } = await laptop({ tools: [] });
    let signalled = false;
    const heard = () => (signalled = true);
    process.on("SIGTERM", heard);
    onTestFinished(() => void process.off("SIGTERM", heard));

    const app = await start();
    await app.close();

    expect(signalled).toBe(false);
  });

  test("says to build when the app hasn't been built", async () => {
    const dir = await freshDataDir();

    expect(() => checkBuilt(dir)).toThrow(`cd "${dir}" && npm run build`);
    await mkdir(join(dir, ".next"));
    await writeFile(join(dir, ".next", "BUILD_ID"), "x");
    expect(() => checkBuilt(dir)).not.toThrow();
  });
});
