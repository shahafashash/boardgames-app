// The `gamenight` command itself, run by the launcher (../update/launch.ts) from the version in use.
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dataDirFrom } from "../data-dir.ts";
import { updateGamenight } from "../update/index.ts";
import { checkBuilt, startGamenight, Stop } from "./index.ts";

const appDir = fileURLToPath(new URL("../../..", import.meta.url));
const stopping = new AbortController();
let close: (() => Promise<void>) | undefined;

async function end() {
  if (stopping.signal.aborted) return;
  stopping.abort();
  // Updating or still starting: startGamenight undoes what it did, and the failure below ends the process.
  if (!close) return;
  console.log("\nStopping.");
  await close();
  console.log("Stopped. The model's memory is free.");
  process.exit(0);
}
// `on`, not `once`: a second Ctrl+C must not cut the tidying short. SIGHUP is the Terminal window closing.
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, () => void end());

const port = Number(process.env.GAMENIGHT_PORT || 80);
const dataDir = dataDirFrom(process.env);

async function start() {
  checkBuilt(appDir);
  Object.assign(process.env, { NODE_ENV: "production" });
  const { default: next } = await import("next");
  const pages = next({ dev: false, dir: appDir });
  await pages.prepare();
  const handle = pages.getRequestHandler();

  ({ close } = await startGamenight({
    dataDir,
    port,
    name: process.env.GAMENIGHT_NAME || "gamenight",
    pages: (req, res) => void handle(req, res),
    // Other commands in Docling's place and the reranker's, for tests of the whole command.
    docling: process.env.GAMENIGHT_DOCLING ? (JSON.parse(process.env.GAMENIGHT_DOCLING) as string[]) : undefined,
    reranker: process.env.GAMENIGHT_RERANKER ? (JSON.parse(process.env.GAMENIGHT_RERANKER) as string[]) : undefined,
    signal: stopping.signal,
  }));
  // Ctrl+C may have come in the last moment of starting.
  if (stopping.signal.aborted) {
    await close();
    process.exit(0);
  }
}

/** Updates, then hands over to the new version, which starts as `gamenight` does. */
async function update() {
  const next = await updateGamenight({ dataDir, appDir, port, signal: stopping.signal });
  if (!next) process.exit(0);
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.removeAllListeners(signal);
  process.argv.splice(2, 1);
  await import(pathToFileURL(join(next, "src/server/gamenight/cli.ts")).href);
}

try {
  await (process.argv[2] === "update" ? update() : start());
} catch (error) {
  // An update that was stopped still says where that leaves things.
  if (stopping.signal.aborted && process.argv[2] !== "update") process.exit(0);
  console.error(error instanceof Stop ? error.message : error);
  process.exit(1);
}
