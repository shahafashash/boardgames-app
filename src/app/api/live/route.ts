import { liveStream } from "@/server/live";
import { currentPick } from "@/server/pick";

export const dynamic = "force-dynamic";

/**
 * The live-update channel: a server-sent-events stream of what changes for
 * everyone, starting with the current state. Events: `pick` → `{ pick }`.
 */
export function GET(request: Request) {
  return liveStream(request, () => ({ pick: { pick: currentPick() } }));
}
