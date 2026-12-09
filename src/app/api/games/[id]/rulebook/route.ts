import { ApiError, handle, idParam } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { attachRulebook, rulebookOf } from "@/server/rulebooks";

type Context = { params: Promise<{ id: string }> };

/** A Game's Rulebook: import status, documents and the Rule outline (`rulebook: null` if none). */
export function GET(_request: Request, { params }: Context) {
  return handle(async () => Response.json({ rulebook: rulebookOf(idParam((await params).id)) }));
}

/**
 * Attach a Rulebook: one or more PDFs as multipart form field `documents`.
 * Answers 202 at once; the import runs in the background, so phones poll GET
 * until `status` leaves "importing". Any Member may.
 */
export function POST(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    const id = idParam((await params).id);
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new ApiError(400, "Attach the PDFs as a form upload");
    }
    const files = form.getAll("documents").filter((f): f is File => typeof f !== "string");
    return Response.json({ rulebook: await attachRulebook(id, files) }, { status: 202 });
  });
}
