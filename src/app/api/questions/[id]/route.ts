import { handle, idParam } from "@/server/http";
import { questionView } from "@/server/questions";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** A Question as it stands: `{ question }` (e.g. reopened after the phone lost its stream). */
export function GET(_request: Request, { params }: Context) {
  return handle(async () => Response.json({ question: questionView(idParam((await params).id)) }));
}
