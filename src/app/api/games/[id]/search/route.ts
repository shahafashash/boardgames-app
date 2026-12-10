import { ApiError, handle, idParam } from "@/server/http";
import { searchRules } from "@/server/search";

type Context = { params: Promise<{ id: string }> };

/**
 * Search the Rules of this Game and its Expansions in play
 * (`?q=what to look for&expansions=3,7`; none = the base alone) → `{ rules }`,
 * best first: 6–8 Rules, each with its score (0–1) and whose Rulebook it is from.
 */
export function GET(request: Request, { params }: Context) {
  return handle(async () => {
    const query = new URL(request.url).searchParams;
    const ids = (query.get("expansions") ?? "").split(",").filter((s) => s.trim() !== "").map(Number);
    if (ids.some((id) => !Number.isInteger(id) || id <= 0)) throw new ApiError(400, "Expansions are listed by id");
    const rules = await searchRules({ game: idParam((await params).id), expansions: ids }, query.get("q") ?? "");
    return Response.json({ rules });
  });
}
