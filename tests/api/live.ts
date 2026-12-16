// A phone's live connection, read as a browser reads it.
import { expect, onTestFinished, vi } from "vitest";
import type { phone } from "./phone.ts";

export type Sent = { event: string; topic?: string; state?: unknown };

export async function listen(who: ReturnType<typeof phone>, ...topics: string[]) {
  const stop = new AbortController();
  onTestFinished(() => stop.abort());
  const query = topics.map((topic) => `on=${encodeURIComponent(topic)}`).join("&");
  const response = await fetch(`${who.url}/api/live?${query}`, { headers: { cookie: who.cookie() }, signal: stop.signal });
  const sent: Sent[] = [];
  let ended = false;

  async function receive() {
    let buffer = "";
    const text = new TextDecoder();
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      const blocks = (buffer += text.decode(chunk, { stream: true })).split("\n\n");
      buffer = blocks.pop()!;
      for (const block of blocks) {
        const event = /^event: (.*)$/m.exec(block)?.[1] ?? "message";
        sent.push({ event, ...JSON.parse(/^data: (.*)$/m.exec(block)![1]!) });
      }
    }
  }
  if (response.status === 200) void receive().catch(() => {}).finally(() => (ended = true));

  const states = (topic: string) => sent.filter((one) => one.topic === topic).map((one) => one.state);

  return {
    response,
    sent,
    states,
    ended: () => ended,
    /** Waits until the latest state of a topic passes, and gives it. */
    state: <T = any>(topic: string, passes: (state: T) => void = () => {}) =>
      vi.waitFor(() => {
        expect(states(topic).length).toBeGreaterThan(0);
        const latest = states(topic).at(-1) as T;
        passes(latest);
        return latest;
      }, 5000),
    stop: () => stop.abort(),
  };
}
