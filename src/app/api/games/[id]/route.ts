import { handle, idParam, readJson } from "@/server/http";
import { editGame, requireGame } from "@/server/library";
import { removeGame } from "@/server/removal";
import { requireMemberOnPhone } from "@/server/phone";

type Context = { params: Promise<{ id: string }> };

/** Open a Game. */
export function GET(_request: Request, { params }: Context) {
  return handle(async () => Response.json({ game: requireGame(idParam((await params).id)) }));
}

/** Edit a Game: only the details given change; `null` clears one. Any Member may. */
export function PATCH(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    const id = idParam((await params).id);
    return Response.json({ game: editGame(id, await readJson(request)) });
  });
}

/**
 * Remove a Game and what goes with it. Phones confirm first, showing
 * `GET /api/games/:id/removal`. Any Member may.
 */
export function DELETE(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    removeGame(idParam((await params).id));
    return Response.json({ ok: true });
  });
}
