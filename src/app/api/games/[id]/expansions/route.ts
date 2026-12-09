import { handle, idParam, readJson } from "@/server/http";
import { addExpansion } from "@/server/library";
import { requireMemberOnPhone } from "@/server/phone";

type Context = { params: Promise<{ id: string }> };

/**
 * Add an Expansion under this base Game: `{ name }` plus only what it changes,
 * as the value when played with the base (`minPlayers` and `maxPlayers`
 * together, `bestPlayers`, `playTime`, `complexity`) and the `modes` it adds.
 * Any Member may. A name the Game already has an Expansion by is refused (409).
 */
export function POST(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    const gameId = idParam((await params).id);
    return Response.json({ expansion: addExpansion(gameId, await readJson(request)) }, { status: 201 });
  });
}
