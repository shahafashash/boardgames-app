import { handle, idParam } from "@/server/http";
import { acceptedRules } from "@/server/rulebooks";

type Context = { params: Promise<{ id: string }> };

/** Browse an Expansion's Rules: 409 until its Rulebook's outline is accepted. */
export function GET(_request: Request, { params }: Context) {
  return handle(async () => Response.json({ rules: acceptedRules({ expansion: idParam((await params).id) }) }));
}
