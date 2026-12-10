import { handle, idParam, readJson } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { questionStream } from "@/server/questions";
import { followUp } from "@/server/threads";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/**
 * Ask a follow-up in this Thread (`{ question, expansions?: [id] }`; without
 * `expansions`, those of the Thread's last Question stay in play). Answered
 * like a new Question: server-sent events `question` → `{ question }` until
 * it is answered or failed.
 */
export function POST(request: Request, { params }: Context) {
  return handle(async () => {
    const member = requireMemberOnPhone(request);
    const id = followUp(member, idParam((await params).id), await readJson(request));
    return questionStream(request, id);
  });
}
