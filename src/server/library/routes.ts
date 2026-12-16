import type { Game, LibraryProblem } from "../../shared/library.ts";
import { refused, type Reply, type Route } from "../http.ts";
import { readDetails, readExpansionNames } from "./details.ts";
import { expansionRoutes } from "./expansion-routes.ts";
import type { openLibrary } from "./index.ts";

type Library = ReturnType<typeof openLibrary>;

const turnedAway = (status: number, body: LibraryProblem): Reply => ({ status, body });
const exists = (game: Game) => turnedAway(409, { problem: "game-exists", game });
const gone = () => turnedAway(404, { problem: "game-gone" });
const notUnderstood = () => refused(400, { problem: "not-understood" });

/** `removed` tells whoever keeps things about a Game that one is gone. */
export function libraryRoutes(library: Library, removed: () => void = () => {}): Route[] {
  return [
    ...expansionRoutes(library),
    {
      method: "GET",
      path: "/api/game-list",
      handle: ({ req }) => ({ status: 200, body: library.searchList(new URL(req.url!, "http://laptop").searchParams.get("q") ?? "") }),
    },
    { method: "GET", path: "/api/games", handle: () => ({ status: 200, body: { games: library.list() } }) },
    {
      method: "POST",
      path: "/api/games",
      handle: ({ body, me }) => {
        const details = readDetails(body);
        const expansions = readExpansionNames(body.expansions);
        if (!details || !expansions) return notUnderstood();
        const listId = Number.isSafeInteger(body.listId) && (body.listId as number) > 0 ? (body.listId as number) : null;
        const result = library.add(details, me.member.name, listId, expansions);
        return "exists" in result ? exists(result.exists) : { status: 201, body: { game: result.added } };
      },
    },
    {
      method: "POST",
      path: "/api/games/edit",
      handle: ({ body, me }) => {
        const details = readDetails(body);
        if (!details) return notUnderstood();
        const result = library.edit(Number(body.id), Number(body.version), details, me.member.name);
        if ("gone" in result) return gone();
        if ("changed" in result) return turnedAway(409, { problem: "game-changed", by: result.by, game: result.changed });
        return "exists" in result ? exists(result.exists) : { status: 200, body: { game: result.edited } };
      },
    },
    {
      method: "POST",
      path: "/api/games/remove",
      handle: ({ body }) => {
        if (!library.remove(Number(body.id))) return gone();
        removed();
        return { status: 200 };
      },
    },
  ];
}
