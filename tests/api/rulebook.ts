// Self-made Rulebooks, as Docling would give them, and phones that attach them. No real Rulebook text.
import { fileURLToPath } from "node:url";
import { expect, vi } from "vitest";
import { app, phone } from "./phone.ts";
import type { ServerOptions } from "../../src/server/app.ts";

export const fakeDocling = [process.execPath, fileURLToPath(new URL("../fakes/docling.mjs", import.meta.url))];

type Line = { label?: string; text: string; marker?: string; page?: number; column?: 0 | 1; cells?: string[][]; across?: [number, number]; height?: number; pictured?: boolean };

export const heading = (text: string, more: Partial<Line> = {}): Line => ({ label: "section_header", text, ...more });
export const item = (text: string, more: Partial<Line> = {}): Line => ({ label: "list_item", text, ...more });
export const para = (text: string, more: Partial<Line> = {}): Line => ({ label: "text", text, ...more });
export const table = (cells: string[][], more: Partial<Line> = {}): Line => ({ label: "table", text: "", cells, ...more });

/** Docling's JSON for some lines, laid out down the columns of 600 by 800 pages. */
export function doclingJson(lines: Line[]) {
  const texts: unknown[] = [];
  const tables: unknown[] = [];
  const height = new Map<string, number>();
  const pages: Record<string, unknown> = {};
  const pictures: unknown[] = [];
  const children = lines.map(({ label, text, marker, page = 2, column = 0, cells, across, height: tall = 15, pictured }) => {
    const at = height.get(`${page}/${column}`) ?? 0;
    height.set(`${page}/${column}`, at + 1);
    pages[page] = { size: { width: 600, height: 800 }, page_no: page };
    const [l, r] = across ?? [40 + column * 280, 280 + column * 280];
    const prov = [{ page_no: page, bbox: { l, t: 760 - at * 20, r, b: 760 - at * 20 - tall, coord_origin: "BOTTOMLEFT" } }];
    if (cells) {
      const table_cells = cells.flatMap((row, r) => row.map((cell, c) => ({ text: cell, start_row_offset_idx: r, start_col_offset_idx: c })));
      return { $ref: `#/tables/${tables.push({ label, prov, data: { table_cells }, children: [] }) - 1}` };
    }
    const ref = { $ref: `#/texts/${texts.push({ label, text, marker, prov, children: [] }) - 1}` };
    return pictured ? { $ref: `#/pictures/${pictures.push({ label: "picture", prov, children: [ref] }) - 1}` } : ref;
  });
  return { body: { children }, texts, tables, groups: [], pictures, pages };
}

export const pdf = (script: { pages?: number; document?: unknown; error?: string; hold?: string }) => `%PDF-1.7\n${JSON.stringify(script)}`;

export const rulebook = (lines: Line[], more: { pages?: number; hold?: string } = {}) => pdf({ pages: 3, document: doclingJson(lines), ...more });

/** A small numbered Rulebook about a made-up Game. */
export const numbered = [
  heading("1. Golden Rules"),
  item("Precedence. A card beats this text when they disagree.", { marker: "1.1.1" }),
  heading("1.1 Precedence", { column: 1 }),
];

/** A fresh app that reads with the fake, one signed-in phone, and a Game. */
export async function readingTable(options: Partial<ServerOptions> = {}) {
  const server = await app({ docling: fakeDocling, ...options });
  const maya = phone(server.url);
  await maya("POST", "/api/members", { name: "Maya", pin: "4711" });
  const added = await maya("POST", "/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4 });
  return { server, maya, game: added.body.game.id as number };
}

export type Phone = ReturnType<typeof phone>;

export const attach = (who: Phone, game: number, file: string, name = "Law of Root.pdf") =>
  who("POST", `/api/rulebooks?game=${game}&name=${encodeURIComponent(name)}`, file, { "content-type": "application/pdf" });

export const documents = async (who: Phone, game: number) => (await who("GET", `/api/rulebooks?game=${game}`)).body.documents;

/** Waits for every document of the Game to be done with, and gives them. */
export async function read(who: Phone, game: number) {
  return vi.waitFor(async () => {
    const all = await documents(who, game);
    expect(all.map((d: { state: string }) => d.state)).not.toContain("waiting");
    expect(all.map((d: { state: string }) => d.state)).not.toContain("reading");
    return all;
  }, 10_000);
}
