// In-process test harness for the server API, the app's one test seam.
//
// Every route handler under src/app/api is discovered automatically, so new
// routes need no registration here. Each test app gets fresh SQLite storage
// in a temporary directory, an adjustable clock and scripted randomness. A
// `phone()` is one browser: it keeps its own cookies, like a Member's phone
// does, and can `listen()` to the live-update channel.

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createLive } from "@/server/live";
import { openStorage } from "@/server/storage";
import { setRuntime } from "@/server/runtime";
import type { SearchSettings } from "@/server/search/settings";

type Handler = (request: Request, context: { params: Promise<Record<string, string>> }) => Promise<Response> | Response;
type RouteModule = Partial<Record<string, Handler>>;

// Loaded eagerly, as the server loads them before the first request: module-level
// code (constants, settings) then runs when a test file loads, not inside whichever
// test happens to reach a route first.
const routeFiles = import.meta.glob<RouteModule>("../src/app/api/**/route.ts", { eager: true });

const routes = Object.entries(routeFiles).map(([file, module]) => {
  const load = async () => module;
  const segments = file
    .replace(/^\.\.\/src\/app/, "")
    .replace(/\/route\.ts$/, "")
    .split("/")
    .filter(Boolean);
  return { segments, load };
});

function matchRoute(pathname: string) {
  const parts = pathname.split("/").filter(Boolean);
  for (const route of routes) {
    if (route.segments.length !== parts.length) continue;
    const params: Record<string, string> = {};
    const matches = route.segments.every((segment, i) => {
      const dynamic = /^\[(.+)\]$/.exec(segment);
      if (dynamic) {
        params[dynamic[1]] = decodeURIComponent(parts[i]);
        return true;
      }
      return segment === parts[i];
    });
    if (matches) return { load: route.load, params };
  }
  return undefined;
}

export type ApiResponse<T = any> = { status: number; body: T; type?: string };

export class Phone {
  private cookies = new Map<string, string>();

  get<T = any>(path: string) {
    return this.request<T>("GET", path);
  }
  post<T = any>(path: string, body?: unknown) {
    return this.request<T>("POST", path, body);
  }
  put<T = any>(path: string, body?: unknown) {
    return this.request<T>("PUT", path, body);
  }
  patch<T = any>(path: string, body?: unknown) {
    return this.request<T>("PATCH", path, body);
  }
  delete<T = any>(path: string) {
    return this.request<T>("DELETE", path);
  }
  /** Send files as a browser form does (multipart), e.g. attaching Rulebook PDFs. */
  upload<T = any>(path: string, field: string, files: { name: string; bytes: Uint8Array<ArrayBuffer> | string }[], method = "POST") {
    const form = new FormData();
    for (const file of files) form.append(field, new File([file.bytes], file.name, { type: "application/pdf" }));
    return this.request<T>(method, path, form);
  }

  /** JSON responses come back parsed; anything else (e.g. page images) as raw bytes. */
  async request<T>(method: string, path: string, body?: unknown): Promise<ApiResponse<T>> {
    const response = await this.send(method, path, body);
    const type = response.headers.get("content-type") ?? "";
    if (type && !type.includes("json")) {
      return { status: response.status, body: Buffer.from(await response.arrayBuffer()) as T, type };
    }
    const text = await response.text();
    return { status: response.status, body: (text ? JSON.parse(text) : undefined) as T };
  }

  /**
   * Open the live-update stream (server-sent events), as a phone's
   * EventSource does, or another request answered with events (e.g. asking a
   * Question). Read pushes in order with `next()`; `close()` hangs up.
   */
  async listen(path = "/api/live", method = "GET", body?: unknown): Promise<Feed> {
    const response = await this.send(method, path, body);
    if (!response.ok || !response.body) throw new Error(`Could not listen to ${path} (${response.status}): ${await response.text()}`);
    return new Feed(response.body);
  }

  /** The raw response, as `fetch` would give it (cookies kept). */
  async send(method: string, path: string, body?: unknown): Promise<Response> {
    const url = new URL(path, "http://game-night.test");
    const route = matchRoute(url.pathname);
    if (!route) return new Response(null, { status: 404 });
    const handler = (await route.load())[method];
    if (!handler) return new Response(null, { status: 405 });

    const headers = new Headers();
    const isForm = body instanceof FormData;
    if (body !== undefined && !isForm) headers.set("content-type", "application/json");
    if (this.cookies.size > 0) {
      headers.set("cookie", [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "));
    }
    const request = new Request(url, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });

    const response = await handler(request, { params: Promise.resolve(route.params) });
    this.keepCookies(response);
    return response;
  }

  private keepCookies(response: Response) {
    for (const header of response.headers.getSetCookie()) {
      const [pair, ...attributes] = header.split(";").map((s) => s.trim());
      const eq = pair.indexOf("=");
      const name = pair.slice(0, eq);
      const value = pair.slice(eq + 1);
      const expired = attributes.some((a) => /^max-age=0$/i.test(a)) || value === "";
      if (expired) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }
}

export type LiveEvent = { event: string; data: any };

/** One phone's open live-update stream: the server's pushes, in order. */
export class Feed {
  private reader: ReadableStreamDefaultReader<Uint8Array>;
  private decoder = new TextDecoder();
  private buffer = "";
  private queued: LiveEvent[] = [];

  constructor(body: ReadableStream<Uint8Array>) {
    this.reader = body.getReader();
  }

  /**
   * The next push of this event type (skipping pushes of other types), or of
   * any type; fails if the stream ends first.
   */
  async next(event?: string): Promise<any> {
    return (await this.nextEvent(event)).data;
  }

  /** The next push with its event name. */
  async nextEvent(event?: string): Promise<LiveEvent> {
    for (;;) {
      const i = this.queued.findIndex((e) => event === undefined || e.event === event);
      if (i >= 0) return this.queued.splice(0, i + 1)[i];
      const { value, done } = await this.reader.read();
      if (done) throw new Error(`The live stream ended before ${event ?? "a push"} arrived`);
      this.buffer += this.decoder.decode(value, { stream: true });
      let end;
      while ((end = this.buffer.indexOf("\n\n")) >= 0) {
        const block = this.buffer.slice(0, end);
        this.buffer = this.buffer.slice(end + 2);
        const data = /^data: (.*)$/m.exec(block)?.[1];
        if (data === undefined) continue; // comment line, e.g. a keep-alive ping
        this.queued.push({ event: /^event: (.*)$/m.exec(block)?.[1] ?? "message", data: JSON.parse(data) });
      }
    }
  }

  /** Every push until the stream ends (e.g. a Question's answer, finished). */
  async rest(): Promise<LiveEvent[]> {
    const events: LiveEvent[] = [];
    for (;;) {
      try {
        events.push(await this.nextEvent());
      } catch {
        return events;
      }
    }
  }

  /** Hang up, as a phone does when its screen closes. */
  close(): Promise<void> {
    return this.reader.cancel();
  }
}

export type TestApp = {
  /** A new browser with no cookies. */
  phone(): Phone;
  /** Move the server's clock, e.g. to the next evening; anything scheduled up to then runs. */
  setTime(time: Date | string): void;
  /**
   * Script the server's randomness: its next draws return these numbers
   * (each in [0, 1)), in order. Once they run out, draws return 0.
   */
  setRandom(...draws: number[]): void;
  /** Stop and start the server on the same storage, as the Host might mid-evening. */
  restart(): void;
  close(): void;
};

/** Nothing listens here: a model the test didn't start is unreachable. */
const NOWHERE = "http://127.0.0.1:9";

export function createTestApp(
  options: {
    now?: Date | string;
    /** Ollama's base URL (embeddings), e.g. a stub from test/models.ts. */
    ollama?: string;
    /** The reranker sidecar: reached at a URL, or started with a command (see test/fake-reranker.mjs). */
    reranker?: { url: string } | { command: string[] };
    /** Rule search's numbers, where a test needs other ones than DEFAULT_SEARCH. */
    search?: Partial<SearchSettings>;
  } = {},
): TestApp {
  const dir = mkdtempSync(join(tmpdir(), "game-night-test-"));
  const file = join(dir, "test.sqlite");
  let now = new Date(options.now ?? "2026-12-10T20:00:00");
  let draws: number[] = [];
  // Tasks scheduled with `at`, run when setTime reaches them. A restart drops them, as a real one would.
  let scheduled: { when: number; task: () => void }[] = [];
  const start = () => {
    scheduled = [];
    setRuntime({
      storage: openStorage(file),
      now: () => now,
      elapsed: () => performance.now(),
      random: () => draws.shift() ?? 0,
      at: (when, task) => void scheduled.push({ when: when.getTime(), task }),
      live: createLive(),
      files: join(dir, "files"),
      // Docling faked at its process boundary: same arguments and outputs, fixture JSON in.
      docling: [process.execPath, fileURLToPath(new URL("./fake-docling.mjs", import.meta.url))],
      // Local models faked at their HTTP or process boundary.
      ollama: options.ollama ?? NOWHERE,
      reranker: options.reranker ?? { url: NOWHERE },
      search: options.search,
    });
  };
  start();

  return {
    phone: () => new Phone(),
    restart: start,
    setTime(time) {
      now = new Date(time);
      const due = scheduled.filter((s) => s.when <= now.getTime()).sort((a, b) => a.when - b.when);
      scheduled = scheduled.filter((s) => !due.includes(s));
      for (const { task } of due) task();
    },
    setRandom(...next) {
      draws = next;
    },
    close() {
      scheduled = [];
      setRuntime(undefined);
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
