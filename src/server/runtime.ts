import "server-only";
import { join } from "node:path";
import { openStorage, type Storage } from "./storage";

/**
 * What the server modules run against: storage, the clock, a folder for files
 * (Rulebook PDFs and page images) and the Docling command.
 * The real app opens the SQLite file at BOARDGAMES_DB (default
 * data/boardgames.sqlite), keeps files in BOARDGAMES_FILES (default data/files)
 * and runs Docling from the project's Python environment (scripts/setup-python.sh).
 * The test harness swaps in fresh temporary storage, a clock it controls and
 * a fake Docling.
 */
export type Runtime = {
  storage: Storage;
  now: () => Date;
  files: string;
  /** Run as `[...docling, outDir, pdf]`; python/docling_extract.py documents the contract. */
  docling: string[];
};

let current: Runtime | undefined;

export function runtime(): Runtime {
  current ??= {
    storage: openStorage(process.env.BOARDGAMES_DB ?? join(process.cwd(), "data", "boardgames.sqlite")),
    now: () => new Date(),
    files: process.env.BOARDGAMES_FILES ?? join(process.cwd(), "data", "files"),
    docling: [join(process.cwd(), "python", ".venv", "bin", "python"), join(process.cwd(), "python", "docling_extract.py")],
  };
  return current;
}

export function setRuntime(next: Runtime | undefined) {
  current?.storage.close();
  current = next;
}
