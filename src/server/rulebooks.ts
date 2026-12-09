import "server-only";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ApiError } from "./http";
import { requireGame } from "./library";
import { extract, readItems } from "./rulebook/docling";
import { buildRules, type Paragraph, type RuleDraft, type RuleKind } from "./rulebook/rules";
import { runtime, type Runtime } from "./runtime";

/**
 * Rulebooks: attaching PDFs to a Game (or Expansion, which is a Game too),
 * importing them with Docling into Rules, the outline review, and acceptance,
 * which turns the Game's rules features on.
 */

export type RulebookStatus = "importing" | "review" | "accepted" | "failed";

export type RuleView = {
  id: number;
  document: number;
  /** The heading path, e.g. "Combat Setup › Boss Setup". */
  label: string;
  path: string[];
  kind: RuleKind;
  /** How an answer cites it, e.g. "Combat Setup › Boss Setup, p. 11". */
  citation: string;
  /** The Rule's own text, paragraphs separated by blank lines. */
  text: string;
  /** Worked examples, sidebars and designer's notes kept with the Rule. */
  examples: string[];
  /** Everything in reading order; `split` cuts before one of these. */
  paragraphs: Paragraph[];
  pages: { page: number; image: string }[];
};

export type RulebookView = {
  id: number;
  gameId: number;
  status: RulebookStatus;
  /** Why the import failed, when it did. */
  problem: string | null;
  /** Rule search, Questions and Tutorials turn on once the outline is accepted. */
  rulesFeatures: boolean;
  documents: { id: number; name: string; pages: number | null }[];
  rules: RuleView[];
};

type RulebookRow = { id: number; game_id: number; status: RulebookStatus; problem: string | null };
type DocumentRow = { id: number; rulebook_id: number; name: string; pages: number | null };
type RuleRow = { id: number; rulebook_id: number; document_id: number; position: number; path: string; kind: RuleKind; paragraphs: string };

// ---- Reading ----

function rulebookRow(gameId: number): RulebookRow | undefined {
  return runtime().storage.prepare("SELECT * FROM rulebook WHERE game_id = ?").get(gameId) as RulebookRow | undefined;
}

function documentsOf(rulebookId: number): DocumentRow[] {
  return runtime()
    .storage.prepare("SELECT * FROM rulebook_document WHERE rulebook_id = ? ORDER BY position")
    .all(rulebookId) as DocumentRow[];
}

function ruleRows(rulebookId: number): RuleRow[] {
  return runtime().storage.prepare("SELECT * FROM rule WHERE rulebook_id = ? ORDER BY position").all(rulebookId) as RuleRow[];
}

function toRule(row: RuleRow, documents: DocumentRow[]): RuleView {
  const path = JSON.parse(row.path) as string[];
  const paragraphs = JSON.parse(row.paragraphs) as Paragraph[];
  const pages = [...new Set(paragraphs.map((p) => p.page))].sort((a, b) => a - b);
  const label = path.join(" › ");
  const document = documents.find((d) => d.id === row.document_id);
  const from = documents.length > 1 && document ? ` (${document.name.replace(/\.pdf$/i, "")})` : "";
  return {
    id: row.id,
    document: row.document_id,
    label,
    path,
    kind: row.kind,
    citation: `${label}, ${pagesText(pages)}${from}`,
    text: paragraphs.filter((p) => !p.example).map((p) => p.text).join("\n\n"),
    examples: paragraphs.filter((p) => p.example).map((p) => p.text),
    paragraphs,
    pages: pages.map((page) => ({ page, image: `/api/rulebook-documents/${row.document_id}/pages/${page}` })),
  };
}

/** "p. 3", "pp. 3–4", "pp. 3, 5". */
function pagesText(pages: number[]): string {
  if (pages.length === 1) return `p. ${pages[0]}`;
  const contiguous = pages.every((p, i) => i === 0 || p === pages[i - 1] + 1);
  return contiguous ? `pp. ${pages[0]}–${pages.at(-1)}` : `pp. ${pages.join(", ")}`;
}

function toRulebook(row: RulebookRow): RulebookView {
  const documents = documentsOf(row.id);
  const status = row.status === "importing" && !jobs().has(row.id) ? "failed" : row.status;
  return {
    id: row.id,
    gameId: row.game_id,
    status,
    problem: status === "failed" ? (row.problem ?? "The import was interrupted; attach the PDFs again") : null,
    rulesFeatures: status === "accepted",
    documents: documents.map((d) => ({ id: d.id, name: d.name, pages: d.pages })),
    rules: ruleRows(row.id).map((r) => toRule(r, documents)),
  };
}

/** A Game's Rulebook, or null if it has none (a Game can be in the Library without one). */
export function rulebookOf(gameId: number): RulebookView | null {
  requireGame(gameId);
  const row = rulebookRow(gameId);
  return row ? toRulebook(row) : null;
}

// ---- Attaching and importing ----

const PDF_MAGIC = "%PDF-";

/**
 * Attach one or more PDFs to a Game as its Rulebook and start importing them.
 * Import runs in the background (Docling takes a minute or two per document);
 * phones see `status: "importing"` until the outline is ready for review.
 */
export async function attachRulebook(gameId: number, files: File[]): Promise<RulebookView> {
  requireGame(gameId);
  if (files.length === 0) throw new ApiError(400, "Attach at least one PDF");
  const pdfs = await Promise.all(files.map(async (f) => ({ name: f.name || "Rulebook.pdf", bytes: new Uint8Array(await f.arrayBuffer()) })));
  for (const pdf of pdfs) {
    if (new TextDecoder().decode(pdf.bytes.slice(0, PDF_MAGIC.length)) !== PDF_MAGIC) {
      throw new ApiError(400, `${pdf.name} is not a PDF`);
    }
  }
  const existing = rulebookRow(gameId);
  if (existing && toRulebook(existing).status !== "failed") throw new ApiError(409, "This Game already has a Rulebook");

  const rt = runtime();
  const rulebookId = inTransaction(rt, () => {
    if (existing) deleteRulebook(rt, existing.id);
    const id = Number(rt.storage.prepare("INSERT INTO rulebook (game_id, status) VALUES (?, 'importing')").run(gameId).lastInsertRowid);
    pdfs.forEach((pdf, position) => {
      const docId = Number(
        rt.storage
          .prepare("INSERT INTO rulebook_document (rulebook_id, position, name) VALUES (?, ?, ?)")
          .run(id, position, pdf.name).lastInsertRowid,
      );
      const dir = documentDir(rt, id, docId);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "document.pdf"), pdf.bytes);
    });
    return id;
  });
  startImport(rt, rulebookId);
  return toRulebook(rulebookRow(gameId)!);
}

function rulebookDir(rt: Runtime, rulebookId: number) {
  return join(rt.files, "rulebooks", String(rulebookId));
}

function documentDir(rt: Runtime, rulebookId: number, documentId: number) {
  return join(rulebookDir(rt, rulebookId), String(documentId));
}

/** Imports in progress, one at a time: Docling needs about 3 GB of memory per document. */
type Jobs = { running: Set<number>; queue: Promise<void> };
function jobs(): Set<number> {
  return importQueue().running;
}
function importQueue(): Jobs {
  const g = globalThis as { rulebookImports?: Jobs };
  g.rulebookImports ??= { running: new Set(), queue: Promise.resolve() };
  return g.rulebookImports;
}

function startImport(rt: Runtime, rulebookId: number) {
  const q = importQueue();
  q.running.add(rulebookId);
  q.queue = q.queue.then(() => runImport(rt, rulebookId)).finally(() => q.running.delete(rulebookId));
}

async function runImport(rt: Runtime, rulebookId: number) {
  try {
    const documents = rt.storage
      .prepare("SELECT * FROM rulebook_document WHERE rulebook_id = ? ORDER BY position")
      .all(rulebookId) as DocumentRow[];
    const built: { document: DocumentRow; pages: number; rules: RuleDraft[] }[] = [];
    for (const document of documents) {
      const dir = documentDir(rt, rulebookId, document.id);
      let extraction;
      try {
        extraction = await extract(rt.docling, join(dir, "document.pdf"), dir);
      } catch (error) {
        throw new Error(`Docling could not read ${document.name}: ${(error as Error).message}`);
      }
      built.push({ document, pages: extraction.pageCount, rules: buildRules(readItems(extraction.document)) });
    }
    inTransaction(rt, () => {
      let position = 0;
      const insert = rt.storage.prepare(
        "INSERT INTO rule (rulebook_id, document_id, position, path, kind, paragraphs) VALUES (?, ?, ?, ?, ?, ?)",
      );
      for (const { document, pages, rules } of built) {
        rt.storage.prepare("UPDATE rulebook_document SET pages = ? WHERE id = ?").run(pages, document.id);
        for (const rule of rules) {
          insert.run(rulebookId, document.id, position++, JSON.stringify(rule.path), rule.kind, JSON.stringify(rule.paragraphs));
        }
      }
      rt.storage.prepare("UPDATE rulebook SET status = 'review' WHERE id = ? AND status = 'importing'").run(rulebookId);
    });
  } catch (error) {
    try {
      rt.storage
        .prepare("UPDATE rulebook SET status = 'failed', problem = ? WHERE id = ?")
        .run((error as Error).message, rulebookId);
    } catch {
      // Storage is gone (the server stopped, or a test ended): nothing left to record.
    }
  }
}

// ---- Outline review ----

function ruleInReview(ruleId: number): { rule: RuleRow; rulebook: RulebookRow } {
  const storage = runtime().storage;
  const rule = storage.prepare("SELECT * FROM rule WHERE id = ?").get(ruleId) as RuleRow | undefined;
  if (!rule) throw new ApiError(404, "No such Rule");
  const rulebook = storage.prepare("SELECT * FROM rulebook WHERE id = ?").get(rule.rulebook_id) as RulebookRow;
  if (rulebook.status !== "review") throw new ApiError(409, "The outline can only be changed while it is in review");
  return { rule, rulebook };
}

function cleanPath(value: unknown): string[] {
  const path = Array.isArray(value) ? value.map((h) => (typeof h === "string" ? h.trim().replace(/\s+/g, " ") : "")) : [];
  if (path.length === 0 || path.some((h) => !h || h.length > 200)) {
    throw new ApiError(400, "A heading path is a list of one or more headings");
  }
  return path;
}

function ruleView(ruleId: number): RuleView {
  const row = runtime().storage.prepare("SELECT * FROM rule WHERE id = ?").get(ruleId) as RuleRow;
  return toRule(row, documentsOf(row.rulebook_id));
}

/** Fix a Rule's heading path. */
export function renameRule(ruleId: number, path: unknown): RuleView {
  const { rule } = ruleInReview(ruleId);
  runtime().storage.prepare("UPDATE rule SET path = ? WHERE id = ?").run(JSON.stringify(cleanPath(path)), rule.id);
  return ruleView(rule.id);
}

/** Merge a Rule into the Rule before it (same document); returns the merged Rule. */
export function mergeRule(ruleId: number): RuleView {
  const { rule } = ruleInReview(ruleId);
  const storage = runtime().storage;
  const previous = storage
    .prepare("SELECT * FROM rule WHERE rulebook_id = ? AND position < ? ORDER BY position DESC LIMIT 1")
    .get(rule.rulebook_id, rule.position) as RuleRow | undefined;
  if (!previous || previous.document_id !== rule.document_id) {
    throw new ApiError(400, "Only a Rule that follows another in the same document can be merged into it");
  }
  const paragraphs = [...JSON.parse(previous.paragraphs), ...JSON.parse(rule.paragraphs)];
  inTransaction(runtime(), () => {
    storage.prepare("UPDATE rule SET paragraphs = ? WHERE id = ?").run(JSON.stringify(paragraphs), previous.id);
    storage.prepare("DELETE FROM rule WHERE id = ?").run(rule.id);
  });
  return ruleView(previous.id);
}

/**
 * Split a Rule before paragraph `at` (0-based, as in `paragraphs`); the second
 * part becomes a new Rule named `path` (default: the same heading path).
 */
export function splitRule(ruleId: number, at: unknown, path: unknown): RuleView[] {
  const { rule } = ruleInReview(ruleId);
  const paragraphs = JSON.parse(rule.paragraphs) as Paragraph[];
  if (typeof at !== "number" || !Number.isInteger(at) || at < 1 || at >= paragraphs.length) {
    throw new ApiError(400, `Split before a paragraph from 1 to ${paragraphs.length - 1}`);
  }
  const newPath = path === undefined ? JSON.parse(rule.path) : cleanPath(path);
  const storage = runtime().storage;
  const id = inTransaction(runtime(), () => {
    storage.prepare("UPDATE rule SET position = position + 1 WHERE rulebook_id = ? AND position > ?").run(rule.rulebook_id, rule.position);
    storage.prepare("UPDATE rule SET paragraphs = ? WHERE id = ?").run(JSON.stringify(paragraphs.slice(0, at)), rule.id);
    return Number(
      storage
        .prepare("INSERT INTO rule (rulebook_id, document_id, position, path, kind, paragraphs) VALUES (?, ?, ?, ?, ?, ?)")
        .run(rule.rulebook_id, rule.document_id, rule.position + 1, JSON.stringify(newPath), rule.kind, JSON.stringify(paragraphs.slice(at)))
        .lastInsertRowid,
    );
  });
  return [ruleView(rule.id), ruleView(id)];
}

/** Delete a Rule from the outline (e.g. a stray heading that isn't a rule). */
export function deleteRule(ruleId: number): void {
  const { rule } = ruleInReview(ruleId);
  runtime().storage.prepare("DELETE FROM rule WHERE id = ?").run(rule.id);
}

/**
 * Accept the outline, as reviewed or as the app guessed it. This turns the
 * Game's rules features on.
 */
export function acceptRulebook(gameId: number): RulebookView {
  requireGame(gameId);
  const row = rulebookRow(gameId);
  if (!row) throw new ApiError(404, "This Game has no Rulebook");
  if (row.status !== "review") throw new ApiError(409, row.status === "accepted" ? "Already accepted" : "The import has not finished");
  runtime().storage.prepare("UPDATE rulebook SET status = 'accepted' WHERE id = ?").run(row.id);
  return toRulebook(rulebookRow(gameId)!);
}

/**
 * A Game's Rules, for its rules features (browsing, search, Questions). Refused
 * until the Rulebook's outline is accepted.
 */
export function acceptedRules(gameId: number): RuleView[] {
  requireGame(gameId);
  const row = rulebookRow(gameId);
  if (!row) throw new ApiError(404, "This Game has no Rulebook");
  if (row.status !== "accepted") throw new ApiError(409, "The Rulebook's outline has not been accepted yet");
  return toRulebook(row).rules;
}

// ---- Removing ----

/** The Rulebooks of these Games, for the confirmation before removing them, named by their documents. */
export function rulebooksOf(gameIds: number[]): { id: number; name: string }[] {
  if (gameIds.length === 0) return [];
  const rows = runtime()
    .storage.prepare(`SELECT id FROM rulebook WHERE game_id IN (${gameIds.map(() => "?").join(", ")}) ORDER BY id`)
    .all(...gameIds) as { id: number }[];
  return rows.map(({ id }) => ({ id, name: documentsOf(id).map((d) => d.name).join(", ") }));
}

/**
 * Delete the files of Rulebooks no longer in storage. Storage removes Rulebooks
 * by cascading from their Game, so the Library calls this after removing a Game.
 */
export function removeLeftoverRulebookFiles(): void {
  const rt = runtime();
  const dir = join(rt.files, "rulebooks");
  if (!existsSync(dir)) return;
  const kept = new Set((rt.storage.prepare("SELECT id FROM rulebook").all() as { id: number }[]).map((r) => String(r.id)));
  for (const name of readdirSync(dir)) {
    if (!kept.has(name)) rmSync(join(dir, name), { recursive: true, force: true });
  }
}

function deleteRulebook(rt: Runtime, rulebookId: number) {
  rt.storage.prepare("DELETE FROM rulebook WHERE id = ?").run(rulebookId);
  rmSync(rulebookDir(rt, rulebookId), { recursive: true, force: true });
}

// ---- Helpers ----

function inTransaction<T>(rt: Runtime, work: () => T): T {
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

export function pageImage(documentId: number, page: number): Buffer {
  const rt = runtime();
  const doc = rt.storage.prepare("SELECT * FROM rulebook_document WHERE id = ?").get(documentId) as DocumentRow | undefined;
  if (!doc || !Number.isInteger(page)) throw new ApiError(404, "No such page");
  try {
    return readFileSync(join(documentDir(rt, doc.rulebook_id, doc.id), `page-${page}.png`));
  } catch {
    throw new ApiError(404, "No such page");
  }
}
