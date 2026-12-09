import { handle, idParam, readJson } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { deleteRule, renameRule } from "@/server/rulebooks";

type Context = { params: Promise<{ id: string }> };

/** Outline review: fix a Rule's heading path, `{ path: ["Combat Setup", "Boss Setup"] }`. Any Member may. */
export function PATCH(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    const id = idParam((await params).id);
    return Response.json({ rule: renameRule(id, (await readJson(request)).path) });
  });
}

/** Outline review: delete a Rule. Any Member may. */
export function DELETE(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    deleteRule(idParam((await params).id));
    return Response.json({ ok: true });
  });
}
