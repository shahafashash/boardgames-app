// Reading Docling's JSON: its lines in reading order, each with its page and place.
import type { Area } from "../../shared/rules.ts";

export type Line = {
  /** A section header or title, or a list item, or anything else; a table is its rows, "a | b". */
  kind: "heading" | "item" | "text" | "table";
  /** Docling often moves a number out of the text into `marker`; here they are together again. */
  text: string;
  /** Docling's marker, when it is part of `text`; empty for a bullet. */
  marker: string;
  area: Area | null;
  /** Printed within a picture: a card's words, a diagram's labels, or a heading Docling took for part of one. */
  pictured: boolean;
};

type Ref = { $ref: string };
type Prov = { page_no: number; bbox: { l: number; t: number; r: number; b: number; coord_origin?: string } };
type Node = {
  label?: string;
  text?: string;
  marker?: string;
  children?: Ref[];
  prov?: Prov[];
  data?: { table_cells: { text: string; start_row_offset_idx: number; start_col_offset_idx: number }[] };
};
export type DoclingDocument = {
  body: Node;
  pages?: Record<string, { size: { width: number; height: number } }>;
  texts?: Node[];
  tables?: Node[];
  groups?: Node[];
  pictures?: Node[];
};

/** Running heads and page numbers are not the book's text. */
const FURNITURE = new Set(["page_header", "page_footer"]);
/** A marker with a number or letter in it is the text's own; "•" and "-" are only bullets. */
const NUMBERED_MARKER = /[\p{L}\p{N}]/u;

function areaOf(document: DoclingDocument, node: Node): Area | null {
  const prov = node.prov?.[0];
  const size = prov && document.pages?.[prov.page_no]?.size;
  if (!prov || !size) return null;
  const { l, t, r, b, coord_origin } = prov.bbox;
  const fromTop = (y: number) => (coord_origin === "BOTTOMLEFT" ? size.height - y : y) / size.height;
  return { page: prov.page_no, x0: l / size.width, y0: fromTop(t), x1: r / size.width, y1: fromTop(b) };
}

function rows(node: Node) {
  const table: string[][] = [];
  for (const cell of node.data?.table_cells ?? []) (table[cell.start_row_offset_idx] ??= [])[cell.start_col_offset_idx] = cell.text.trim();
  return table.map((row) => row.filter(Boolean).join(" | ")).join("\n");
}

/** Every line of the book, following the body tree, which keeps columns in order. */
export function lines(document: DoclingDocument): Line[] {
  const found: Line[] = [];
  function visit(ref: Ref, pictured: boolean) {
    const [, group, index] = ref.$ref.split("/");
    const node = document[group as "texts" | "tables" | "groups" | "pictures"]![Number(index)]!;
    if (FURNITURE.has(node.label!)) return;
    const table = group === "tables";
    const marker = NUMBERED_MARKER.test(node.marker ?? "") ? node.marker!.trim() : "";
    const own = table ? rows(node) : (node.text ?? "").trim();
    const text = marker && !own.startsWith(marker) ? `${marker} ${own}` : own;
    const kind = table ? "table" : node.label === "section_header" || node.label === "title" ? "heading" : node.label === "list_item" ? "item" : "text";
    if (text && (table || group === "texts")) found.push({ kind, text, marker, area: areaOf(document, node), pictured });
    // Text inside a picture or a group is still the book's.
    if (!table) node.children?.forEach((child) => visit(child, pictured || group === "pictures"));
  }
  document.body.children?.forEach((ref) => visit(ref, false));
  return found;
}
