import "server-only";
import { runtime } from "./runtime";

// The live-update channel: the server pushes to every phone that has the app
// open, over one server-sent-events stream per phone (GET /api/live). A push
// is a named event with JSON data, e.g. `pick` with the whole Pick; phones
// replace what they show with it. Any server module can push with
// `publish()`; the stream route sends each newcomer the current state first.

type Subscriber = { send: (event: string, data: unknown) => void; end: () => void };

/** The fan-out behind the channel; one per running server (in `runtime().live`). */
export type Live = {
  publish(event: string, data: unknown): void;
  subscribe(subscriber: Subscriber): () => void;
  /** End every open stream, e.g. when the server stops. */
  close(): void;
};

export function createLive(): Live {
  const subscribers = new Set<Subscriber>();
  return {
    publish(event, data) {
      for (const s of subscribers) s.send(event, data);
    },
    subscribe(subscriber) {
      subscribers.add(subscriber);
      return () => subscribers.delete(subscriber);
    },
    close() {
      for (const s of [...subscribers]) s.end();
      subscribers.clear();
    },
  };
}

/** Push an event to every phone listening. */
export function publish(event: string, data: unknown): void {
  runtime().live.publish(event, data);
}

/** How often an idle stream gets a comment line, so phones and Wi-Fi keep it open. */
const PING_MS = 20_000;

/**
 * The server-sent-events response for one phone: first the `current` state
 * (event name → data, computed after subscribing so nothing is missed), then
 * every push until the phone hangs up.
 */
export function liveStream(request: Request, current: () => Record<string, unknown>): Response {
  const encoder = new TextEncoder();
  let stop = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const write = (text: string) => controller.enqueue(encoder.encode(text));
      const send = (event: string, data: unknown) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      const ping = setInterval(() => write(": ping\n\n"), PING_MS);
      const unsubscribe = runtime().live.subscribe({
        send,
        end: () => {
          stop();
          controller.close();
        },
      });
      stop = () => {
        clearInterval(ping);
        unsubscribe();
      };
      request.signal.addEventListener("abort", () => stop());
      write(": open\n\n");
      for (const [event, data] of Object.entries(current())) send(event, data);
    },
    cancel() {
      stop();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      // no-transform: `next start` would otherwise gzip and buffer the stream.
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
