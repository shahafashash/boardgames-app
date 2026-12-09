import { handle, idParam } from "@/server/http";
import { markPresent } from "@/server/members";
import { requireMemberOnPhone } from "@/server/phone";

/** Mark a Member present tonight, e.g. a friend without a phone. Any Member may. */
export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    requireMemberOnPhone(request);
    return Response.json({ member: markPresent(idParam((await params).id)) });
  });
}
