// The third test seam: `gamenight update`, with fake releases over real-shaped saved data.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { fakeOllama } from "../fakes/ollama.ts";
import { fakeGitHub, freePort } from "../fakes/releases.ts";
import { running } from "../fakes/tools.ts";
import { APP, converts, everything, failsToConvert, laptop, save, wontStart } from "./update-laptop.ts";

describe("gamenight update", { timeout: 60_000 }, () => {
  test("converts a copy of the data, switches to the new version and keeps the data as it was", async () => {
    const { update, github, dataDir, home, current, kept, said } = await laptop();
    await github.publish({ tag: "v0.2.0", edit: converts });
    const before = await everything(dataDir);

    const next = await update();

    expect(next).toBe(join(`${dataDir}-app`, "versions", "v0.2.0"));
    expect(await current()).toBe("v0.2.0");
    const after = await everything(dataDir);
    expect(after.rows.games).toEqual(before.rows.games!.map((game) => ({ ...game, shelf: "hall" })));
    expect(after.rows.rules).toEqual(before.rows.rules);
    expect(after.documents).toEqual(before.documents);
    expect(await kept()).toEqual(["gamenight-before-v0.2.0"]);
    expect(await everything(join(home, "gamenight-before-v0.2.0"))).toEqual(before);
    expect(existsSync(`${dataDir}-converted`)).toBe(false);
    expect(said.at(-1)).toBe(`Updated to v0.2.0. Your data as it was is in ${join(home, "gamenight-before-v0.2.0")}`);
  });

  test.each([
    ["the data won't convert", { edit: failsToConvert }, "The new version couldn't convert your saved data."],
    ["the new version doesn't start", { edit: wontStart }, "The new version didn't start."],
    ["its pages don't open", { npm: { pages: "broken" as const } }, "The new version didn't start."],
    ["its pages answer with an error", { npm: { pages: 500 } }, "The new version didn't start."],
    ["its command can't be loaded", { edit: { "src/server/gamenight/child.ts": (t: string) => `${t}\n)` } }, "The new version didn't start."],
    ["it can't be installed", { npm: { fail: "ci" as const } }, "v0.2.0 couldn't be got ready."],
    ["it can't be built", { npm: { fail: "run build" as const } }, "v0.2.0 couldn't be got ready."],
  ])("when %s, the old version and data stay and the Host is told", async (_, release, told) => {
    const { update, github, dataDir, current, kept } = await laptop();
    await github.publish({ tag: "v0.2.0", ...release });
    const before = await everything(dataDir);

    const updating = update();

    await expect(updating).rejects.toThrow(told);
    await expect(updating).rejects.toThrow("Your saved data and the version you had are as they were. Type gamenight to start it.");
    await expect(updating).rejects.toThrow(join(`${dataDir}-app`, "update.log"));
    expect(await everything(dataDir)).toEqual(before);
    expect(await current()).toBeUndefined();
    expect(await kept()).toEqual([]);
    expect(existsSync(`${dataDir}-converted`)).toBe(false);
  });

  test("gives up on a new version that never finishes starting", async () => {
    const { update, github, dataDir, current } = await laptop();
    await github.publish({ tag: "v0.2.0", edit: { [APP]: (t) => t.replace("}: ServerOptions) {", "}: ServerOptions) {\n  await new Promise((done) => setTimeout(done, 600_000));") } });

    await expect(update({ trialMs: 1500 })).rejects.toThrow("The new version didn't start.");
    expect(await current()).toBeUndefined();
    expect(existsSync(`${dataDir}-converted`)).toBe(false);
  });

  test("has nothing to do when the newest release is the one installed, or older, or there is none", async () => {
    const { update, github, said, tools, current } = await laptop();

    expect(await update()).toBeUndefined();
    for (const tag of ["v0.1.0", "v0.0.9"]) {
      github.name(tag);
      expect(await update()).toBeUndefined();
    }

    expect(said.filter((line) => line === "You have the newest version, v0.1.0.")).toHaveLength(3);
    expect(await tools.lines()).toEqual([]);
    expect(await current()).toBeUndefined();
  });

  test.each(["0.1.1", "v0.1.10", "v0.10.0", "v10.0.0"])("takes %s for newer than v0.1.0", async (tag) => {
    const { update, github, current } = await laptop({ saved: false });
    await github.publish({ tag });

    await update();

    expect(await current()).toBe(tag);
  });

  test.each(["v0.2.0-rc1", "release-v0.2.0", "latest"])("won't take a release called %s", async (tag) => {
    const { update, github } = await laptop({ saved: false });
    github.name(tag);

    await expect(update()).rejects.toThrow(`The newest release is called "${tag}", which isn't a version number.`);
  });

  test("goes from one update to the next, keeping the data from before each", async () => {
    const { update, github, dataDir, options, current, kept } = await laptop();
    await github.publish({ tag: "v0.2.0", edit: converts });
    const second = (await update())!;
    await github.publish({ tag: "v0.10.0", edit: converts });
    await update({ appDir: second });
    await github.publish({ tag: "v1.0.0", edit: converts });
    await update({ appDir: join(`${dataDir}-app`, "versions", "v0.10.0") });

    expect(await current()).toBe("v1.0.0");
    expect((await kept()).sort()).toEqual(["gamenight-before-v0.10.0", "gamenight-before-v0.2.0", "gamenight-before-v1.0.0"]);
    // The one just left stays; older downloads go.
    expect((await readdir(join(`${dataDir}-app`, "versions"))).sort()).toEqual(["v0.10.0", "v1.0.0"]);
    expect(existsSync(join(options.appDir, "package.json"))).toBe(true);
  });

  test("never writes over data kept from an earlier update", async () => {
    const { update, github, home, kept } = await laptop();
    await mkdir(join(home, "gamenight-before-v0.2.0"));
    await mkdir(join(home, "gamenight-before-v0.2.0-2"));
    await writeFile(join(home, "gamenight-before-v0.2.0", "mine"), "kept");
    await github.publish({ tag: "v0.2.0" });

    await update();

    expect(await kept()).toEqual(["gamenight-before-v0.2.0", "gamenight-before-v0.2.0-2", "gamenight-before-v0.2.0-3"]);
    expect(await readFile(join(home, "gamenight-before-v0.2.0", "mine"), "utf8")).toBe("kept");
  });

  test("gets a version again when its folder has gone", async () => {
    const { update, github, dataDir, current } = await laptop();
    await github.publish({ tag: "v0.2.0" });
    const next = (await update())!;
    await rm(next, { recursive: true });

    expect(await update()).toBe(next);
    expect(existsSync(join(next, ".next", "BUILD_ID"))).toBe(true);
    expect(await current()).toBe("v0.2.0");
  });

  test("updates a laptop with nothing saved yet", async () => {
    const { update, github, dataDir, current, kept, said } = await laptop({ saved: false });
    await github.publish({ tag: "v0.2.0" });

    await update();

    expect(await current()).toBe("v0.2.0");
    expect(await kept()).toEqual([]);
    expect(existsSync(dataDir)).toBe(false);
    expect(said.at(-1)).toBe("Updated to v0.2.0.");
  });

  test("leaves a data folder that is a link where the Host put it", async () => {
    const { update, github, home, dataDir, current } = await laptop({ saved: false });
    const elsewhere = join(home, "elsewhere");
    await save(elsewhere);
    await symlink(elsewhere, dataDir);
    await github.publish({ tag: "v0.2.0", edit: failsToConvert });
    const before = await everything(elsewhere);

    await expect(update()).rejects.toThrow("couldn't convert");
    expect(await everything(elsewhere)).toEqual(before);
    await github.publish({ tag: "v0.3.0", edit: converts });
    await update();

    expect(await current()).toBe("v0.3.0");
    expect((await everything(dataDir)).rows.games![0]).toMatchObject({ shelf: "hall" });
    expect(await everything(`${elsewhere}-before-v0.3.0`)).toEqual(before);
  });

  test.each([
    ["GitHub can't be reached", async () => ({ GAMENIGHT_RELEASES: `http://127.0.0.1:${await freePort()}/latest` }), "Couldn't reach GitHub. Connect to the internet"],
    ["GitHub refuses", async (github: Awaited<ReturnType<typeof fakeGitHub>>) => (github.respond(403), {}), "GitHub answered 403"],
    ["the release isn't a version number", async (github: Awaited<ReturnType<typeof fakeGitHub>>) => (github.name("../v9.9.9"), {}), "isn't a version number"],
    ["the download is cut off", async (github: Awaited<ReturnType<typeof fakeGitHub>>) => (await github.publish({ tag: "v0.2.0" }), github.cutDownloads(), {}), "The download didn't finish."],
    ["the download isn't an app", async (github: Awaited<ReturnType<typeof fakeGitHub>>) => (github.name("v0.2.0"), {}), "v0.2.0 couldn't be got ready."],
    ["GitHub won't give the download", async (github: Awaited<ReturnType<typeof fakeGitHub>>) => (await github.publish({ tag: "v0.2.0" }), github.breakDownloads(), {}), "The download didn't finish."],
  ])("when %s, nothing changes", async (_, arrange, told) => {
    const { update, github, dataDir, current, env } = await laptop();
    const before = await everything(dataDir);
    const more = await arrange(github);

    await expect(update({ env: { ...env, ...more } })).rejects.toThrow(told);

    expect(await everything(dataDir)).toEqual(before);
    expect(await current()).toBeUndefined();
  });

  test.each(["127.0.0.1", "::1"])("won't update while Game Night is running (%s)", async (address) => {
    const { update, github, options, tools } = await laptop();
    await github.publish({ tag: "v0.2.0" });
    const running = createServer();
    await new Promise<void>((resolve) => running.listen(options.port, address, resolve));
    onTestFinished(() => void running.close());

    await expect(update()).rejects.toThrow("Press Ctrl+C in its Terminal window, then type gamenight update again.");
    expect(await tools.lines()).toEqual([]);
  });

  test("won't switch if Game Night was started while the update ran", async () => {
    const { update, github, options, dataDir, current } = await laptop();
    await github.publish({ tag: "v0.2.0", edit: converts });
    const running = createServer();
    onTestFinished(() => void running.close());
    const before = await everything(dataDir);

    const updating = update({ say: (line) => line.startsWith("Trying") && running.listen(options.port, "127.0.0.1") });

    await expect(updating).rejects.toThrow("Game Night is running");
    expect(await current()).toBeUndefined();
    expect(await everything(dataDir)).toEqual(before);
  });

  test("won't run beside another update, and runs after one that was killed", async () => {
    const { update, github, dataDir, current } = await laptop();
    await github.publish({ tag: "v0.2.0" });
    await mkdir(`${dataDir}-app`);
    const other = spawn("/bin/sleep", ["60"]);
    onTestFinished(() => void other.kill());
    await writeFile(join(`${dataDir}-app`, "update.lock"), String(other.pid));

    await expect(update()).rejects.toThrow("Game Night is being updated.");

    other.kill("SIGKILL");
    await new Promise((resolve) => other.once("exit", resolve));
    await update();
    expect(await current()).toBe("v0.2.0");
    expect(existsSync(join(`${dataDir}-app`, "update.lock"))).toBe(false);
  });

  test("says which model to download when the new version needs one that isn't here", async () => {
    const { update, github, env, current } = await laptop();
    const model = await fakeOllama();
    onTestFinished(() => void model.close());
    await github.publish({ tag: "v0.2.0", edit: { "src/server/model/index.ts": (t) => t.replace('"gemma4:12b"', '"gemma5:12b"') } });

    await expect(update({ env: { ...env, OLLAMA_HOST: model.url } })).rejects.toThrow('Run "ollama pull gemma5:12b", then type gamenight update again.');
    expect(await current()).toBeUndefined();
  });

  test("tries the new version without loading a model or running the Mac's programs", async () => {
    const { update, github, env, tools } = await laptop();
    const model = await fakeOllama();
    onTestFinished(() => void model.close());
    await github.publish({ tag: "v0.2.0" });

    await update({ env: { ...env, OLLAMA_HOST: model.url } });

    expect(await tools.lines()).toEqual(["npm ci ", "npm run build "]);
    expect(model.loaded.size).toBe(0);
  });

  test("builds with everything even where NODE_ENV says production", async () => {
    const { update, github, env, tools } = await laptop();
    await github.publish({ tag: "v0.2.0" });

    await update({ env: { ...env, NODE_ENV: "production" } });

    expect(await tools.lines()).toEqual(["npm ci ", "npm run build "]);
  });

  test("sets Rulebook reading up for the new version where the old one had it", async () => {
    const { update, github, appDir, tools, dataDir } = await laptop();
    await mkdir(join(appDir, "tools", ".venv"), { recursive: true });
    await mkdir(join(appDir, "tools", "models"));
    await writeFile(join(appDir, "tools", "models", "layout.bin"), "weights");
    await github.publish({ tag: "v0.2.0" });

    const next = (await update())!;

    expect(await tools.lines()).toContain("npm run setup:docling ");
    expect(await readFile(join(next, "tools", "models", "layout.bin"), "utf8")).toBe("weights");
    expect(existsSync(dataDir)).toBe(true);
  });

  test("says so when Rulebook reading can't be set up for the new version", async () => {
    const { update, github, appDir, current } = await laptop();
    await mkdir(join(appDir, "tools", ".venv"), { recursive: true });
    await github.publish({ tag: "v0.2.0", npm: { fail: "run setup:docling" } });

    await expect(update()).rejects.toThrow("v0.2.0 couldn't be got ready.");
    expect(await current()).toBeUndefined();
  });

  test.each(["/latest", "/tarball"])("Ctrl+C while waiting for %s says nothing changed", async (path) => {
    const { update, github, current, env } = await laptop();
    await github.publish({ tag: "v0.2.0" });
    const stopping = new AbortController();
    const asked = github.hold(path);

    const updating = update({ signal: stopping.signal, env });
    await asked;
    stopping.abort();

    await expect(updating).rejects.toThrow(path === "/latest" ? /abort/i : "Update stopped. Your saved data");
    expect(await current()).toBeUndefined();
  });

  test("passes on what the new version says is wrong", async () => {
    const { update, github } = await laptop();
    await github.publish({ tag: "v0.2.0", edit: { "src/server/update/trial.ts": (t) => t.replace("  try {\n    openDatabase", '  throw new Stop("Only for the next one.");\n  try {\n    openDatabase') } });

    await expect(update()).rejects.toThrow(/^Only for the next one\.\nWhat went wrong is in /);
  });

  test.each(["ci", "run build"] as const)("Ctrl+C during %s stops everything and leaves things as they were", async (step) => {
    const { update, github, tools, dataDir, current } = await laptop();
    await github.publish({ tag: "v0.2.0", npm: { hang: step } });
    const before = await everything(dataDir);
    const stopping = new AbortController();

    const updating = update({ signal: stopping.signal });
    const pid = await vi.waitFor(async () => Number(await readFile(`${tools.env.FAKE_LOG}.hung`, "utf8")), { timeout: 20_000 });
    stopping.abort();

    await expect(updating).rejects.toThrow("Update stopped. Your saved data and the version you had are as they were.");
    await vi.waitFor(() => expect(running(pid)).toBe(false));
    expect(await everything(dataDir)).toEqual(before);
    expect(await current()).toBeUndefined();
    expect(existsSync(join(`${dataDir}-app`, "update.lock"))).toBe(false);
  });
});

