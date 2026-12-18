// The line to the model: what goes first, who can leave it, and what is told about it.
import { describe, expect, test, vi } from "vitest";
import { openModelQueue, type Kind } from "../../src/server/queue/index.ts";

/** A job the test holds, and lets go of. */
function held(log: string[], name: string) {
  let release = () => {};
  const job = async (signal: AbortSignal) => {
    log.push(`${name} starts`);
    await new Promise<void>((resolve) => {
      release = resolve;
      signal.addEventListener("abort", () => resolve());
    });
    log.push(signal.aborted ? `${name} aborted: ${String(signal.reason)}` : `${name} ends`);
  };
  return { job, release: () => release() };
}

const quick = (log: string[], name: string) => async () => void log.push(name);

describe("the model queue", () => {
  test("serves Questions, then Sketches, then Tutorial writing, then background work, each kind in the order asked", async () => {
    const log: string[] = [];
    const queue = openModelQueue();
    const first = held(log, "first");
    queue.add(first.job, { kind: "background" });
    await vi.waitFor(() => expect(log).toEqual(["first starts"]));
    const kinds: Kind[] = ["background", "tutorial", "sketch", "question", "sketch", "question"];
    kinds.forEach((kind, i) => queue.add(quick(log, `${kind}${i}`), { kind }));
    first.release();
    await vi.waitFor(() => expect(log.slice(2)).toEqual(["question3", "question5", "sketch2", "sketch4", "tutorial1", "background0"]));
  });

  test("runs one job at a time, and a job that fails stops nothing else", async () => {
    const log: string[] = [];
    const queue = openModelQueue();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const first = held(log, "first");
    queue.add(first.job);
    queue.add(() => Promise.reject(new Error("broke")));
    queue.add(quick(log, "after"));
    await vi.waitFor(() => expect(log).toEqual(["first starts"]));
    first.release();
    await vi.waitFor(() => expect(log).toContain("after"));
    expect(error).toHaveBeenCalledWith(new Error("broke"));
  });

  test("a job waiting can be taken out of the line, and one that is running is told to end, with the reason", async () => {
    const log: string[] = [];
    const queue = openModelQueue();
    const running = held(log, "running");
    const first = queue.add(running.job);
    const second = queue.add(quick(log, "second"));
    const third = queue.add(quick(log, "third"));
    await vi.waitFor(() => expect(log).toEqual(["running starts"]));

    expect(queue.cancel(second)).toBe("waiting");
    expect(queue.cancel(second)).toBe("gone");
    expect(queue.cancel(first, "member")).toBe("running");
    await vi.waitFor(() => expect(log).toEqual(["running starts", "running aborted: member", "third"]));
    expect(queue.cancel(third)).toBe("gone");
    expect(queue.cancel(999)).toBe("gone");
  });

  test("says what goes before a job that waits: the one running first, then those ahead of it by kind and turn", async () => {
    const log: string[] = [];
    const queue = openModelQueue();
    queue.add(held(log, "running").job, { kind: "question", label: "Maya" });
    const sketch = queue.add(quick(log, "s"), { kind: "sketch", label: "Dan" });
    const noa = queue.add(quick(log, "n"), { kind: "question", label: "Noa" });
    const last = queue.add(quick(log, "l"), { kind: "question", label: "Lee" });
    expect(queue.ahead(last)).toEqual([
      { kind: "question", label: "Maya" },
      { kind: "question", label: "Noa" },
    ]);
    expect(queue.ahead(sketch).map((one) => one.label)).toEqual(["Maya", "Noa", "Lee"]);
    expect(queue.ahead(noa).map((one) => one.label)).toEqual(["Maya"]);
    expect(queue.ahead(12345)).toEqual([]);
  });

  test("tells those watching when the line changes, and whether a kind of work is in it", async () => {
    const log: string[] = [];
    const queue = openModelQueue();
    const heard = vi.fn();
    const stopWatching = queue.watch(heard);
    expect(queue.has("question")).toBe(false);
    const running = held(log, "q");
    queue.add(running.job, { kind: "question" });
    queue.add(quick(log, "b"), { kind: "background" });
    expect(queue.has("question")).toBe(true);
    expect(queue.has("background")).toBe(true);
    expect(queue.has("sketch")).toBe(false);
    expect(heard).toHaveBeenCalled();
    await vi.waitFor(() => expect(log).toEqual(["q starts"]));
    running.release();
    await vi.waitFor(() => expect(queue.has("background")).toBe(false));
    expect(queue.has("question")).toBe(false);
    stopWatching();
    heard.mockClear();
    queue.add(quick(log, "c"));
    await vi.waitFor(() => expect(log).toContain("c"));
    expect(heard).not.toHaveBeenCalled();
  });

  test("closing ends the job running, drops those waiting and starts nothing more", async () => {
    const log: string[] = [];
    const queue = openModelQueue();
    queue.add(held(log, "running").job);
    queue.add(quick(log, "waiting"));
    await vi.waitFor(() => expect(log).toEqual(["running starts"]));
    queue.close();
    await vi.waitFor(() => expect(log).toEqual(["running starts", "running aborted: closing"]));
    queue.add(quick(log, "late"));
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(log).toEqual(["running starts", "running aborted: closing"]);
    expect(queue.has("question")).toBe(false);
  });
});
