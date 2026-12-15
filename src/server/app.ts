// The app as one HTTP server: `/api` is ours, and everything else is handed to the pages.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { networkInterfaces } from "node:os";
import { openDatabase } from "./db.ts";
import { api } from "./http.ts";
import type { Interfaces } from "./laptop/index.ts";
import { laptopRoutes } from "./laptop/routes.ts";
import { membersMigrations, openMembers } from "./members/index.ts";
import { memberRoutes, whoIs } from "./members/routes.ts";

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
  /** Serves the pages. Left out, only the API is there. */
  pages?: (req: IncomingMessage, res: ServerResponse) => void;
};

export async function startServer({ dataDir, now = () => new Date(), host = "0.0.0.0", port = 0, name, interfaces = networkInterfaces, pages }: ServerOptions) {
  const db = openDatabase(dataDir, [...membersMigrations]);
  const members = openMembers(db, now);
  const serveApi = api([...memberRoutes(members), ...laptopRoutes({ name, interfaces })], whoIs(members));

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
    db.close();
    throw error;
  });
  const listening = (server.address() as AddressInfo).port;
  let closed: Promise<void> | undefined;

  async function stop() {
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
