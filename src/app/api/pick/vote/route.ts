import { handle, readJson } from "@/server/http";
import { requireMemberOnPhone } from "@/server/phone";
import { myRanking, rank } from "@/server/pick";

export const dynamic = "force-dynamic";

/** This phone's Member's own ranking in the Vote: `{ ranking: [{ id, name }] | null }`. Nobody else sees it before the Vote closes. */
export function GET(request: Request) {
  return handle(() => Response.json({ ranking: myRanking(requireMemberOnPhone(request)) }));
}

/**
 * Vote: `{ games: [gameId, gameId, gameId] }`, first choice first (3/2/1
 * points; all the candidates if there are fewer than 3). Voting again before
 * the Vote closes replaces the ranking. Every phone sees who has voted.
 */
export function PUT(request: Request) {
  return handle(async () => {
    const member = requireMemberOnPhone(request);
    const games = (await readJson(request)).games;
    const pick = rank(member, games);
    return Response.json({ pick, ranking: myRanking(member) });
  });
}
