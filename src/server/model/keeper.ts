// Keeping the model going: whether it is up, starting it again when it stops, and whether it has
// done anything since it was started (the first Question after that takes longer).
import type { openOllama } from "./index.ts";

type Parts = {
  ollama: Pick<ReturnType<typeof openOllama>, "load" | "loaded">;
  /** Brings back what loading needs, such as Ollama itself. Left out, loading is all there is. */
  relaunch?: (signal: AbortSignal) => Promise<void>;
  /** Something a page may be showing is different. */
  changed?: () => void;
};

export function openKeeper({ ollama, relaunch = async () => {}, changed = () => {} }: Parts) {
  let failed = false;
  let awake = false;
  let starting: Promise<boolean> | undefined;

  function set(next: boolean) {
    if (failed === next) return;
    failed = next;
    changed();
  }

  return {
    /** Whether the model is there to be asked. */
    alive: (signal?: AbortSignal) => ollama.loaded(signal),

    /** Starts the model again. Many askers at once share one start. Gives whether it is up. */
    start(signal: AbortSignal): Promise<boolean> {
      awake = false;
      return (starting ??= (async () => {
        try {
          await relaunch(signal);
          await ollama.load(signal);
          set(false);
          return true;
        } catch (error) {
          // Ended by the app closing: nothing is known about the model.
          if (!signal.aborted) {
            console.error(error);
            set(true);
          }
          return false;
        } finally {
          starting = undefined;
        }
      })());
    },

    /** True after a start that did not work, until one does. */
    down: () => failed,

    /** Has the model written anything since the app, or the model, started? */
    awake: () => awake,
    woke: () => void (awake = true),
  };
}
