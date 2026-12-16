// Rulebook reading: a Game's documents, read one at a time into Rules.
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import type { Book, ReadingProblem, RulebookDocument, RuleWithBook } from "../../shared/rules.ts";
import type { Migration } from "../db.ts";
import { convert } from "./converter.ts";
import { cut } from "./cut.ts";
import { lines } from "./docling.ts";
import { printed, reach } from "./pages.ts";

export const rulebooksMigrations: Migration[] = [
  {
    id: "rulebooks-1",
    sql: `
      CREATE TABLE documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT, game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
        name TEXT NOT NULL, file_name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'rulebook',
        state TEXT NOT NULL DEFAULT 'waiting', problem TEXT, pages INTEGER, started_at INTEGER, seconds REAL,
        outline TEXT NOT NULL DEFAULT '[]', added_by TEXT NOT NULL
      );
      CREATE INDEX documents_game ON documents(game_id);
      CREATE TABLE rules (
        id INTEGER PRIMARY KEY AUTOINCREMENT, document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
        position INTEGER NOT NULL, number TEXT, title TEXT NOT NULL, path TEXT NOT NULL,
        page INTEGER NOT NULL, pages TEXT NOT NULL, text TEXT NOT NULL, subs TEXT NOT NULL, areas TEXT NOT NULL
      );
      CREATE INDEX rules_document ON rules(document_id, position);
    `,
  },
];

/** Measured on the Host's laptop (#15: 32 pages in 126 s), until it has read something itself. */
const SECONDS_PER_PAGE = 4;
/** Loading Docling's models, whatever the size of the book. */
const STARTING_SECONDS = 10;
/** Assumed until the PDF has been opened. */
const PAGES_GUESS = 30;
/** Never promise less than this while it is still going. */
const LEAST_SECONDS = 5;

type Row = Record<string, string | number | null>;

export function openRulebooks(db: DatabaseSync, now: () => Date, { dataDir, docling }: { dataDir: string; docling: string[] }) {
  // Made with the first upload.
  const folder = join(dataDir, "documents");
  const files = () => (existsSync(folder) ? readdirSync(folder) : []);
  // "pages" is a folder: an image of each page.
  const file = (id: number, kind: "pdf" | "json" | "pages") => join(folder, `${id}.${kind}`);

  /** The reading going on, if any. */
  let reading: { id: number; stop: () => void } | undefined;
  let closed = false;

  const ruleCount = db.prepare("SELECT COUNT(*) AS n FROM rules WHERE document_id = ?");

  function secondsPerPage() {
    const { spent, pages } = db.prepare("SELECT SUM(seconds) AS spent, SUM(pages) AS pages FROM documents WHERE seconds IS NOT NULL").get() as Row;
    return pages ? Math.max(Number(spent) - STARTING_SECONDS, 0) / Number(pages) : SECONDS_PER_PAGE;
  }

  /** How long is left of a reading, by what this laptop took before. */
  function estimate(row: Row) {
    const whole = STARTING_SECONDS + Number(row.pages ?? PAGES_GUESS) * secondsPerPage();
    const spent = (now().getTime() - Number(row.started_at)) / 1000;
    const secondsLeft = Math.max(Math.round(whole - spent), LEAST_SECONDS);
    return { secondsLeft, progress: Math.max(1 - secondsLeft / whole, 0) };
  }

  const shape = (row: Row): RulebookDocument => ({
    id: Number(row.id),
    gameId: Number(row.game_id),
    name: String(row.name),
    fileName: String(row.file_name),
    kind: row.kind as RulebookDocument["kind"],
    state: row.state as RulebookDocument["state"],
    // Cutting takes no time worth showing: while a document is being read, it is Docling at work.
    stage: row.state === "reading" ? "pages" : null,
    ...(row.state === "reading" ? estimate(row) : { secondsLeft: null, progress: null }),
    pages: row.pages as number | null,
    rules: Number((ruleCount.get(row.id!) as Row).n),
    problem: row.problem as ReadingProblem | null,
  });

  const find = (id: number) => db.prepare("SELECT * FROM documents WHERE id = ?").get(id) as Row | undefined;
  const list = (gameId: number) => (db.prepare("SELECT * FROM documents WHERE game_id = ? ORDER BY id").all(gameId) as Row[]).map(shape);
  const fail = (id: number, problem: ReadingProblem) => db.prepare("UPDATE documents SET state = 'failed', problem = ? WHERE id = ?").run(problem, id);

  /** Cuts what Docling made of a document, and saves its Rules all at once. */
  function save(id: number, seconds: number) {
    const read = lines(JSON.parse(readFileSync(file(id, "json"), "utf8")));
    const { rules: cutRules, outline, complete } = cut(read);
    const rules = reach(cutRules, read);
    if (read.length === 0) return void fail(id, "no-rules");
    // Without a whole tree of numbers the outline needs a Member's eye (#102) before any Rule opens.
    if (!complete) return void db.prepare("UPDATE documents SET state = 'check', seconds = ? WHERE id = ?").run(seconds, id);
    db.exec("BEGIN");
    const insert = db.prepare("INSERT INTO rules (document_id, position, number, title, path, page, pages, text, subs, areas) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    const ids = rules.map((r, position) =>
      Number(insert.run(id, position, r.number, r.title, JSON.stringify(r.path), r.page, JSON.stringify(r.pages), r.text, JSON.stringify(r.subs), JSON.stringify(r.areas)).lastInsertRowid),
    );
    const saved = JSON.stringify(outline, (key, value) => (key === "rule" && value !== null ? ids[value] : value));
    db.prepare("UPDATE documents SET state = 'ready', seconds = ?, outline = ? WHERE id = ?").run(seconds, saved, id);
    db.exec("COMMIT");
  }

  /** Reads the next waiting document, unless one is being read already. */
  function next() {
    if (reading || closed) return;
    const row = db.prepare("SELECT id FROM documents WHERE state = 'waiting' ORDER BY id LIMIT 1").get() as Row | undefined;
    if (!row) return;
    const id = Number(row.id);
    const started = now().getTime();
    db.prepare("UPDATE documents SET state = 'reading', started_at = ? WHERE id = ?").run(started, id);
    const running = convert(docling, file(id, "pdf"), file(id, "json"), file(id, "pages"), (pages) => {
      if (!closed) db.prepare("UPDATE documents SET pages = ? WHERE id = ?").run(pages, id);
    });
    reading = { id, stop: running.stop };
    void running.done.then((result) => {
      // Stopped with the app: it stays "reading", and is read again at the next start.
      if (closed) return;
      reading = undefined;
      try {
        if (!find(id)) sweep();
        else if ("problem" in result) fail(id, result.problem);
        else save(id, (now().getTime() - started) / 1000);
      } catch (error) {
        console.error(error);
        fail(id, "damaged");
      }
      next();
    });
  }

  /** Clears away the files of documents that are gone with their Game, and stops reading one. */
  function sweep() {
    if (reading && !find(reading.id)) reading.stop();
    for (const name of files()) {
      const id = Number(name.split(".")[0]);
      if (Number.isInteger(id) && !find(id)) rmSync(join(folder, name), { recursive: true, force: true });
    }
  }

  // A reading the last run didn't finish starts over.
  db.prepare("UPDATE documents SET state = 'waiting' WHERE state = 'reading'").run();
  for (const name of files()) if (name.startsWith("upload-")) rmSync(join(folder, name), { force: true });
  next();

  return {
    list,
    sweep,

    /** The ids of the Games with a document that was read, or still may be. */
    gamesWithOne: () => (db.prepare("SELECT DISTINCT game_id FROM documents WHERE state != 'failed' ORDER BY game_id").all() as Row[]).map((row) => Number(row.game_id)),

    /** Where an upload is written before it becomes a document. */
    uploadPath() {
      mkdirSync(folder, { recursive: true });
      return join(folder, `upload-${randomUUID()}`);
    },

    /** Takes an uploaded PDF as a Game's document and queues it. A failed one of the same name makes way. */
    add(gameId: number, fileName: string, uploaded: string, by: string): RulebookDocument {
      db.prepare("DELETE FROM documents WHERE game_id = ? AND file_name = ? AND state = 'failed'").run(gameId, fileName);
      sweep();
      const name = fileName.replace(/\.pdf$/i, "").replaceAll("_", " ").trim() || "Rulebook";
      const { lastInsertRowid } = db.prepare("INSERT INTO documents (game_id, name, file_name, added_by) VALUES (?, ?, ?, ?)").run(gameId, name, fileName, by);
      const id = Number(lastInsertRowid);
      renameSync(uploaded, file(id, "pdf"));
      next();
      return shape(find(id)!);
    },

    /** The Game's readable documents, each with its outline. */
    books: (gameId: number): Book[] =>
      (db.prepare("SELECT * FROM documents WHERE game_id = ? AND state = 'ready' ORDER BY id").all(gameId) as Row[]).map((row) => {
        const { id, name, kind, pages, rules } = shape(row);
        return { id, name, kind, pages: pages!, rules, outline: JSON.parse(String(row.outline)) };
      }),

    rule(id: number): RuleWithBook | null {
      const row = db.prepare("SELECT rules.*, documents.name AS book, documents.game_id FROM rules JOIN documents ON documents.id = document_id WHERE rules.id = ?").get(id) as Row | undefined;
      if (!row) return null;
      const json = (column: string) => JSON.parse(String(row[column]));
      const book = (db.prepare("SELECT id, number, title, areas FROM rules WHERE document_id = ? ORDER BY position").all(row.document_id!) as Row[]).map(
        (other) => ({ id: Number(other.id), number: other.number as string | null, title: String(other.title), areas: JSON.parse(String(other.areas)) }),
      );
      const at = book.findIndex((other) => other.id === id);
      const step = (other: (typeof book)[number] | undefined) => (other ? { id: other.id, number: other.number, title: other.title } : null);
      return {
        prev: step(book[at - 1]),
        next: step(book[at + 1]),
        sheets: printed(book, json("pages")),
        rule: {
          id,
          documentId: Number(row.document_id),
          number: row.number as string | null,
          title: String(row.title),
          path: json("path"),
          page: Number(row.page),
          pages: json("pages"),
          text: String(row.text),
          subs: json("subs"),
          areas: json("areas"),
        },
        book: { id: Number(row.document_id), name: String(row.book) },
        gameId: Number(row.game_id),
      };
    },

    /** Where the image of a page is, if there is one. */
    pageImage(documentId: number, page: number) {
      // Numbers can't leave the folder, and a removed document's images are swept with it.
      const path = join(file(documentId, "pages"), `${page}.webp`);
      return existsSync(path) ? path : null;
    },

    /** Stops reading, for the app to close. */
    close() {
      closed = true;
      reading?.stop();
    },
  };
}
