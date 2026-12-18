// The switch to a new version, cut off partway, and the lock that keeps updates apart.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, onTestFinished, test } from "vitest";
import { installation } from "../../src/server/update/installed.ts";
import { freshDataDir } from "./phone.ts";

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


describe("the update lock", () => {
  async function locked(holder: string) {
    const data = join(await freshDataDir(), "gamenight");
    await mkdir(`${data}-app`);
    const lock = join(`${data}-app`, "update.lock");
    await writeFile(lock, holder);
    return { app: installation(data), lock };
  }

  test("keeps both starting and updating out while its holder lives", async () => {
    const holder = spawn("/bin/sleep", ["60"]);
    onTestFinished(() => void holder.kill());
    const { app, lock } = await locked(String(holder.pid));
    const told = `Game Night is being updated. Wait for that to finish.\nIf no update is running, delete ${lock}`;

    expect(() => app.toRun()).toThrow(told);
    expect(() => app.lock()).toThrow(told);
    expect(await readFile(lock, "utf8")).toBe(String(holder.pid));
  });

  test.each(["", String(process.pid), "999999999"])("is taken over when it holds %j", async (holder) => {
    const { app, lock } = await locked(holder);

    expect(app.toRun()).toBeUndefined();
    const unlock = app.lock();

    expect(await readFile(lock, "utf8")).toBe(String(process.pid));
    unlock();
    expect(existsSync(lock)).toBe(false);
  });
});
