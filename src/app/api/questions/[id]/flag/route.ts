import { flagAnswer, unflagAnswer } from "@/server/flags";
import { handle, idParam, readJson } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/**
 * Flag the Question's answer as wrong, optionally saying what is wrong:
 * `{ note? }` (the body may be left out) → `{ question }`. Member only; 409 if
 * it has no answer. Every phone gets the Thread again (`thread`).
 */
export function PUT(request: Request, { params }: Context) {
  return handle(async () => {
    const member = requireMemberOnPhone(request);
    const body = request.headers.get("content-type")?.includes("json") ? await readJson(request) : {};
    return Response.json({ question: flagAnswer(member, idParam((await params).id), body) });
  });
}

/** Unflag it (any Member): `{ question }`. */
export function DELETE(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    return Response.json({ question: unflagAnswer(idParam((await params).id)) });
  });
}
