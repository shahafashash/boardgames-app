import { handle, readJson } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { startRunning } from "@/server/pick";

/**
 * Start: `{ way: "wheel" | "vote", timer? }`, fixed from then on. Only the
 * starter may. The Wheel spins on the server at once; every phone gets the
 * same spin. A Vote runs until it closes; `timer` (seconds, optional) closes
 * it when it ends.
 */
export function POST(request: Request) {
  return handle(async () => {
    const member = requireMemberOnPhone(request);
    return Response.json({ pick: startRunning(member, await readJson(request)) });
  });
}
