import { handle, idParam } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { acceptRulebook } from "@/server/rulebooks";

type Context = { params: Promise<{ id: string }> };

/** Accept an Expansion's Rule outline; its Rules join the rules features. Any Member may. */
export function POST(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    return Response.json({ rulebook: acceptRulebook({ expansion: idParam((await params).id) }) });
  });
}
