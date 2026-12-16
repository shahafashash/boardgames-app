import type { Route } from "../http.ts";
import type { openRuleSearch } from "./index.ts";

export function searchRoutes(search: ReturnType<typeof openRuleSearch>): Route[] {
  return [
    {
      method: "GET",
      path: "/api/rules/search",
      handle: ({ req }) => {
        const query = new URL(req.url!, "http://laptop").searchParams;
        return { status: 200, body: search.look(Number(query.get("game")), query.get("q") ?? "") };
      },
    },
  ];
}
