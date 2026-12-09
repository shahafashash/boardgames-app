import "server-only";
import { join } from "node:path";
import { openStorage, type Storage } from "./storage";

/**
 * What the server modules run against: storage and the clock.
 * The real app opens the SQLite file at BOARDGAMES_DB (default
 * data/boardgames.sqlite); the test harness swaps in fresh temporary storage
 * and a clock it controls.
 */
export type Runtime = {
  storage: Storage;
  now: () => Date;
};

let current: Runtime | undefined;

export function runtime(): Runtime {
  current ??= {
    storage: openStorage(process.env.BOARDGAMES_DB ?? join(process.cwd(), "data", "boardgames.sqlite")),
    now: () => new Date(),
  };
  return current;
}

export function setRuntime(next: Runtime | undefined) {
  current?.storage.close();
  current = next;
}
