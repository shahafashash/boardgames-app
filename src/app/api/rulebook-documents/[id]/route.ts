import { handle, idParam } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { replaceDocument, uploadedDocuments } from "@/server/rulebooks";

type Context = { params: Promise<{ id: string }> };

/**
 * Replace one document of a Rulebook (e.g. a new printing or updated errata):
 * one PDF as multipart field `documents`. Answers 202 and re-imports in the
 * background; the replacement gets a new document id. Any Member may.
 */
export function PUT(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    const id = idParam((await params).id);
    return Response.json({ rulebook: await replaceDocument(id, await uploadedDocuments(request)) }, { status: 202 });
  });
}
