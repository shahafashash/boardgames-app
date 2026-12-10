import { handle, idParam, readJson } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { questionStream } from "@/server/questions";
import { startThread } from "@/server/threads";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/**
 * Ask a new Question about this Game (`{ question, expansions?: [id] }`, the
 * Expansions in play); it starts a new Thread (follow-ups go to
 * `/api/threads/:id/questions`). Answered with server-sent events: `question`
 * → `{ question }` (with its `threadId`) each time it changes, until it is
 * answered or failed.
 */
export function POST(request: Request, { params }: Context) {
  return handle(async () => {
    const member = requireMemberOnPhone(request);
    const id = startThread(member, idParam((await params).id), await readJson(request));
    return questionStream(request, id);
  });
}
