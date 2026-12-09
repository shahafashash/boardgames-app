import { handle, idParam, readJson } from "@/server/http";
import { removeMember, renameMember } from "@/server/members";
import { requireMemberOnPhone } from "@/server/phone";

type Context = { params: Promise<{ id: string }> };

/** Rename a Member: `{ name }`. Any Member may. */
export function PATCH(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    const id = idParam((await params).id);
    const { name } = await readJson(request);
    return Response.json({ member: renameMember(id, name) });
  });
}

/** Remove a Member. Any Member may. */
export function DELETE(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    removeMember(idParam((await params).id));
    return Response.json({ ok: true });
  });
}
