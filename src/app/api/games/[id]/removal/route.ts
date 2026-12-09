import { handle, idParam } from "@/server/http";
import { removalOf } from "@/server/library";

type Context = { params: Promise<{ id: string }> };

/**
 * What removing this Game would take with it (its Expansions, Rulebooks and
 * Threads), for the confirmation a Member sees before removing it.
 */
export function GET(_request: Request, { params }: Context) {
  return handle(async () => Response.json(removalOf(idParam((await params).id))));
}
