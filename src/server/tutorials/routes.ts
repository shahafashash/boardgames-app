import type { Route } from "../http.ts";
import type { openTutorials } from "./index.ts";

export function tutorialRoutes(tutorials: ReturnType<typeof openTutorials>): Route[] {
  return [
    { method: "GET", path: "/api/tutorial", handle: ({ req }) => ({ status: 200, body: { tutorial: tutorials.of(Number(new URL(req.url!, "http://laptop").searchParams.get("game"))) } }) },
    { method: "POST", path: "/api/tutorial/retry", handle: ({ body }) => ({ status: tutorials.retry(Number(body.gameId)) ? 200 : 409 }) },
  ];
}
