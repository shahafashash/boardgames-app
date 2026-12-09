import { handle } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { closePick, currentPick, startPick } from "@/server/pick";

export const dynamic = "force-dynamic";

/** The open Pick, or `{ pick: null }`. */
export function GET() {
  return handle(() => Response.json({ pick: currentPick() }));
}

/**
 * Start a Pick (201), or join the one already open (200). Any present Member
 * may. A finished Pick still on the winner screen gives way to the new one.
 */
export function POST(request: Request) {
  return handle(() => {
    const { pick, started } = startPick(requireMemberOnPhone(request));
    return Response.json({ pick }, { status: started ? 201 : 200 });
  });
}

/** Done with the winner, or giving up: the Pick is gone from every phone and nothing is kept. Any present Member may. */
export function DELETE(request: Request) {
  return handle(() => {
    requireMemberOnPhone(request);
    return Response.json({ pick: closePick() });
  });
}
