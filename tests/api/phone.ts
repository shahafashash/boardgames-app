// The first test seam: a test is a phone talking to a fresh app over HTTP. Nothing here reaches inside.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { onTestFinished } from "vitest";
import { fileURLToPath } from "node:url";
import { startServer, type ServerOptions } from "../../src/server/app.ts";

export const fakeReranker = [process.execPath, fileURLToPath(new URL("../fakes/reranker.mjs", import.meta.url))];

export async function freshDataDir() {
  const dir = await mkdtemp(join(tmpdir(), "gamenight-test-"));
  onTestFinished(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

/** A clock the test winds by hand. */
export function clock(start = "2026-12-15T19:48:00.000Z") {
  let at = Date.parse(start);
  return {
    now: () => new Date(at),
    advance: ({ hours = 0, minutes = 0, seconds = 0 }) => void (at += ((hours * 60 + minutes) * 60 + seconds) * 1000),
  };
}

export async function app(options: Partial<ServerOptions> = {}) {
  // Never the project's real reranker: every test that starts the app gets the fake.
  const server = await startServer({ dataDir: options.dataDir ?? (await freshDataDir()), host: "127.0.0.1", reranker: fakeReranker, ...options });
  onTestFinished(() => server.close());
  return server;
}

/** One phone: it keeps its own cookies, as a browser would. */
export function phone(url: string) {
  let cookie = "";
  async function send(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const response = await fetch(url + path, {
      method,
      headers: {
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...(cookie ? { cookie } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    });
    const setCookie = response.headers.get("set-cookie");
    if (setCookie) cookie = setCookie.split(";")[0]!;
    const text = await response.text();
    const type = response.headers.get("content-type");
    return { status: response.status, body: text && type?.startsWith("application/json") ? JSON.parse(text) : undefined, setCookie, type, text };
  }
  /** What a browser would send with the live connection too. */
  return Object.assign(send, { url, cookie: () => cookie });
}
