import "server-only";
import { spawn } from "node:child_process";
import { readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { fontSize, headingLevels, type ContentsEntry, type HeadingFacts } from "./levels";
import { isContentsTable } from "./rules";

/**
 * Docling, seen from the app: a process that turns one PDF into Docling JSON and
 * page images (python/docling_extract.py; faked in tests by test/fake-docling.mjs),
 * and the reading of that JSON into a flat stream of Items in reading order.
 */

/**
 * What Rules are built from: one piece of a document's body, in reading order.
 * A heading's `level` (1 = top) is the app's guess at how it nests (levels.ts).
 */
export type Item =
  | { kind: "heading"; text: string; page: number; level: number }
  | { kind: "text" | "list_item"; text: string; page: number }
  | { kind: "table"; rows: string[][]; page: number };

/** The parts of a DoclingDocument the app reads. */
type Ref = { $ref: string };
type Box = { l: number; t: number; r: number; b: number; coord_origin?: string };
type Node = {
  self_ref: string;
  children?: Ref[];
  label?: string;
  content_layer?: string;
  text?: string;
  marker?: string;
  /** A section header's level, when Docling gives one. */
  level?: number;
  prov?: { page_no: number; bbox?: Box }[];
  data?: { table_cells: Cell[] };
};
type Cell = { text: string; start_row_offset_idx: number; start_col_offset_idx: number; bbox?: Box };
export type DoclingDocument = {
  body: Node;
  texts?: Node[];
  groups?: Node[];
  tables?: Node[];
  pictures?: Node[];
  pages: Record<string, { page_no: number; size?: { width: number; height: number } }>;
};

export type Extraction = { document: DoclingDocument; pageCount: number; dir: string };

/** Docling could not read the PDF at `index` (or could not start: index 0). */
export class ExtractionError extends Error {
  constructor(
    readonly index: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Run Docling once on these PDFs, in order, writing each one's doc.json and
 * page-N.png into its `outDir` (one run, so Docling loads its models once).
 * Rejects with an ExtractionError naming the first PDF not read, with
 * Docling's own last words.
 */
export async function extract(command: string[], documents: { pdf: string; outDir: string }[]): Promise<Extraction[]> {
  const [program, ...args] = command;
  // A doc.json left from an earlier run must not pass for this run's.
  await Promise.all(documents.map((d) => rm(join(d.outDir, "doc.json"), { force: true })));
  const pairs = documents.flatMap((d) => [d.outDir, d.pdf]);
  const failed = await new Promise<string | null>((resolve) => {
    const child = spawn(program, [...args, ...pairs], { stdio: ["ignore", "ignore", "pipe"] });
    let errors = "";
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      errors = (errors + chunk).slice(-4000);
    });
    child.on("error", (error) => resolve(`Docling could not start (${error.message}); see the README to set it up`));
    child.on("close", (code) => resolve(code === 0 ? null : lastLine(errors) || `Docling exited with ${code}`));
  });
  const extractions: Extraction[] = [];
  for (const [index, { outDir }] of documents.entries()) {
    let json: string;
    try {
      json = await readFile(join(outDir, "doc.json"), "utf8");
    } catch {
      throw new ExtractionError(index, failed ?? "Docling wrote no result");
    }
    const document = JSON.parse(json) as DoclingDocument;
    extractions.push({ document, pageCount: Object.keys(document.pages ?? {}).length, dir: outDir });
  }
  if (failed) throw new ExtractionError(documents.length - 1, failed);
  return extractions;
}

function lastLine(text: string) {
  return text.trim().split("\n").at(-1)?.trim() ?? "";
}

const SKIPPED_LABELS = new Set(["page_header", "page_footer", "picture", "chart"]);
const NOISE = /^[\W\d_]{0,6}$/; // stray icons, page numbers
const BULLET = /^[•·◦▪●\-–*]$/;
/** A list bullet Docling left in front of a heading ("· Start of Turn"); "-1 Strength" keeps its sign. */
const LEADING_BULLET = /^[•·◦▪●\-–*]\s+/;

/**
 * The document's body in reading order: a depth-first walk of `body.children`,
 * into groups and pictures (Docling reads text, even headings, off images), skipping
 * furniture (page headers and footers), text placed outside its page (hidden or
 * clipped), and noise. A list item's `marker` is read with its text, because
 * Docling often moves a clause number into the marker. Headings get their
 * guessed level, from their section header level, the contents page and their size.
 */
export function readItems(doc: DoclingDocument): Item[] {
  const items: Item[] = [];
  const headings: { item: Item & { kind: "heading" }; facts: HeadingFacts }[] = [];
  const contents: ContentsEntry[] = [];
  let inContents = false;
  const visit = (ref: Ref) => {
    const node = resolve(doc, ref.$ref);
    if (!node || (node.content_layer && node.content_layer !== "body")) return;
    const page = node.prov?.[0]?.page_no;
    if (node.label === "document_index") {
      // Docling's contents table: it tells how headings nest, and is not a Rule.
      if (node.data) contents.push(...contentsRows(node.data.table_cells));
      return;
    }
    if (node.label === "table") {
      if (page === undefined || !node.data) return;
      const table = { kind: "table" as const, rows: tableRows(node.data.table_cells), page };
      if (isContentsTable(table)) contents.push(...contentsRows(node.data.table_cells));
      items.push(table);
      return;
    }
    if (node.text !== undefined && page !== undefined && !SKIPPED_LABELS.has(node.label ?? "") && onPage(doc, node)) {
      const marker = node.marker && !BULLET.test(node.marker.trim()) ? node.marker.trim() : "";
      const text = `${marker} ${node.text}`.replace(/\s+/g, " ").trim();
      if (!NOISE.test(text)) {
        if (node.label === "section_header" || node.label === "title") {
          const item = { kind: "heading" as const, text: text.replace(LEADING_BULLET, ""), page, level: 1 };
          const box = node.prov?.[0]?.bbox;
          headings.push({ item, facts: { text, title: node.label === "title", page, level: node.level, size: box && fontSize(text, box) } });
          items.push(item);
          inContents = CONTENTS_HEADING.test(text);
        } else {
          items.push({ kind: node.label === "list_item" ? "list_item" : "text", text, page });
          const entry = inContents ? contentsEntry(text, node.prov?.[0]?.bbox) : undefined;
          if (entry) contents.push(entry);
        }
      }
    }
    const children = node.label === "picture" && coversPage(doc, node) ? inReadingOrder(doc, node.children ?? []) : (node.children ?? []);
    for (const child of children) visit(child);
  };
  for (const child of doc.body.children ?? []) visit(child);
  const levels = headingLevels(
    headings.map((h) => h.facts),
    contents,
  );
  headings.forEach((h, i) => (h.item.level = levels[i]));
  return items;
}

/** "Contents", or a cover title run together with it ("Learning to Play Table of Contents"). */
const CONTENTS_HEADING = /^(contents|table of contents)\b|\btable of contents$/i;
/** A contents line: the heading it lists, a dot leader, and a page number. */
const CONTENTS_LINE = /^(.*?\S)[\s.·…_-]*\d+$/;

function contentsEntry(text: string, box?: Box): ContentsEntry | undefined {
  const title = CONTENTS_LINE.exec(text)?.[1];
  return title ? { text: title, indent: box?.l } : undefined;
}

/** A contents table's rows: the first cell that is not a page number names the heading. */
function contentsRows(cells: Cell[]): ContentsEntry[] {
  const rows = new Map<number, Cell[]>();
  for (const cell of cells) rows.set(cell.start_row_offset_idx, [...(rows.get(cell.start_row_offset_idx) ?? []), cell]);
  return [...rows.values()].flatMap((row) => {
    const cell = row.sort((a, b) => a.start_col_offset_idx - b.start_col_offset_idx).find((c) => !/^\s*\d*\s*$/.test(c.text));
    const title = cell && (CONTENTS_LINE.exec(cell.text.trim())?.[1] ?? cell.text.trim());
    return title ? [{ text: title, indent: cell.bbox?.l }] : [];
  });
}

function resolve(doc: DoclingDocument, ref: string): Node | undefined {
  const [, array, index] = ref.split("/");
  const list = (doc as unknown as Record<string, Node[] | undefined>)[array];
  return Array.isArray(list) ? list[Number(index)] : undefined;
}

/** A picture this share of its page or bigger is artwork the page is laid out over. */
const BACKDROP = 0.5;
/** Boxes whose tops are within this many points are one row. */
const SAME_ROW = 5;

/** Whether a picture covers most of its page (Docling then reads the page's text as its children). */
function coversPage(doc: DoclingDocument, node: Node): boolean {
  const prov = node.prov?.[0];
  const size = prov && doc.pages?.[String(prov.page_no)]?.size;
  if (!prov?.bbox || !size) return false;
  const area = Math.abs(prov.bbox.r - prov.bbox.l) * Math.abs(prov.bbox.t - prov.bbox.b);
  return area >= BACKDROP * size.width * size.height;
}

/**
 * A backdrop picture's children in reading order: Docling keeps them in no
 * useful order, so they are read in rows from the top of the page, each row
 * left to right.
 */
function inReadingOrder(doc: DoclingDocument, refs: Ref[]): Ref[] {
  const placed = refs.map((ref) => {
    const prov = placement(doc, resolve(doc, ref.$ref));
    const height = (prov && doc.pages?.[String(prov.page_no)]?.size?.height) ?? 0;
    const box = prov?.bbox;
    const top = !box ? Infinity : box.coord_origin === "BOTTOMLEFT" ? height - box.t : box.t;
    return { ref, top, left: box?.l ?? 0 };
  });
  placed.sort((a, b) => a.top - b.top);
  const rows: (typeof placed)[] = [];
  for (const item of placed) {
    const row = rows.at(-1);
    if (row && item.top - row[0].top <= SAME_ROW) row.push(item);
    else rows.push([item]);
  }
  return rows.flatMap((row) => row.sort((a, b) => a.left - b.left)).map((p) => p.ref);
}

/** Where a node is: its own place, or for a group (a list) its first item's. */
function placement(doc: DoclingDocument, node: Node | undefined): { page_no: number; bbox?: Box } | undefined {
  if (!node) return undefined;
  if (node.prov?.[0]) return node.prov[0];
  const first = node.children?.[0];
  return first && placement(doc, resolve(doc, first.$ref));
}

/** Whether the item's box (its centre) lies on the visible page. */
function onPage(doc: DoclingDocument, node: Node): boolean {
  const prov = node.prov?.[0];
  const size = prov && doc.pages?.[String(prov.page_no)]?.size;
  if (!prov?.bbox || !size) return true;
  const x = (prov.bbox.l + prov.bbox.r) / 2;
  const y = (prov.bbox.t + prov.bbox.b) / 2;
  return x >= 0 && x <= size.width && y >= 0 && y <= size.height;
}

function tableRows(cells: Cell[]): string[][] {
  const rows = new Map<number, { col: number; text: string }[]>();
  for (const cell of cells) {
    const row = rows.get(cell.start_row_offset_idx) ?? [];
    if (!row.some((c) => c.col === cell.start_col_offset_idx)) row.push({ col: cell.start_col_offset_idx, text: cell.text.trim() });
    rows.set(cell.start_row_offset_idx, row);
  }
  return [...rows.entries()].sort(([a], [b]) => a - b).map(([, row]) => row.sort((a, b) => a.col - b.col).map((c) => c.text));
}
