// The app as one HTTP server: `/api` is ours, and everything else is handed to the pages.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { networkInterfaces } from "node:os";
import { openDatabase } from "./db.ts";
import { api } from "./http.ts";
import type { Interfaces } from "./join-codes/index.ts";
import { joinCodeRoutes } from "./join-codes/routes.ts";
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
  /** The name phones can open the laptop by, without ".local". Left out, only the number is offered. */
  name?: string;
  /** The laptop's network interfaces. Tests set their own. */
  interfaces?: Interfaces;
  /** The addresses that are this laptop. Tests set their own, to be another device. */
  laptopAddresses?: () => string[];
  /** Serves the pages. Left out, only the API is there. */
  pages?: (req: IncomingMessage, res: ServerResponse) => void;
  /** The command that turns a PDF into Docling's JSON. Tests set a fake one. */
  docling?: string[];
  /** The largest PDF taken. */
  pdfMaxBytes?: number;
};

/** Every module's steps, in the order a database takes them. */
export const appMigrations = [...membersMigrations, ...libraryMigrations, ...rulebooksMigrations];

export async function startServer({
  dataDir,
  now = () => new Date(),
  host = "0.0.0.0",
  port = 0,
  name,
  interfaces = networkInterfaces,
  pages,
  laptopAddresses = ownAddresses,
  docling = projectDocling,
  pdfMaxBytes,
}: ServerOptions) {
  const db = openDatabase(dataDir, appMigrations);
  const members = openMembers(db, now);
  const library = openLibrary(db, openGameList(dataDir));
  const rulebooks = openRulebooks(db, now, { dataDir, docling });
  const hasGame = (id: number) => library.list().some((game) => game.id === id);
  const fromLaptop = connectionIsFrom(laptopAddresses);
  const routes = [
    ...memberRoutes(members, fromLaptop),
    ...libraryRoutes(library, rulebooks.sweep),
    ...rulebookRoutes(rulebooks, hasGame, pdfMaxBytes),
    ...joinCodeRoutes({ name, interfaces, fromLaptop }),
  ];
  const serveApi = api(routes, whoIs(members));

  const server = createServer((req, res) => {
    const path = req.url!.split("?")[0]!;
    if (path.startsWith("/api/")) void serveApi(req, res, path);
    else if (pages) pages(req, res);
    else res.writeHead(404).end();
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.off("error", reject);
      resolve();
    });
  }).catch((error: unknown) => {
    rulebooks.close();
    db.close();
    throw error;
  });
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
