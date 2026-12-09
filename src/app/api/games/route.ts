import { handle, readJson } from "@/server/http";
import { addGame, listGames, suggestGames } from "@/server/library";
import { requireMemberOnPhone } from "@/server/phone";

/**
 * The Library: every Game. With `?name=…`, only the Games matching what a
 * Member is typing, as suggestions so nobody adds a Game twice.
 */
export function GET(request: Request) {
  return handle(() => {
    const typed = new URL(request.url).searchParams.get("name");
    return Response.json({ games: typed === null ? listGames() : suggestGames(typed) });
  });
}

/**
 * Add a Game: `{ name, minPlayers, maxPlayers }`, optionally `bestPlayers`,
 * `playTime` (minutes), `complexity` (1–5) and `modes`. Any Member may.
 * A name already in the Library is refused (409) with the existing `game`.
 */
export function POST(request: Request) {
  return handle(async () => {
    requireMemberOnPhone(request);
    return Response.json({ game: addGame(await readJson(request)) }, { status: 201 });
  });
}
