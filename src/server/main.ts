// Runs the app: the API and the Next pages on one port. `npm start`, or `npm run dev`.
import { fileURLToPath } from "node:url";
import next from "next";
import { startServer } from "./app.ts";
import { dataDirFrom } from "./data-dir.ts";

const dataDir = dataDirFrom(process.env);
const port = Number(process.env.PORT ?? 3000);

const pages = next({ dev: process.env.NODE_ENV !== "production", dir: fileURLToPath(new URL("../..", import.meta.url)) });
await pages.prepare();
const handle = pages.getRequestHandler();

const server = await startServer({ dataDir, port, pages: (req, res) => void handle(req, res) });
console.log(`Game Night is on port ${server.port}`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => void server.close().then(() => process.exit(0)));
}
