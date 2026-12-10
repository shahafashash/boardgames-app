import "server-only";
import type { Runtime } from "./runtime";

/** Run `work` as one storage transaction: everything it stores is kept, or, if it throws, nothing. */
export function inTransaction<T>(rt: Runtime, work: () => T): T {
  rt.storage.exec("BEGIN");
  try {
    const result = work();
    rt.storage.exec("COMMIT");
    return result;
  } catch (error) {
    rt.storage.exec("ROLLBACK");
    throw error;
  }
}
