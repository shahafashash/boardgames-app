import "server-only";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Docling, seen from the app: a process that turns one PDF into Docling JSON and
 * page images (python/docling_extract.py; faked in tests by test/fake-docling.mjs),
 * and the reading of that JSON into a flat stream of Items in reading order.
 */

/** What Rules are built from: one piece of a document's body, in reading order. */
export type Item =
  | { kind: "heading" | "text" | "list_item"; text: string; page: number }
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
  prov?: { page_no: number; bbox?: Box }[];
  data?: { table_cells: { text: string; start_row_offset_idx: number; start_col_offset_idx: number }[] };
};
export type DoclingDocument = {
  body: Node;
  texts?: Node[];
  groups?: Node[];
  tables?: Node[];
  pictures?: Node[];
  pages: Record<string, { page_no: number; size?: { width: number; height: number } }>;
};

export type Extraction = { document: DoclingDocument; pageCount: number; dir: string };

/**
 * Run Docling on one PDF, writing doc.json and page-N.png into `outDir`.
 * Rejects with Docling's own last words when the process fails.
 */
export async function extract(command: string[], pdf: string, outDir: string): Promise<Extraction> {
  const [program, ...args] = command;
  await new Promise<void>((resolve, reject) => {
    const child = spawn(program, [...args, outDir, pdf], { stdio: ["ignore", "ignore", "pipe"] });
    let errors = "";
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      errors = (errors + chunk).slice(-4000);
    });
    child.on("error", (error) => reject(new Error(`Docling could not start (${error.message}); see the README to set it up`)));
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(lastLine(errors) || `Docling exited with ${code}`))));
  });
  const document = JSON.parse(await readFile(join(outDir, "doc.json"), "utf8")) as DoclingDocument;
  return { document, pageCount: Object.keys(document.pages ?? {}).length, dir: outDir };
}

function lastLine(text: string) {
  return text.trim().split("\n").at(-1)?.trim() ?? "";
}

const SKIPPED_LABELS = new Set(["page_header", "page_footer", "picture", "chart"]);
const NOISE = /^[\W\d_]{0,6}$/; // stray icons, page numbers
const BULLET = /^[•·◦▪●\-–*]$/;

/**
 * The document's body in reading order: a depth-first walk of `body.children`,
 * into groups and pictures (Docling reads text, even headings, off images), skipping
 * furniture (page headers and footers), text placed outside its page (hidden or
 * clipped), and noise. A list item's `marker` is read with its text, because
 * Docling often moves a clause number into the marker.
 */
export function readItems(doc: DoclingDocument): Item[] {
  const items: Item[] = [];
  const visit = (ref: Ref) => {
    const node = resolve(doc, ref.$ref);
    if (!node || (node.content_layer && node.content_layer !== "body")) return;
    const page = node.prov?.[0]?.page_no;
    if (node.label === "table") {
      if (page !== undefined && node.data) items.push({ kind: "table", rows: tableRows(node.data.table_cells), page });
      return;
    }
    if (node.text !== undefined && page !== undefined && !SKIPPED_LABELS.has(node.label ?? "") && onPage(doc, node)) {
      const marker = node.marker && !BULLET.test(node.marker.trim()) ? node.marker.trim() : "";
      const text = `${marker} ${node.text}`.replace(/\s+/g, " ").trim();
      if (!NOISE.test(text)) {
        const kind = node.label === "section_header" || node.label === "title" ? "heading" : node.label === "list_item" ? "list_item" : "text";
        items.push({ kind, text, page });
      }
    }
    for (const child of node.children ?? []) visit(child);
  };
  for (const child of doc.body.children ?? []) visit(child);
  return items;
}

function resolve(doc: DoclingDocument, ref: string): Node | undefined {
  const [, array, index] = ref.split("/");
  const list = (doc as unknown as Record<string, Node[] | undefined>)[array];
  return Array.isArray(list) ? list[Number(index)] : undefined;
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

function tableRows(cells: { text: string; start_row_offset_idx: number; start_col_offset_idx: number }[]): string[][] {
  const rows = new Map<number, { col: number; text: string }[]>();
  for (const cell of cells) {
    const row = rows.get(cell.start_row_offset_idx) ?? [];
    if (!row.some((c) => c.col === cell.start_col_offset_idx)) row.push({ col: cell.start_col_offset_idx, text: cell.text.trim() });
    rows.set(cell.start_row_offset_idx, row);
  }
  return [...rows.entries()].sort(([a], [b]) => a - b).map(([, row]) => row.sort((a, b) => a.col - b.col).map((c) => c.text));
}
