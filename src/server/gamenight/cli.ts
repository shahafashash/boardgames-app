// The entry of the `gamenight` command (bin/gamenight.js).
import { fileURLToPath } from "node:url";
import { dataDirFrom } from "../data-dir.ts";
import { checkBuilt, startGamenight, Stop } from "./index.ts";

const appDir = fileURLToPath(new URL("../../..", import.meta.url));
const stopping = new AbortController();
let close: (() => Promise<void>) | undefined;

async function end() {
  if (stopping.signal.aborted) return;
  stopping.abort();
  // Still starting: startGamenight undoes what it did, and the failure below ends the process.
  if (!close) return;
  console.log("\nStopping.");
  await close();
  console.log("Stopped. The model's memory is free.");
  process.exit(0);
}
// `on`, not `once`: a second Ctrl+C must not cut the tidying short. SIGHUP is the Terminal window closing.
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, () => void end());

try {
  checkBuilt(appDir);
  Object.assign(process.env, { NODE_ENV: "production" });
  const { default: next } = await import("next");
  const pages = next({ dev: false, dir: appDir });
  await pages.prepare();
  const handle = pages.getRequestHandler();

  ({ close } = await startGamenight({
    dataDir: dataDirFrom(process.env),
    port: Number(process.env.GAMENIGHT_PORT || 80),
    name: process.env.GAMENIGHT_NAME || "gamenight",
    pages: (req, res) => void handle(req, res),
    // Another command in Docling's place, for tests of the whole command.
    docling: process.env.GAMENIGHT_DOCLING ? (JSON.parse(process.env.GAMENIGHT_DOCLING) as string[]) : undefined,
    signal: stopping.signal,
  }));
  // Ctrl+C may have come in the last moment of starting.
  if (stopping.signal.aborted) {
    await close();
    process.exit(0);
  }
} catch (error) {
  if (stopping.signal.aborted) process.exit(0);
  console.error(error instanceof Stop ? error.message : error);
  process.exit(1);
}
