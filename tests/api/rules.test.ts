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

describe("what does and doesn't start a clause", () => {
  const under = [...golden, heading("1.1 Morning")];

  test("long numbers and double spaces are still numbers", async () => {
    const ten = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const { rule } = await browse([
      heading("12.  Late Game"),
      ...ten.map((n) => heading(`12.${n}  Night`, { page: 3 })),
      ...ten.map((n) => item(`12.10.${n}  Owls. They hoot.`, { page: 4 })),
      heading("Q12.  Do owls sleep? No."),
    ]);
    expect(await rule("12.10.10")).toMatchObject({ title: "Owls", text: "They hoot." });
    expect(await rule("Do owls sleep?")).toMatchObject({ text: "No." });
  });

  test("a number or a question in the middle of a line is only words", async () => {
    const words = ["Owls follow 1.1.9 every night.", "As asked in Q3: yes they do.", "Then turn to chapter A. Owls."];
    const { rule } = await browse([...under, item("1.1.1 Owls. They hoot."), ...words.map((text) => para(text))]);
    expect((await rule("1.1.1")).text).toBe(["They hoot.", ...words].join("\n"));
  });

  test("only a heading starts a section, and only at its start", async () => {
    const { nodes } = await browse([...under, item("1.1.1 Owls. They hoot."), para("B. Choose an owl."), heading("See part 7. Below"), para(WORDS)]);
    expect(nodes.filter((n) => n.number).map((n) => n.number)).toEqual(["1", "1.1", "1.1.1"]);
    expect(nodes.map((n) => n.title)).toContain("See part 7. Below");
  });

  test("a table is never a clause or a question, and keeps its bare numbers", async () => {
    const { rule } = await browse([...under, item("1.1.1 Owls. They hoot."), table([["1.1.2 Bats", "2"]]), table([["Q1: Bats", "3"]]), table([["1", "2"]])]);
    expect((await rule("1.1.1")).text).toBe(["They hoot.", "1.1.2 Bats | 2", "Q1: Bats | 3", "1 | 2"].join("\n"));
  });

  test("marks and stray figures are not text, short words are", async () => {
    const { rule } = await browse([...under, item("1.1.1 Owls. They hoot."), para("•—•"), para("12"), para("Yes")]);
    expect((await rule("1.1.1")).text).toBe("They hoot.\nYes");
  });

  test("only back matter's own headings drop what follows", async () => {
    const { rule } = await browse([...under, item("1.1.1 Owls. They hoot."), para("Index cards are optional."), heading("The index cards"), para(WORDS)]);
    expect((await rule("1.1.1")).text).toBe("They hoot.\nIndex cards are optional.");
    expect(await rule("The index cards")).toMatchObject({ text: WORDS });
  });

  test.each([
    ["Contents", false],
    ["Table of Contents", false],
    ["Contents of the box", true],
    ["Box contents", true],
  ])("the heading %j is a Rule: %s", async (title, isRule) => {
    const { rule } = await browse([...under, item("1.1.1 Owls. They hoot."), heading(title), para(WORDS)]);
    expect((await rule(title)) !== null).toBe(isRule);
  });
});

describe("a clause's name", () => {
  const sixty = "Owl ".repeat(14) + "hoot";
  const named = async (line: string) => (await browse([...golden, heading("1.1 Morning"), item(`1.1.1 ${line}`), para("After.")])).nodes.at(-1)!;

  test.each([
    [`${sixty}. More.`, sixty],
    [sixty, sixty],
    [`${sixty}s. More.`, "Owl Owl Owl Owl Owl Owl…"],
    [`${sixty}s`, "Owl Owl Owl Owl Owl Owl…"],
    ["Owl  ".repeat(20), "Owl Owl Owl Owl Owl Owl…"],
    ["Step 12: Count. Both.", "Step 12: Count"],
    ["Big Step 5: count. Both.", "Big Step 5"],
  ])("%j is named %j", async (line, title) => {
    expect((await named(line)).title).toBe(title);
  });

  test("a clause that is only its name has just the text after it", async () => {
    const { rule } = await browse([...golden, heading("1.1 Morning"), item("1.1.1 Owls"), para("After."), item("Q1. Owls"), para("Later.")]);
    expect((await rule("1.1.1")).text).toBe("After.");
    expect((await rule("Owls")).text).toBeDefined();
  });

  test("a numbered heading keeps its whole line as its name", async () => {
    const { nodes } = await browse([...golden, heading("1.1 Morning. Early"), item("1.1.1 Owls. They hoot.")]);
    expect(nodes[1]!.title).toBe("Morning. Early");
  });

  test("only a doubled letter at the end of a section's name is an icon", async () => {
    const { nodes } = await browse([heading("1. The AA Guild"), heading("2. Cats  CC"), heading("2.1 Naps"), item("2.1.1 Cats. They nap.")]);
    expect(nodes.map((n) => n.title).slice(0, 2)).toEqual(["The AA Guild", "Cats"]);
  });
});

describe("sub-clauses", () => {
  const clause = [...golden, heading("1.1 Morning"), item("1.1.1 Owls. They hoot.")];
  const subs = async (...more: Parameters<typeof rulebook>[0]) => (await (await browse([...clause, ...more])).rule("1.1.1")).subs;

  test("numerals count up to twenty", async () => {
    const numerals = "I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX".split(" ");
    const found = await subs(...numerals.map((mark, at) => item(`${mark} Owl.`, { page: 2 + Math.floor(at / 10) })));
    expect(found.map((sub: { mark: string }) => sub.mark)).toEqual(numerals);
  });

  test("a mark may have a stop or bracket, and a letter may follow a numeral", async () => {
    expect(await subs(item("I.  Hoot."), item("a  Softly."), item("b) Loudly."), item("II) Sleep."))).toEqual([
      { mark: "I", text: "Hoot." },
      { mark: "a", text: "Softly." },
      { mark: "b", text: "Loudly." },
      { mark: "II", text: "Sleep." },
    ]);
  });

  test("only a list item in its turn is a sub-clause", async () => {
    expect(await subs(para("I hoot at night."))).toEqual([]);
    expect(await subs(item("a wise owl sleeps."))).toEqual([]);
    expect(await subs(item("I Hoot."), item("Then II owls arrive."), item("c Third.", { marker: "c" }))).toEqual([{ mark: "I", text: "Hoot. Then II owls arrive. c Third." }]);
  });

  test("a sub-clause and its run-on lines are part of where the Rule is printed", async () => {
    const found = await browse([...clause, item("I Hoot.", { page: 3 }), para("On and on.", { page: 4 })]);
    expect((await found.rule("1.1.1")).pages).toEqual([2, 3, 4]);
  });

  test("a numbered heading's sub-clauses are words of its own", async () => {
    const { rule } = await browse([...golden, heading("1.1 Morning"), item(`I ${WORDS}`), item("1.1.1 Owls. They hoot.")]);
    expect(await rule("1.1")).not.toBeNull();
  });
});

describe("where a Rule sits", () => {
  test("words apart in separate lines are counted apart", async () => {
    const { rule } = await browse([...golden, heading("1.1 Morning"), ...Array(14).fill(para("acorn")), item("1.1.1 Owls. They hoot.")]);
    expect(await rule("1.1")).not.toBeNull();
  });

  test("a question goes under the last numbered heading, not the last clause", async () => {
    const { rule } = await browse([...golden, heading("1.1 Morning"), item("1.1.1 Owls. They hoot."), para("Q1. Do owls sleep?")]);
    expect((await rule("Do owls sleep?")).path).toEqual([
      { number: "1", title: "Golden Rules" },
      { number: "1.1", title: "Morning" },
    ]);
  });

  test("a three-level number printed as a heading is still a clause", async () => {
    const { rule } = await browse([...golden, heading("1.1 Morning"), heading("1.1.1 Owls")]);
    expect(await rule("1.1.1")).not.toBeNull();
  });

  test("clauses printed out of order still make a whole tree", async () => {
    const { document } = await browse([...golden, heading("1.1 Morning"), item("1.1.2 Bats. Two."), item("1.1.3 Cats. Three."), item("1.1.1 Owls. One.")]);
    expect(document.state).toBe("ready");
  });

  test("as many clause numbers as unnumbered headings is a numbered Rulebook", async () => {
    const { nodes } = await browse([...golden, heading("1.1 Morning"), item("1.1.1 Owls. One."), heading("Night"), para(WORDS), heading("Dusk"), para(WORDS)]);
    expect(nodes[0]!.number).toBe("1");
  });

  test("an area covers its column's lines, and a line mostly beside it starts another", async () => {
    const at = (l: number, r: number) => ({ across: [l, r] as [number, number] });
    const { rule } = await browse([
      ...golden,
      heading("1.1 Morning"),
      item("1.1.1 Owls. One.", at(120, 360)),
      // Narrow, mostly inside; then wider on both sides; then half beside, which is not mostly.
      para("Narrow.", at(100, 180)),
      para("Wide.", at(60, 420)),
      para("Beside.", at(390, 450)),
    ]);
    const { areas } = await rule("1.1.1");
    expect(areas.map((a: { x0: number; x1: number }) => [a.x0 * 600, a.x1 * 600].map(Math.round))).toEqual([
      [60, 420],
      [390, 450],
    ]);
  });
});
