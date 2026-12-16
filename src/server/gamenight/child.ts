// A program the command runs alongside itself, and stops again.
import { spawn } from "node:child_process";

import type { Env } from "../data-dir.ts";

const STOP_MS = 5000;

export function run(command: string, args: string[], env: Env) {
  const child = spawn(command, args, { env: env as NodeJS.ProcessEnv, stdio: "ignore" });
  /** Settles when the program is gone: "missing" when it could not be started at all. */
  const ended = new Promise<"missing" | "ended">((resolve) => {
    child.once("error", () => resolve("missing"));
    child.once("exit", () => resolve("ended"));
  });
  return {
    ended,
    async stop() {
      const force = setTimeout(() => child.kill("SIGKILL"), STOP_MS);
      // No pid: it never started, and until Node has said so, kill() would signal our whole process group.
      if (child.pid) child.kill("SIGTERM");
      await ended;
      clearTimeout(force);
    },
  };
}
