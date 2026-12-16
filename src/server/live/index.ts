// Live updates: the laptop to each open page, over one connection of server-sent events.
//
// A topic is a function that gives its state as one Member may see it. A page is sent the state of
// each topic it asks for when it connects, so it is up to date after any drop, and again whenever
// that state differs from what it was last sent. It looks after `changed()`, and every so often for
// what changes by itself (a reading's progress).
import type { IncomingMessage, ServerResponse } from "node:http";
import { LIVE_EVERY_MS, type LiveMessage } from "../../shared/live.ts";
import type { Me } from "../../shared/members.ts";

/** `about` is what follows the colon in "documents:3". Never put in the state what `me` may not see. */
export type Topic = (about: string | undefined, me: Me) => unknown;

type Page = { req: IncomingMessage; res: ServerResponse; wanted: Set<string>; sent: Map<string, string> };

export function openLive(whoIs: (req: IncomingMessage) => Me | null, topics: Map<string, Topic>, everyMs = LIVE_EVERY_MS) {
  const pages = new Set<Page>();

  /** Sends what differs; ends the connection once its sign-in has. */
  function update(page: Page) {
    const me = whoIs(page.req);
    if (!me) {
      pages.delete(page);
      return void page.res.end();
    }
    for (const topic of page.wanted) {
      const [name, about] = topic.split(":");
      const state = topics.get(name!)?.(about, me);
      if (state === undefined) continue;
      const data = JSON.stringify({ topic, state } satisfies LiveMessage);
      if (page.sent.get(topic) === data) continue;
      page.sent.set(topic, data);
      page.res.write(`data: ${data}\n\n`);
    }
  }

  /** One page's trouble must not stop the others, or the app. */
  function tryUpdate(page: Page) {
    try {
      update(page);
    } catch (error) {
      console.error(error);
    }
  }

  const timer = setInterval(() => {
    for (const page of pages) {
      tryUpdate(page);
      if (pages.has(page)) page.res.write("event: ping\ndata: {}\n\n");
    }
  }, everyMs);

  return {
    /** Takes a `GET /api/live` over, for as long as the page stays. */
    serve(req: IncomingMessage, res: ServerResponse) {
      if (!whoIs(req)) {
        res.writeHead(401, { "content-type": "application/json", "cache-control": "no-store" });
        return void res.end(JSON.stringify({ problem: "signed-out" }));
      }
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" });
      const wanted = new Set(new URL(req.url!, "http://laptop").searchParams.getAll("on"));
      const page = { req, res, wanted, sent: new Map<string, string>() };
      pages.add(page);
      res.on("close", () => pages.delete(page));
      tryUpdate(page);
    },

    /** Something may be different: every page is told what now is. */
    changed() {
      for (const page of pages) tryUpdate(page);
    },

    close: () => clearInterval(timer),
  };
}
