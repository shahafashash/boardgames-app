import { handle } from "@/server/http";
import { liveStream } from "@/server/live";
import { currentQueue } from "@/server/model-queue";
import { currentPick } from "@/server/pick";

export const dynamic = "force-dynamic";

/**
 * The live-update channel: a server-sent-events stream of what changes for
 * everyone, starting with the current state. Events: `pick` → `{ pick }`;
 * `queue` → `{ queue: { running, waiting } }` (whose Questions the model is
 * answering and whose are waiting).
 */
export function GET(request: Request) {
  return handle(() => liveStream(request, () => ({ pick: { pick: currentPick() }, queue: { queue: currentQueue() } })));
}
