// What `gamenight` runs first (bin/gamenight.js): the app from the clone, or the update in use.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dataDirFrom } from "../data-dir.ts";
import { Stop } from "../stop.ts";
import { installation } from "./installed.ts";

const command = process.argv[2];

try {
  if (command !== undefined && command !== "update")
    throw new Stop("Type gamenight to start Game Night, or gamenight update to get the newest version.");
  const own = fileURLToPath(new URL("../../..", import.meta.url));
  let dir = installation(dataDirFrom(process.env)).toRun() ?? own;
  if (!existsSync(dir)) {
    // Updating gets it again.
    if (command !== "update") throw new Stop("The updated app is missing. Type gamenight update.");
    dir = own;
  }
  await import(pathToFileURL(join(dir, "src/server/gamenight/cli.ts")).href);
} catch (error) {
  console.error(error instanceof Stop ? error.message : error);
  process.exit(1);
}
