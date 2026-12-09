import { handle, idParam } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { attachRulebook, rulebookOf, uploadedDocuments } from "@/server/rulebooks";

type Context = { params: Promise<{ id: string }> };

/** A Game's Rulebook: import status, documents and the Rule outline (`rulebook: null` if none). */
export function GET(_request: Request, { params }: Context) {
  return handle(async () => Response.json({ rulebook: rulebookOf({ game: idParam((await params).id) }) }));
}

/**
 * Attach a Rulebook: one or more PDFs as multipart form field `documents`.
 * Answers 202 at once; the import runs in the background, so phones poll GET
 * until `status` leaves "importing". Any Member may.
 */
export function POST(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    const game = idParam((await params).id);
    return Response.json({ rulebook: await attachRulebook({ game }, await uploadedDocuments(request)) }, { status: 202 });
  });
}
