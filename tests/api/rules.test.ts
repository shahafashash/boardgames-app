// How a numbered Rulebook becomes Rules, seen as a phone sees them.
import { describe, expect, test } from "vitest";
import { attach, heading, item, para, read, readingTable, rulebook, table, type Phone } from "./rulebook.ts";

type Node = { number: string | null; title: string; page: number; rule: number | null; children: Node[] };

/** Attaches a Rulebook of these lines and gives what a phone can then browse. */
async function browse(lines: Parameters<typeof rulebook>[0]) {
  const { maya, game } = await readingTable();
  await attach(maya, game, rulebook(lines));
  const [document] = await read(maya, game);
  const [book] = (await maya("GET", `/api/rules?game=${game}`)).body.books;
  const nodes: Node[] = [];
  const walk = (list: Node[]) => list.forEach((node) => (nodes.push(node), walk(node.children)));
  walk(book?.outline ?? []);
  const rule = async (at: string) => {
    const node = nodes.find((n) => (n.number ?? n.title) === at);
    if (!node?.rule) return null;
    return (await maya("GET", `/api/rules/rule?id=${node.rule}`)).body.rule;
  };
  return { document, book, nodes, rule, maya, game };
}

/** An outline as "number title" lines, indented; a star marks what can be read. */
const contents = (nodes: Node[], depth = 0): string[] =>
  nodes.flatMap((n) => [`${"  ".repeat(depth)}${n.number ?? "-"} ${n.title}${n.rule ? " *" : ""}`, ...contents(n.children, depth + 1)]);

const WORDS = "When the sun rises each player takes one acorn from the shared pile and places it beside their own burrow before anybody else moves at all.";

const golden = [heading("1. Golden Rules")];

describe("a numbered Rulebook", () => {
  test("each three-level clause is one Rule, named by its opening words", async () => {
    const { rule } = await browse([...golden, heading("1.1 Precedence"), item("1.1.1 Cards Beat Text. A card wins when it disagrees with this book.", { page: 3 })]);

    expect(await rule("1.1.1")).toMatchObject({
      number: "1.1.1",
      title: "Cards Beat Text",
      text: "A card wins when it disagrees with this book.",
      path: [
        { number: "1", title: "Golden Rules" },
        { number: "1.1", title: "Precedence" },
      ],
      page: 3,
      pages: [3],
      subs: [],
    });
  });

  test("a colon ends a name, except after a step's number", async () => {
    const { rule } = await browse([...golden, heading("1.1 Battle"), item("1.1.1 Step 5: Count Hits. Both count."), item("1.1.2 Burrow: where you sleep.")]);
    expect(await rule("1.1.1")).toMatchObject({ title: "Step 5: Count Hits", text: "Both count." });
    expect(await rule("1.1.2")).toMatchObject({ title: "Burrow", text: "where you sleep." });
  });

  test.each([
    [13, false],
    [14, true],
  ])("a numbered heading with %i words of its own is a Rule: %s", async (words, isRule) => {
    // "1.1 Morning" is four of the eighteen.
    const { rule } = await browse([...golden, heading("1.1 Morning"), para(Array(words).fill("acorn").join(" ")), item("1.1.1 Acorns. One each.")]);
    expect((await rule("1.1")) !== null).toBe(isRule);
  });

  test("a table of contents is not a Rule", async () => {
    const { nodes } = await browse([heading("Table of Contents", { page: 1 }), para("Golden Rules 2", { page: 1 }), ...golden, heading("1.1 Morning"), item("1.1.1 Acorns. One each.")]);
    expect(nodes.map((n) => n.title)).toEqual(["Golden Rules", "Morning", "Acorns"]);
  });

  test("a number Docling left only in the marker is not lost", async () => {
    const { rule } = await browse([...golden, heading("1.1 Precedence"), item("Cards Beat Text. A card wins.", { marker: "1.1.1" })]);
    expect(await rule("1.1.1")).toMatchObject({ title: "Cards Beat Text", text: "A card wins." });
  });

  test("a number written in both places is read once", async () => {
    const { rule } = await browse([...golden, heading("1.1 Precedence"), item("1.1.1 Cards Beat Text. A card wins.", { marker: "1.1.1" })]);
    expect(await rule("1.1.1")).toMatchObject({ title: "Cards Beat Text", text: "A card wins." });
  });

  test("sub-clauses and tables stay inside their clause", async () => {
    const { rule, nodes } = await browse([
      ...golden,
      heading("1.1 Battle"),
      item("1.1.1 Ambush. The defender may spring one."),
      item("I Foiling. The attacker may foil it."),
      item("II Timing. Before the dice."),
      item("a Early. Not after."),
      item("b Late. Never."),
      para("This goes on from b."),
      item("III Hits. Two of them."),
      table([
        ["Suit", "Reach"],
        ["Fox", "10"],
      ]),
      item("1.1.2 Retreat. Nobody may."),
      item("• a card is not a mark"),
      item("I think the pronoun after a numeral gap stays text"),
    ]);

    const ambush = await rule("1.1.1");
    expect(ambush.subs).toEqual([
      { mark: "I", text: "Foiling. The attacker may foil it." },
      { mark: "II", text: "Timing. Before the dice." },
      { mark: "a", text: "Early. Not after." },
      { mark: "b", text: "Late. Never. This goes on from b." },
      { mark: "III", text: "Hits. Two of them." },
    ]);
    expect(ambush.text).toBe("The defender may spring one.\nSuit | Reach\nFox | 10");
    expect(nodes.map((n) => n.number)).toEqual(["1", "1.1", "1.1.1", "1.1.2"]);
    expect(await rule("1.1.2")).toMatchObject({ text: "Nobody may.\n• a card is not a mark", subs: [{ mark: "I", text: expect.stringContaining("pronoun") }] });
  });

  test("a letter Docling marked as one is a sub-clause without a numeral", async () => {
    const { rule } = await browse([...golden, heading("1.1 Battle"), item("1.1.1 Ambush. Spring one."), item("Early. Not after.", { marker: "a" }), item("a card stays text")]);
    expect((await rule("1.1.1")).subs).toEqual([{ mark: "a", text: "Early. Not after. a card stays text" }]);
  });

  test("a heading is a Rule when it has words of its own, and can be read", async () => {
    const { rule, book } = await browse([
      ...golden,
      heading("1.1 Morning"),
      para(WORDS),
      item("1.1.1 Acorns. One each."),
      heading("1.2 Evening"),
      para("Go to sleep."),
      item("1.2.1 Dreams. Optional."),
    ]);

    expect(contents(book.outline)).toEqual(["1 Golden Rules", "  1.1 Morning *", "    1.1.1 Acorns *", "  1.2 Evening", "    1.2.1 Dreams *"]);
    expect(await rule("1.1")).toMatchObject({ title: "Morning", text: WORDS });
    expect(book.rules).toBe(3);
  });

  test("a two-level number with nothing under it is a clause, however short", async () => {
    const { book } = await browse([...golden, heading("1.1 Morning"), item("1.1.1 Acorns. One each."), heading("G. Glossary"), item("G.1 Burrow: home."), item("G.2 Acorn")]);
    expect(contents(book.outline)).toEqual(["1 Golden Rules", "  1.1 Morning", "    1.1.1 Acorns *", "G Glossary", "  G.1 Burrow *", "  G.2 Acorn *"]);
  });

  test("a heading Docling took for a list item is still a heading", async () => {
    const { book } = await browse([...golden, item("1.1 Morning."), item("1.1.1 Acorns. One each.")]);
    expect(contents(book.outline)).toEqual(["1 Golden Rules", "  1.1 Morning", "    1.1.1 Acorns *"]);
  });

  test("the faction icon doubled after a section's name is left out", async () => {
    const { book } = await browse([heading("1. Eyrie Dynasties EE"), heading("1.1 Roost"), item("1.1.1 Nest. Build one.")]);
    expect(book.outline[0].title).toBe("Eyrie Dynasties");
  });

  test("a clause without a short opening is named by its first words", async () => {
    const long = "A player who has no cards in hand at the start of their own turn draws three of them";
    const { rule } = await browse([...golden, heading("1.1 Morning"), item(`1.1.1 ${long}`)]);
    expect(await rule("1.1.1")).toMatchObject({ title: "A player who has no cards…", text: long });
  });

  test("a reference that starts a line is not a second clause", async () => {
    const { rule, nodes } = await browse([...golden, heading("1.1 Morning"), item("1.1.1 Acorns. One each."), para("1.1.1 applies to guests too."), heading("1. Golden Rules")]);
    expect(nodes.map((n) => n.number)).toEqual(["1", "1.1", "1.1.1"]);
    expect((await rule("1.1.1")).text).toBe("One each.\n1.1.1 applies to guests too.");
  });

  test("index, credits and key-rules pages are not Rules", async () => {
    const { nodes, rule } = await browse([
      ...golden,
      heading("1.1 Morning"),
      item("1.1.1 Acorns. One each."),
      heading("Index", { page: 4 }),
      para("acorns, 1.1.1", { page: 4 }),
      heading("Credits", { page: 4 }),
      para("Drawn by a friend of the burrow.", { page: 4 }),
      heading("Key Rules", { page: 5 }),
      heading("Morning (1.1)", { page: 5 }),
      para(WORDS, { page: 5 }),
    ]);
    expect(nodes.map((n) => n.number)).toEqual(["1", "1.1", "1.1.1"]);
    expect((await rule("1.1.1")).text).toBe("One each.");
  });

  test("questions and answers before the numbers are Rules of their own", async () => {
    const { book, rule } = await browse([
      heading("Reading the Law"),
      para("Numbers in brackets point at other Rules."),
      para("Q1. Who goes first? A1. The youngest."),
      para("Q2: What about ties? A2: Nobody wins."),
      ...golden,
      heading("APPENDICES"),
      heading("1.1 Morning"),
      item("1.1.1 Acorns. One each."),
    ]);
    expect(contents(book.outline)).toEqual(["- Reading the Law *", "- Who goes first? *", "- What about ties? *", "1 Golden Rules", "  1.1 Morning", "    1.1.1 Acorns *"]);
    expect(await rule("Who goes first?")).toMatchObject({ number: null, text: "A1. The youngest.", path: [] });
  });

  test("running heads, page numbers and stray icons are not text", async () => {
    const { rule } = await browse([
      ...golden,
      heading("1.1 Morning"),
      item("1.1.1 Acorns. One each."),
      para("Golden Rules", { label: "page_header" }),
      para("Page 3 of the book", { label: "page_footer" }),
      para("17"),
    ]);
    expect((await rule("1.1.1")).text).toBe("One each.");
  });

  test("a Rule keeps where it is printed, one area for each column of each page", async () => {
    const { rule } = await browse([
      ...golden,
      heading("1.1 Morning"),
      item("1.1.1 Acorns. One each."),
      para("Carried on below."),
      para("And in the next column.", { column: 1 }),
      para("And over the page.", { page: 3 }),
    ]);
    const acorns = await rule("1.1.1");
    expect(acorns.pages).toEqual([2, 3]);
    const rounded = acorns.areas.map((a: Record<string, number>) => Object.values(a).map((n) => Math.round(n * 1000) / 1000));
    expect(rounded).toEqual([
      [2, 0.067, 0.1, 0.467, 0.144],
      [2, 0.533, 0.05, 0.933, 0.069],
      [3, 0.067, 0.05, 0.467, 0.069],
    ]);
  });
});

describe("a Rulebook whose numbers don't make a whole tree", () => {
  test.each([
    ["no numbers at all", [heading("Morning"), para(WORDS)]],
    ["a numbered list and no clauses", [heading("1. Setup"), para(WORDS)]],
    ["a skipped number", [...golden, heading("1.1 Morning"), item("1.1.1 Acorns. One."), item("1.1.3 Nuts. Two.")]],
    ["a number without its parent", [...golden, item("1.2.1 Acorns. One.")]],
  ])("with %s waits for its outline to be checked", async (_, lines) => {
    const { document, book } = await browse(lines);
    expect(document).toMatchObject({ state: "check", rules: 0, problem: null });
    expect(book).toBeUndefined();
  });
});
