// The third test seam: `gamenight update`, with fake releases over real-shaped saved data.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { mkdir, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { installation } from "../../src/server/update/installed.ts";
import { updateGamenight, type UpdateOptions } from "../../src/server/update/index.ts";
import { fakeOllama } from "../fakes/ollama.ts";
import { copyApp, fakeGitHub, fakeNpm, freePort, type Release } from "../fakes/releases.ts";
import { fakeTools, running } from "../fakes/tools.ts";
import { app, freshDataDir, phone } from "./phone.ts";
import { attach, fakeDocling, numbered, read, rulebook } from "./rulebook.ts";

const APP = "src/server/app.ts";
/** A release whose saved data is stored differently: one more migration, after all of today's. */
const migration = (sql: string): Release["edit"] => ({
  [APP]: (text) => text.replace("...rulebooksMigrations];", `...rulebooksMigrations, { id: "later-1", sql: ${JSON.stringify(sql)} }];`),
});
const converts = migration("ALTER TABLE games ADD COLUMN shelf TEXT; UPDATE games SET shelf = 'hall'");
/** Changes real rows and then fails, as a conversion with a mistake in it would. */
const failsToConvert = migration("DELETE FROM games; ALTER TABLE nowhere ADD COLUMN x TEXT");
const wontStart: Release["edit"] = { [APP]: (text) => text.replace("}: ServerOptions) {", '}: ServerOptions) {\n  throw new Error("broken");') };

/** The Host's laptop: the app as cloned, a Member's saved data, a fake GitHub and fake programs. */
async function laptop({ saved = true } = {}) {
  const home = realpathSync(await freshDataDir());
  const appDir = join(home, "clone");
  const dataDir = join(home, "gamenight");
  await copyApp(appDir);
  const github = await fakeGitHub();
  onTestFinished(() => void github.close());
  const tools = await fakeTools();
  onTestFinished(tools.remove);
  await fakeNpm(tools.env.PATH);
  const said: string[] = [];
  const env = { ...tools.env, GAMENIGHT_RELEASES: github.url, OLLAMA_HOST: `127.0.0.1:${await freePort()}` };
  const options: UpdateOptions = { dataDir, appDir, env, port: await freePort(), say: (line) => void said.push(line) };
  if (saved) await save(dataDir);
  const update = (more: Partial<UpdateOptions> = {}) => updateGamenight({ ...options, ...more });
  const kept = async () => (await readdir(home)).filter((name) => name.startsWith("gamenight-before-"));
  const current = () => readFile(join(`${dataDir}-app`, "current.json"), "utf8").then((text) => JSON.parse(text).tag as string, () => undefined);
  return { home, appDir, dataDir, github, tools, said, env, options, update, kept, current };
}

/** Saved data as the app really makes it: a Member, a Game and a Rulebook read into Rules. */
async function save(dataDir: string) {
  const server = await app({ dataDir, docling: fakeDocling });
  const maya = phone(server.url);
  await maya("POST", "/api/members", { name: "Maya", pin: "4711" });
  const { game } = (await maya("POST", "/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4 })).body;
  await attach(maya, game.id, rulebook(numbered));
  await read(maya, game.id);
  await server.close();
}

/** Everything in the database, and the names of the files beside it. */
async function everything(dataDir: string) {
  const db = new DatabaseSync(join(dataDir, "gamenight.db"));
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
  const rows = Object.fromEntries(tables.map(({ name }) => [String(name), db.prepare(`SELECT * FROM "${String(name)}"`).all()]));
  db.close();
  return { rows, documents: (await readdir(join(dataDir, "documents"))).sort() };
}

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

// A switch is two renames and a note of which version runs. Power can fail between any of them.
describe("a switch that was cut off", () => {
  async function cutOff(done: "nothing" | "data moved aside" | "new data in place" | "version noted") {
    const home = await freshDataDir();
    const data = join(home, "gamenight");
    const saved = { data, converted: `${data}-converted`, kept: `${data}-before-v0.2.0` };
    const make = async (dir: string, holds: string) => (await mkdir(dir), writeFile(join(dir, "holds"), holds));
    await mkdir(`${data}-app`);
    await writeFile(join(`${data}-app`, "switch.json"), JSON.stringify({ tag: "v0.2.0", ...saved }));
    if (done === "nothing") await Promise.all([make(data, "old"), make(saved.converted, "new")]);
    if (done === "data moved aside") await Promise.all([make(saved.kept, "old"), make(saved.converted, "new")]);
    if (done === "new data in place" || done === "version noted") await Promise.all([make(saved.kept, "old"), make(data, "new")]);
    if (done === "version noted") await writeFile(join(`${data}-app`, "current.json"), JSON.stringify({ tag: "v0.2.0" }));
    const holds = (dir: string) => readFile(join(dir, "holds"), "utf8").catch(() => undefined);
    return { app: installation(data), saved, holds };
  }

  test.each(["nothing", "data moved aside", "new data in place"] as const)("goes back to the old data and version (%s done)", async (done) => {
    const { app, saved, holds } = await cutOff(done);

    expect(app.toRun()).toBeUndefined();

    expect(await holds(saved.data)).toBe("old");
    // The converted copy is still there for the next update to replace.
    expect(await holds(saved.converted)).toBe("new");
    expect(app.toRun()).toBeUndefined();
    expect(await holds(saved.data)).toBe("old");
  });

  test("stands once the new version is noted", async () => {
    const { app, saved, holds } = await cutOff("version noted");

    expect(app.toRun()).toBe(app.folder("v0.2.0"));

    expect(await holds(saved.data)).toBe("new");
    expect(await holds(saved.kept)).toBe("old");
    expect(existsSync(join(app.home, "switch.json"))).toBe(false);
  });
});
