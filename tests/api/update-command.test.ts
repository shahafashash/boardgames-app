// The command itself, from the launcher on: `gamenight` and `gamenight update` as separate processes.
import { execFileSync, spawn } from "node:child_process";
import { readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { fakeOllama } from "../fakes/ollama.ts";
import type { Release } from "../fakes/releases.ts";
import { phone } from "./phone.ts";
import { converts, everything, laptop } from "./update-laptop.ts";

/** The command as the Host types it, from the folder they cloned. */
async function installed() {
  const host = await laptop();
  const model = await fakeOllama();
  onTestFinished(() => void model.close());
  const env = { ...host.env, OLLAMA_HOST: model.url, GAMENIGHT_DATA_DIR: host.dataDir, GAMENIGHT_PORT: String(host.options.port), GAMENIGHT_NAME: "testnight" };
  // Installed and built, as docs/setup.md has it.
  for (const step of [["ci"], ["run", "build"]]) execFileSync(join(env.PATH, "npm"), step, { cwd: host.appDir, env: env as unknown as NodeJS.ProcessEnv });

  function type(...args: string[]) {
    const command = spawn(process.execPath, [join(host.appDir, "bin", "gamenight.js"), ...args], { env: env as unknown as NodeJS.ProcessEnv, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    command.stdout.on("data", (chunk) => (output += chunk));
    command.stderr.on("data", (chunk) => (output += chunk));
    const exited = new Promise<number | null>((resolve) => command.once("exit", resolve));
    onTestFinished(async () => {
      // Ctrl+C, so that it takes its own programs with it.
      command.kill("SIGINT");
      await exited;
    });
    return {
      command,
      exited,
      output: () => output,
      shows: (text: string) => vi.waitFor(() => expect(output).toContain(text), { timeout: 30_000 }),
    };
  }
  /** What the app that is running says about a Member signing in with the saved PIN. */
  const signsIn = async () => (await phone(`http://127.0.0.1:${host.options.port}`)("POST", "/api/sign-ins", { memberId: 1, pin: "4711" })).status;
  return { ...host, env, type, signsIn };
}

/** A release that says which version it is as it starts. */
const announced = (tag: string): Release => ({
  tag,
  edit: { ...converts, "src/server/gamenight/index.ts": (t) => t.replace("say(`Game Night is running.", `say("This is ${tag}.");\n    say(\`Game Night is running.`) },
});

describe("the gamenight command and updates", { timeout: 90_000 }, () => {
  test("update starts the new version, and so does gamenight from then on", async () => {
    const { type, github, signsIn } = await installed();
    await github.publish(announced("v0.2.0"));

    const updating = type("update");
    await updating.shows("Press Ctrl+C to end the night.");
    expect(updating.output()).toContain("Updated to v0.2.0.");
    expect(updating.output()).toContain("This is v0.2.0.");
    expect(await signsIn()).toBe(200);
    updating.command.kill("SIGINT");
    expect(await updating.exited).toBe(0);
    expect(updating.output()).toContain("Stopped. The model's memory is free.");

    const later = type();
    await later.shows("Press Ctrl+C to end the night.");
    expect(later.output()).toContain("This is v0.2.0.");
  });

  test("update with nothing newer says so and starts nothing", async () => {
    const { type } = await installed();

    const updating = type("update");

    expect(await updating.exited).toBe(0);
    expect(updating.output()).toBe("Looking for a newer version.\nYou have the newest version, v0.1.0.\n");
  });

  test("gamenight never looks for an update by itself", async () => {
    const { type, github, tools, current } = await installed();
    await github.publish(announced("v0.2.0"));
    const before = await tools.lines();

    const night = type();
    await night.shows("Press Ctrl+C to end the night.");

    expect(night.output()).not.toContain("v0.2.0");
    expect((await tools.lines()).filter((line) => line.startsWith("npm"))).toEqual(before);
    expect(await current()).toBeUndefined();
  });

  test.each(["SIGINT", "SIGKILL"] as const)("an update interrupted with %s leaves an app that starts with all its data", async (signal) => {
    const { type, github, tools, signsIn, dataDir } = await installed();
    await github.publish({ tag: "v0.2.0", npm: { hang: "run build" } });
    const before = await everything(dataDir);
    const updating = type("update");
    await vi.waitFor(() => readFile(`${tools.env.FAKE_LOG}.hung`), { timeout: 30_000 });

    updating.command.kill(signal);
    await updating.exited;

    if (signal === "SIGINT") expect(updating.output()).toContain("Update stopped. Your saved data and the version you had are as they were.");
    else process.kill(Number(await readFile(`${tools.env.FAKE_LOG}.hung`, "utf8")), "SIGKILL");
    expect(await everything(dataDir)).toEqual(before);
    await type().shows("Press Ctrl+C to end the night.");
    expect(await signsIn()).toBe(200);
  });

  test("says what to type for anything else, and what to do when the updated app has gone", async () => {
    const { type, github, dataDir } = await installed();
    const wrong = type("upgrade");
    expect(await wrong.exited).toBe(1);
    expect(wrong.output()).toContain("gamenight update to get the newest version");

    await github.publish(announced("v0.2.0"));
    const first = type("update");
    await first.shows("Press Ctrl+C to end the night.");
    first.command.kill("SIGINT");
    await first.exited;
    await rm(join(`${dataDir}-app`, "versions", "v0.2.0"), { recursive: true });

    const night = type();
    expect(await night.exited).toBe(1);
    expect(night.output()).toContain("The updated app is missing. Type gamenight update.");
    await type("update").shows("This is v0.2.0.");
  });
});

