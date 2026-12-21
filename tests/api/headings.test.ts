// Rulebooks organised by headings: what becomes a Rule, and the outline check.
import { describe, expect, test } from "vitest";
import { app, freshDataDir, phone } from "./phone.ts";
import { attach, fakeDocling, heading, item, para, read, readingTable, rulebook, table, type Phone } from "./rulebook.ts";

type Node = { title: string; page: number; rule: number | null; children: Node[] };
type Rule = { title: string; path: { title: string }[]; text: string; page: number; pages: number[]; areas: { page: number; y0: number; y1: number }[] };

// Heading sizes, as heights in points: a chapter, a section, a part of one.
const chapter = (text: string, more = {}) => heading(text, { height: 27, ...more });
const section = (text: string, more = {}) => heading(text, { height: 21, ...more });
const part = (text: string, more = {}) => heading(text, { height: 13, ...more });
const prose = (text: string, more = {}) => para(text, more);

/** Reads a made-up Rulebook, saves the guessed outline, and gives its outline and Rules. */
async function cut(lines: Parameters<typeof rulebook>[0]) {
  const { maya, game } = await readingTable();
  const sent = await attach(maya, game, rulebook(lines));
  await read(maya, game);
  await maya("POST", "/api/rulebooks/outline", { id: sent.body.document.id });
  return opened(maya, game);
}

async function opened(who: Phone, game: number) {
  const book = (await who("GET", `/api/rules?game=${game}`)).body.books[0];
  const found: { outline: string[]; rules: Record<string, Rule> } = { outline: [], rules: {} };
  async function walk(nodes: Node[], depth: number) {
    for (const node of nodes) {
      found.outline.push(`${"  ".repeat(depth)}${node.title}${node.rule === null ? "" : " *"}`);
      if (node.rule !== null) found.rules[node.title] = (await who("GET", `/api/rules/rule?id=${node.rule}`)).body.rule;
      await walk(node.children, depth + 1);
    }
  }
  await walk(book?.outline ?? [], 0);
  return found;
}

const burrow = prose("Every player takes one acorn from the pile before anybody moves.");

describe("cutting a Rulebook organised by headings", () => {
  test("each Rule is the section under one heading, named by its heading path and page", async () => {
    const { outline, rules } = await cut([
      chapter("Setup"),
      burrow,
      prose("Each player also takes a burrow of their colour."),
      section("Forest Setup", { column: 1 }),
      prose("Shuffle the forest cards and set them face down.", { column: 1 }),
      part("Winter forest", { column: 1 }),
      prose("In winter, remove the berry cards first.", { column: 1 }),
      chapter("Turns", { page: 3 }),
      prose("Play goes clockwise around the table.", { page: 3 }),
    ]);

    expect(outline).toEqual(["Setup *", "  Forest Setup *", "    Winter forest *", "Turns *"]);
    expect(rules["Winter forest"]).toMatchObject({ path: [{ title: "Setup" }, { title: "Forest Setup" }], page: 2, pages: [2], text: "In winter, remove the berry cards first." });
    expect(rules.Setup!.text).toBe("Every player takes one acorn from the pile before anybody moves.\nEach player also takes a burrow of their colour.");
    // Its place runs from its heading down.
    expect(rules.Setup!.areas).toHaveLength(1);
    expect(rules.Setup!.areas[0]!.y0).toBeCloseTo(40 / 800);
    // A checked outline's marks run down to the next heading in the column, as a numbered book's do.
    expect(rules["Forest Setup"]!.areas[0]!.y1).toBeCloseTo(80 / 800 - 0.004);
  });

  test("a heading with nothing to say is part of the next one's name", async () => {
    const { outline, rules } = await cut([chapter("The Four Actions"), chapter("Digging"), burrow, chapter("Resting"), burrow]);
    expect(outline).toEqual(["The Four Actions", "  Digging *", "Resting *"]);
    expect(rules.Digging!.path).toEqual([{ number: null, title: "The Four Actions" }]);
  });

  test("a few words that make no sentence don't make a Rule", async () => {
    const { outline } = await cut([chapter("Acorn"), prose("12 tiles"), section("Digging"), burrow, chapter("Empty")]);
    expect(outline).toEqual(["Acorn", "  Digging *"]);
  });

  test("a whole sentence is kept, however short", async () => {
    const { rules } = await cut([chapter("Golden Rule"), prose("Cards beat this book.")]);
    expect(rules["Golden Rule"]!.text).toBe("Cards beat this book.");
  });

  test("a heading with nothing to say, pages from the next, names nothing", async () => {
    const { outline } = await cut([chapter("Acorn Wars", { page: 1 }), chapter("Digging"), burrow]);
    expect(outline).toEqual(["Digging *"]);
  });

  test("an example and a designer's note join the Rule before them, marked", async () => {
    const { outline, rules } = await cut([
      chapter("Digging"),
      burrow,
      part("Digging Example"),
      prose("Pip digs twice and finds one acorn."),
      heading("DESIGNER'S NOTE: acorns", { height: 13 }),
      prose("We tried three."),
    ]);
    expect(outline).toEqual(["Digging *"]);
    expect(rules.Digging!.text).toBe(
      "Every player takes one acorn from the pile before anybody moves.\nExample: Digging Example\nPip digs twice and finds one acorn.\nDESIGNER'S NOTE: acorns\nWe tried three.",
    );
  });

  test("each glossary entry is a Rule of its own", async () => {
    const { outline, rules } = await cut([
      chapter("Keywords"),
      prose("Words on cards mean these."),
      prose("Burrow - Where a player keeps acorns."),
      prose("It can hold five."),
      prose("Dig – Take one acorn."),
    ]);
    expect(outline).toEqual(["Keywords *", "  Burrow *", "  Dig *"]);
    expect(rules.Burrow).toMatchObject({ path: [{ title: "Keywords" }], text: "Where a player keeps acorns.\nIt can hold five." });
    expect(rules.Keywords!.text).toBe("Words on cards mean these.");
  });

  test("a glossary may define with 'which'", async () => {
    const { outline } = await cut([chapter("Piece Glossary"), prose("Acorns, which pay for digging."), prose("Burrows, that hold the acorns.")]);
    expect(outline).toEqual(["Piece Glossary", "  Acorns *", "  Burrows *"]);
  });

  test("four terms in alphabetical order make a glossary", async () => {
    const entries = ["Ant - Moves one.", "Bee - Moves two.", "Cat - Moves three.", "Dog - Moves four."].map((text) => prose(text));
    expect((await cut([chapter("Animals"), ...entries])).outline).toEqual(["Animals", "  Ant *", "  Bee *", "  Cat *", "  Dog *"]);
    expect((await cut([chapter("Animals"), ...entries.toReversed()])).outline).toEqual(["Animals *"]);
    expect((await cut([chapter("Animals"), ...entries.slice(1)])).outline).toEqual(["Animals *"]);
  });

  test("a long run of terms is one Rule each; a short one stays together", async () => {
    const entries = (much: string) => ["Dog", "Cat", "Bee", "Ant"].map((name) => prose(`${name} - ${much}`));
    expect((await cut([chapter("Animals"), ...entries("Moves one. ".repeat(30))])).outline).toHaveLength(5);
    expect((await cut([chapter("Animals"), ...entries("Moves one.")])).outline).toHaveLength(1);
  });

  test("procedure steps stay together", async () => {
    const { outline, rules } = await cut([
      chapter("Turn abilities"),
      item("Reset - Set energy to three.", { marker: "1." }),
      item("Draw - Draw five cards.", { marker: "2." }),
      item("When done - Pass the turn."),
    ]);
    expect(outline).toEqual(["Turn abilities *"]);
    expect(rules["Turn abilities"]!.text.split("\n")).toHaveLength(3);
  });

  test("each FAQ answer is a Rule of its own", async () => {
    const answers = [item("Can I dig twice? No, only once."), item("What if the pile is empty? Shuffle the discards.")];
    const { outline, rules } = await cut([chapter("Odd cases"), ...answers]);
    expect(outline).toEqual(["Odd cases", "  Can I dig twice? *", "  What if the pile is empty? *"]);
    expect(rules["Can I dig twice?"]!.text).toBe("No, only once.");
    expect((await cut([chapter("FAQ"), answers[0]!])).outline).toEqual(["FAQ", "  Can I dig twice? *"]);
    expect((await cut([chapter("Odd cases"), answers[0]!])).outline).toEqual(["Odd cases *"]);
  });

  test("each reference table is a Rule of its own", async () => {
    const { outline, rules } = await cut([
      chapter("Scoring"),
      prose("Count your acorns at the end."),
      table([
        ["Acorns", "Points"],
        ["3", "1"],
      ]),
      table([]),
    ]);
    expect(outline).toEqual(["Scoring *", "  Scoring: table *"]);
    expect(rules["Scoring: table"]!.text).toBe("Acorns | Points\n3 | 1");
  });

  test("contents, index, credits and key rules are not Rules, with all under them", async () => {
    const { outline } = await cut([
      section("Table of Contents"),
      prose("Digging is on page two."),
      chapter("Digging"),
      burrow,
      chapter("Credits"),
      prose("Made by a friend of the badgers."),
      part("Thanks"),
      prose("Thank you to everyone who dug."),
      chapter("Key Rules"),
      burrow,
      chapter("Index"),
      burrow,
      chapter("Resting"),
      burrow,
    ]);
    expect(outline).toEqual(["Digging *", "Resting *"]);
  });

  test("short words in a picture, stray marks and bullets are left out", async () => {
    const { rules } = await cut([
      prose("Before the first heading."),
      chapter("· Digging"),
      burrow,
      prose("12"),
      prose("Acorn Card", { pictured: true }),
      prose("A card shown in a picture can still carry a whole rule worth keeping.", { pictured: true }),
    ]);
    expect(rules.Digging!.text).toBe("Every player takes one acorn from the pile before anybody moves.\nA card shown in a picture can still carry a whole rule worth keeping.");
  });

  test("type nearly a chapter heading's size is a chapter's, nearly a section's a section's", async () => {
    const { outline } = await cut([
      chapter("One"),
      burrow,
      chapter("Two"),
      burrow,
      heading("Nearly a chapter", { height: 24 }),
      burrow,
      heading("A section", { height: 23 }),
      burrow,
      heading("Nearly a section", { height: 19 }),
      burrow,
      heading("A part", { height: 18 }),
      burrow,
    ]);
    expect(outline).toEqual(["One *", "Two *", "Nearly a chapter *", "  A section *", "  Nearly a section *", "    A part *"]);
  });

  test("enough words make a Rule without a sentence", async () => {
    const words = "acorn ".repeat(16).trim();
    expect((await cut([chapter("Big acorn"), prose(words), chapter("Digging"), burrow])).outline[0]).toBe("Big acorn *");
    expect((await cut([chapter("Big acorn"), prose(words.slice(6)), chapter("Digging"), burrow])).outline[0]).toBe("Big acorn");
  });

  test("words in a picture are kept once they are long enough to be prose", async () => {
    const [short, long] = ["a".repeat(59), "b".repeat(60)];
    const { rules } = await cut([chapter("Digging"), burrow, prose(short, { pictured: true }), prose(long, { pictured: true })]);
    expect(rules.Digging!.text).toBe(`Every player takes one acorn from the pile before anybody moves.\n${long}`);
  });

  test("a short sentence in a picture is a Rule too; a label, a shout or a name is not", async () => {
    const rule = "Touch the badger and you lose!";
    const short = [rule, "Now it is your turn!", "THE BADGER IS VERY ANGRY WITH YOU.", "one mole two moles three moles four"];
    const { rules } = await cut([chapter("Digging"), burrow, ...short.map((text) => prose(text, { pictured: true }))]);
    expect(rules.Digging!.text).toBe(`Every player takes one acorn from the pile before anybody moves.\n${rule}`);
  });

  test("a term is found by its dash, a question by its mark", async () => {
    const { outline } = await cut([
      chapter("Keywords"),
      prose("Burrow-mates share what they dig."),
      prose("Burrow - A home."),
      prose("Scry X — Look ahead."),
    ]);
    expect(outline).toEqual(["Keywords *", "  Burrow *", "  Scry X *"]);
  });

  test("a Rulebook of headings with nothing under them has no Rules", async () => {
    const { maya, game } = await readingTable();
    await attach(maya, game, rulebook([chapter("Acorns"), chapter("Burrows")]));
    expect(await read(maya, game)).toMatchObject([{ state: "failed", problem: "no-rules" }]);
  });
});

const book = [chapter("Setup"), burrow, section("Forest"), burrow, part("Digging Example"), prose("Pip digs."), chapter("Keywords"), prose("Dig - Take one acorn."), chapter("Turns"), burrow];

async function waiting(lines: Parameters<typeof rulebook>[0] = book) {
  const table = await readingTable();
  const sent = await attach(table.maya, table.game, rulebook(lines), "Booklet.pdf");
  await read(table.maya, table.game);
  const id: number = sent.body.document.id;
  const check = () => table.maya("GET", `/api/rulebooks/outline?id=${id}`);
  const save = (levels?: unknown) => table.maya("POST", "/api/rulebooks/outline", { id, levels });
  return { ...table, id, check, save };
}

describe("the outline check", () => {
  test("it lists the headings with the guessed levels, and examples joining the Rule above", async () => {
    const { maya, game, check } = await waiting();
    expect((await maya("GET", `/api/rulebooks?game=${game}`)).body.documents).toMatchObject([{ state: "check", rules: 0 }]);
    expect((await maya("GET", `/api/rules?game=${game}`)).body.books).toEqual([]);
    expect((await check()).body).toEqual({
      gameId: game,
      name: "Booklet",
      numbered: false,
      rows: [
        { title: "Setup", number: null, page: 2, level: 1, example: false },
        { title: "Forest", number: null, page: 2, level: 2, example: false },
        { title: "Digging Example", number: null, page: 2, level: 3, example: true },
        { title: "Keywords", number: null, page: 2, level: 1, example: false },
        { title: "Turns", number: null, page: 2, level: 1, example: false },
      ],
    });
  });

  test("accepting the guess opens the Rules", async () => {
    const { maya, game, check, save } = await waiting();
    expect((await save()).status).toBe(200);
    expect((await opened(maya, game)).outline).toEqual(["Setup *", "  Forest *", "Keywords", "  Dig *", "Turns *"]);
    expect((await maya("GET", `/api/rulebooks?game=${game}`)).body.documents).toMatchObject([{ state: "ready", rules: 4 }]);
    expect((await check()).status).toBe(404);
  });

  test("headings moved in or out rename the Rules under them, and entries go with their heading", async () => {
    const { maya, game, save } = await waiting();
    // Forest out to the top; Keywords and Turns under it.
    expect((await save([1, 1, 2, 2])).status).toBe(200);
    const { outline, rules } = await opened(maya, game);
    expect(outline).toEqual(["Setup *", "Forest *", "  Keywords", "    Dig *", "  Turns *"]);
    expect(rules.Forest!.path).toEqual([]);
    expect(rules.Dig!.path.map((p) => p.title)).toEqual(["Forest", "Keywords"]);
    expect(rules.Turns!.path.map((p) => p.title)).toEqual(["Forest"]);
  });

  test("the first one to save it wins", async () => {
    const { server, save } = await waiting();
    await save();
    expect(await save([1, 1, 1, 1])).toMatchObject({ status: 409, body: { problem: "settled" } });
    const stranger = phone(server.url);
    expect((await stranger("GET", "/api/rulebooks/outline?id=1")).status).toBe(401);
    expect((await stranger("POST", "/api/rulebooks/outline", { id: 1 })).status).toBe(401);
  });

  test.each([[[1, 2, 1]], [[1, 2, 1, 1, 1]], [[1, 2, 1, 4]], [[0, 2, 1, 1]], [[1, 1.5, 1, 1]], [["1", 2, 1, 1]], ["all"], [null]])("levels that don't fit the outline (%j) change nothing", async (levels) => {
    const { check, save } = await waiting();
    expect((await save(levels)).status).toBe(400);
    expect((await check()).status).toBe(200);
  });

  test("leaving and coming back after the app restarts works", async () => {
    const dataDir = await freshDataDir();
    const first = await readingTable({ dataDir });
    const sent = await attach(first.maya, first.game, rulebook(book));
    await read(first.maya, first.game);
    await first.server.close();

    const again = await app({ dataDir, docling: fakeDocling });
    const maya = phone(again.url);
    const [{ id }] = (await maya("GET", "/api/members")).body.members;
    await maya("POST", "/api/sign-ins", { memberId: id, pin: "4711" });
    expect((await maya("POST", "/api/rulebooks/outline", { id: sent.body.document.id })).status).toBe(200);
    expect((await opened(maya, first.game)).outline).toContain("Turns *");
  });

  test("a heading under another goes with it when that one moves", async () => {
    const { maya, game, save } = await waiting([chapter("Setup"), burrow, section("Forest"), burrow, section("River"), burrow]);
    expect((await save([1, 3, 3])).status).toBe(200);
    expect((await opened(maya, game)).outline).toEqual(["Setup *", "  Forest *", "  River *"]);
  });

  test("a Rulebook with gaps in its numbers is checked too, and keeps them", async () => {
    const { maya, game, check, save } = await waiting([heading("1. Golden Rules"), item("Precedence. Cards win.", { marker: "1.1.1" }), item("Ties. Nobody wins.", { marker: "1.1.3" })]);
    expect((await check()).body).toMatchObject({ numbered: true, rows: [{ number: "1" }, { number: "1.1.1" }, { number: "1.1.3" }] });
    await save();
    expect(Object.keys((await opened(maya, game)).rules)).toEqual(["Precedence", "Ties"]);
  });
});
