import { handle } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { closeVoteNow } from "@/server/pick";

/** The starter closes the Vote now: the points are counted and every phone sees the winner. */
export function POST(request: Request) {
  return handle(() => Response.json({ pick: closeVoteNow(requireMemberOnPhone(request)) }));
}
