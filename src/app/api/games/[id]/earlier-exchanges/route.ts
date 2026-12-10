import { earlierExchanges } from "@/server/earlier-exchanges";
import { handle, idParam } from "@/server/http";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/**
 * While a Member types a Question: the Game's earlier exchanges matching
 * `?q=typed so far`, best first: `{ exchanges: [{ threadId, questionId,
 * question, answer, expansions, member, askedAt }] }`. No model is called;
 * opening one is `GET /api/threads/:threadId`. Flagged answers are left out.
 * Any phone may ask.
 */
export function GET(request: Request, { params }: Context) {
  return handle(async () => {
    const typed = new URL(request.url).searchParams.get("q") ?? "";
    return Response.json({ exchanges: earlierExchanges(idParam((await params).id), typed) });
  });
}
