import type { IncomingMessage } from "node:http";
import { isName, isPin } from "../../shared/members.ts";
import { cookie, refused, type Reply, type Route } from "../http.ts";
import { SIGN_IN_LASTS_MS, type openMembers, type SignedIn } from "./index.ts";

type Members = ReturnType<typeof openMembers>;

// Not Secure: the app is plain http on the home Wi-Fi.
const signInCookie = (token: string, seconds: number) => `signin=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}`;

const signedIn = ({ token, ...me }: SignedIn, status: number): Reply => ({
  status,
  body: me,
  headers: { "set-cookie": signInCookie(token, SIGN_IN_LASTS_MS / 1000) },
});

export const whoIs = (members: Members) => (req: IncomingMessage) => {
  const token = cookie(req, "signin");
  return token ? members.whoIs(token) : null;
};

const notUnderstood = () => refused(400, { problem: "not-understood" });

export function memberRoutes(members: Members, fromLaptop: (req: IncomingMessage) => boolean): Route[] {
  /** Members & PINs: signed in, and on the laptop, checked on every request. */
  const onLaptop =
    (handle: (body: Record<string, unknown>) => Reply) =>
    ({ req, body }: { req: IncomingMessage; body: Record<string, unknown> }) =>
      fromLaptop(req) ? handle(body) : refused(403, { problem: "not-the-laptop" });

  return [
    { method: "GET", path: "/api/members", open: true, handle: () => ({ status: 200, body: { members: members.list() } }) },
    {
      method: "POST",
      path: "/api/members",
      open: true,
      handle: ({ body: { name, pin } }) => {
        if (typeof name !== "string" || typeof pin !== "string" || !isName(name) || !isPin(pin)) return notUnderstood();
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
        if (found === "reset") return refused(409, { problem: "pin-reset" });
        return found ? signedIn(found, 200) : refused(401, { problem: "wrong-pin" });
      },
    },
    {
      method: "POST",
      path: "/api/new-pins",
      open: true,
      handle: ({ body: { memberId, pin } }) => {
        if (typeof memberId !== "number" || typeof pin !== "string" || !isPin(pin)) return notUnderstood();
        const chosen = members.choosePin(memberId, pin);
        return chosen ? signedIn(chosen, 200) : refused(409, { problem: "pin-chosen" });
      },
    },
    {
      method: "POST",
      path: "/api/sign-outs",
      open: true,
      handle: ({ req }) => {
        const token = cookie(req, "signin");
        if (token) members.signOut(token);
        return { status: 200, headers: { "set-cookie": signInCookie("", 0) } };
      },
    },
    { method: "GET", path: "/api/laptop", handle: ({ req }) => ({ status: 200, body: { onLaptop: fromLaptop(req) } }) },
    { method: "GET", path: "/api/roster", handle: onLaptop(() => ({ status: 200, body: { members: members.roster() } })) },
    {
      method: "POST",
      path: "/api/pin-resets",
      handle: onLaptop(({ memberId }) => (typeof memberId === "number" && members.resetPin(memberId) ? { status: 200 } : notUnderstood())),
    },
    { method: "GET", path: "/api/me", handle: ({ me }) => ({ status: 200, body: me }) },
  ];
}
