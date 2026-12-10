import { handle, idParam } from "@/server/http";
import { threadView } from "@/server/threads";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** A Thread with all its Questions, opening Question first: `{ thread }`. Any phone may read it. */
export function GET(_request: Request, { params }: Context) {
  return handle(async () => Response.json({ thread: threadView(idParam((await params).id)) }));
}
