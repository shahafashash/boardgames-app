import { handle, idParam, readJson } from "@/server/http";
import { editExpansion, requireExpansion } from "@/server/library";
import { removeExpansion } from "@/server/removal";
import { requireMemberOnPhone } from "@/server/phone";

type Context = { params: Promise<{ id: string }> };

/** Open an Expansion. */
export function GET(_request: Request, { params }: Context) {
  return handle(async () => Response.json({ expansion: requireExpansion(idParam((await params).id)) }));
}

/** Edit an Expansion: only the details given change; `null` clears one to "no change". Any Member may. */
export function PATCH(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    const id = idParam((await params).id);
    return Response.json({ expansion: editExpansion(id, await readJson(request)) });
  });
}

/** Remove an Expansion from its base Game. Any Member may. */
export function DELETE(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    removeExpansion(idParam((await params).id));
    return Response.json({ ok: true });
  });
}
