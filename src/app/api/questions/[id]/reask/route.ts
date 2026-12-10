import { handle, idParam } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { questionStream } from "@/server/questions";
import { reask } from "@/server/threads";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/**
 * "Re-ask": ask this Question again, word for word, as a follow-up in its
 * Thread, with the Expansions it was asked with (those still in the Library).
 * Answered like any Question: server-sent events `question` → `{ question }`
 * until it is answered or failed. The earlier answer is kept.
 */
export function POST(request: Request, { params }: Context) {
  return handle(async () => {
    const member = requireMemberOnPhone(request);
    return questionStream(request, reask(member, idParam((await params).id)));
  });
}
