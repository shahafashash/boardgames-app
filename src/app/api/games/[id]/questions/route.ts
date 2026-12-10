import { handle, idParam, readJson } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { askQuestion, questionStream } from "@/server/questions";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/**
 * Ask a Question about this Game (`{ question, expansions?: [id] }`, the
 * Expansions in play). Answered with server-sent events: `question` →
 * `{ question }` each time it changes, until it is answered or failed.
 */
export function POST(request: Request, { params }: Context) {
  return handle(async () => {
    const member = requireMemberOnPhone(request);
    const id = askQuestion(member, idParam((await params).id), await readJson(request));
    return questionStream(request, id);
  });
}
