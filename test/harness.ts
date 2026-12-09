// In-process test harness for the server API, the app's one test seam.
//
// Every route handler under src/app/api is discovered automatically, so new
// routes need no registration here. Each test app gets fresh SQLite storage
// in a temporary directory and an adjustable clock. A `phone()` is one
// browser: it keeps its own cookies, like a Member's phone does.

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { openStorage } from "@/server/storage";
import { setRuntime } from "@/server/runtime";

type Handler = (request: Request, context: { params: Promise<Record<string, string>> }) => Promise<Response> | Response;
type RouteModule = Partial<Record<string, Handler>>;

const routeFiles = import.meta.glob<RouteModule>("../src/app/api/**/route.ts");

const routes = Object.entries(routeFiles).map(([file, load]) => {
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
  patch<T = any>(path: string, body?: unknown) {
    return this.request<T>("PATCH", path, body);
  }
  delete<T = any>(path: string) {
    return this.request<T>("DELETE", path);
  }
  /** Send files as a browser form does (multipart), e.g. attaching Rulebook PDFs. */
  upload<T = any>(path: string, field: string, files: { name: string; bytes: Uint8Array<ArrayBuffer> | string }[]) {
    const form = new FormData();
    for (const file of files) form.append(field, new File([file.bytes], file.name, { type: "application/pdf" }));
    return this.request<T>("POST", path, form);
  }

  /** JSON responses come back parsed; anything else (e.g. page images) as raw bytes. */
  async request<T>(method: string, path: string, body?: unknown): Promise<ApiResponse<T>> {
    const url = new URL(path, "http://game-night.test");
    const route = matchRoute(url.pathname);
    if (!route) return { status: 404, body: undefined as T };
    const handler = (await route.load())[method];
    if (!handler) return { status: 405, body: undefined as T };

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
    const type = response.headers.get("content-type") ?? "";
    if (type && !type.includes("json")) {
      return { status: response.status, body: Buffer.from(await response.arrayBuffer()) as T, type } as ApiResponse<T>;
    }
    const text = await response.text();
    return { status: response.status, body: (text ? JSON.parse(text) : undefined) as T };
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

export type TestApp = {
  /** A new browser with no cookies. */
  phone(): Phone;
  /** Move the server's clock, e.g. to the next evening. */
  setTime(time: Date | string): void;
  /** Stop and start the server on the same storage, as the Host might mid-evening. */
  restart(): void;
  close(): void;
};

export function createTestApp(options: { now?: Date | string } = {}): TestApp {
  const dir = mkdtempSync(join(tmpdir(), "game-night-test-"));
  const file = join(dir, "test.sqlite");
  let now = new Date(options.now ?? "2026-12-10T20:00:00");
  const start = () =>
    setRuntime({
      storage: openStorage(file),
      now: () => now,
      files: join(dir, "files"),
      // Docling faked at its process boundary: same arguments and outputs, fixture JSON in.
      docling: [process.execPath, fileURLToPath(new URL("./fake-docling.mjs", import.meta.url))],
    });
  start();

  return {
    phone: () => new Phone(),
    restart: start,
    setTime(time) {
      now = new Date(time);
    },
    close() {
      setRuntime(undefined);
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
