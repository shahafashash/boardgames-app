import type { IncomingMessage } from "node:http";
import type { ModelState } from "../../shared/model.ts";
import { refused, type Route } from "../http.ts";
import type { openKeeper } from "./keeper.ts";

type Parts = { keeper: ReturnType<typeof openKeeper>; fromLaptop: (req: IncomingMessage) => boolean; stopping: AbortSignal };

/** The laptop's page shows whether the model is up, and starts it again. Like the join codes, for the laptop only. */
export function modelRoutes({ keeper, fromLaptop, stopping }: Parts): Route[] {
  const state = (): ModelState => ({ down: keeper.down() });
  return [
    {
      method: "GET",
      path: "/api/model",
      open: true,
      handle: ({ req }) => (fromLaptop(req) ? { status: 200, body: state() } : refused(403, { problem: "not-the-laptop" })),
    },
    {
      method: "POST",
      path: "/api/model/start",
      open: true,
      handle: async ({ req }) => {
        if (!fromLaptop(req)) return refused(403, { problem: "not-the-laptop" });
        await keeper.start(stopping);
        return { status: 200, body: state() };
      },
    },
  ];
}
