// `gamenight update`: gets the newest release, tries it on a copy of the saved data, and only when
// it has converted that copy and started, switches to it. Until the switch, nothing in use is touched.
import { spawn } from "node:child_process";
import { closeSync, constants, existsSync, openSync, readFileSync, realpathSync } from "node:fs";
import { cp, mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Env } from "../data-dir.ts";
import { answers } from "../gamenight/index.ts";
import { Stop } from "../stop.ts";
import { installation } from "./installed.ts";
import { download, latestRelease, newer, RELEASES } from "./releases.ts";

export type UpdateOptions = {
  dataDir: string;
  /** The folder of the version that is running this. */
  appDir: string;
  /** Where GAMENIGHT_RELEASES, OLLAMA_HOST, the model names and PATH are read from. */
  env?: Env;
  /** The port Game Night uses, to see that it isn't running. */
  port?: number;
  say?: (line: string) => void;
  /** Aborted when the Host presses Ctrl+C. */
  signal?: AbortSignal;
  /** How long the new version has to convert the data and start. */
  trialMs?: number;
};

const UNCHANGED = "Your saved data and the version you had are as they were. Type gamenight to start it.";
const STEP_MS = 30 * 60_000;

/** Returns the folder of the new version, or nothing when there is no newer one. */
export async function updateGamenight({
  dataDir,
  appDir,
  env = process.env,
  port = 80,
  say = console.log,
  signal = new AbortController().signal,
  trialMs = 5 * 60_000,
}: UpdateOptions) {
  const app = installation(dataDir);
  const unlock = app.lock();
  try {
    app.recover();
    await refuseWhileRunning(port);

    say("Looking for a newer version.");
    const release = await latestRelease(env.GAMENIGHT_RELEASES || RELEASES, signal);
    const current = app.current();
    const installed = current ?? `v${JSON.parse(readFileSync(join(appDir, "package.json"), "utf8")).version}`;
    // A version that has lost its folder is got again.
    const lost = current !== undefined && !existsSync(app.folder(current));
    if (!release || !(newer(release.tag, installed) || (lost && release.tag === installed))) {
      say(`You have the newest version, ${installed}.`);
      return undefined;
    }

    const next = app.folder(release.tag);
    // The data's own folder, even if the usual one is only a link to it.
    const data = existsSync(dataDir) ? realpathSync(dataDir) : undefined;
    const converted = data ? `${data}-converted` : await mkdtemp(join(tmpdir(), "gamenight-trial-"));
    const log = join(app.home, "update.log");
    await rm(log, { force: true });

    /** Runs one of the steps, with what it says kept in the log. */
    async function step(command: string, args: string[], cwd: string, ms = STEP_MS) {
      signal.throwIfAborted();
      const output = openSync(log, "a");
      // NODE_ENV=production would make npm leave out what the build needs.
      const { NODE_ENV: _, ...rest } = env;
      // In a group of its own, so that stopping it stops everything it started too.
      const child = spawn(command, args, { cwd, env: rest as NodeJS.ProcessEnv, stdio: ["ignore", output, output], detached: true });
      closeSync(output);
      const limit = AbortSignal.any([signal, AbortSignal.timeout(ms)]);
      const stop = () => {
        try {
          if (child.pid) process.kill(-child.pid, "SIGKILL");
        } catch {
          // Gone already.
        }
      };
      limit.addEventListener("abort", stop, { once: true });
      const code = await new Promise<number | null>((resolve) => {
        child.once("error", () => resolve(null));
        child.once("exit", resolve);
      });
      limit.removeEventListener("abort", stop);
      signal.throwIfAborted();
      return code === 0;
    }

    try {
      say(`Getting ${release.tag}. This takes a few minutes.`);
      const archive = join(app.home, "download.tar.gz");
      await download(release.tarball, archive, signal);
      // Anything left of an earlier try.
      await rm(next, { recursive: true, force: true });
      await mkdir(next, { recursive: true });
      const notReady = () => new Stop(`${release.tag} couldn't be got ready. What went wrong is in ${log}\n${UNCHANGED}`);
      if (!(await step("/usr/bin/tar", ["-xzf", archive, "--strip-components=1"], next))) throw notReady();
      await rm(archive);
      if (!(await step("npm", ["ci"], next))) throw notReady();
      if (!(await step("npm", ["run", "build"], next))) throw notReady();
      // Rulebook reading, if this laptop was set up for it. Its models are cloned, not downloaded again.
      if (existsSync(join(appDir, "tools", ".venv"))) {
        const models = join(appDir, "tools", "models");
        if (existsSync(models)) await cp(models, join(next, "tools", "models"), { recursive: true, verbatimSymlinks: true, mode: constants.COPYFILE_FICLONE });
        if (!(await step("npm", ["run", "setup:docling"], next))) throw notReady();
      }

      if (data) {
        say("Copying your saved data.");
        await rm(converted, { recursive: true, force: true });
        await cp(data, converted, { recursive: true, verbatimSymlinks: true, preserveTimestamps: true, mode: constants.COPYFILE_FICLONE });
      }
      say(`Trying ${release.tag} on the copy.`);
      if (!(await step(process.execPath, [join(next, "src", "server", "update", "trial.ts"), converted], next, trialMs))) {
        const why = readFileSync(log, "utf8").match(/^trial: (.*)$/m)?.[1] ?? "The new version didn't start.";
        throw new Stop(`${why}\nWhat went wrong is in ${log}\n${UNCHANGED}`);
      }

      signal.throwIfAborted();
      // Anything saved since the copy would be left behind.
      await refuseWhileRunning(port);
      let kept = `${data}-before-${release.tag}`;
      for (let n = 2; existsSync(kept); n++) kept = `${data}-before-${release.tag}-${n}`;
      app.switchTo(release.tag, data ? { data, converted, kept } : undefined);
      say(`Updated to ${release.tag}.${data ? ` Your data as it was is in ${kept}` : ""}`);

      // Older downloads of the app go. The one just left stays.
      for (const tag of await readdir(join(app.home, "versions")))
        if (tag !== release.tag && tag !== installed) await rm(app.folder(tag), { recursive: true, force: true });
      return next;
    } catch (error) {
      app.recover();
      if (signal.aborted) throw new Stop(`Update stopped. ${UNCHANGED}`);
      throw error;
    } finally {
      // Ours: a copy that wasn't switched to, or a trial's empty folder.
      await rm(converted, { recursive: true, force: true });
    }
  } finally {
    unlock();
  }
}

async function refuseWhileRunning(port: number) {
  if ((await answers(port, "127.0.0.1")) || (await answers(port, "::1")))
    throw new Stop(`Game Night is running, or another app has port ${port}. Press Ctrl+C in its Terminal window, then type gamenight update again.`);
}
