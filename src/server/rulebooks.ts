import "server-only";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ApiError } from "./http";
import { requireExpansion, requireGame } from "./library";
import { extract, readItems } from "./rulebook/docling";
import { linkRules } from "./rulebook/links";
import { buildOutline, type Paragraph, type RuleDraft, type RuleKind } from "./rulebook/rules";
import { runtime, type Runtime } from "./runtime";

/**
 * Rulebooks: attaching PDFs to a Game or an Expansion, importing them with
 * Docling into Rules, the outline review, and acceptance, which turns the
 * rules features on.
 */

/** Whose Rulebook: a Game's or an Expansion's (each has at most one). */
export type Owner = { game: number } | { expansion: number };

export type RulebookStatus = "importing" | "review" | "accepted" | "failed";

export type RuleView = {
  id: number;
  document: number;
  /** The heading path, e.g. "Combat Setup › Boss Setup". */
  label: string;
  path: string[];
  kind: RuleKind;
  /** The clause number ("9.2.9") in a Rulebook that numbers its clauses, else null. */
  clause: string | null;
  /** How an answer cites it, e.g. "Combat Setup › Boss Setup, p. 11". */
  citation: string;
  /** The Rule's own text, paragraphs separated by blank lines. */
  text: string;
  /** Worked examples, sidebars and designer's notes kept with the Rule. */
  examples: string[];
  /** Everything in reading order; `split` cuts before one of these. */
  paragraphs: Paragraph[];
  pages: { page: number; image: string }[];
  /** Ids of linked Rules of the same Rulebook, for rule search and for phones to open. */
  links: RuleLinks;
};

export type RuleLinks = {
  /** Rules whose clause numbers this Rule's text cites (a sub-clause reference opens its clause). */
  references: number[];
  /** Rules whose text cites this Rule's clause number. */
  referencedBy: number[];
  /** General Rules this faction or character Rule changes. */
  changes: number[];
  /** Faction or character Rules that change this general Rule. */
  changedBy: number[];
};

export type RulebookView = {
  id: number;
  /** The Game or the Expansion it belongs to; the other is null. */
  gameId: number | null;
  expansionId: number | null;
  status: RulebookStatus;
  /** Why the import failed, when it did. */
  problem: string | null;
  /** Rule search, Questions and Tutorials turn on once the outline is accepted. */
  rulesFeatures: boolean;
  documents: { id: number; name: string; pages: number | null }[];
  rules: RuleView[];
};

type RulebookRow = { id: number; game_id: number | null; expansion_id: number | null; status: RulebookStatus; problem: string | null };
type DocumentRow = { id: number; rulebook_id: number; name: string; pages: number | null };
type RuleRow = {
  id: number;
  rulebook_id: number;
  document_id: number;
  position: number;
  path: string;
  kind: RuleKind;
  paragraphs: string;
  clause: string | null;
};

// ---- Reading ----

/** Checks the Game or Expansion is in the Library (404 otherwise). */
function requireOwner(owner: Owner) {
  if ("game" in owner) requireGame(owner.game);
  else requireExpansion(owner.expansion);
}

function rulebookRow(owner: Owner): RulebookRow | undefined {
  const [column, id] = "game" in owner ? ["game_id", owner.game] : ["expansion_id", owner.expansion];
  return runtime().storage.prepare(`SELECT * FROM rulebook WHERE ${column} = ?`).get(id) as RulebookRow | undefined;
}

function documentsOf(rulebookId: number): DocumentRow[] {
  return runtime()
    .storage.prepare("SELECT * FROM rulebook_document WHERE rulebook_id = ? ORDER BY position")
    .all(rulebookId) as DocumentRow[];
}

function ruleRows(rulebookId: number): RuleRow[] {
  return runtime().storage.prepare("SELECT * FROM rule WHERE rulebook_id = ? ORDER BY position").all(rulebookId) as RuleRow[];
}

type LinkRow = { rule_id: number; target_id: number; kind: "reference" | "exception" };

function linksOf(rulebookId: number): (ruleId: number) => RuleLinks {
  const rows = runtime()
    .storage.prepare(
      `SELECT l.* FROM rule_link l JOIN rule r ON r.id = l.rule_id JOIN rule t ON t.id = l.target_id
       WHERE r.rulebook_id = ? ORDER BY r.position, t.position`,
    )
    .all(rulebookId) as LinkRow[];
  return (ruleId) => {
    const ids = (kind: LinkRow["kind"], from: "rule_id" | "target_id", to: "rule_id" | "target_id") =>
      rows.filter((l) => l.kind === kind && l[from] === ruleId).map((l) => l[to]);
    return {
      references: ids("reference", "rule_id", "target_id"),
      referencedBy: ids("reference", "target_id", "rule_id"),
      changes: ids("exception", "rule_id", "target_id"),
      changedBy: ids("exception", "target_id", "rule_id"),
    };
  };
}

function toRule(row: RuleRow, documents: DocumentRow[], links: (ruleId: number) => RuleLinks): RuleView {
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
    clause: row.clause,
    citation: `${label}, ${pagesText(pages)}${from}`,
    text: paragraphs.filter((p) => !p.example).map((p) => p.text).join("\n\n"),
    examples: paragraphs.filter((p) => p.example).map((p) => p.text),
    paragraphs,
    pages: pages.map((page) => ({ page, image: `/api/rulebook-documents/${row.document_id}/pages/${page}` })),
    links: links(row.id),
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
    expansionId: row.expansion_id,
    status,
    problem: status === "failed" ? (row.problem ?? "The import was interrupted; attach the PDFs again") : null,
    rulesFeatures: status === "accepted",
    documents: documents.map((d) => ({ id: d.id, name: d.name, pages: d.pages })),
    rules: ruleRows(row.id).map((r) => toRule(r, documents, linksOf(row.id))),
  };
}

/** A Game's or Expansion's Rulebook, or null if it has none (a Game can be in the Library without one). */
export function rulebookOf(owner: Owner): RulebookView | null {
  requireOwner(owner);
  const row = rulebookRow(owner);
  return row ? toRulebook(row) : null;
}

// ---- Attaching and importing ----

const PDF_MAGIC = "%PDF-";

/** The files a phone uploaded as multipart form field `documents`. */
export async function uploadedDocuments(request: Request): Promise<File[]> {
  try {
    const form = await request.formData();
    return form.getAll("documents").filter((f): f is File => typeof f !== "string");
  } catch {
    throw new ApiError(400, "Attach the PDFs as a form upload");
  }
}

/**
 * Attach one or more PDFs to a Game as its Rulebook and start importing them.
 * Import runs in the background (Docling takes a minute or two per document);
 * phones see `status: "importing"` until the outline is ready for review.
 */
export async function attachRulebook(owner: Owner, files: File[]): Promise<RulebookView> {
  requireOwner(owner);
  if (files.length === 0) throw new ApiError(400, "Attach at least one PDF");
  const pdfs = await Promise.all(files.map(async (f) => ({ name: f.name || "Rulebook.pdf", bytes: new Uint8Array(await f.arrayBuffer()) })));
  for (const pdf of pdfs) {
    if (new TextDecoder().decode(pdf.bytes.slice(0, PDF_MAGIC.length)) !== PDF_MAGIC) {
      throw new ApiError(400, `${pdf.name} is not a PDF`);
    }
  }
  const existing = rulebookRow(owner);
  if (existing && toRulebook(existing).status !== "failed") throw new ApiError(409, "This already has a Rulebook");

  const rt = runtime();
  const rulebookId = inTransaction(rt, () => {
    if (existing) deleteRulebook(rt, existing.id);
    const id = Number(
      rt.storage
        .prepare("INSERT INTO rulebook (game_id, expansion_id, status) VALUES (?, ?, 'importing')")
        .run("game" in owner ? owner.game : null, "expansion" in owner ? owner.expansion : null).lastInsertRowid,
    );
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
  return toRulebook(rulebookRow(owner)!);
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
    let needsReview = false;
    for (const document of documents) {
      const dir = documentDir(rt, rulebookId, document.id);
      let extraction;
      try {
        extraction = await extract(rt.docling, join(dir, "document.pdf"), dir);
      } catch (error) {
        throw new Error(`Docling could not read ${document.name}: ${(error as Error).message}`);
      }
      const outline = buildOutline(readItems(extraction.document));
      needsReview ||= outline.needsReview;
      built.push({ document, pages: extraction.pageCount, rules: outline.rules });
    }
    inTransaction(rt, () => {
      let position = 0;
      const inserted: { id: number; rule: RuleDraft }[] = [];
      const insert = rt.storage.prepare(
        "INSERT INTO rule (rulebook_id, document_id, position, path, kind, paragraphs, clause) VALUES (?, ?, ?, ?, ?, ?, ?)",
      );
      for (const { document, pages, rules } of built) {
        rt.storage.prepare("UPDATE rulebook_document SET pages = ? WHERE id = ?").run(pages, document.id);
        for (const rule of rules) {
          const { lastInsertRowid } = insert.run(
            rulebookId,
            document.id,
            position++,
            JSON.stringify(rule.path),
            rule.kind,
            JSON.stringify(rule.paragraphs),
            rule.clause ?? null,
          );
          inserted.push({ id: Number(lastInsertRowid), rule });
        }
      }
      const link = rt.storage.prepare("INSERT INTO rule_link (rule_id, target_id, kind) VALUES (?, ?, ?)");
      for (const { from, to, kind } of linkRules(inserted.map((r) => r.rule))) link.run(inserted[from].id, inserted[to].id, kind);
      // The outline review is skipped when every document's clause numbers form a complete tree.
      rt.storage
        .prepare("UPDATE rulebook SET status = ? WHERE id = ? AND status = 'importing'")
        .run(needsReview ? "review" : "accepted", rulebookId);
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
  return toRule(row, documentsOf(row.rulebook_id), linksOf(row.rulebook_id));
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
    // The merged Rule's links now belong to the Rule it joined.
    storage.prepare("UPDATE OR IGNORE rule_link SET rule_id = ? WHERE rule_id = ?").run(previous.id, rule.id);
    storage.prepare("UPDATE OR IGNORE rule_link SET target_id = ? WHERE target_id = ?").run(previous.id, rule.id);
    storage.prepare("DELETE FROM rule_link WHERE rule_id = target_id").run();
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
export function acceptRulebook(owner: Owner): RulebookView {
  requireOwner(owner);
  const row = rulebookRow(owner);
  if (!row) throw new ApiError(404, "No Rulebook is attached");
  if (row.status !== "review") throw new ApiError(409, row.status === "accepted" ? "Already accepted" : "The import has not finished");
  runtime().storage.prepare("UPDATE rulebook SET status = 'accepted' WHERE id = ?").run(row.id);
  return toRulebook(rulebookRow(owner)!);
}

/**
 * A Game's or Expansion's Rules, for the rules features (browsing, search,
 * Questions). Refused until the Rulebook's outline is accepted.
 */
export function acceptedRules(owner: Owner): RuleView[] {
  requireOwner(owner);
  const row = rulebookRow(owner);
  if (!row) throw new ApiError(404, "No Rulebook is attached");
  if (row.status !== "accepted") throw new ApiError(409, "The Rulebook's outline has not been accepted yet");
  return toRulebook(row).rules;
}

// ---- Removing ----

/**
 * The Rulebooks that go when a Game is removed (its own, then its Expansions'),
 * for the confirmation, named by their documents ("Homeland: Homeland Rules.pdf").
 */
export function rulebooksGoingWith(gameId: number): { id: number; name: string }[] {
  const rows = runtime()
    .storage.prepare(
      `SELECT r.id, e.name AS expansion FROM rulebook r LEFT JOIN expansion e ON e.id = r.expansion_id
       WHERE r.game_id = ? OR e.game_id = ?
       ORDER BY r.expansion_id IS NOT NULL, e.name COLLATE NOCASE`,
    )
    .all(gameId, gameId) as { id: number; expansion: string | null }[];
  return rows.map(({ id, expansion }) => {
    const documents = documentsOf(id).map((d) => d.name).join(", ");
    return { id, name: expansion ? `${expansion}: ${documents}` : documents };
  });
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
