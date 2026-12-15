import type { LaptopPage } from "../../shared/laptop.ts";
import type { Route } from "../http.ts";
import { fromLaptop, laptopAddress, type Interfaces } from "./index.ts";

export function laptopRoutes({ name, interfaces }: { name?: string; interfaces: Interfaces }): Route[] {
  return [
    {
      method: "GET",
      path: "/api/laptop",
      // The Host sees this before anyone has signed in.
      open: true,
      handle: ({ req }) => {
        if (!fromLaptop(req.socket.remoteAddress, interfaces)) return { status: 403 };
        const address = laptopAddress(interfaces);
        const at = (host: string) => new URL(`http://${host}:${req.socket.localPort}`).origin;
        const body: LaptopPage = {
          app: "game-night",
          name: address && name ? at(`${name}.local`) : null,
          number: address ? at(address) : null,
        };
        return { status: 200, body };
      },
    },
  ];
}
