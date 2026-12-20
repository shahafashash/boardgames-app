// Run by the version before this one, from this version's folder: `node trial.ts <copy of the data>`.
// Converts the copy and starts the whole app on it, touching nothing else on the laptop.
// The contract, which must not change: exit 0 when this version is fit to switch to; otherwise a
// line "trial: <what to tell the Host>" and exit 1.
import { createServer } from "node:http";
import { createRequire } from "node:module";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { appMigrations } from "../app.ts";
import type { Env } from "../data-dir.ts";
import { openDatabase } from "../db.ts";
import { checkBuilt, startGamenight } from "../gamenight/index.ts";
import { modelsFrom, ollamaUrl, openOllama } from "../model/index.ts";
import { Stop } from "../stop.ts";

/** A reader that never finishes, so a Rulebook waiting to be read stays waiting. It is not in the
 *  trial's process group, so it goes by itself when the process that started it has gone. */
export const waitingReader = [process.execPath, "-e", "const by = process.ppid; setInterval(() => process.ppid === by || process.exit(), 500)"];

export async function trial(dataDir: string, { appDir, env = process.env }: { appDir: string; env?: Env }) {
  try {
    openDatabase(dataDir, appMigrations).close();
  } catch (error) {
    console.error(error);
    throw new Stop("The new version couldn't convert your saved data.");
  }

  const models = modelsFrom(env);
  const ollama = openOllama(ollamaUrl(env.OLLAMA_HOST), models);
  // Only an Ollama that is already running can be asked. One that isn't is checked at the next start.
  const missing = (await ollama.reachable()) ? await ollama.missing(AbortSignal.timeout(10_000)) : [];
  if (missing.length > 0)
    throw new Stop(`The new version needs a model that isn't on this laptop yet. Run ${missing.map((m) => `"ollama pull ${m}"`).join(" and ")}, then type gamenight update again.`);

  // A stand-in for Ollama that has every model, so that the whole start runs without loading one.
  const stand = createServer((req, res) =>
    res.end(JSON.stringify(req.url === "/api/tags" ? { models: Object.values(models).map((name) => ({ name: name.includes(":") ? name : `${name}:latest` })) } : {})),
  );
  await new Promise<void>((resolve) => stand.listen(0, "127.0.0.1", resolve));
  try {
    checkBuilt(appDir);
    // The Next that was installed for this version.
    const found = createRequire(join(appDir, "package.json")).resolve("next");
    const { default: next } = (await import(pathToFileURL(found).href)) as { default: typeof import("next").default };
    const pages = next({ dev: false, dir: appDir });
    await pages.prepare();
    const handle = pages.getRequestHandler();

    const app = await startGamenight({
      dataDir,
      env: { ...env, OLLAMA_HOST: `127.0.0.1:${(stand.address() as AddressInfo).port}`, PATH: "/nowhere" },
      port: 0,
      pages: (req, res) => void handle(req, res),
      docling: waitingReader,
      writeTutorials: false,
      interfaces: () => ({}),
      say: () => {},
    });
    try {
      for (const path of ["/laptop", "/api/join-codes"]) {
        const response = await fetch(`http://127.0.0.1:${app.port}${path}`);
        if (!response.ok) throw new Error(`${path} answered ${response.status}`);
      }
    } finally {
      await app.close();
    }
  } catch (error) {
    console.error(error);
    throw new Stop("The new version didn't start.");
  } finally {
    stand.close();
  }
}

// Stryker disable all: entry wiring, only ever run as its own process (the update tests run it).
if (import.meta.main) {
  Object.assign(process.env, { NODE_ENV: "production" });
  const appDir = fileURLToPath(new URL("../../..", import.meta.url));
  await trial(process.argv[2]!, { appDir }).then(
    () => process.exit(0),
    (error: unknown) => {
      console.log(`trial: ${error instanceof Stop ? error.message : "The new version didn't start."}`);
      if (!(error instanceof Stop)) console.error(error);
      process.exit(1);
    },
  );
}
// Stryker restore all
