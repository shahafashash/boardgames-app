// The way to the model: one piece of work at a time. Questions go first, then Sketches, then Tutorial
// writing, then the work nobody waits on; within a kind, in the order asked. This is the only guard
// against two calls at once when Ollama is one the app didn't start (its own settings apply then).

/** In the order they are served. */
export const KINDS = ["question", "sketch", "tutorial", "background"] as const;
export type Kind = (typeof KINDS)[number];

/** Why a job was told to end: a Member stopped it, or the app is closing. */
export type Why = "member" | "closing";

export type Job = (signal: AbortSignal) => Promise<void>;
export type Who = { kind: Kind; label?: string };

type Entry = Who & { id: number; job: Job; control: AbortController };

export function openModelQueue() {
  const closing = new AbortController();
  const waiting: Entry[] = [];
  const listeners = new Set<() => void>();
  let running: Entry | undefined;
  let last = 0;

  const tell = () => listeners.forEach((heard) => heard());

  function next() {
    if (running || closing.signal.aborted) return;
    const entry = [...waiting].sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || a.id - b.id)[0];
    if (!entry) return;
    waiting.splice(waiting.indexOf(entry), 1);
    running = entry;
    tell();
    // A job's failure stops nothing else.
    void entry.job(entry.control.signal).catch((error: unknown) => console.error(error)).finally(() => {
      running = undefined;
      tell();
      next();
    });
  }

  return {
    /** Runs `job` once everything that goes before it has ended. Gives the job's number. */
    add(job: Job, { kind, label }: Who = { kind: "question" }): number {
      const entry: Entry = { id: ++last, kind, label, job, control: new AbortController() };
      if (closing.signal.aborted) return entry.id;
      waiting.push(entry);
      tell();
      queueMicrotask(next);
      return entry.id;
    },

    /**
     * Takes a job that is waiting out of the line, or tells the one running to end. Says which it was;
     * a job that has ended is "gone".
     */
    cancel(id: number, why: Why = "member"): "waiting" | "running" | "gone" {
      const at = waiting.findIndex((entry) => entry.id === id);
      if (at >= 0) {
        waiting.splice(at, 1);
        tell();
        return "waiting";
      }
      if (running?.id !== id) return "gone";
      running.control.abort(why);
      return "running";
    },

    /** What goes before a job that is waiting: the one running, then those waiting ahead of it. */
    ahead(id: number): Who[] {
      const order = [...waiting].sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || a.id - b.id);
      const at = order.findIndex((entry) => entry.id === id);
      if (at < 0) return [];
      return [...(running ? [running] : []), ...order.slice(0, at)].map(({ kind, label }) => ({ kind, label }));
    },

    /** Whether something of this kind is running or waiting. */
    has: (kind: Kind) => running?.kind === kind || waiting.some((entry) => entry.kind === kind),

    /** Told whenever the line changes. Gives the way to stop being told. */
    watch(heard: () => void) {
      listeners.add(heard);
      return () => void listeners.delete(heard);
    },

    /** Ends the work going on, and starts no more. */
    close() {
      closing.abort("closing" satisfies Why);
      running?.control.abort("closing" satisfies Why);
      waiting.length = 0;
      listeners.clear();
    },
  };
}
