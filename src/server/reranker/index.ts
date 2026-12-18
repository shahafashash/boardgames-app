// The reranker (tools/rerank.py): a long-lived process that scores passages against a Question. The
// process is the boundary: tests put their own command here.
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const tools = (path: string) => fileURLToPath(new URL(`../../../tools/${path}`, import.meta.url));

export const projectReranker = [tools(".venv/bin/python"), tools("rerank.py")];

/** Loading the model and scoring a Question's passages, with room to spare. */
const WAIT_MS = 60_000;

type Waiting = { resolve: (scores: number[]) => void; reject: (error: Error) => void };

export function openReranker(command: string[], waitMs = WAIT_MS) {
  let child: ChildProcessWithoutNullStreams | undefined;
  const waiting = new Map<number, Waiting>();
  let asked = 0;

  /** The process, started if it isn't running; one that ended is replaced at the next Question. */
  function running() {
    if (child) return child;
    const [program, ...args] = command;
    const started = spawn(program!, args, { stdio: "pipe" });
    let complaints = "";
    const gone = () => {
      if (child !== started) return;
      child = undefined;
      for (const one of waiting.values()) one.reject(new Error(`The reranker stopped. ${complaints}`));
      waiting.clear();
    };
    started.on("error", gone).on("close", gone);
    started.stdin.on("error", () => {});
    started.stderr.on("data", (chunk) => (complaints = (complaints + chunk).slice(-2000)));
    createInterface({ input: started.stdout }).on("line", (line) => {
      let said: { id?: number; scores?: number[] };
      try {
        said = JSON.parse(line) ?? {};
      } catch {
        return; // A library talking to itself.
      }
      const one = waiting.get(said.id!);
      if (!one || !Array.isArray(said.scores)) return;
      waiting.delete(said.id!);
      one.resolve(said.scores);
    });
    return (child = started);
  }

  return {
    /** Loads the model ahead of the first Question. */
    warm: () => void running(),

    /** A score from 0 to 1 for each passage, in the order given. */
    async score(query: string, docs: string[]) {
      const id = ++asked;
      const to = running();
      let timer: NodeJS.Timeout | undefined;
      try {
        return await new Promise<number[]>((resolve, reject) => {
          waiting.set(id, { resolve, reject });
          timer = setTimeout(() => {
            reject(new Error("The reranker didn't answer."));
            to.kill("SIGKILL"); // Stuck: the next Question gets a new one.
          }, waitMs);
          to.stdin.write(`${JSON.stringify({ id, query, docs })}\n`);
        });
      } finally {
        clearTimeout(timer);
        waiting.delete(id);
      }
    },

    close() {
      child?.kill("SIGKILL");
    },
  };
}
