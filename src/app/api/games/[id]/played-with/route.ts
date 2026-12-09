import { ApiError, handle, idParam } from "@/server/http";
import { playedWith } from "@/server/library";

type Context = { params: Promise<{ id: string }> };

/**
 * How this Game plays with some of its Expansions in play
 * (`?expansions=3,7`; none = the base alone), combined by the fixed rules.
 */
export function GET(request: Request, { params }: Context) {
  return handle(async () => {
    const listed = new URL(request.url).searchParams.get("expansions") ?? "";
    const ids = listed.split(",").filter((s) => s.trim() !== "").map(Number);
    if (ids.some((id) => !Number.isInteger(id) || id <= 0)) throw new ApiError(400, "Expansions are listed by id");
    return Response.json(playedWith(idParam((await params).id), ids));
  });
}
