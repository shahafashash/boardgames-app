import { handle, idParam } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { attachRulebook, rulebookOf, uploadedDocuments } from "@/server/rulebooks";

type Context = { params: Promise<{ id: string }> };

/** An Expansion's own Rulebook, as for a Game (`rulebook: null` if none). */
export function GET(_request: Request, { params }: Context) {
  return handle(async () => Response.json({ rulebook: rulebookOf({ expansion: idParam((await params).id) }) }));
}

/** Attach an Expansion's Rulebook: PDFs as form field `documents`; 202, import in the background. Any Member may. */
export function POST(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    const expansion = idParam((await params).id);
    return Response.json({ rulebook: await attachRulebook({ expansion }, await uploadedDocuments(request)) }, { status: 202 });
  });
}
