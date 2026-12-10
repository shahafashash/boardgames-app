/**
 * The grid kind of Sketch (pure): a small comparison table whose first column
 * names the things compared.
 */

import { emptyDrawing, heightFor, titleHeight, type Drawing } from "./drawing";

export type GridSketch = { title: string; columns: string[]; rows: string[][] };

/** The JSON Schema forced on the model (the spec's grid schema). */
export const gridSchema = {
  type: "object",
  required: ["title", "columns", "rows"],
  properties: {
    title: { type: "string", maxLength: 80 },
    columns: { type: "array", maxItems: 5, items: { type: "string", maxLength: 60 } },
    rows: { type: "array", maxItems: 8, items: { type: "array", maxItems: 5, items: { type: "string", maxLength: 80 } } },
  },
};

export const gridGuide = `Make a small comparison table: 2-5 columns, 2-8 rows, cells under 8 words. The first column names the things compared.
Every row has one cell per column. Only what the Rules say: write "not stated" rather than guess a cell.`;

const str = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** The model's fill, tidied (blank rows dropped); null without columns or rows. */
export function readGrid(raw: unknown): GridSketch | null {
  const a = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const columns = list(a.columns).map(str);
  const rows = list(a.rows)
    .map((r) => list(r).map(str))
    .filter((r) => r.some(Boolean));
  if (columns.length === 0 || rows.length === 0) return null;
  return { title: str(a.title), columns, rows };
}

const CELL_W = 170;

/**
 * A table of cells in equal columns: the header row solid blue, the first
 * column (the things compared) tinted. Each row is as tall as its tallest
 * cell. Rows with too few cells are padded, extra cells dropped (warned).
 */
export function layoutGrid(sketch: GridSketch): Drawing {
  const d = emptyDrawing();
  const n = sketch.columns.length;
  const uneven = sketch.rows.filter((r) => r.length !== n).length;
  const rows = sketch.rows.map((r) => Array.from({ length: n }, (_, i) => r[i] ?? ""));
  let y = titleHeight(sketch.title, n * CELL_W);
  [sketch.columns, ...rows].forEach((row, j) => {
    const size = j === 0 ? "m" : "s";
    const h = Math.max(...row.map((cell) => heightFor(cell, CELL_W, 50, size)));
    row.forEach((cell, i) => {
      d.boxes.push({
        id: `cell-${j}-${i}`,
        role: j === 0 ? "header" : "cell",
        shape: "rectangle",
        x: i * CELL_W,
        y,
        w: CELL_W,
        h,
        label: cell,
        color: j === 0 || i === 0 ? "blue" : "grey",
        fill: j === 0 ? "solid" : i === 0 ? "semi" : "none",
        dash: "draw",
        size,
        verticalAlign: "middle",
      });
    });
    y += h;
  });
  if (sketch.title) d.texts.push({ id: "title", role: "title", x: 0, y: 0, w: n * CELL_W, text: sketch.title, color: "black", size: "l" });
  if (uneven > 0) d.warnings.push(`${uneven} row${uneven === 1 ? "" : "s"} did not have one cell per column`);
  return d;
}
