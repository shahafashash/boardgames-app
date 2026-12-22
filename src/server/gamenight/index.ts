// What `gamenight` does: the app, the model, the laptop's name and staying awake, all started
// together and all stopped together.
import { existsSync } from "node:fs";
import { connect } from "node:net";
import { networkInterfaces } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { startServer, type ServerOptions } from "../app.ts";
import type { Env } from "../data-dir.ts";
import { laptopAddress, type Interfaces } from "../join-codes/index.ts";
import { modelsFrom, ollamaUrl, openOllama } from "../model/index.ts";
import { Stop } from "../stop.ts";
import { run } from "./child.ts";

export { Stop };

export type Options = {
  dataDir: string;
  /** Where OLLAMA_HOST, the model names and PATH are read from. */
  env?: Env;
  port?: number;
  /** Phones open the laptop at `<name>.local`. */
  name?: string;
  pages?: ServerOptions["pages"];
  docling?: ServerOptions["docling"];
  reranker?: ServerOptions["reranker"];
  writeTutorials?: boolean;
  interfaces?: Interfaces;
  /** Tells the Host something, in Terminal. */
  say?: (line: string) => void;
  /** Aborted when the Host presses Ctrl+C, even while things are still starting. */
  signal?: AbortSignal;
  /** How often to look for a new Wi-Fi address. */
  watchEveryMs?: number;
  /** How long to wait for an Ollama we started. */
  ollamaWaitMs?: number;
  /** The clock, as everywhere else in the app. */
  now?: () => Date;
};

export function checkBuilt(appDir: string) {
  if (!existsSync(join(appDir, ".next", "BUILD_ID")))
    throw new Stop(`Game Night hasn't been built yet. Run this, then type gamenight again:\n  cd "${appDir}" && npm run build`);
}

export const answers = (port: number, host: string) =>
  new Promise<boolean>((resolve) => {
    const socket = connect({ port, host, timeout: 1000 });
    const done = (yes: boolean) => () => (socket.destroy(), resolve(yes));
    socket.once("connect", done(true)).once("error", done(false)).once("timeout", done(false));
  });

/** Why the port can't be ours: we are running already, or another app has it. */
async function portTaken(port: number) {
  const ours = await fetch(`http://127.0.0.1:${port}/api/join-codes`, { signal: AbortSignal.timeout(2000) })
    .then((response) => response.json() as Promise<{ app?: string }>)
    .then(
      (body) => body.app === "game-night",
      () => false,
    );
  return new Stop(
    ours
      ? `Game Night is already running. Its page is at ${pageUrl(port)}\nTo stop it, press Ctrl+C in the Terminal window where you started it.`
      : `Another app is using port ${port}, which Game Night needs. Quit that app, then type gamenight again.\nTo find it: lsof -nP -iTCP:${port} -sTCP:LISTEN`,
  );
}

const pageUrl = (port: number) => new URL(`http://localhost:${port}/laptop`).href;

export async function startGamenight({
  dataDir,
  env = process.env,
  port = 80,
  name = "gamenight",
  pages,
  docling,
  reranker,
  writeTutorials,
  interfaces = networkInterfaces,
  say = console.log,
  signal = new AbortController().signal,
  watchEveryMs = 3000,
  ollamaWaitMs = 30_000,
  now = () => new Date(),
}: Options) {
  // Looked for before listening: macOS would let us share the port with an app listening elsewhere on it.
  if (port !== 0 && ((await answers(port, "127.0.0.1")) || (await answers(port, "::1")))) throw await portTaken(port);

  /** What has been started, undone last first. */
  const undo: (() => unknown)[] = [];
  let closed: Promise<void> | undefined;
  const close = () =>
    (closed ??= (async () => {
      for (const step of undo.reverse()) await step();
    })());

  try {
    const models = modelsFrom(env);
    const host = ollamaUrl(env.OLLAMA_HOST);
    const ollama = openOllama(host, models);
    /** The Ollama this command started, if it did. One already running is left as it is. */
    let serve: ReturnType<typeof run> | undefined;

    /** Starts Ollama and waits until it answers. */
    async function launch() {
      serve = run("ollama", ["serve"], { ...env, OLLAMA_HOST: host, OLLAMA_NUM_PARALLEL: "1", OLLAMA_KEEP_ALIVE: "-1" });
      let gone: "missing" | "ended" | undefined;
      void serve.ended.then((how) => (gone = how));
      const giveUp = now().getTime() + ollamaWaitMs;
      while (!(await ollama.reachable())) {
        if (gone === "missing") throw new Stop("Ollama isn't on this laptop. Install it from https://ollama.com/download, then type gamenight again.");
        if (gone === "ended" || now().getTime() > giveUp) throw new Stop("Ollama didn't start. Open the Ollama app, then type gamenight again.");
        await pause(100, undefined, { signal });
      }
    }

    // When the model stops during the night: Ollama has gone, so ours is started in its place.
    async function relaunch() {
      if (await ollama.reachable()) return;
      say("Starting Ollama again.");
      await serve?.stop();
      await launch();
    }

    const server = await startServer({ dataDir, port, name, pages, docling, reranker, writeTutorials, interfaces, ollama: { url: host, models }, relaunch }).catch(async (error: NodeJS.ErrnoException) => {
      if (error.code === "EADDRINUSE" || error.code === "EACCES") throw await portTaken(port);
      throw error;
    });
    undo.push(server.close);

    undo.push(() => serve?.stop());
    if (!(await ollama.reachable())) {
      say("Starting Ollama.");
      await launch();
    }

    const missing = await ollama.missing(signal);
    if (missing.length > 0) {
      const pulls = missing.map((model) => `  ollama pull ${model}`).join("\n");
      throw new Stop(`The model isn't on this laptop yet. Run this, then type gamenight again:\n${pulls}`);
    }

    say("Waking the model.");
    // Before loading: a load cut short by Ctrl+C can still finish inside Ollama.
    undo.push(ollama.unload);
    await ollama.load(signal).catch((error: unknown) => {
      signal.throwIfAborted();
      say(String(error));
      throw new Stop("The model didn't load. Close other apps to free memory, then type gamenight again.");
    });
    signal.throwIfAborted();

    // Awake, lid open: -w lets go by itself if this process dies some other way.
    const awake = run("caffeinate", ["-dims", "-w", String(process.pid)], env);
    undo.push(awake.stop);
    void awake.ended.then((how) => how === "missing" && say("Couldn't keep the laptop awake. Turn off sleep in System Settings for tonight."));

    let address: string | null = null;
    let advert: ReturnType<typeof run> | undefined;
    function advertise() {
      const found = laptopAddress(interfaces);
      if (found === address) return;
      address = found;
      void advert?.stop();
      advert = undefined;
      if (!found) return;
      advert = run("dns-sd", ["-P", "Game Night", "_http._tcp", "local", String(server.port), `${name}.local`, found], env);
      void advert.ended.then((how) => how === "missing" && say(`Couldn't offer the name ${name}.local. Friends can use the number address.`));
    }
    advertise();
    const watch = setInterval(advertise, watchEveryMs);
    undo.push(async () => {
      clearInterval(watch);
      await advert?.stop();
    });

    const page = pageUrl(server.port);
    const opened = run("open", [page], env);
    void opened.ended.then((how) => how === "missing" && say(`Open this on the laptop: ${page}`));
    say(`Game Night is running. The laptop's page: ${page}\nPress Ctrl+C to end the night.`);

    return { port: server.port, pageUrl: page, close };
  } catch (error) {
    await close();
    throw error;
  }
}
