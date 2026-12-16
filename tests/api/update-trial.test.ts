// What a new version does to show it is fit, run here in this process.
import { execFileSync, spawn } from "node:child_process";
import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { trial, waitingReader } from "../../src/server/update/trial.ts";
import { fakeOllama } from "../fakes/ollama.ts";
import type { Release } from "../fakes/releases.ts";
import { app, phone } from "./phone.ts";
import { everything, laptop } from "./update-laptop.ts";

import { attach, fakeDocling, numbered, rulebook } from "./rulebook.ts";

describe("a new version's trial of itself", { timeout: 60_000 }, () => {
  async function fresh(npm: Release["npm"] = {}) {
    const host = await laptop();
    await writeFile(join(host.appDir, "fake-npm.json"), JSON.stringify(npm));
    for (const step of [["ci"], ["run", "build"]]) execFileSync(join(host.env.PATH, "npm"), step, { cwd: host.appDir, env: host.env as unknown as NodeJS.ProcessEnv });
    const run = (env: Record<string, string> = {}) => trial(host.dataDir, { appDir: host.appDir, env: { ...host.env, ...env } });
    return { ...host, run };
  }

  test("passes, leaving the saved data as it found it", async () => {
    const { run, dataDir, tools } = await fresh();
    const before = await everything(dataDir);

    await run();

    expect(await everything(dataDir)).toEqual(before);
    expect((await tools.lines()).filter((line) => !line.startsWith("npm"))).toEqual([]);
  });

  test("doesn't start reading a Rulebook that is waiting", async () => {
    const { run, dataDir, home } = await fresh();
    const server = await app({ dataDir, docling: fakeDocling });
    const maya = phone(server.url);
    await maya("POST", "/api/sign-ins", { memberId: 1, pin: "4711" });
    await attach(maya, 1, rulebook(numbered, { hold: join(home, "never") }), "Second.pdf");
    await server.close();

    await run();

    const db = new DatabaseSync(join(dataDir, "gamenight.db"));
    expect(db.prepare("SELECT state, problem FROM documents ORDER BY id DESC LIMIT 1").get()).toEqual({ state: "reading", problem: null });
    db.close();
  });

  test("its stand-in reader goes when the trial is killed", async () => {
    // Docling's process is started in a group of its own, so stopping the trial's group misses it.
    const start = `const child = require("node:child_process").spawn(process.execPath, ${JSON.stringify(waitingReader.slice(1))}, { detached: true, stdio: "ignore" }); console.log(child.pid); setInterval(() => {}, 1000);`;
    const standIn = spawn(process.execPath, ["-e", start], { stdio: ["ignore", "pipe", "inherit"] });
    const pid = Number(await new Promise((resolve) => standIn.stdout.once("data", resolve)));
    const alive = () => {
      try {
        return process.kill(pid, 0);
      } catch {
        return false;
      }
    };
    onTestFinished(() => void (alive() && process.kill(pid, "SIGKILL")));
    await new Promise((resolve) => setTimeout(resolve, 1500));
    expect(alive()).toBe(true);

    standIn.kill("SIGKILL");

    await expect.poll(alive, { timeout: 10_000 }).toBe(false);
  });

  /** What went wrong goes to update.log, by way of the console. */
  const logged = () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    onTestFinished(() => spy.mockRestore());
    return () => spy.mock.calls.map(([error]) => String(error)).join("\n");
  };

  test.each([
    ["broken" as const, "no pages"],
    [500, "/laptop answered 500"],
  ])("fails when its pages are %s, and logs why", async (pages, why) => {
    const { run } = await fresh({ pages });
    const log = logged();

    await expect(run()).rejects.toThrow("The new version didn't start.");
    expect(log()).toContain(why);
  });

  test("fails when it wasn't built", async () => {
    const { run, appDir } = await fresh();
    await rm(join(appDir, ".next"), { recursive: true });

    await expect(run()).rejects.toThrow("The new version didn't start.");
  });

  test("fails when the data can't be opened", async () => {
    const { run, dataDir } = await fresh();
    await writeFile(join(dataDir, "gamenight.db"), "not a database");
    await rm(join(dataDir, "gamenight.db-wal"), { force: true });

    const log = logged();

    await expect(run()).rejects.toThrow("The new version couldn't convert your saved data.");
    expect(log()).toContain("not a database");
  });

  test("accepts the models a running Ollama has, and names those it lacks", async () => {
    const { run } = await fresh();
    const model = await fakeOllama({ models: ["gemma4:12b", "qwen3-embedding:0.6b", "plain:latest"] });
    onTestFinished(() => void model.close());

    await run({ OLLAMA_HOST: model.url });
    await run({ OLLAMA_HOST: model.url, GAMENIGHT_MODEL: "plain" });
    await expect(run({ OLLAMA_HOST: model.url, GAMENIGHT_MODEL: "one", GAMENIGHT_EMBED_MODEL: "two" })).rejects.toThrow(
      'Run "ollama pull one" and "ollama pull two", then type gamenight update again.',
    );
    expect(model.loaded.size).toBe(0);
  });
});
