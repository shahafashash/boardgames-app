import "server-only";
import { join } from "node:path";
import { createLive, type Live } from "./live";
import type { SearchSettings } from "./search/settings";
import { openStorage, type Storage } from "./storage";

/**
 * What the server modules run against: storage, the clock, randomness, the
 * live-update channel to phones, a folder for files (Rulebook PDFs and page
 * images), the Docling command and the local models rule search reaches. The
 * real app opens the SQLite file at BOARDGAMES_DB (default
 * data/boardgames.sqlite), keeps files in BOARDGAMES_FILES (default
 * data/files), runs Docling and the reranker from the project's Python
 * environment (scripts/setup-python.sh) and reaches Ollama at OLLAMA_URL; the
 * test harness swaps in fresh temporary storage, a clock it controls (which
 * also runs what is scheduled with `at`), scripted randomness, a fake Docling
 * and stand-in models.
 */
export type Runtime = {
  storage: Storage;
  now: () => Date;
  /** Milliseconds on a monotonic clock, for how long work took (see `stopwatch`). */
  elapsed: () => number;
  /** A number in [0, 1), like Math.random. */
  random: () => number;
  /** Run `task` once the clock reaches `when` (e.g. a Vote's timer). Lost on restart: re-check on read. */
  at: (when: Date, task: () => void) => void;
  live: Live;
  files: string;
  /** Run as `[...docling, outDir, pdf, outDir, pdf, ...]` (one run per import); python/docling_extract.py documents the contract. */
  docling: string[];
  /** Ollama's base URL, for embeddings (and, later, answers). */
  ollama: string;
  /**
   * The reranker sidecar (python/reranker.py documents the contract): reached at
   * a URL, or started by the app on first use with `[...command, "--port", "0"]`.
   */
  reranker: { url: string } | { command: string[] };
  /** Rule search's numbers where they differ from DEFAULT_SEARCH (the real app keeps the defaults). */
  search?: Partial<SearchSettings>;
};

// Kept on globalThis: Next bundles each route separately, and they must all
// share one runtime, or a push from one route would miss phones listening
// through another.
const slot = globalThis as typeof globalThis & { __gameNightRuntime?: Runtime };

export function runtime(): Runtime {
  slot.__gameNightRuntime ??= {
    storage: openStorage(process.env.BOARDGAMES_DB ?? join(process.cwd(), "data", "boardgames.sqlite")),
    now: () => new Date(),
    elapsed: () => performance.now(),
    random: Math.random,
    at: (when, task) => setTimeout(task, Math.max(0, when.getTime() - Date.now())).unref(),
    live: createLive(),
    files: process.env.BOARDGAMES_FILES ?? join(process.cwd(), "data", "files"),
    docling: [pythonCommand(), join(process.cwd(), "python", "docling_extract.py")],
    ollama: process.env.OLLAMA_URL ?? "http://localhost:11434",
    reranker: process.env.RERANKER_URL
      ? { url: process.env.RERANKER_URL }
      : { command: [pythonCommand(), join(process.cwd(), "python", "reranker.py")] },
  };
  return slot.__gameNightRuntime;
}

function pythonCommand() {
  return join(process.cwd(), "python", ".venv", "bin", "python");
}

/** Starts timing on the runtime's monotonic clock: each call gives the whole milliseconds since. */
export function stopwatch(rt: Runtime): () => number {
  const start = rt.elapsed();
  return () => Math.round(rt.elapsed() - start);
}

/** Whether `rt` is still the server's runtime (work outliving a stop or a test should end quietly). */
export function isRunning(rt: Runtime): boolean {
  return slot.__gameNightRuntime === rt;
}

const closing = new WeakMap<Runtime, (() => void)[]>();

/** Run `done` when this runtime is replaced or closed (e.g. stop a process it started). */
export function whenClosed(rt: Runtime, done: () => void) {
  closing.set(rt, [...(closing.get(rt) ?? []), done]);
}

export function setRuntime(next: Runtime | undefined) {
  const previous = slot.__gameNightRuntime;
  if (previous) {
    for (const done of closing.get(previous) ?? []) done();
    previous.live.close();
    previous.storage.close();
  }
  slot.__gameNightRuntime = next;
}
