import { handle, idParam } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { acceptRulebook } from "@/server/rulebooks";

type Context = { params: Promise<{ id: string }> };

/**
 * Accept the Rule outline, reviewed or as the app guessed it; the Game's rules
 * features turn on. Any Member may.
 */
export function POST(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    return Response.json({ rulebook: acceptRulebook({ game: idParam((await params).id) }) });
  });
}
