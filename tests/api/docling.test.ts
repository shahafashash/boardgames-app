// What is taken from Docling's JSON, seen as a phone sees it.
import { describe, expect, test } from "vitest";
import { attach, pdf, read, readingTable } from "./rulebook.ts";

/** One 600 by 800 page. Each text is a place in the body; `top` is how far down it is printed. */
const bbox = (top: number) => ({ l: 60, t: top, r: 300, b: top + 16, coord_origin: "TOPLEFT" });
const on = (page: number, top: number) => [{ page_no: page, bbox: bbox(top) }];
const ref = (group: string, at: number) => ({ $ref: `#/${group}/${at}` });

const texts = [
  { label: "title", text: "  1. Golden Rules  ", prov: on(1, 80) },
  { label: "section_header", text: "1.1 Morning", prov: on(1, 120) },
  { label: "list_item", text: "Owls. They hoot.", marker: " 1.1.1 ", prov: on(1, 160) },
  { label: "list_item", text: "First.", marker: "I", prov: on(1, 200) },
  // Nowhere, and on a page Docling says nothing about.
  { label: "text", text: "  Unplaced.  " },
  { label: "text", text: "Off the map.", prov: on(9, 80) },
  { label: "text", marker: "•", text: "Bulleted." },
  { label: "text" },
  { label: "page_header", text: "Running head" },
  { label: "text", text: "Grouped." },
];
const cell = (text: string, row: number, column: number) => ({ text, start_row_offset_idx: row, start_col_offset_idx: column });
const tables = [{ label: "table", data: { table_cells: [cell("  Owl ", 0, 0), cell("", 0, 1), cell("2", 0, 2)] } }, { label: "table" }];

const document = {
  pages: { 1: { size: { width: 600, height: 800 } }, 9: {} },
  texts,
  tables,
  groups: [{ label: "list", text: "A group's name", children: [ref("texts", 9)] }],
  pictures: [],
  body: { children: [...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((at) => ref("texts", at)), ref("tables", 0), ref("tables", 1), ref("groups", 0)] },
};

async function opened(made: unknown) {
  const { maya, game } = await readingTable();
  await attach(maya, game, pdf({ document: made }));
  const [sent] = await read(maya, game);
  return { maya, game, sent };
}

describe("reading Docling's JSON", () => {
  test("text, markers, tables and groups become the Rule, placed where they are printed", async () => {
    const { maya, game } = await opened(document);
    const [book] = (await maya("GET", `/api/rules?game=${game}`)).body.books;
    const clause = book.outline[0].children[0].children[0];
    const { rule } = (await maya("GET", `/api/rules/rule?id=${clause.rule}`)).body;

    expect(book.outline[0]).toMatchObject({ number: "1", title: "Golden Rules" });
    expect(rule).toMatchObject({ number: "1.1.1", title: "Owls", pages: [1], subs: [{ mark: "I", text: "First. Unplaced. Off the map. Bulleted. Grouped." }] });
    expect(rule.text).toBe("They hoot.\nOwl | 2");
    expect(rule.areas).toHaveLength(1);
    expect(rule.areas[0]).toMatchObject({ page: 1, x0: 0.1, y0: 0.2, x1: 0.5 });
  });

  test("a document with nothing in its body has no Rules", async () => {
    const { sent } = await opened({ body: {} });
    expect(sent).toMatchObject({ state: "failed", problem: "no-rules" });
  });
});
