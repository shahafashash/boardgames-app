import "server-only";
import { join } from "node:path";
import { createLive, type Live } from "./live";
import { openStorage, type Storage } from "./storage";

/**
 * What the server modules run against: storage, the clock, randomness and
 * the live-update channel to phones. The real app opens the SQLite file at
 * BOARDGAMES_DB (default data/boardgames.sqlite); the test harness swaps in
 * fresh temporary storage, a clock it controls (which also runs what is
 * scheduled with `at`) and scripted randomness.
 */
export type Runtime = {
  storage: Storage;
  now: () => Date;
  /** A number in [0, 1), like Math.random. */
  random: () => number;
  /** Run `task` once the clock reaches `when` (e.g. a Vote's timer). Lost on restart: re-check on read. */
  at: (when: Date, task: () => void) => void;
  live: Live;
};

// Kept on globalThis: Next bundles each route separately, and they must all
// share one runtime, or a push from one route would miss phones listening
// through another.
const slot = globalThis as typeof globalThis & { __gameNightRuntime?: Runtime };

export function runtime(): Runtime {
  slot.__gameNightRuntime ??= {
    storage: openStorage(process.env.BOARDGAMES_DB ?? join(process.cwd(), "data", "boardgames.sqlite")),
    now: () => new Date(),
    random: Math.random,
    at: (when, task) => setTimeout(task, Math.max(0, when.getTime() - Date.now())).unref(),
    live: createLive(),
  };
  return slot.__gameNightRuntime;
}

export function setRuntime(next: Runtime | undefined) {
  slot.__gameNightRuntime?.live.close();
  slot.__gameNightRuntime?.storage.close();
  slot.__gameNightRuntime = next;
}
