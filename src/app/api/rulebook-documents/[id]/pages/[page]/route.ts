import { handle, idParam } from "@/server/http";
import { pageImage } from "@/server/rulebooks";

type Context = { params: Promise<{ id: string; page: string }> };

/** The image of one page of a Rulebook document, as Docling rendered it (PNG). */
export function GET(_request: Request, { params }: Context) {
  return handle(async () => {
    const { id, page } = await params;
    const png = pageImage(idParam(id), idParam(page));
    return new Response(new Uint8Array(png), {
      headers: { "content-type": "image/png", "cache-control": "private, max-age=3600" },
    });
  });
}
