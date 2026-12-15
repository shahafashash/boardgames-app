// The app as one HTTP server: `/api` is ours, and everything else is handed to the pages.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { openDatabase } from "./db.ts";
import { api } from "./http.ts";
import { libraryMigrations, openLibrary } from "./library/index.ts";
import { libraryRoutes } from "./library/routes.ts";
import { openGameList } from "./library/list/index.ts";
import { connectionIsFrom, laptopAddresses as ownAddresses } from "./laptop.ts";
import { membersMigrations, openMembers } from "./members/index.ts";
import { memberRoutes, whoIs } from "./members/routes.ts";
import { projectDocling } from "./rulebooks/converter.ts";
import { openRulebooks, rulebooksMigrations } from "./rulebooks/index.ts";
import { rulebookRoutes } from "./rulebooks/routes.ts";

export type ServerOptions = {
  /** Where all saved data lives, apart from the app's code. */
  dataDir: string;
  /** The clock. Tests set their own. */
  now?: () => Date;
  host?: string;
  port?: number;
  /** The addresses that are this laptop. Tests set their own, to be another device. */
  laptopAddresses?: () => string[];
  /** Serves the pages. Left out, only the API is there. */
  pages?: (req: IncomingMessage, res: ServerResponse) => void;
  /** The command that turns a PDF into Docling's JSON. Tests set a fake one. */
  docling?: string[];
  /** The largest PDF taken. */
  pdfMaxBytes?: number;
};

export async function startServer({ dataDir, now = () => new Date(), host = "0.0.0.0", port = 0, pages, laptopAddresses = ownAddresses, docling = projectDocling, pdfMaxBytes }: ServerOptions) {
  const db = openDatabase(dataDir, [...membersMigrations, ...libraryMigrations, ...rulebooksMigrations]);
  const members = openMembers(db, now);
  const library = openLibrary(db, openGameList(dataDir));
  const rulebooks = openRulebooks(db, now, { dataDir, docling });
  const hasGame = (id: number) => library.list().some((game) => game.id === id);
  const serveApi = api(
    [...memberRoutes(members, connectionIsFrom(laptopAddresses)), ...libraryRoutes(library, rulebooks.sweep), ...rulebookRoutes(rulebooks, hasGame, pdfMaxBytes)],
    whoIs(members),
  );

  const server = createServer((req, res) => {
    const path = req.url!.split("?")[0]!;
    if (path.startsWith("/api/")) void serveApi(req, res, path);
    else if (pages) pages(req, res);
    else res.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(port, host, resolve));
  const listening = (server.address() as AddressInfo).port;
  let closed: Promise<void> | undefined;

  async function stop() {
    rulebooks.close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    db.close();
  }

  return {
    server,
    port: listening,
    url: `http://127.0.0.1:${listening}`,
    /** Safe to call more than once. */
    close: () => (closed ??= stop()),
  };
}
