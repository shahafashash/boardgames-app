import { handle } from "@/server/http";
import { listMembers } from "@/server/members";

/** Every Member, and whether they are present tonight. */
export function GET() {
  return handle(() => Response.json({ members: listMembers() }));
}
