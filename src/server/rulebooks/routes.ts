import { createWriteStream } from "node:fs";
import { open, rm } from "node:fs/promises";
import type { IncomingMessage } from "node:http";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { DOCUMENT_KINDS, PDF_MAX_BYTES, type DocumentKind, type UploadProblem } from "../../shared/rules.ts";
import { refused, type Reply, type Route } from "../http.ts";
import type { openRulebooks } from "./index.ts";

type Rulebooks = ReturnType<typeof openRulebooks>;

const turnedAway = (status: number, body: UploadProblem): Reply => ({ status, body });
const notUnderstood = () => refused(400, { problem: "not-understood" });
const asked = (req: IncomingMessage) => new URL(req.url!, "http://laptop").searchParams;
const FILE_NAME_MAX = 200;
const isKind = (kind: unknown): kind is DocumentKind => DOCUMENT_KINDS.includes(kind as DocumentKind);

/** Writes what is being sent to a file; false once it passes the limit (the rest is read and let go). */
async function receive(req: IncomingMessage, path: string, most: number) {
  let size = 0;
  await pipeline(
    req,
    new Transform({
      transform(chunk: Buffer, _, done) {
        size += chunk.length;
        done(null, size <= most ? chunk : undefined);
      },
    }),
    createWriteStream(path),
  );
  return size <= most;
}

/** A PDF says what it is within its first kilobyte. */
async function isPdf(path: string) {
  const file = await open(path);
  const { buffer, bytesRead } = await file.read(Buffer.alloc(1024), 0, 1024, 0);
  await file.close();
  return buffer.subarray(0, bytesRead).includes("%PDF-");
}

type Library = { hasGame: (id: number) => boolean; hasExpansion: (gameId: number, id: number) => boolean };

export function rulebookRoutes(rulebooks: Rulebooks, { hasGame, hasExpansion }: Library, maxBytes = PDF_MAX_BYTES): Route[] {
  const gone = () => turnedAway(404, { problem: "game-gone" });

  /** Takes the PDF being sent, under the name it came with, and hands it to `taken`. */
  async function pdf(req: IncomingMessage, taken: (path: string, fileName: string) => Reply) {
    const fileName = asked(req).get("name")?.split(/[/\\]/).at(-1)!.trim().slice(-FILE_NAME_MAX);
    if (!fileName) return notUnderstood();
    const path = rulebooks.uploadPath();
    try {
      if (!(await receive(req, path, maxBytes))) return turnedAway(413, { problem: "too-big" });
      if (!(await isPdf(path))) return turnedAway(415, { problem: "not-a-pdf" });
      return taken(path, fileName);
    } finally {
      await rm(path, { force: true });
    }
  }

  return [
    { method: "GET", path: "/api/rulebooks/games", handle: () => ({ status: 200, body: { games: rulebooks.gamesWithOne() } }) },
    { method: "GET", path: "/api/rulebooks", handle: ({ req }) => ({ status: 200, body: { documents: rulebooks.list(Number(asked(req).get("game"))) } }) },
    {
      method: "POST",
      path: "/api/rulebooks",
      upload: "application/pdf",
      handle: ({ req, me }) => {
        const gameId = Number(asked(req).get("game"));
        if (!hasGame(gameId)) return gone();
        const kind = asked(req).get("kind") ?? undefined;
        if (kind !== undefined && !isKind(kind)) return notUnderstood();
        const replaces = asked(req).has("replaces") ? Number(asked(req).get("replaces")) : undefined;
        // 0 says the Game's own; left out, a newer copy stays whose the old one was.
        const expansion = asked(req).has("expansion") ? Number(asked(req).get("expansion")) || null : undefined;
        const lost = () => expansion && !hasExpansion(gameId, expansion);
        if (lost()) return turnedAway(404, { problem: "expansion-gone" });
        return pdf(req, (path, fileName) => {
          // It may have been removed while the PDF was on its way.
          if (!hasGame(gameId)) return gone();
          if (lost()) return turnedAway(404, { problem: "expansion-gone" });
          const document = rulebooks.add(gameId, fileName, path, me.member.name, { kind, replaces, expansionId: expansion });
          return document ? { status: 201, body: { document } } : turnedAway(404, { problem: "document-gone" });
        });
      },
    },
    {
      method: "POST",
      path: "/api/rulebooks/remove",
      handle: ({ body }) => (rulebooks.remove(Number(body.id)) ? { status: 200 } : turnedAway(404, { problem: "document-gone" })),
    },
    {
      method: "POST",
      path: "/api/rulebooks/kind",
      handle: ({ body }) => {
        if (!isKind(body.kind)) return notUnderstood();
        return rulebooks.mark(Number(body.id), body.kind) ? { status: 200 } : turnedAway(404, { problem: "document-gone" });
      },
    },
    {
      method: "POST",
      path: "/api/rulebooks/expansion",
      handle: ({ body }) => {
        if (body.expansionId !== null && !Number.isSafeInteger(body.expansionId)) return notUnderstood();
        const outcome = rulebooks.assign(Number(body.id), body.expansionId as number | null);
        return outcome === "assigned" ? { status: 200 } : turnedAway(404, { problem: outcome });
      },
    },
    { method: "GET", path: "/api/rulebooks/changes", handle: ({ req }) => ({ status: 200, body: { changes: rulebooks.changes(Number(asked(req).get("game"))) } }) },
    {
      method: "POST",
      path: "/api/rulebooks/draft",
      upload: "application/pdf",
      handle: ({ req, me }) => pdf(req, (path, fileName) => ({ status: 201, body: { draft: rulebooks.addDraft(fileName, path, me.member.name) } })),
    },
    {
      method: "POST",
      path: "/api/rulebooks/claim",
      handle: ({ body }) => {
        const gameId = Number(body.gameId);
        if (!hasGame(gameId)) return gone();
        const document = rulebooks.claim(String(body.draft), gameId);
        return document ? { status: 201, body: { document } } : turnedAway(404, { problem: "draft-gone" });
      },
    },
    {
      method: "POST",
      path: "/api/rulebooks/discard",
      handle: ({ body }) => (rulebooks.discard(String(body.draft)), { status: 200 }),
    },
    {
      method: "GET",
      path: "/api/rulebooks/outline",
      handle: ({ req }) => {
        const check = rulebooks.outline(Number(asked(req).get("id")));
        return check ? { status: 200, body: check } : { status: 404 };
      },
    },
    {
      method: "POST",
      path: "/api/rulebooks/outline",
      handle: ({ body }) => {
        const outcome = rulebooks.settle(Number(body.id), body.levels);
        if (outcome === "no-fit") return notUnderstood();
        return outcome === "saved" ? { status: 200 } : { status: 409, body: { problem: "settled" } };
      },
    },
    { method: "GET", path: "/api/rules", handle: ({ req }) => ({ status: 200, body: { books: rulebooks.books(Number(asked(req).get("game"))) } }) },
    {
      method: "GET",
      path: "/api/rules/page",
      handle: ({ req }) => {
        const query = asked(req);
        const image = rulebooks.pageImage(Number(query.get("document")), Number(query.get("page")));
        // A document's id is never used again, so a phone may keep the image.
        return image ? { status: 200, file: image, headers: { "content-type": "image/webp", "cache-control": "private, max-age=86400" } } : { status: 404 };
      },
    },
    {
      method: "GET",
      path: "/api/rules/rule",
      handle: ({ req }) => {
        const found = rulebooks.rule(Number(asked(req).get("id")));
        return found ? { status: 200, body: found } : { status: 404 };
      },
    },
  ];
}
