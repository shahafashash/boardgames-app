// The process that turns a PDF into Docling's JSON (tools/convert.py). The process is the boundary:
// tests put their own command here. It prints a JSON object a line, writes the JSON to a file
// and keeps an image of each page, <page>.webp, in a folder. It names the pages with nothing on them.
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import type { ReadingProblem } from "../../shared/rules.ts";

const tools = (path: string) => fileURLToPath(new URL(`../../../tools/${path}`, import.meta.url));

export const projectDocling = [tools(".venv/bin/python"), tools("convert.py")];

export function convert(command: string[], pdf: string, out: string, pageImages: string, onPages: (pages: number) => void) {
  const [program, ...args] = command;
  // In a process group of its own: Ctrl+C in Terminal is for the app, which stops this itself. Reached
  // directly it would die first, and the book would be taken for a damaged one.
  const child = spawn(program!, [...args, pdf, out, pageImages], { stdio: ["ignore", "pipe", "pipe"], detached: true });
  let problem: ReadingProblem = "damaged";
  let complaints = "";
  let blank: number[] = [];
  createInterface({ input: child.stdout }).on("line", (line) => {
    let said: { pages?: unknown; error?: unknown; blank?: unknown };
    try {
      said = JSON.parse(line) ?? {};
    } catch {
      return; // A library talking to itself.
    }
    if (typeof said.pages === "number") onPages(said.pages);
    if (said.error === "locked") problem = "locked";
    if (Array.isArray(said.blank)) blank = said.blank.filter((page) => typeof page === "number");
  });
  child.stderr.on("data", (chunk) => (complaints = (complaints + chunk).slice(-2000)));
  const done = new Promise<{ blank: number[] } | { problem: ReadingProblem }>((resolve) => {
    // Not there at all: the laptop was never set up (`npm run setup:docling`).
    child.on("error", () => resolve({ problem: "no-reader" }));
    child.on("close", (code) => {
      if (code === 0) return resolve({ blank });
      if (complaints) console.error(complaints);
      resolve({ problem });
    });
  });
  return {
    done,
    stop: () => void (child.pid && child.kill("SIGKILL")),
    /** Holds the reader (and anything it started) where it is, or lets it go on. A stopped one can still be killed. */
    pause(on: boolean) {
      try {
        if (child.pid && child.exitCode === null) process.kill(-child.pid, on ? "SIGSTOP" : "SIGCONT");
      } catch {
        // It has just ended.
      }
    },
  };
}
