import { handle, readJson } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { setFilters } from "@/server/pick";

/**
 * Set the open Pick's filters: `{ players, time, complexity: { min, max }, modes }`;
 * `null` / `[]` = any, players left out keeps its value. Only the starter may,
 * before Start; the Pick then takes nominations.
 */
export function PUT(request: Request) {
  return handle(async () => {
    const member = requireMemberOnPhone(request);
    return Response.json({ pick: setFilters(member, await readJson(request)) });
  });
}
