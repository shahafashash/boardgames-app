import { handle, idParam } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { addDocuments, uploadedDocuments } from "@/server/rulebooks";

type Context = { params: Promise<{ id: string }> };

/**
 * Add documents (e.g. errata, a FAQ) to the Game's Rulebook at any time:
 * multipart field `documents`. Answers 202 and re-imports in the background
 * (poll the Rulebook until `status` leaves "importing"). Any Member may.
 */
export function POST(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    const game = idParam((await params).id);
    return Response.json({ rulebook: await addDocuments({ game }, await uploadedDocuments(request)) }, { status: 202 });
  });
}
