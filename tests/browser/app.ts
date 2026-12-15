// The second test seam: a browser on the app as phones reach it, by the laptop's network address.
// Needs `next build` first (`npm run test:browser` does both).
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { networkInterfaces, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test as base } from "@playwright/test";

function networkAddress() {
  const all = networkInterfaces();
  const address = [all.en0, ...Object.values(all)].flat().find((a) => a?.family === "IPv4" && !a.internal);
  if (!address) throw new Error("The browser flows need a network address: connect to Wi-Fi.");
  return address.address;
}

/** Each test gets the app on a free port, over an empty data folder. */
export const test = base.extend<{ baseURL: string; dataDir: string }>({
  dataDir: async ({}, use) => {
    const dataDir = await mkdtemp(join(tmpdir(), "gamenight-browser-"));
    await use(dataDir);
    await rm(dataDir, { recursive: true, force: true });
  },
  baseURL: async ({ dataDir }, use) => {
    const app = spawn(process.execPath, ["src/server/main.ts"], {
      env: {
        ...process.env,
        NODE_ENV: "production",
        PORT: "0",
        GAMENIGHT_DATA_DIR: dataDir,
        // Docling's stand-in: the "PDF" a flow attaches says what it should make of it.
        GAMENIGHT_DOCLING: JSON.stringify([process.execPath, fileURLToPath(new URL("../fakes/docling.mjs", import.meta.url))]),
      },
      stdio: ["ignore", "pipe", "inherit"],
    });
    const exited = new Promise((resolve) => app.once("exit", resolve));
    const port = await new Promise<string>((resolve, reject) => {
      let output = "";
      app.stdout.on("data", (chunk) => {
        const found = (output += chunk).match(/on port (\d+)/);
        if (found) resolve(found[1]!);
      });
      app.once("exit", (code) => reject(new Error(`The app stopped with ${code}:\n${output}`)));
    });
    await use(`http://${networkAddress()}:${port}`);
    app.kill("SIGTERM");
    await exited;
  },
});

export { expect, type Page } from "@playwright/test";
