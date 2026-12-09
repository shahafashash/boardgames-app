import { handle, readJson } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { nominate } from "@/server/pick";

/** Nominate a candidate: `{ gameId }`, a Game that fits the filters. Up to 6; any present Member may. */
export function POST(request: Request) {
  return handle(async () => {
    const member = requireMemberOnPhone(request);
    return Response.json({ pick: nominate(member, (await readJson(request)).gameId) });
  });
}
