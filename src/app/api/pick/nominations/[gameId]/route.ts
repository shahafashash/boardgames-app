import { handle, idParam } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { withdraw } from "@/server/pick";

/** Withdraw a nomination. Any present Member may. */
export function DELETE(request: Request, { params }: { params: Promise<{ gameId: string }> }) {
  return handle(async () => {
    requireMemberOnPhone(request);
    return Response.json({ pick: withdraw(idParam((await params).gameId)) });
  });
}
