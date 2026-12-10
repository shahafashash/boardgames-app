import { handle, readJson } from "@/server/http";
import { addMember, pickedTheirName } from "@/server/members";
import { forgetPhone, memberOnPhone, rememberPhone } from "@/server/phone";

/** Which Member this phone is tonight, or null if it has not picked a name. */
export function GET(request: Request) {
  return handle(() => Response.json({ member: memberOnPhone(request) ?? null }));
}

/**
 * Pick your name (`{ memberId }`) or type a new one (`{ name }`).
 * You become present, and the phone remembers you for the rest of the Game Night.
 */
export function POST(request: Request) {
  return handle(async () => {
    const body = await readJson(request);
    const id = body.memberId !== undefined ? Number(body.memberId) : addMember(body.name).id;
    const member = pickedTheirName(id);
    return rememberPhone(Response.json({ member }), member);
  });
}

/** "Not me": the phone forgets which Member it is. */
export function DELETE() {
  return handle(() => forgetPhone(Response.json({ member: null })));
}
