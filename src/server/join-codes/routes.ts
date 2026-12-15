import type { IncomingMessage } from "node:http";
import type { JoinCodes } from "../../shared/join-codes.ts";
import { refused, type Route } from "../http.ts";
import { laptopAddress, type Interfaces } from "./index.ts";

type Options = { name?: string; interfaces: Interfaces; fromLaptop: (req: IncomingMessage) => boolean };

export function joinCodeRoutes({ name, interfaces, fromLaptop }: Options): Route[] {
  return [
    {
      method: "GET",
      path: "/api/join-codes",
      // The Host sees these before anyone has signed in.
      open: true,
      handle: ({ req }) => {
        if (!fromLaptop(req)) return refused(403, { problem: "not-the-laptop" });
        const address = laptopAddress(interfaces);
        const at = (host: string) => new URL(`http://${host}:${req.socket.localPort}`).origin;
        const body: JoinCodes = {
          app: "game-night",
          name: address && name ? at(`${name}.local`) : null,
          number: address ? at(address) : null,
        };
        return { status: 200, body };
      },
    },
  ];
}
