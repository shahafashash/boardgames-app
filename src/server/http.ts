import { createReadStream } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { pipeline } from "node:stream/promises";
import type { Me, Problem } from "../shared/members.ts";

/** `file` is sent as it is, in place of a JSON body; its headers say what it is. */
export type Reply = { status: number; body?: unknown; text?: string; file?: string; headers?: Record<string, string> };

type Ask = { req: IncomingMessage; body: Record<string, unknown> };

/** A route needs a sign-in unless it says it is open. */
export type Route = {
  method: "GET" | "POST";
  path: string;
  /** A file of this type instead of JSON: the body is left unread for the handler. */
  upload?: string;
} & (
  | { open: true; handle: (ask: Ask) => Reply | Promise<Reply> }
  | { open?: false; handle: (ask: Ask & { me: Me }) => Reply | Promise<Reply> }
);

export const refused = (status: number, body: Problem): Reply => ({ status, body });

const BODY_MAX = 64 * 1024;

/** The JSON object a phone sent, or the status that says why not. */
async function readBody(req: IncomingMessage, upload?: string): Promise<Record<string, unknown> | number> {
  if (req.method === "GET") return {};
  if (upload) return req.headers["content-type"] === upload ? {} : 415;
  // Asking for JSON by name also stops another site's form posting here.
  if (!req.headers["content-type"]?.startsWith("application/json")) return 415;
  let text = "";
  req.setEncoding("utf8");
  for await (const chunk of req) {
    if (text.length <= BODY_MAX) text += chunk;
  }
  if (text.length > BODY_MAX) return 413;
  try {
    const body: unknown = JSON.parse(text);
    return typeof body === "object" && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : 400;
  } catch {
    return 400;
  }
}

export function cookie(req: IncomingMessage, name: string) {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [key, value] = part.trim().split("=");
    if (key === name) return value;
  }
}

/** Serves `/api`: JSON in, JSON out. */
export function api(routes: Route[], whoIs: (req: IncomingMessage) => Me | null) {
  return async (req: IncomingMessage, res: ServerResponse, path: string) => {
    const reply = await answer(req, path).catch((error: unknown) => {
      console.error(error);
      return { status: 500 } as Reply;
    });
    res.writeHead(reply.status, { "content-type": "application/json", "cache-control": "no-store", ...reply.headers });
    if (!reply.file) return void res.end(reply.text ?? JSON.stringify(reply.body ?? {}));
    // It may vanish with its Game between the look and the sending.
    await pipeline(createReadStream(reply.file), res).catch(() => res.destroy());
  };

  async function answer(req: IncomingMessage, path: string): Promise<Reply> {
    const route = routes.find((r) => r.path === path && r.method === req.method);
    if (!route) return { status: 404 };
    const body = await readBody(req, route.upload);
    if (typeof body === "number") return refused(body, { problem: "not-understood" });
    if (route.open) return route.handle({ req, body });
    const me = whoIs(req);
    if (me) return route.handle({ req, body, me });
    req.resume(); // An upload nobody will read.
    return refused(401, { problem: "signed-out" });
  }
}
