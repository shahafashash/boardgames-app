// Self-made Rulebook fixtures, written the way Docling's JSON (DoclingDocument) lays
// them out: `body.children` refs in reading order into `texts`, `groups`, `tables` and
// `pictures`, each item with `label`, `content_layer` and `prov` (page and box).
// Never put real Rulebook text here: Rulebooks are copyrighted.
//
//   rulebookPdf("Rules", [
//     [heading("Setup"), text("Each player takes a deck.")],        // page 1
//     [heading("Turns"), listItem("Draw a card.", "1.")],          // page 2
//   ])
// gives a fake PDF for `phone.upload`, which test/fake-docling.mjs "extracts".

/**
 * Where Docling's JSON hints at a heading's place in the outline: `level` (a
 * section header's level, when Docling gives one), `size` (the height of its
 * box, a stand-in for font size; default 16) and `indent` (how far right of the
 * margin its box starts, e.g. an entry on a contents page). `top` places the
 * box that far below the top of the page instead of under the block before.
 */
export type Layout = { level?: number; size?: number; indent?: number; top?: number };

export type Block =
  | ({ kind: "heading" | "title" | "text" | "page_header" | "page_footer" | "caption"; text: string; offPage?: boolean } & Layout)
  | { kind: "list_item"; text: string; marker: string }
  | { kind: "table"; rows: string[][]; contents?: boolean }
  | { kind: "picture"; children: Block[]; page?: boolean };

export const heading = (text: string, layout: Layout = {}): Block => ({ kind: "heading", text, ...layout });
export const title = (text: string, layout: Layout = {}): Block => ({ kind: "title", text, ...layout });
export const text = (text: string, layout: Layout = {}): Block => ({ kind: "text", text, ...layout });
export const listItem = (text: string, marker = "•"): Block => ({ kind: "list_item", text, marker });
export const table = (rows: string[][]): Block => ({ kind: "table", rows });
/** A table Docling recognised as the document's contents (label "document_index"): heading, page. */
export const contentsTable = (rows: string[][]): Block => ({ kind: "table", rows, contents: true });
export const picture = (...children: Block[]): Block => ({ kind: "picture", children });
/**
 * A picture covering the whole page, as Docling reads a page laid out over
 * artwork: the page's text comes as its children, in Docling's own order.
 */
export const backdrop = (...children: Block[]): Block => ({ kind: "picture", children, page: true });
export const pageHeader = (text: string): Block => ({ kind: "page_header", text });
export const pageFooter = (text: string): Block => ({ kind: "page_footer", text });
/** Text outside the visible page, as in a PDF whose layout clips part of a text box. */
export const clipped = (text: string): Block => ({ kind: "text", text, offPage: true });

/** `count` words of filler, e.g. to make a section long enough to be its own Rule. */
export const words = (count: number, word = "lorem") => Array.from({ length: count }, () => word).join(" ");

const WIDTH = 612;
const HEIGHT = 792;
const LABELS = { heading: "section_header", title: "title" } as Record<string, string>;

export function doclingJson(name: string, pages: Block[][]) {
  const texts: any[] = [];
  const groups: any[] = [];
  const tables: any[] = [];
  const pictures: any[] = [];
  const body = { self_ref: "#/body", children: [] as { $ref: string }[], content_layer: "body", label: "unspecified", name: "_root_" };
  const furniture = { self_ref: "#/furniture", children: [] as { $ref: string }[], content_layer: "furniture", label: "unspecified", name: "_root_" };

  pages.forEach((blocks, index) => {
    const pageNo = index + 1;
    let y = HEIGHT - 40;
    const prov = (block: { offPage?: boolean } & Layout, length: number) => {
      const size = block.size ?? 16;
      const top = block.top === undefined ? y : HEIGHT - block.top;
      if (block.top === undefined) y -= size + 4;
      const l = block.offPage ? WIDTH + 30 : 50 + (block.indent ?? 0);
      return [{ page_no: pageNo, bbox: { l, t: top, r: l + 400, b: top - size, coord_origin: "BOTTOMLEFT" }, charspan: [0, length] }];
    };

    const add = (block: Block, parent: { self_ref: string; children: { $ref: string }[] }, layer = "body") => {
      if (block.kind === "table") {
        const ref = `#/tables/${tables.length}`;
        const cells = block.rows.flatMap((row, r) =>
          row.map((cell, c) => ({
            text: cell,
            start_row_offset_idx: r,
            end_row_offset_idx: r + 1,
            start_col_offset_idx: c,
            end_col_offset_idx: c + 1,
            column_header: r === 0,
            row_header: false,
          })),
        );
        tables.push({
          self_ref: ref,
          parent: { $ref: parent.self_ref },
          children: [],
          content_layer: layer,
          label: block.contents ? "document_index" : "table",
          prov: prov({}, 0),
          captions: [],
          references: [],
          footnotes: [],
          data: { table_cells: cells, num_rows: block.rows.length, num_cols: Math.max(0, ...block.rows.map((r) => r.length)) },
        });
        parent.children.push({ $ref: ref });
        return;
      }
      if (block.kind === "picture") {
        const ref = `#/pictures/${pictures.length}`;
        const box = block.page
          ? [{ page_no: pageNo, bbox: { l: 0, t: HEIGHT, r: WIDTH, b: 0, coord_origin: "BOTTOMLEFT" }, charspan: [0, 0] }]
          : prov({}, 0);
        const node = { self_ref: ref, parent: { $ref: parent.self_ref }, children: [] as { $ref: string }[], content_layer: layer, label: "picture", prov: box, captions: [], references: [], footnotes: [], annotations: [] };
        pictures.push(node);
        parent.children.push({ $ref: ref });
        for (const child of block.children) add(child, node, layer);
        return;
      }
      if (block.kind === "list_item") {
        // Docling wraps a run of list items in a "list" group.
        const last = parent.children.at(-1)?.$ref;
        let group = last?.startsWith("#/groups/") ? groups[Number(last.split("/")[2])] : undefined;
        if (!group || group.label !== "list" || group.page !== pageNo) {
          group = { self_ref: `#/groups/${groups.length}`, parent: { $ref: parent.self_ref }, children: [], content_layer: layer, name: "list", label: "list", page: pageNo };
          groups.push(group);
          parent.children.push({ $ref: group.self_ref });
        }
        const ref = `#/texts/${texts.length}`;
        texts.push({ self_ref: ref, parent: { $ref: group.self_ref }, children: [], content_layer: layer, label: "list_item", prov: prov({}, block.text.length), orig: `${block.marker} ${block.text}`, text: block.text, enumerated: block.marker !== "•", marker: block.marker });
        group.children.push({ $ref: ref });
        return;
      }
      const furnitureItem = block.kind === "page_header" || block.kind === "page_footer";
      const target = furnitureItem ? furniture : parent;
      const ref = `#/texts/${texts.length}`;
      const item: any = {
        self_ref: ref,
        parent: { $ref: target.self_ref },
        children: [],
        content_layer: furnitureItem ? "furniture" : layer,
        label: LABELS[block.kind] ?? block.kind,
        prov: prov(block, block.text.length),
        orig: block.text,
        text: block.text,
      };
      if (block.kind === "heading") item.level = block.level ?? 1;
      texts.push(item);
      target.children.push({ $ref: ref });
    };

    for (const block of blocks) add(block, body);
  });

  for (const group of groups) delete group.page;
  return {
    schema_name: "DoclingDocument",
    version: "1.8.0",
    name,
    origin: { mimetype: "application/pdf", binary_hash: 1, filename: `${name}.pdf` },
    furniture,
    body,
    groups,
    texts,
    pictures,
    tables,
    key_value_items: [],
    form_items: [],
    pages: Object.fromEntries(pages.map((_, i) => [String(i + 1), { size: { width: WIDTH, height: HEIGHT }, page_no: i + 1 }])),
  };
}

const PDF_HEADER = "%PDF-1.7 fake Rulebook for tests\n";

/** A fake PDF that the fake Docling turns into these pages. */
export function rulebookPdf(name: string, pages: Block[][]) {
  return { name: `${name}.pdf`, bytes: PDF_HEADER + JSON.stringify({ document: doclingJson(name, pages) }) };
}

/** A fake PDF that Docling fails to read. */
export function unreadablePdf(name: string, reason: string) {
  return { name: `${name}.pdf`, bytes: PDF_HEADER + JSON.stringify({ fail: reason }) };
}
