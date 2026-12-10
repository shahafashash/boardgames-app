import { handle, idParam } from "@/server/http";
import { gameThreads } from "@/server/threads";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/**
 * A Game's Threads, the one with the latest Question first: `{ threads }`.
 * Each lists its Questions oldest first (the opening Question is the
 * headline). New and changed Threads arrive live as `thread` → `{ thread }`.
 */
export function GET(_request: Request, { params }: Context) {
  return handle(async () => Response.json({ threads: gameThreads(idParam((await params).id)) }));
}
