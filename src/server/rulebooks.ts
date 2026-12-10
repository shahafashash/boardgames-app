import "server-only";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ApiError } from "./http";
import { requireExpansion, requireGame } from "./library";
import { extract, ExtractionError, readItems } from "./rulebook/docling";
import { correctedRule, errataNotes, isErrataDocument, markErrataSections, type Draft, type StoredKind } from "./rulebook/errata";
import { linkRules } from "./rulebook/links";
import { buildOutline, type Paragraph } from "./rulebook/rules";
import { isRunning, runtime, stopwatch, type Runtime } from "./runtime";
import { inTransaction } from "./transaction";
import { rulesChanged } from "./rule-events";
import { warmUp } from "./search/embeddings";
import { DEFAULT_SEARCH } from "./search/settings";

/**
 * Rulebooks: attaching PDFs to a Game or an Expansion, importing them with
 * Docling into Rules, the outline review, and acceptance, which turns the
 * rules features on.
 */

/** Whose Rulebook: a Game's or an Expansion's (each has at most one). */
export type GameOrExpansion = { game: number } | { expansion: number };

/** A Game's or Expansion's id from a route: `/api/games/:id` or `/api/expansions/:id`. */
export function gameOrExpansion(kind: "game" | "expansion", id: number): GameOrExpansion {
  return kind === "game" ? { game: id } : { expansion: id };
}

/** Which it is, as the `rulebook` table's columns hold it: one id, the other null. */
function idsOf(whose: GameOrExpansion): { game: number | null; expansion: number | null } {
  return "game" in whose ? { game: whose.game, expansion: null } : { game: null, expansion: whose.expansion };
}

export type RulebookStatus = "importing" | "review" | "accepted" | "failed";

export type RuleView = {
  id: number;
  document: number;
  /** The heading path, e.g. "Combat Setup › Boss Setup". */
  label: string;
  path: string[];
  kind: StoredKind;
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
  /** For an errata Rule: the Rule it corrects (and wins over), if the app found it. */
  corrects: RuleRef | null;
  /** The errata Rules correcting this Rule; they win over its text. */
  errata: (RuleRef & { text: string })[];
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

export type RuleRef = { id: number; label: string; citation: string };

export type RulebookView = {
  id: number;
  /** The Game or the Expansion it belongs to; the other is null. */
  gameId: number | null;
  expansionId: number | null;
  status: RulebookStatus;
  /** Why the import failed, when it did (or why the last re-import did). */
  problem: string | null;
  /**
   * Rule search, Questions and Tutorials turn on once the outline is accepted,
   * and stay on while added or replaced documents are imported and reviewed.
   */
  rulesFeatures: boolean;
  documents: { id: number; name: string; pages: number | null }[];
  rules: RuleView[];
  /** How long the last import took, in milliseconds; null before one has finished. */
  timing: ImportTiming | null;
};

/**
 * The steps of an import: Docling reading the PDFs, building Rules from what it
 * read, linking errata, clause references and exceptions, and embedding the
 * Rules for search (once the outline is accepted; null until then, or if
 * Ollama wasn't reachable).
 */
export type ImportTiming = { extract: number; build: number; link: number; embed: number | null };

type RulebookRow = {
  id: number;
  game_id: number | null;
  expansion_id: number | null;
  status: RulebookStatus;
  problem: string | null;
  accepted: number;
  timing: string | null;
};
/** `pages` is null until imported; `replaces`: the document it takes the place of once imported. */
type DocumentRow = { id: number; rulebook_id: number; position: number; name: string; pages: number | null; replaces: number | null };
type RuleRow = {
  id: number;
  rulebook_id: number;
  document_id: number;
  position: number;
  path: string;
  kind: StoredKind;
  paragraphs: string;
  corrects: number | null;
  clause: string | null;
};

// ---- Reading ----

/** Checks the Game or Expansion is in the Library (404 otherwise). */
function requireGameOrExpansion(whose: GameOrExpansion) {
  const { game, expansion } = idsOf(whose);
  if (game !== null) requireGame(game);
  else requireExpansion(expansion!);
}

function rulebookRow(whose: GameOrExpansion): RulebookRow | undefined {
  const { game, expansion } = idsOf(whose);
  return runtime().storage.prepare("SELECT * FROM rulebook WHERE game_id IS ? AND expansion_id IS ?").get(game, expansion) as
    | RulebookRow
    | undefined;
}

function documentsOf(rulebookId: number): DocumentRow[] {
  return runtime()
    .storage.prepare("SELECT * FROM rulebook_document WHERE rulebook_id = ? ORDER BY position, id")
    .all(rulebookId) as DocumentRow[];
}

function ruleRows(rulebookId: number): RuleRow[] {
  return runtime().storage.prepare("SELECT * FROM rule WHERE rulebook_id = ? ORDER BY position").all(rulebookId) as RuleRow[];
}

function toRule(row: RuleRow, documents: DocumentRow[]): Omit<RuleView, "corrects" | "errata" | "links"> {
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
  };
}

/** "p. 3", "pp. 3–4", "pp. 3, 5". */
function pagesText(pages: number[]): string {
  if (pages.length === 1) return `p. ${pages[0]}`;
  const contiguous = pages.every((p, i) => i === 0 || p === pages[i - 1] + 1);
  return contiguous ? `pp. ${pages[0]}–${pages.at(-1)}` : `pp. ${pages.join(", ")}`;
}

/** The Rules of a Rulebook, each errata Rule linked both ways with the Rule it corrects. */
function rulesOf(rulebookId: number, documents: DocumentRow[]): RuleView[] {
  const rows = ruleRows(rulebookId);
  const views = new Map(rows.map((r) => [r.id, toRule(r, documents)]));
  const links = linksOf(rulebookId);
  const ref = (id: number): RuleRef => {
    const { label, citation } = views.get(id)!;
    return { id, label, citation };
  };
  return rows.map((r) => ({
    ...views.get(r.id)!,
    corrects: r.corrects === null ? null : ref(r.corrects),
    errata: rows.filter((e) => e.corrects === r.id).map((e) => ({ ...ref(e.id), text: views.get(e.id)!.text })),
    links: links(r.id),
  }));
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

function toRulebook(row: RulebookRow): RulebookView {
  const documents = documentsOf(row.id);
  const importing = jobs().has(row.id);
  // An import that is not running any more was interrupted (the server stopped).
  const status = importing ? "importing" : row.status === "importing" ? "failed" : row.status;
  return {
    id: row.id,
    gameId: row.game_id,
    expansionId: row.expansion_id,
    status,
    problem: status === "failed" ? (row.problem ?? "The import was interrupted; attach the PDFs again") : importing ? null : row.problem,
    rulesFeatures: row.accepted === 1,
    documents: documents
      .filter((d) => importing || d.pages !== null || !settled(row))
      .map((d) => ({ id: d.id, name: d.name, pages: d.pages })),
    rules: rulesOf(
      row.id,
      documents.filter((d) => d.pages !== null),
    ),
    timing: row.timing === null ? null : (JSON.parse(row.timing) as ImportTiming),
  };
}

/** Imported at least once: in review or accepted. */
function settled(row: RulebookRow): boolean {
  return row.status === "review" || row.status === "accepted";
}

/** A Game's or Expansion's Rulebook, or null if it has none (a Game can be in the Library without one). */
export function rulebookOf(whose: GameOrExpansion): RulebookView | null {
  requireGameOrExpansion(whose);
  const row = rulebookRow(whose);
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
export async function attachRulebook(whose: GameOrExpansion, files: File[]): Promise<RulebookView> {
  requireGameOrExpansion(whose);
  const pdfs = await readPdfs(files);
  const existing = rulebookRow(whose);
  if (existing && toRulebook(existing).status !== "failed") throw new ApiError(409, "This already has a Rulebook");

  const rt = runtime();
  const rulebookId = inTransaction(rt, () => {
    if (existing) deleteRulebook(rt, existing.id);
    const id = Number(
      rt.storage
        .prepare("INSERT INTO rulebook (game_id, expansion_id, status) VALUES (?, ?, 'importing')")
        .run(idsOf(whose).game, idsOf(whose).expansion).lastInsertRowid,
    );
    pdfs.forEach((pdf, position) => addDocument(rt, id, position, pdf));
    return id;
  });
  startImport(rt, rulebookId);
  return toRulebook(rulebookRow(whose)!);
}

/**
 * Add documents (rules, FAQ, errata, a reference sheet) to a Rulebook at any
 * time, re-importing it: the new documents' Rules join, errata are linked
 * again, and the outline goes back to review. The other documents' Rules stay
 * as they are, and rules features stay on if they were.
 */
export async function addDocuments(whose: GameOrExpansion, files: File[]): Promise<RulebookView> {
  requireGameOrExpansion(whose);
  const pdfs = await readPdfs(files);
  const row = requireSettled(rulebookRow(whose));
  const rt = runtime();
  inTransaction(rt, () => {
    dropLeftovers(rt, row.id);
    const last = documentsOf(row.id).at(-1)?.position ?? -1;
    pdfs.forEach((pdf, i) => addDocument(rt, row.id, last + 1 + i, pdf));
  });
  startImport(rt, row.id);
  return toRulebook(rulebookRow(whose)!);
}

/**
 * Replace one document of a Rulebook with a new PDF (e.g. a new printing or
 * updated errata), re-importing it like `addDocuments`. Its Rules keep their
 * identity where they are found again; those whose text changed are recorded
 * as changed, and those not found as removed (see `ruleChangesSince`). The old
 * document stays until the new one has been imported.
 */
export async function replaceDocument(documentId: number, files: File[]): Promise<RulebookView> {
  const rt = runtime();
  const doc = rt.storage.prepare("SELECT * FROM rulebook_document WHERE id = ?").get(documentId) as DocumentRow | undefined;
  if (!doc || doc.pages === null) throw new ApiError(404, "No such document");
  const pdfs = await readPdfs(files);
  if (pdfs.length !== 1) throw new ApiError(400, "Replace a document with one PDF");
  const row = requireSettled(rulebookById(doc.rulebook_id));
  inTransaction(rt, () => {
    dropLeftovers(rt, row.id);
    addDocument(rt, row.id, doc.position, pdfs[0], doc.id);
  });
  startImport(rt, row.id);
  return toRulebook(rulebookById(row.id)!);
}

function rulebookById(id: number): RulebookRow | undefined {
  return runtime().storage.prepare("SELECT * FROM rulebook WHERE id = ?").get(id) as RulebookRow | undefined;
}

type Pdf = { name: string; bytes: Uint8Array };

async function readPdfs(files: File[]): Promise<Pdf[]> {
  if (files.length === 0) throw new ApiError(400, "Attach at least one PDF");
  const pdfs = await Promise.all(files.map(async (f) => ({ name: f.name || "Rulebook.pdf", bytes: new Uint8Array(await f.arrayBuffer()) })));
  for (const pdf of pdfs) {
    if (new TextDecoder().decode(pdf.bytes.slice(0, PDF_MAGIC.length)) !== PDF_MAGIC) {
      throw new ApiError(400, `${pdf.name} is not a PDF`);
    }
  }
  return pdfs;
}

/** Store a PDF as a document waiting to be imported (`pages` stays null until then). */
function addDocument(rt: Runtime, rulebookId: number, position: number, pdf: Pdf, replaces: number | null = null) {
  const docId = Number(
    rt.storage
      .prepare("INSERT INTO rulebook_document (rulebook_id, position, name, replaces) VALUES (?, ?, ?, ?)")
      .run(rulebookId, position, pdf.name, replaces).lastInsertRowid,
  );
  const dir = documentDir(rt, rulebookId, docId);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "document.pdf"), pdf.bytes);
}

/** A Rulebook that can take more documents: imported, and not importing right now. */
function requireSettled(row: RulebookRow | undefined): RulebookRow {
  if (!row) throw new ApiError(404, "No Rulebook is attached");
  if (jobs().has(row.id)) throw new ApiError(409, "The Rulebook is still importing");
  if (!settled(row)) throw new ApiError(409, "The Rulebook's import failed; attach the PDFs again");
  return row;
}

/** Forget documents waiting to be imported: left over from a re-import that failed or was interrupted. */
function dropLeftovers(rt: Runtime, rulebookId: number) {
  for (const doc of documentsOf(rulebookId).filter((d) => d.pages === null)) {
    rt.storage.prepare("DELETE FROM rulebook_document WHERE id = ?").run(doc.id);
    rmSync(documentDir(rt, rulebookId, doc.id), { recursive: true, force: true });
  }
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

/**
 * The Rules of one document: errata documents are read as errata notes, others
 * outlined. A Member reviews the outline unless its clause numbers form a complete tree.
 */
function draftsOf(name: string, items: ReturnType<typeof readItems>): { drafts: Draft[]; needsReview: boolean } {
  if (isErrataDocument(name)) return { drafts: errataNotes(items), needsReview: true };
  const outline = buildOutline(items);
  return { drafts: markErrataSections(outline.rules), needsReview: outline.needsReview };
}

/** Imports the Rulebook's documents waiting to be imported (all of them, the first time). */
async function runImport(rt: Runtime, rulebookId: number) {
  const first = rulebookById(rulebookId)?.status === "importing";
  try {
    const pending = documentsOf(rulebookId).filter((d) => d.pages === null);
    const extracting = stopwatch(rt);
    let extractions;
    try {
      extractions = await extract(
        rt.docling,
        pending.map((d) => ({ pdf: join(documentDir(rt, rulebookId, d.id), "document.pdf"), outDir: documentDir(rt, rulebookId, d.id) })),
      );
    } catch (error) {
      const document = error instanceof ExtractionError ? pending[error.index] : undefined;
      const reason = (error as Error).message;
      throw new Error(document ? `Docling could not read ${document.name}: ${reason}` : reason);
    }
    const timing: ImportTiming = { extract: extracting(), build: 0, link: 0, embed: null };

    const building = stopwatch(rt);
    let needsReview = false;
    const built = pending.map((document, i) => {
      const { drafts, needsReview: review } = draftsOf(document.name, readItems(extractions[i].document));
      needsReview ||= review;
      return { document, pages: extractions[i].pageCount, drafts };
    });
    timing.build = building();

    changingRules(rt, rulebookId, (changes) => {
      for (const { document, pages, drafts } of built) {
        rt.storage.prepare("UPDATE rulebook_document SET pages = ?, replaces = NULL WHERE id = ?").run(pages, document.id);
        if (document.replaces !== null) {
          reconcileRules(rt, rulebookId, document.replaces, document.id, drafts, changes);
          rt.storage.prepare("DELETE FROM rulebook_document WHERE id = ?").run(document.replaces);
          rmSync(documentDir(rt, rulebookId, document.replaces), { recursive: true, force: true });
        } else {
          drafts.forEach((draft, i) => insertRule(rt, rulebookId, document.id, i, draft));
        }
      }
      renumberRules(rt, rulebookId);
      // The review is skipped when the imported documents' clause numbers form a complete
      // tree (and, on a re-import, the outline had been accepted as it stood).
      const status = rulebookById(rulebookId)!.status;
      const skip = !needsReview && (first || status === "accepted");
      rt.storage
        .prepare("UPDATE rulebook SET status = ?, accepted = MAX(accepted, ?), problem = NULL WHERE id = ?")
        .run(skip ? "accepted" : "review", skip ? 1 : 0, rulebookId);
    }, (ms) => (timing.link = ms));
    rt.storage.prepare("UPDATE rulebook SET timing = ? WHERE id = ?").run(JSON.stringify(timing), rulebookId);
    const row = rulebookById(rulebookId)!;
    if (row.status === "accepted") embedRules(rt, rulebookId);
  } catch (error) {
    try {
      if (first) {
        rt.storage.prepare("UPDATE rulebook SET status = 'failed', problem = ? WHERE id = ?").run((error as Error).message, rulebookId);
      } else {
        // A re-import that failed leaves the Rulebook as it was.
        inTransaction(rt, () => {
          dropLeftovers(rt, rulebookId);
          rt.storage.prepare("UPDATE rulebook SET problem = ? WHERE id = ?").run((error as Error).message, rulebookId);
        });
      }
    } catch {
      // Storage is gone (the server stopped, or a test ended): nothing left to record.
    }
  }
}

function insertRule(rt: Runtime, rulebookId: number, documentId: number, position: number, draft: Draft): number {
  return Number(
    rt.storage
      .prepare("INSERT INTO rule (rulebook_id, document_id, position, path, kind, paragraphs, clause) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(rulebookId, documentId, position, JSON.stringify(draft.path), draft.kind, JSON.stringify(draft.paragraphs), draft.clause ?? null)
      .lastInsertRowid,
  );
}

/** What a Rule says: its paragraphs' text, regardless of the pages they are on. */
function wording(paragraphs: Paragraph[]): string {
  return JSON.stringify(paragraphs.map((p) => [p.text, !!p.example]));
}

/**
 * Moves a replaced document's Rules onto the Rules built from its replacement.
 * A Rule is found again by its heading path and kind, or else by its wording
 * (a heading renamed in review, or moved). Found Rules keep their identity;
 * the rest are removed and the new ones added.
 */
function reconcileRules(rt: Runtime, rulebookId: number, oldDocument: number, newDocument: number, drafts: Draft[], changes: Changes) {
  const old = (rt.storage.prepare("SELECT * FROM rule WHERE document_id = ? ORDER BY position").all(oldDocument) as RuleRow[]).map((row) => ({
    row,
    wording: wording(JSON.parse(row.paragraphs)),
  }));
  const found = new Map<number, (typeof old)[number]>();
  const taken = new Set<number>();
  const match = (fits: (o: (typeof old)[number], draft: Draft) => boolean) =>
    drafts.forEach((draft, i) => {
      if (found.has(i)) return;
      const o = old.find((o) => !taken.has(o.row.id) && fits(o, draft));
      if (o) {
        found.set(i, o);
        taken.add(o.row.id);
      }
    });
  match((o, draft) => o.row.kind === draft.kind && o.row.path === JSON.stringify(draft.path));
  match((o, draft) => o.wording === wording(draft.paragraphs));

  drafts.forEach((draft, i) => {
    const o = found.get(i);
    if (!o) return insertRule(rt, rulebookId, newDocument, i, draft);
    if (o.wording === wording(draft.paragraphs)) {
      // Unchanged: keep the heading path (it may have been fixed in review); pages may have moved.
      rt.storage
        .prepare("UPDATE rule SET document_id = ?, position = ?, paragraphs = ?, clause = ? WHERE id = ?")
        .run(newDocument, i, JSON.stringify(draft.paragraphs), draft.clause ?? null, o.row.id);
    } else {
      rt.storage
        .prepare("UPDATE rule SET document_id = ?, position = ?, path = ?, kind = ?, paragraphs = ?, clause = ? WHERE id = ?")
        .run(newDocument, i, JSON.stringify(draft.path), draft.kind, JSON.stringify(draft.paragraphs), draft.clause ?? null, o.row.id);
      changes.changed(o.row.id);
    }
  });
  for (const { row } of old) {
    if (taken.has(row.id)) continue;
    changes.removed(row.id);
    rt.storage.prepare("DELETE FROM rule WHERE id = ?").run(row.id);
  }
}

/** Rules in document order, then in order within each document. */
function renumberRules(rt: Runtime, rulebookId: number) {
  const ids = rt.storage
    .prepare(
      `SELECT r.id FROM rule r JOIN rulebook_document d ON d.id = r.document_id
       WHERE r.rulebook_id = ? ORDER BY d.position, d.id, r.position, r.id`,
    )
    .all(rulebookId) as { id: number }[];
  const update = rt.storage.prepare("UPDATE rule SET position = ? WHERE id = ?");
  ids.forEach(({ id }, position) => update.run(position, id));
}

// ---- Errata and changes to Rules ----

/** Records, as Rules are rewritten, which changed and which were removed. */
type Changes = { changed(ruleId: number): void; removed(ruleId: number): void };

/**
 * Rewrites a Rulebook's Rules in one transaction, then links its errata and
 * clause references and exceptions again, and records what changed: Rules whose text changed or that were removed,
 * and Rules whose errata were added, changed or lost (errata win over them,
 * so what they say changed too). `linked` hears how long linking took.
 */
function changingRules<T>(rt: Runtime, rulebookId: number, work: (changes: Changes) => T, linked?: (ms: number) => void): T {
  const recorded: number[] = [];
  const result = inTransaction(rt, () => {
    const at = rt.now().toISOString();
    const changed = new Set<number>();
    const removed = new Set<number>();
    const linksBefore = errataLinks(rt, rulebookId);
    const result = work({ changed: (id) => changed.add(id), removed: (id) => removed.add(id) });

    const linking = stopwatch(rt);
    linkErrata(rt, rulebookId);
    linkClauses(rt, rulebookId);
    linked?.(linking());
    const linksAfter = errataLinks(rt, rulebookId);
    const corrected = new Set([...linksBefore.values(), ...linksAfter.values()]);
    for (const ruleId of corrected) {
      const before = [...linksBefore].filter(([, c]) => c === ruleId).map(([e]) => e);
      const after = [...linksAfter].filter(([, c]) => c === ruleId).map(([e]) => e);
      const same = before.length === after.length && after.every((e) => before.includes(e) && !changed.has(e));
      if (!same && !removed.has(ruleId)) changed.add(ruleId);
    }

    const record = rt.storage.prepare("INSERT INTO rule_change (rulebook_id, rule_id, change, at) VALUES (?, ?, ?, ?)");
    for (const id of changed) if (!removed.has(id)) record.run(rulebookId, id, "changed", at);
    for (const id of removed) record.run(rulebookId, id, "removed", at);
    recorded.push(...changed, ...removed);
    return result;
  });
  // Answers citing these Rules may be out of date now: their Threads are pushed to every phone.
  rulesChanged(recorded, rt);
  return result;
}

/** Errata Rule → the Rule it corrects. */
function errataLinks(rt: Runtime, rulebookId: number): Map<number, number> {
  const rows = rt.storage.prepare("SELECT id, corrects FROM rule WHERE rulebook_id = ? AND corrects IS NOT NULL").all(rulebookId) as {
    id: number;
    corrects: number;
  }[];
  return new Map(rows.map((r) => [r.id, r.corrects]));
}

/** Links every errata Rule of the Rulebook to the Rule it corrects, without asking (see rulebook/errata.ts). */
function linkErrata(rt: Runtime, rulebookId: number) {
  const rows = rt.storage.prepare("SELECT * FROM rule WHERE rulebook_id = ?").all(rulebookId) as RuleRow[];
  const drafts = rows.map((r) => ({ id: r.id, path: JSON.parse(r.path) as string[], kind: r.kind, paragraphs: JSON.parse(r.paragraphs) as Paragraph[] }));
  // A clause Rule is named by its number ("9.2.9"), as errata of numbered Rulebooks cite it.
  const candidates = rows
    .filter((r) => r.kind !== "errata")
    .map((r) => {
      const path = JSON.parse(r.path) as string[];
      const pages = (JSON.parse(r.paragraphs) as Paragraph[]).map((p) => p.page);
      return { id: r.id, path: r.clause ? [...path.slice(0, -1), r.clause] : path, pages };
    });
  const update = rt.storage.prepare("UPDATE rule SET corrects = ? WHERE id = ?");
  for (const draft of drafts) {
    update.run(draft.kind === "errata" ? (correctedRule(draft, candidates) ?? null) : null, draft.id);
  }
}

/** Links Rules citing clause numbers, and faction Rules to the general Rules they change (see rulebook/links.ts). */
function linkClauses(rt: Runtime, rulebookId: number) {
  const rows = ruleRows(rulebookId);
  rt.storage.prepare("DELETE FROM rule_link WHERE rule_id IN (SELECT id FROM rule WHERE rulebook_id = ?)").run(rulebookId);
  const drafts = rows.map((r) => ({
    path: JSON.parse(r.path) as string[],
    kind: r.kind,
    paragraphs: JSON.parse(r.paragraphs) as Paragraph[],
    clause: r.clause ?? undefined,
  }));
  const insert = rt.storage.prepare("INSERT INTO rule_link (rule_id, target_id, kind) VALUES (?, ?, ?)");
  for (const { from, to, kind } of linkRules(drafts)) insert.run(rows[from].id, rows[to].id, kind);
}

/**
 * Which of these Rules changed or were removed after `since`: by a re-import,
 * by errata added, changed or lost, or by edits in a later outline review.
 * Threads (#33) mark an answer "may be out of date" when a Rule it cites is
 * listed. Each Rule is listed once, with its latest change ("removed" wins).
 */
export function ruleChangesSince(ruleIds: number[], since: Date): { rule: number; change: "changed" | "removed"; at: string }[] {
  if (ruleIds.length === 0) return [];
  const rows = runtime()
    .storage.prepare(
      `SELECT rule_id AS rule, MAX(change) AS change, MAX(at) AS at FROM rule_change
       WHERE rule_id IN (${ruleIds.map(() => "?").join(", ")}) AND at > ?
       GROUP BY rule_id ORDER BY rule_id`,
    )
    .all(...ruleIds, since.toISOString()) as { rule: number; change: "changed" | "removed"; at: string }[];
  return rows.map((r) => ({ ...r }));
}

// ---- Outline review ----

function ruleInReview(ruleId: number): { rule: RuleRow; rulebook: RulebookRow } {
  const storage = runtime().storage;
  const rule = storage.prepare("SELECT * FROM rule WHERE id = ?").get(ruleId) as RuleRow | undefined;
  if (!rule) throw new ApiError(404, "No such Rule");
  const rulebook = rulebookById(rule.rulebook_id)!;
  if (rulebook.status !== "review" || jobs().has(rulebook.id)) {
    throw new ApiError(409, "The outline can only be changed while it is in review");
  }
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
  return toRulebook(rulebookById(row.rulebook_id)!).rules.find((r) => r.id === ruleId)!;
}

/** Fix a Rule's heading path (errata are linked again: a path names what an errata note corrects). */
export function renameRule(ruleId: number, path: unknown): RuleView {
  const { rule } = ruleInReview(ruleId);
  const clean = cleanPath(path);
  const rt = runtime();
  changingRules(rt, rule.rulebook_id, () => {
    rt.storage.prepare("UPDATE rule SET path = ? WHERE id = ?").run(JSON.stringify(clean), rule.id);
  });
  return ruleView(rule.id);
}

/**
 * Rename a heading everywhere it appears in the outline's heading paths, or
 * remove it from them (`to` empty), e.g. a garbled cover title above every Rule.
 * Errata are linked again, as for one Rule's path.
 */
export function renameHeading(whose: GameOrExpansion, heading: unknown, to: unknown): RulebookView {
  requireGameOrExpansion(whose);
  const row = rulebookRow(whose);
  if (!row) throw new ApiError(404, "No Rulebook is attached");
  if (typeof heading !== "string" || !heading.trim() || typeof to !== "string") {
    throw new ApiError(400, "Name the heading and what to rename it to (empty to remove it)");
  }
  const from = cleanPath([heading])[0];
  const name = to.trim() ? cleanPath([to])[0] : null;
  if (toRulebook(row).status !== "review") throw new ApiError(409, "The outline can only be changed while it is in review");
  const rt = runtime();
  const rows = ruleRows(row.id).flatMap((rule) => {
    const path = JSON.parse(rule.path) as string[];
    return path.includes(from) ? [{ id: rule.id, path: path.flatMap((h) => (h !== from ? [h] : name ? [name] : [])) }] : [];
  });
  if (rows.length === 0) throw new ApiError(404, `No Rule has the heading "${from}"`);
  if (rows.some((r) => r.path.length === 0)) {
    throw new ApiError(400, `Some Rules have no other heading than "${from}": rename it instead`);
  }
  changingRules(rt, row.id, () => {
    const update = rt.storage.prepare("UPDATE rule SET path = ? WHERE id = ?");
    for (const r of rows) update.run(JSON.stringify(r.path), r.id);
  });
  return toRulebook(rulebookById(row.id)!);
}

/** Merge a Rule into the Rule before it (same document); returns the merged Rule. */
export function mergeRule(ruleId: number): RuleView {
  const { rule } = ruleInReview(ruleId);
  const rt = runtime();
  const previous = rt.storage
    .prepare("SELECT * FROM rule WHERE rulebook_id = ? AND position < ? ORDER BY position DESC LIMIT 1")
    .get(rule.rulebook_id, rule.position) as RuleRow | undefined;
  if (!previous || previous.document_id !== rule.document_id) {
    throw new ApiError(400, "Only a Rule that follows another in the same document can be merged into it");
  }
  const paragraphs = [...JSON.parse(previous.paragraphs), ...JSON.parse(rule.paragraphs)];
  changingRules(rt, rule.rulebook_id, (changes) => {
    rt.storage.prepare("UPDATE rule SET paragraphs = ? WHERE id = ?").run(JSON.stringify(paragraphs), previous.id);
    rt.storage.prepare("DELETE FROM rule WHERE id = ?").run(rule.id);
    changes.changed(previous.id);
    changes.removed(rule.id);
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
  const rt = runtime();
  const id = changingRules(rt, rule.rulebook_id, (changes) => {
    rt.storage.prepare("UPDATE rule SET position = position + 1 WHERE rulebook_id = ? AND position > ?").run(rule.rulebook_id, rule.position);
    rt.storage.prepare("UPDATE rule SET paragraphs = ? WHERE id = ?").run(JSON.stringify(paragraphs.slice(0, at)), rule.id);
    changes.changed(rule.id);
    return insertRule(rt, rule.rulebook_id, rule.document_id, rule.position + 1, {
      path: newPath,
      kind: rule.kind,
      paragraphs: paragraphs.slice(at),
    });
  });
  return [ruleView(rule.id), ruleView(id)];
}

/** Delete a Rule from the outline (e.g. a stray heading that isn't a rule). */
export function deleteRule(ruleId: number): void {
  const { rule } = ruleInReview(ruleId);
  const rt = runtime();
  changingRules(rt, rule.rulebook_id, (changes) => {
    rt.storage.prepare("DELETE FROM rule WHERE id = ?").run(rule.id);
    changes.removed(rule.id);
  });
}

/**
 * Accept the outline, as reviewed or as the app guessed it. This turns the
 * Game's rules features on.
 */
export function acceptRulebook(whose: GameOrExpansion): RulebookView {
  requireGameOrExpansion(whose);
  const row = rulebookRow(whose);
  if (!row) throw new ApiError(404, "No Rulebook is attached");
  const status = toRulebook(row).status;
  if (status !== "review") throw new ApiError(409, status === "accepted" ? "Already accepted" : "The import has not finished");
  runtime().storage.prepare("UPDATE rulebook SET status = 'accepted', accepted = 1 WHERE id = ?").run(row.id);
  embedRules(runtime(), row.id);
  return toRulebook(rulebookRow(whose)!);
}

/** Embed an accepted Rulebook's Rules for search ahead of the first search, recording how long it took. */
function embedRules(rt: Runtime, rulebookId: number) {
  const rules = rulesOf(rulebookId, documentsOf(rulebookId).filter((d) => d.pages !== null));
  void warmUp(rt, rules, DEFAULT_SEARCH).then((ms) => {
    if (ms === null || !isRunning(rt)) return;
    rt.storage
      .prepare("UPDATE rulebook SET timing = json_set(timing, '$.embed', ?) WHERE id = ? AND timing IS NOT NULL")
      .run(ms, rulebookId);
  });
}

/**
 * A Game's or Expansion's Rules, for the rules features (browsing, search,
 * Questions). Refused until the Rulebook's outline is accepted; after that,
 * served through later re-imports and reviews. Errata Rules are among them,
 * and each corrected Rule lists its `errata`, which win over its text.
 */
export function acceptedRules(whose: GameOrExpansion): RuleView[] {
  requireGameOrExpansion(whose);
  const row = rulebookRow(whose);
  if (!row) throw new ApiError(404, "No Rulebook is attached");
  if (row.accepted !== 1) throw new ApiError(409, "The Rulebook's outline has not been accepted yet");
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
