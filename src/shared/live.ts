// The one live connection a page holds: `GET /api/live?on=<topic>&on=<topic>`, as server-sent events.
// A topic is a name, or a name and what it is about ("documents:3").

/** Where the connection is, with the topics a page wants. */
export const LIVE_PATH = "/api/live";

/** One `message` event: a topic's whole state, never a change to it. */
export type LiveMessage = { topic: string; state: unknown };

/** How often the laptop looks again and says it is still there (a `ping` event). */
export const LIVE_EVERY_MS = 2000;
