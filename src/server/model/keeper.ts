// Keeping the model going: whether it is up, starting it again when it stops, and whether it has
// done anything since it was started (the first Question after that takes longer).
import type { openOllama } from "./index.ts";

type Parts = {
  ollama: Pick<ReturnType<typeof openOllama>, "load" | "loaded">;
  /** Brings back what loading needs, such as Ollama itself. Left out, loading is all there is. */
  relaunch?: (signal: AbortSignal) => Promise<void>;
};

export function openKeeper({ ollama, relaunch = async () => {} }: Parts) {
  let awake = false;

  return {
    /** Whether the model is there to be asked. */
    alive: () => ollama.loaded(),

    /** Starts the model again, and gives whether it is up. */
    async start(signal: AbortSignal): Promise<boolean> {
      awake = false;
      try {
        await relaunch(signal);
        await ollama.load(signal);
        return true;
      } catch (error) {
        if (!signal.aborted) console.error(error);
        return false;
      }
    },

    /** Has the model written anything since the app, or the model, started? */
    awake: () => awake,
    woke: () => void (awake = true),
  };
}
