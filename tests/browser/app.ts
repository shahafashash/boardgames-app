// The second test seam: a browser on the app as phones reach it, by the laptop's network address.
// Needs `next build` first (`npm run test:browser` does both).
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { networkInterfaces, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test as base } from "@playwright/test";
import { fakeOllama } from "../fakes/ollama.ts";

function networkAddress() {
  const all = networkInterfaces();
  const address = [all.en0, ...Object.values(all)].flat().find((a) => a?.family === "IPv4" && !a.internal);
  if (!address) throw new Error("The browser flows need a network address: connect to Wi-Fi.");
  return address.address;
}

type Laptop = { url: string; stop: () => Promise<void>; start: () => Promise<void> };

/** The app on a free port over one data folder; it can be stopped and started again where it was. */
async function laptopOn(dataDir: string, ollama: string): Promise<Laptop> {
  let app: ChildProcess | undefined;
  let exited: Promise<unknown> | undefined;
  let port = "0";

  async function start() {
    const child = spawn(process.execPath, ["src/server/main.ts"], {
      env: {
        ...process.env,
        NODE_ENV: "production",
        PORT: port,
        GAMENIGHT_DATA_DIR: dataDir,
        // The model's and the reranker's stand-ins: no flow reaches a real one.
        OLLAMA_HOST: ollama,
        GAMENIGHT_RERANKER: JSON.stringify([process.execPath, fileURLToPath(new URL("../fakes/reranker.mjs", import.meta.url))]),
        // Docling's stand-in: the "PDF" a flow attaches says what it should make of it.
        GAMENIGHT_DOCLING: JSON.stringify([process.execPath, fileURLToPath(new URL("../fakes/docling.mjs", import.meta.url))]),
      },
      stdio: ["ignore", "pipe", "inherit"],
    });
    app = child;
    exited = new Promise((resolve) => child.once("exit", resolve));
    port = await new Promise<string>((resolve, reject) => {
      let output = "";
      child.stdout!.on("data", (chunk) => {
        const found = (output += chunk).match(/on port (\d+)/);
        if (found) resolve(found[1]!);
      });
      child.once("exit", (code) => reject(new Error(`The app stopped with ${code}:\n${output}`)));
    });
  }

  await start();
  return {
    url: `http://${networkAddress()}:${port}`,
    start,
    async stop() {
      app?.kill("SIGTERM");
      await exited;
    },
  };
}

/** Each test gets the app on a free port, over an empty data folder. */
export const test = base.extend<{ baseURL: string; dataDir: string; model: Parameters<typeof fakeOllama>[0]; ollama: Awaited<ReturnType<typeof fakeOllama>>; laptop: Laptop }>({
  /** How the fake model behaves; a flow sets it with `test.use`. */
  model: [{}, { option: true }],
  ollama: async ({ model }, use) => {
    const ollama = await fakeOllama(model);
    await use(ollama);
    await ollama.close();
  },
  dataDir: async ({}, use) => {
    const dataDir = await mkdtemp(join(tmpdir(), "gamenight-browser-"));
    await use(dataDir);
    await rm(dataDir, { recursive: true, force: true });
  },
  laptop: async ({ dataDir, ollama }, use) => {
    const laptop = await laptopOn(dataDir, ollama.url);
    await use(laptop);
    await laptop.stop();
  },
  baseURL: async ({ laptop }, use) => use(laptop.url),
});

export { expect, type Page } from "@playwright/test";
