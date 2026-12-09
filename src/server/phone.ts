import "server-only";
import { ApiError, readCookie } from "./http";
import { findMember, tonight, type Member } from "./members";

/**
 * Remembering which Member a phone belongs to, for the rest of the Game Night.
 * No accounts: the phone keeps a cookie naming the Member and the Game Night;
 * on a later Game Night it no longer counts and the Member picks their name again.
 */
const COOKIE = "member";

export function memberOnPhone(request: Request): Member | undefined {
  const value = readCookie(request, COOKIE);
  const match = value && /^(\d+)@(\d{4}-\d{2}-\d{2})$/.exec(value);
  if (!match || match[2] !== tonight()) return undefined;
  return findMember(Number(match[1]));
}

/** For actions only a Member can take: the phone must have picked a name tonight. */
export function requireMemberOnPhone(request: Request): Member {
  const member = memberOnPhone(request);
  if (!member) throw new ApiError(401, "Pick your name first");
  return member;
}

export function rememberPhone(response: Response, member: Member): Response {
  const value = encodeURIComponent(`${member.id}@${tonight()}`);
  response.headers.append("set-cookie", `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`);
  return response;
}

export function forgetPhone(response: Response): Response {
  response.headers.append("set-cookie", `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  return response;
}
