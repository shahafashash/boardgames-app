// The way to the model: one piece of work at a time, in the order asked. Priorities, pausing the
// reading of Rulebooks and stopping one answer are #107's to add here.

export type Job = (signal: AbortSignal) => Promise<void>;

export function openModelQueue() {
  const stop = new AbortController();
  let last: Promise<void> = Promise.resolve();

  return {
    /** Runs `job` once everything asked before it has ended. A job's failure stops nothing else. */
    add(job: Job) {
      last = last.then(() => (stop.signal.aborted ? undefined : job(stop.signal))).catch((error: unknown) => console.error(error));
    },

    /** Ends the work going on, and starts no more. */
    close: () => stop.abort(),
  };
}
