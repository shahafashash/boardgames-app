import { handle, idParam } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { mergeRule } from "@/server/rulebooks";

type Context = { params: Promise<{ id: string }> };

/** Outline review: merge this Rule into the one before it. Any Member may. */
export function POST(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    return Response.json({ rule: mergeRule(idParam((await params).id)) });
  });
}
