// A Rule beside its printed page: the page images, what is marked on them, and the way around the book.
import { describe, expect, test } from "vitest";
import { attach, heading, item, para, read, readingTable, rulebook } from "./rulebook.ts";

type Node = { number: string | null; title: string; rule: number | null; children: Node[] };
type Area = { page: number; x0: number; y0: number; x1: number; y1: number };

async function reading(lines: Parameters<typeof rulebook>[0], more: Parameters<typeof rulebook>[1] = {}) {
  const table = await readingTable();
  const { maya, game } = table;
  await attach(maya, game, rulebook(lines, more));
  await read(maya, game);
  const [book] = (await maya("GET", `/api/rules?game=${game}`)).body.books;
  const ids = new Map<string, number>();
  const walk = (list: Node[]) => list.forEach((node) => (node.rule && ids.set(node.number ?? node.title, node.rule), walk(node.children)));
  walk(book.outline);
  const open = async (at: string) => (await maya("GET", `/api/rules/rule?id=${ids.get(at)}`)).body;
  return { ...table, book, ids, open };
}

const thousandths = (area: Area) => [area.page, ...[area.x0, area.y0, area.x1, area.y1].map((n) => Math.round(n * 1000) / 1000)];

describe("the mark on a page", () => {
  test("runs from a Rule's number down to the next Rule or heading in the same column", async () => {
    // The stray numbers stand for a picture: nothing anybody reads, but room on the page.
    const { open } = await reading([
      heading("1. Golden Rules"),
      heading("1.1 Morning"),
      item("1.1.1 Acorns. One each."),
      para("17"),
      para("18"),
      item("1.1.2 Nuts. Two each."),
      para("19"),
      heading("2. The Burrow"),
      item("2.1 Digging. Once."),
      para("20"),
    ]);

    expect((await open("1.1.1")).rule.areas.map(thousandths)).toEqual([[2, 0.067, 0.1, 0.467, 0.171]]);
    expect((await open("1.1.2")).rule.areas.map(thousandths)).toEqual([[2, 0.067, 0.175, 0.467, 0.221]]);
    // The last one in its column ends with its own words.
    expect((await open("2.1")).rule.areas.map(thousandths)).toEqual([[2, 0.067, 0.25, 0.467, 0.269]]);
  });

  test.each([
    ["a narrow heading inside the column", [100, 160] as [number, number], 0.121],
    ["one that only pokes into the column", [250, 560] as [number, number], 0.094],
  ])("under %s ends where it should", async (_, across, bottom) => {
    const { open } = await reading([heading("1. Golden Rules"), item("1.1 Acorns. One each."), para("17"), heading("Aside", { across })]);
    expect(thousandths((await open("1.1")).rule.areas[0])[4]).toBe(bottom);
  });

  test("is not stopped by what is printed in the other column", async () => {
    const { open } = await reading([
      heading("1. Golden Rules"),
      item("1.1 Acorns. One each."),
      item("1.2 Nuts. Two each.", { column: 1 }),
      item("1.3 Shells. Three each.", { column: 1 }),
    ]);
    expect((await open("1.1")).rule.areas.map(thousandths)).toEqual([[2, 0.067, 0.075, 0.467, 0.094]]);
  });
});

describe("around a Rule", () => {
  const lines = [
    heading("1. Golden Rules"),
    item("1.1 Acorns. One each."),
    item("1.2 Nuts. Two each."),
    para("And over the page.", { page: 3 }),
    item("1.3 Shells. Three each.", { page: 3 }),
  ];

  test("the Rules before and after it in book order", async () => {
    const { open, ids } = await reading(lines);
    const step = (number: string, title: string) => ({ id: ids.get(number), number, title });
    expect(await open("1.1")).toMatchObject({ prev: null, next: step("1.2", "Nuts") });
    expect(await open("1.2")).toMatchObject({ prev: step("1.1", "Acorns"), next: step("1.3", "Shells") });
    expect(await open("1.3")).toMatchObject({ next: null });
  });

  test("every page it is on, each with all the Rules printed there", async () => {
    const { open, ids } = await reading(lines);
    const { sheets } = await open("1.2");
    const on = (sheet: { page: number; rules: { id: number; number: string; title: string; areas: Area[] }[] }) => [
      sheet.page,
      ...sheet.rules.map((r) => `${r.number} ${r.title} on ${r.areas.map((a) => a.page).join()}`),
    ];
    expect(sheets.map(on)).toEqual([
      [2, "1.1 Acorns on 2", "1.2 Nuts on 2"],
      [3, "1.2 Nuts on 3", "1.3 Shells on 3"],
    ]);
    expect(sheets[1].rules[1].id).toBe(ids.get("1.3"));
  });
});

describe("a page's image", () => {
  const law = [heading("1. Golden Rules"), item("1.1 Acorns. One each.")];

  test("is kept on the laptop, one for each page, and sent to a signed-in phone", async () => {
    const { maya, book, server } = await reading(law, { pages: 3 });
    for (const page of [1, 3]) {
      const image = await maya("GET", `/api/rules/page?document=${book.id}&page=${page}`);
      expect(image).toMatchObject({ status: 200, type: "image/webp" });
      expect(image.text.endsWith(`page ${page}`)).toBe(true);
    }
    expect((await fetch(`${server.url}/api/rules/page?document=${book.id}&page=1`)).status).toBe(401);
  });

  test.each(["document=99&page=1", "page=1", "document=BOOK", "document=BOOK&page=4", "document=BOOK&page=0", "document=BOOK&page=../1", "document=BOOK&page=1.5"])("there is none for %s", async (asked) => {
    const { maya, book } = await reading(law, { pages: 3 });
    expect((await maya("GET", `/api/rules/page?${asked.replace("BOOK", book.id)}`)).status).toBe(404);
  });

  test("goes with its Game", async () => {
    const { maya, book, game } = await reading(law);
    await maya("POST", "/api/games/remove", { id: game });
    expect((await maya("GET", `/api/rules/page?document=${book.id}&page=1`)).status).toBe(404);
  });
});
