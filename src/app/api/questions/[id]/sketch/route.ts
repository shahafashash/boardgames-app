import { handle, idParam, readJson } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { sketchAnswer } from "@/server/threads";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/**
 * Ask for a Sketch of an answered Question (`{ kind?: "flowchart" | "grid",
 * brief? }`; without `kind`, the kind its answer chose). 202 `{ question }`
 * with the Sketch waiting; its Thread is pushed live (`thread`) as it is drawn.
 */
export function POST(request: Request, { params }: Context) {
  return handle(async () => {
    const member = requireMemberOnPhone(request);
    const question = sketchAnswer(member, idParam((await params).id), await readJson(request));
    return Response.json({ question }, { status: 202 });
  });
}
