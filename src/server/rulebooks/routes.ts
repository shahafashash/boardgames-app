import { createWriteStream } from "node:fs";
import { open, rm } from "node:fs/promises";
import type { IncomingMessage } from "node:http";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { PDF_MAX_BYTES, type UploadProblem } from "../../shared/rules.ts";
import { refused, type Reply, type Route } from "../http.ts";
import type { openRulebooks } from "./index.ts";

type Rulebooks = ReturnType<typeof openRulebooks>;

const turnedAway = (status: number, body: UploadProblem): Reply => ({ status, body });
const notUnderstood = () => refused(400, { problem: "not-understood" });
const asked = (req: IncomingMessage) => new URL(req.url!, "http://laptop").searchParams;
const FILE_NAME_MAX = 200;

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

export function rulebookRoutes(rulebooks: Rulebooks, hasGame: (id: number) => boolean, maxBytes = PDF_MAX_BYTES): Route[] {
  return [
    { method: "GET", path: "/api/rulebooks/games", handle: () => ({ status: 200, body: { games: rulebooks.gamesWithOne() } }) },
    { method: "GET", path: "/api/rulebooks", handle: ({ req }) => ({ status: 200, body: { documents: rulebooks.list(Number(asked(req).get("game"))) } }) },
    {
      method: "POST",
      path: "/api/rulebooks",
      upload: "application/pdf",
      handle: async ({ req, me }) => {
        const gameId = Number(asked(req).get("game"));
        const fileName = asked(req).get("name")?.split(/[/\\]/).at(-1)!.trim().slice(-FILE_NAME_MAX);
        if (!fileName) return notUnderstood();
        const gone = () => turnedAway(404, { problem: "game-gone" });
        if (!hasGame(gameId)) return gone();
        const path = rulebooks.uploadPath();
        try {
          if (!(await receive(req, path, maxBytes))) return turnedAway(413, { problem: "too-big" });
          if (!(await isPdf(path))) return turnedAway(415, { problem: "not-a-pdf" });
          // It may have been removed while the PDF was on its way.
          if (!hasGame(gameId)) return gone();
          return { status: 201, body: { document: rulebooks.add(gameId, fileName, path, me.member.name) } };
        } finally {
          await rm(path, { force: true });
        }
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
