import { handle, idParam } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { addDocuments, uploadedDocuments } from "@/server/rulebooks";

type Context = { params: Promise<{ id: string }> };

/**
 * Add documents (e.g. errata, a FAQ) to the Expansion's Rulebook at any time:
 * multipart field `documents`. Answers 202 and re-imports in the background
 * (poll the Rulebook until `status` leaves "importing"). Any Member may.
 */
export function POST(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    const expansion = idParam((await params).id);
    return Response.json({ rulebook: await addDocuments({ expansion }, await uploadedDocuments(request)) }, { status: 202 });
  });
}
