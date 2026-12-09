import { handle, idParam, readJson } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { splitRule } from "@/server/rulebooks";

type Context = { params: Promise<{ id: string }> };

/**
 * Outline review: split this Rule before paragraph `at` (index into its
 * `paragraphs`); the second part is named `path` (default: the same path).
 * Any Member may.
 */
export function POST(request: Request, { params }: Context) {
  return handle(async () => {
    requireMemberOnPhone(request);
    const id = idParam((await params).id);
    const { at, path } = await readJson(request);
    return Response.json({ rules: splitRule(id, at, path) });
  });
}
