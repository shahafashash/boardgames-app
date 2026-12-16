import type { ExpansionProblem } from "../../shared/expansions.ts";
import type { LibraryProblem } from "../../shared/library.ts";
import { refused, type Reply, type Route } from "../http.ts";
import { readExpansion } from "./details.ts";
import type { openLibrary } from "./index.ts";

const turnedAway = (status: number, body: ExpansionProblem | LibraryProblem): Reply => ({ status, body });
const gone = () => turnedAway(404, { problem: "expansion-gone" });
const notUnderstood = () => refused(400, { problem: "not-understood" });

export function expansionRoutes(library: ReturnType<typeof openLibrary>): Route[] {
  return [
    {
      method: "GET",
      path: "/api/expansion-names",
      handle: ({ req }) => ({
        status: 200,
        body: { names: library.expansionNames(Number(new URL(req.url!, "http://laptop").searchParams.get("gameId"))) },
      }),
    },
    {
      method: "POST",
      path: "/api/expansions",
      handle: ({ body, me }) => {
        const details = readExpansion(body);
        if (!details) return notUnderstood();
        const result = library.addExpansion(Number(body.gameId), details, me.member.name);
        if ("gone" in result) return turnedAway(404, { problem: "game-gone" });
        if ("exists" in result) return turnedAway(409, { problem: "expansion-exists", expansion: result.exists });
        return { status: 201, body: { expansion: result.added } };
      },
    },
    {
      method: "POST",
      path: "/api/expansions/edit",
      handle: ({ body, me }) => {
        const details = readExpansion(body);
        if (!details) return notUnderstood();
        const result = library.editExpansion(Number(body.id), Number(body.version), details, me.member.name);
        if ("gone" in result) return gone();
        if ("changed" in result) return turnedAway(409, { problem: "expansion-changed", by: result.by, expansion: result.changed });
        if ("exists" in result) return turnedAway(409, { problem: "expansion-exists", expansion: result.exists });
        return { status: 200, body: { expansion: result.edited } };
      },
    },
    { method: "POST", path: "/api/expansions/remove", handle: ({ body }) => (library.removeExpansion(Number(body.id)) ? { status: 200 } : gone()) },
  ];
}
