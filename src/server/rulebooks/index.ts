// Rulebook reading: a Game's documents, read one at a time into Rules.
import { randomUUID } from "node:crypto";
import { existsSync, linkSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { DOCUMENT_KINDS, type Book, type DocumentKind, type OutlineCheck, type ReadingProblem, type Rule, type RuleChange, type RulebookDocument, type RuleWithBook } from "../../shared/rules.ts";
import type { Migration } from "../db.ts";
import { convert } from "./converter.ts";
import { cutBook, type CutNode, type CutRule } from "./cut.ts";
import { lines, type Line } from "./docling.ts";
import { cutErrata } from "./errata.ts";
import { linkRules, type LinkBook, type LinkRule } from "./links.ts";
import { browsable, relevel, rows } from "./outline.ts";
import { printed, reach } from "./pages.ts";
import { same, stands } from "./versions.ts";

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
  {
    id: "rulebooks-2",
    sql: `
      ALTER TABLE documents ADD COLUMN unread TEXT NOT NULL DEFAULT '[]';
      ALTER TABLE documents ADD COLUMN replaces INTEGER;
      CREATE TABLE rule_changes (
        id INTEGER PRIMARY KEY AUTOINCREMENT, game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
        rule_id INTEGER NOT NULL, number TEXT, title TEXT NOT NULL, document TEXT NOT NULL, change TEXT NOT NULL, at TEXT NOT NULL
      );
      CREATE INDEX rule_changes_game ON rule_changes(game_id);
    `,
  },
  // A document may be an Expansion's; without it, it is the Game's own again.
  { id: "rulebooks-expansion", sql: "ALTER TABLE documents ADD COLUMN expansion_id INTEGER REFERENCES expansions(id) ON DELETE SET NULL" },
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

/** The Game's own documents and those of the Expansions named; bound twice to the list, or to null for every one. */
const IN_PLAY = "(? IS NULL OR expansion_id IS NULL OR expansion_id IN (SELECT value FROM json_each(?)))";
const bound = (inPlay: number[] | undefined) => {
  const list = inPlay ? JSON.stringify(inPlay) : null;
  return [list, list];
};

/** What is kept of a PDF: itself, Docling's JSON and a folder with an image of each page. */
type Kind = "pdf" | "json" | "pages";

/**
 * A PDF sent before its Game was in the Library: read while its Member types the Game in. It is kept
 * only while the app runs.
 */
type Draft = {
  token: string;
  fileName: string;
  by: string;
  pages: number | null;
  startedAt: number;
  /** Set once the reading ends: how long it took and what came of it. */
  result?: { seconds: number } & Awaited<ReturnType<typeof convert>["done"]>;
  /** Set once its Game is added. */
  documentId?: number;
};

/** A reading going on: a document's, or a draft's until it has a document. */
type Job = { id?: number; draft?: Draft; stop: () => void; pause: (on: boolean) => void };

const named = (fileName: string) => fileName.replace(/\.pdf$/i, "").replaceAll("_", " ").trim() || "Rulebook";

/**
 * `ready` is told whenever a document's Rules are saved. `yieldTo`: while it says true, no reading goes on,
 * so that a Question is answered with the laptop's memory to itself; `watch` is told when that may have changed.
 */
type Options = {
  dataDir: string;
  docling: string[];
  /** Whether this is an Expansion of the Game; the library knows. */
  hasExpansion: (gameId: number, id: number) => boolean;
  ready?: () => void; yieldTo?: { busy: () => boolean; watch: (heard: () => void) => void };
};

/** What may be said of a new document. Left out, a newer copy takes it from the old one. */
type Added = { kind?: DocumentKind; replaces?: number; expansionId?: number | null };

export function openRulebooks(db: DatabaseSync, now: () => Date, { dataDir, docling, hasExpansion, ready, yieldTo }: Options) {
  // Made with the first upload.
  const folder = join(dataDir, "documents");
  const files = () => (existsSync(folder) ? readdirSync(folder) : []);
  const file = (id: number, kind: Kind) => join(folder, `${id}.${kind}`);

  const drafts = new Map<string, Draft>();
  const draftFile = (token: string, kind: Kind) => join(folder, `draft-${token}.${kind}`);
  const dropDraft = (token: string) => {
    drafts.delete(token);
    for (const kind of ["pdf", "json", "pages"] as const) rmSync(draftFile(token, kind), { recursive: true, force: true });
  };

  /** The reading going on, if any: a document's, or a draft's until it has a document. */
  let reading: Job | undefined;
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
    expansionId: row.expansion_id as number | null,
    state: row.state as RulebookDocument["state"],
    // Cutting takes no time worth showing: while a document is being read, it is Docling at work.
    stage: row.state === "reading" ? "pages" : null,
    ...(row.state === "reading" ? estimate(row) : { secondsLeft: null, progress: null }),
    pages: row.pages as number | null,
    rules: Number((ruleCount.get(row.id!) as Row).n),
    problem: row.problem as ReadingProblem | null,
    unread: JSON.parse(String(row.unread)),
    replaces: row.replaces as number | null,
  });

  const find = (id: number) => db.prepare("SELECT * FROM documents WHERE id = ?").get(id) as Row | undefined;
  const list = (gameId: number) => (db.prepare("SELECT * FROM documents WHERE game_id = ? ORDER BY id").all(gameId) as Row[]).map(shape);
  const fail = (id: number, problem: ReadingProblem) => db.prepare("UPDATE documents SET state = 'failed', problem = ? WHERE id = ?").run(problem, id);

  const read = (id: number) => lines(JSON.parse(readFileSync(file(id, "json"), "utf8")));

  /** What Docling made of a document, cut into Rules, each marked down to the next on its page. */
  function recut(id: number, from: Line[] = read(id)) {
    const book = find(id)!.kind === "errata" ? cutErrata(from) : cutBook(from);
    return { ...book, rules: reach(book.rules, from) };
  }

  const ruleRows = (documentId: number) =>
    (db.prepare("SELECT * FROM rules WHERE document_id = ? ORDER BY position").all(documentId) as Row[]).map((row) => ({
      id: Number(row.id),
      number: row.number as string | null,
      title: String(row.title),
      path: JSON.parse(String(row.path)),
      page: Number(row.page),
      text: String(row.text),
      subs: JSON.parse(String(row.subs)),
    })) satisfies LinkRule[];

  /** A Game's readable documents and their Rules, for the links among them. */
  const linkBooks = (gameId: number, inPlay?: number[]): (LinkBook & { id: number })[] =>
    (db.prepare(`SELECT id, name, kind FROM documents WHERE game_id = ? AND state = 'ready' AND ${IN_PLAY} ORDER BY id`).all(gameId, ...bound(inPlay)) as Row[]).map((row) => ({
      id: Number(row.id),
      name: String(row.name),
      kind: row.kind as DocumentKind,
      rules: ruleRows(Number(row.id)),
    }));

  /** Every Rule of a Game as it stands, by id. */
  function standing(gameId: number) {
    const books = linkBooks(gameId);
    const links = linkRules(books);
    return new Map(books.flatMap((book) => book.rules.map((rule) => [rule.id, { rule, document: book.name, says: stands(rule, links.get(rule.id)!) }])));
  }

  /** Changes a Game's documents all at once, and records which Rules now read differently or are gone. */
  function changing(gameId: number, change: () => void) {
    db.exec("BEGIN");
    const before = standing(gameId);
    change();
    const after = standing(gameId);
    const record = db.prepare("INSERT INTO rule_changes (game_id, rule_id, number, title, document, change, at) VALUES (?, ?, ?, ?, ?, ?, ?)");
    for (const [id, { rule, document, says }] of before) {
      const now_ = after.get(id);
      if (now_?.says !== says) record.run(gameId, id, rule.number, rule.title, document, now_ ? "changed" : "gone", now().toISOString());
    }
    db.exec("COMMIT");
    ready?.();
  }

  /**
   * Saves a document's Rules all at once, and opens them. Where it takes another's place, or is cut
   * again, a Rule that is still there keeps its id.
   */
  function publish(id: number, { rules, outline }: { rules: CutRule[]; outline: CutNode[] }) {
    const { game_id: gameId, replaces } = find(id)!;
    changing(Number(gameId), () => {
      const from = Number(replaces ?? id);
      const kept = same(ruleRows(from), rules);
      db.prepare("DELETE FROM rules WHERE document_id = ?").run(from);
      if (replaces !== null) db.prepare("DELETE FROM documents WHERE id = ?").run(from);
      const insert = db.prepare("INSERT INTO rules (id, document_id, position, number, title, path, page, pages, text, subs, areas) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
      const ids = rules.map((r, position) =>
        Number(insert.run(kept[position]!, id, position, r.number, r.title, JSON.stringify(r.path), r.page, JSON.stringify(r.pages), r.text, JSON.stringify(r.subs), JSON.stringify(r.areas)).lastInsertRowid),
      );
      const saved = JSON.stringify(outline, (key, value) => (key === "rule" && value !== null ? ids[value] : value));
      db.prepare("UPDATE documents SET state = 'ready', replaces = NULL, outline = ? WHERE id = ?").run(saved, id);
    });
    if (replaces !== null) sweep();
  }

  /** Cuts what Docling made of a document. */
  function save(id: number, seconds: number, blank: number[]) {
    const from = read(id);
    const worded = new Set([...from.map((line) => line.area?.page), ...blank]);
    const unread = Array.from({ length: Number(find(id)!.pages ?? 0) }, (_, i) => i + 1).filter((page) => !worded.has(page));
    const book = recut(id, from);
    if (book.rules.length === 0) return void fail(id, "no-rules");
    db.prepare("UPDATE documents SET seconds = ?, unread = ? WHERE id = ?").run(seconds, JSON.stringify(unread), id);
    if (book.complete) return publish(id, book);
    // Without a whole tree of numbers the outline needs a Member's eye before any Rule opens.
    db.prepare("UPDATE documents SET state = 'check' WHERE id = ?").run(id);
  }

  /** What came of a document's reading. */
  function finish(id: number, result: NonNullable<Draft["result"]>) {
    try {
      if (!find(id)) sweep();
      else if ("problem" in result) fail(id, result.problem);
      else save(id, result.seconds, result.blank);
    } catch (error) {
      console.error(error);
      fail(id, "damaged");
    }
    // Also when it failed: what was waiting for every document to be done with may go on.
    ready?.();
  }

  /** Gives a draft's finished reading to the document it became. */
  function handOver(draft: Draft, id: number) {
    for (const kind of ["json", "pages"] as const) if (existsSync(draftFile(draft.token, kind))) renameSync(draftFile(draft.token, kind), file(id, kind));
    dropDraft(draft.token);
    finish(id, draft.result!);
  }

  /** Runs the converter over the files `at` names, telling `ended` what came of it, then moves on. */
  function run(at: (kind: Kind) => string, started: number, onPages: (pages: number) => void, ended: (result: NonNullable<Draft["result"]>) => void) {
    const running = convert(docling, at("pdf"), at("json"), at("pages"), (pages) => {
      if (!closed) onPages(pages);
    });
    void running.done.then((result) => {
      // Stopped with the app: it stays "reading", and is read again at the next start.
      if (closed) return;
      reading = undefined;
      ended({ ...result, seconds: (now().getTime() - started) / 1000 });
      next();
    });
    return { stop: running.stop, pause: running.pause };
  }

  /** Reads what waits, unless something is being read already. A Member is waiting on a draft. */
  function next() {
    if (reading || closed || yieldTo?.busy()) return;
    const started = now().getTime();
    const draft = [...drafts.values()].find((one) => !one.result);
    if (draft) {
      draft.startedAt = started;
      const job: Job = { draft, stop: () => {}, pause: () => {} };
      reading = job;
      Object.assign(job, run(
        (kind) => draftFile(draft.token, kind),
        started,
        (pages) => {
          draft.pages = pages;
          if (job.id) db.prepare("UPDATE documents SET pages = ? WHERE id = ?").run(pages, job.id);
        },
        (result) => {
          draft.result = result;
          if (draft.documentId) handOver(draft, draft.documentId);
          // Given up while it was read: the converter may have written after its files were cleared.
          else if (!drafts.has(draft.token)) dropDraft(draft.token);
        },
      ));
      return;
    }
    const row = db.prepare("SELECT id FROM documents WHERE state = 'waiting' ORDER BY id LIMIT 1").get() as Row | undefined;
    if (!row) return;
    const id = Number(row.id);
    db.prepare("UPDATE documents SET state = 'reading', started_at = ? WHERE id = ?").run(started, id);
    const job: Job = { id, stop: () => {}, pause: () => {} };
    reading = job;
    Object.assign(
      job,
      run(
        (kind) => file(id, kind),
        started,
        (pages) => db.prepare("UPDATE documents SET pages = ? WHERE id = ?").run(pages, id),
        (result) => finish(id, result),
      ),
    );
  }

  const insertDocument = (gameId: number, fileName: string, by: string, kind: DocumentKind = "rulebook") =>
    Number(db.prepare("INSERT INTO documents (game_id, name, file_name, added_by, kind) VALUES (?, ?, ?, ?, ?)").run(gameId, named(fileName), fileName, by, kind).lastInsertRowid);

  /** Clears away the files of documents that are gone with their Game, and stops reading one. */
  function sweep() {
    if (reading?.id && !find(reading.id)) reading.stop();
    for (const name of files()) {
      const id = Number(name.split(".")[0]);
      if (Number.isInteger(id) && !find(id)) rmSync(join(folder, name), { recursive: true, force: true });
    }
  }

  // A reading the last run didn't finish starts over.
  db.prepare("UPDATE documents SET state = 'waiting' WHERE state = 'reading'").run();
  for (const name of files()) if (/^(upload|draft)-/.test(name)) rmSync(join(folder, name), { recursive: true, force: true });
  next();
  // A Question being answered holds a reading where it is; the reading goes on when it is done.
  let held = false;
  yieldTo?.watch(() => {
    const now = yieldTo.busy();
    if (now === held || closed) return;
    held = now;
    reading?.pause(now);
    if (!now) next();
  });

  return {
    list,
    sweep,
    /** Whether a Question with these Expansions in play has a document to be answered from. */
    readable: (gameId: number, inPlay: number[]) =>
      db.prepare(`SELECT 1 FROM documents WHERE game_id = ? AND state = 'ready' AND ${IN_PLAY}`).get(gameId, ...bound(inPlay)) !== undefined,

    /** Whether a document searched with these Expansions in play was read, or still may be. */
    hasOne: (gameId: number, inPlay: number[]) =>
      db.prepare(`SELECT 1 FROM documents WHERE game_id = ? AND state != 'failed' AND ${IN_PLAY}`).get(gameId, ...bound(inPlay)) !== undefined,

    /** The ids of the Games with a document that was read, or still may be. */
    gamesWithOne: () => (db.prepare("SELECT DISTINCT game_id FROM documents WHERE state != 'failed' ORDER BY game_id").all() as Row[]).map((row) => Number(row.game_id)),

    /** Where an upload is written before it becomes a document. */
    uploadPath() {
      mkdirSync(folder, { recursive: true });
      return join(folder, `upload-${randomUUID()}`);
    },

    /**
     * Takes an uploaded PDF as a Game's document and queues it. A failed one of the same name makes
     * way. Replacing one with Rules leaves it readable until this one is read; null if it isn't there.
     */
    add(gameId: number, fileName: string, uploaded: string, by: string, { kind, replaces, expansionId }: Added = {}): RulebookDocument | null {
      const old = replaces === undefined ? undefined : find(replaces);
      if (replaces !== undefined && old?.game_id !== gameId) return null;
      db.prepare("DELETE FROM documents WHERE game_id = ? AND file_name = ? AND state = 'failed'").run(gameId, fileName);
      // A newer copy of the same one: whatever was on its way to replace it is not wanted.
      if (old) db.prepare("DELETE FROM documents WHERE replaces = ?").run(replaces!);
      const keeps = old?.state === "ready";
      if (old && !keeps) db.prepare("DELETE FROM documents WHERE id = ?").run(replaces!);
      const id = insertDocument(gameId, fileName, by, kind ?? (old?.kind as DocumentKind | undefined));
      // Left unsaid, a newer copy is whose the old one was.
      db.prepare("UPDATE documents SET expansion_id = ? WHERE id = ?").run(expansionId === undefined ? ((old?.expansion_id as number | null | undefined) ?? null) : expansionId, id);
      if (keeps) db.prepare("UPDATE documents SET replaces = ? WHERE id = ?").run(replaces!, id);
      renameSync(uploaded, file(id, "pdf"));
      sweep();
      next();
      return shape(find(id)!);
    },

    /** Takes a document and its Rules away. False if it isn't there. */
    remove(id: number) {
      const row = find(id);
      if (!row) return false;
      changing(Number(row.game_id), () => {
        db.prepare("UPDATE documents SET replaces = NULL WHERE replaces = ?").run(id);
        db.prepare("DELETE FROM documents WHERE id = ?").run(id);
      });
      sweep();
      next();
      return true;
    },

    /** Marks a document as another kind, cutting it again if that changes how. False if it isn't there. */
    mark(id: number, kind: DocumentKind) {
      const row = find(id);
      if (!row) return false;
      const recutting = (row.kind === "errata") !== (kind === "errata") && (row.state === "ready" || row.state === "check");
      db.prepare("UPDATE documents SET kind = ? WHERE id = ?").run(kind, id);
      if (!recutting) {
        // Which kind it is decides what corrects what.
        if (row.state === "ready") changing(Number(row.game_id), () => {});
        return true;
      }
      const book = recut(id);
      if (book.rules.length === 0) return true;
      // A Member opened this one already, or never needed to: the guessed outline will do.
      publish(id, book.complete ? book : { rules: book.rules, outline: browsable(book.outline) });
      return true;
    },

    /** Says whose a document is: an Expansion of its Game, or with null the Game's own. */
    assign(id: number, expansionId: number | null): "assigned" | "document-gone" | "expansion-gone" {
      const row = find(id);
      if (!row) return "document-gone";
      if (expansionId !== null && !hasExpansion(Number(row.game_id), expansionId)) return "expansion-gone";
      // A newer copy on its way goes with it.
      db.prepare("UPDATE documents SET expansion_id = ? WHERE id = ? OR replaces = ?").run(expansionId, id, id);
      return "assigned";
    },

    changes: (gameId: number): RuleChange[] =>
      db.prepare("SELECT rule_id AS rule, number, title, document, change, at FROM rule_changes WHERE game_id = ? ORDER BY id").all(gameId).map((row) => ({ ...row }) as RuleChange),

    /** Takes an uploaded PDF before its Game is in the Library, and starts reading it. */
    addDraft(fileName: string, uploaded: string, by: string) {
      const token = randomUUID();
      renameSync(uploaded, draftFile(token, "pdf"));
      drafts.set(token, { token, fileName, by, pages: null, startedAt: 0 });
      next();
      return token;
    },

    /** Gives a draft its Game, whether it is waiting, being read or read. Null if it isn't there. */
    claim(token: string, gameId: number): RulebookDocument | null {
      const draft = drafts.get(token);
      if (!draft || draft.documentId) return null;
      const id = insertDocument(gameId, draft.fileName, draft.by);
      // A link: the converter may still be reading the draft by its name.
      linkSync(draftFile(token, "pdf"), file(id, "pdf"));
      draft.documentId = id;
      if (reading?.draft === draft) {
        reading.id = id;
        db.prepare("UPDATE documents SET state = 'reading', started_at = ?, pages = ? WHERE id = ?").run(draft.startedAt, draft.pages, id);
      } else if (draft.result) {
        db.prepare("UPDATE documents SET pages = ? WHERE id = ?").run(draft.pages, id);
        handOver(draft, id);
      } else dropDraft(token); // Still waiting: the document takes its turn.
      next();
      return shape(find(id)!);
    },

    discard(token: string) {
      if (reading?.draft?.token === token && !reading.id) reading.stop();
      if (!drafts.get(token)?.documentId) dropDraft(token);
    },

    /** The outline to check, if the document is waiting for that. */
    outline(id: number): OutlineCheck | null {
      const row = find(id);
      if (row?.state !== "check") return null;
      const { outline, rules } = recut(id);
      return { gameId: Number(row.game_id), name: String(row.name), numbered: rules.some((rule) => rule.number !== null), rows: rows(outline) };
    },

    /** Opens a document's Rules under the checked outline; with no levels, under the guessed one. */
    settle(id: number, levels: unknown): "saved" | "settled" | "no-fit" {
      if (find(id)?.state !== "check") return "settled";
      const book = recut(id);
      const checked = levels === undefined ? book : relevel(book, levels);
      if (!checked) return "no-fit";
      publish(id, { rules: checked.rules, outline: browsable(checked.outline) });
      return "saved";
    },

    /** The Game's readable documents, each with its outline. */
    books: (gameId: number): Book[] =>
      (db.prepare("SELECT * FROM documents WHERE game_id = ? AND state = 'ready' ORDER BY id").all(gameId) as Row[])
        .sort((a, b) => DOCUMENT_KINDS.indexOf(a.kind as DocumentKind) - DOCUMENT_KINDS.indexOf(b.kind as DocumentKind))
        .map((row) => {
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
        links: linkRules(linkBooks(Number(row.game_id))).get(id)!,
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

    /** What ties each of a Game's Rules to others, by its id. */
    links: (gameId: number, inPlay?: number[]) => linkRules(linkBooks(gameId, inPlay)),

    /**
     * The Game's readable documents as search wants them: every Rule, and what Docling read. With the
     * Expansions in play named, those of the other Expansions are left out.
     */
    searchable: (gameId: number, inPlay?: number[]) =>
      (db.prepare(`SELECT id, name FROM documents WHERE game_id = ? AND state = 'ready' AND ${IN_PLAY} ORDER BY id`).all(gameId, ...bound(inPlay)) as Row[]).map((row) => ({
        id: Number(row.id),
        name: String(row.name),
        rules: (db.prepare("SELECT id, number, title, path, page, text, subs FROM rules WHERE document_id = ? ORDER BY position").all(row.id!) as Row[]).map((rule) => ({
          id: Number(rule.id),
          number: rule.number as string | null,
          title: String(rule.title),
          path: JSON.parse(String(rule.path)) as Rule["path"],
          page: Number(rule.page),
          text: String(rule.text),
          subs: JSON.parse(String(rule.subs)) as Rule["subs"],
        })),
        lines: () => lines(JSON.parse(readFileSync(file(Number(row.id), "json"), "utf8"))),
      })),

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
