// Runs the app: the API and the Next pages on one port. `npm start`, or `npm run dev`.
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import next from "next";
import { startServer } from "./app.ts";

const dataDir = process.env.GAMENIGHT_DATA_DIR || join(homedir(), "Library", "Application Support", "gamenight");
const port = Number(process.env.PORT ?? 3000);

const pages = next({ dev: process.env.NODE_ENV !== "production", dir: fileURLToPath(new URL("../..", import.meta.url)) });
await pages.prepare();
const handle = pages.getRequestHandler();

// Another command in Docling's place, for tests of the whole app.
const docling = process.env.GAMENIGHT_DOCLING ? (JSON.parse(process.env.GAMENIGHT_DOCLING) as string[]) : undefined;

const server = await startServer({ dataDir, port, docling, pages: (req, res) => void handle(req, res) });
console.log(`Game Night is on port ${server.port}`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => void server.close().then(() => process.exit(0)));
}
