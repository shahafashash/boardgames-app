import type { NowPlayingProblem } from "../../shared/now-playing.ts";
import { refused, type Reply, type Route } from "../http.ts";
import type { openNowPlaying } from "./index.ts";

const turnedAway = (status: number, body: NowPlayingProblem): Reply => ({ status, body });
const ids = (value: unknown) => (Array.isArray(value) && value.every(Number.isSafeInteger) ? (value as number[]) : null);

/** No GET: phones hear what is on the table over the live connection. */
export function nowPlayingRoutes(nowPlaying: ReturnType<typeof openNowPlaying>): Route[] {
  const set = (path: string, apply: (gameId: number, expansionIds: number[]) => boolean, problem: Reply): Route => ({
    method: "POST",
    path,
    handle: ({ body }) => {
      const expansions = ids(body.expansions ?? []);
      if (!Number.isSafeInteger(body.gameId) || !expansions) return refused(400, { problem: "not-understood" });
      return apply(body.gameId as number, expansions) ? { status: 200 } : problem;
    },
  });
  return [
    set("/api/now-playing", nowPlaying.put, turnedAway(404, { problem: "game-gone" })),
    set("/api/now-playing/expansions", nowPlaying.change, turnedAway(409, { problem: "not-on-the-table" })),
  ];
}
