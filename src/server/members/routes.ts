import type { IncomingMessage } from "node:http";
import { isName, isPin } from "../../shared/members.ts";
import { cookie, refused, type Reply, type Route } from "../http.ts";
import { SIGN_IN_LASTS_MS, type openMembers, type SignedIn } from "./index.ts";

type Members = ReturnType<typeof openMembers>;

// Not Secure: the app is plain http on the home Wi-Fi.
const signedIn = ({ token, ...me }: SignedIn, status: number): Reply => ({
  status,
  body: me,
  headers: { "set-cookie": `signin=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SIGN_IN_LASTS_MS / 1000}` },
});

export const whoIs = (members: Members) => (req: IncomingMessage) => {
  const token = cookie(req, "signin");
  return token ? members.whoIs(token) : null;
};

export function memberRoutes(members: Members): Route[] {
  return [
    { method: "GET", path: "/api/members", open: true, handle: () => ({ status: 200, body: { members: members.list() } }) },
    {
      method: "POST",
      path: "/api/members",
      open: true,
      handle: ({ body: { name, pin } }) => {
        if (typeof name !== "string" || typeof pin !== "string" || !isName(name) || !isPin(pin)) return refused(400, { problem: "not-understood" });
        const joined = members.join(name, pin);
        return "takenBy" in joined ? refused(409, { problem: "name-taken", name: joined.takenBy.name }) : signedIn(joined, 201);
      },
    },
    {
      method: "POST",
      path: "/api/sign-ins",
      open: true,
      handle: ({ body: { memberId, pin } }) => {
        const found = members.signIn(Number(memberId), String(pin));
        return found ? signedIn(found, 200) : refused(401, { problem: "wrong-pin" });
      },
    },
    { method: "GET", path: "/api/me", handle: ({ me }) => ({ status: 200, body: me }) },
  ];
}
