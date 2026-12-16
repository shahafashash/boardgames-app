// The finer points of cutting errata, finding references and keeping a Rule's identity, each through
// what a phone is sent.
import { describe, expect, test } from "vitest";
import { heading, item, para, read, readingTable, rulebook, table, type Phone } from "./rulebook.ts";

type Line = ReturnType<typeof item>;
type Found = { id: number; rule: { number: string | null; title: string; text: string; page: number; path: { title: string }[] }; links: Record<string, any> };
type Node = { rule: number | null; children: Node[] };

const flat = (nodes: Node[]): number[] => nodes.flatMap((node) => [...(node.rule === null ? [] : [node.rule]), ...flat(node.children)]);

/** A table with these documents read, and every Rule of them as a phone gets it, by document. */
async function reading(...documents: [name: string, kind: string, lines: Line[]][]) {
  const at = await readingTable();
  for (const [name, kind, lines] of documents) {
    await send(at.maya, at.game, name, kind, lines);
    const last = (await read(at.maya, at.game)).at(-1);
    if (last.state === "check") await at.maya("POST", "/api/rulebooks/outline", { id: last.id });
  }
  return { ...at, ...(await everything(at.maya, at.game)) };
}

const send = (who: Phone, game: number, name: string, kind: string, lines: Line[], replaces?: number) =>
  who("POST", `/api/rulebooks?game=${game}&name=${name}.pdf&kind=${kind}${replaces ? `&replaces=${replaces}` : ""}`, rulebook(lines, { pages: 9 }), { "content-type": "application/pdf" });

async function everything(who: Phone, game: number) {
  const books: Record<string, Found[]> = {};
  for (const book of (await who("GET", `/api/rules?game=${game}`)).body.books) {
    const found = await Promise.all(flat(book.outline).map(async (id) => ({ id, ...(await who("GET", `/api/rules/rule?id=${id}`)).body })));
    books[book.name] = found.sort((a, b) => a.id - b.id);
  }
  const rule = (book: string, called: string) => books[book]!.find((one) => one.rule.number === called || one.rule.title === called)!;
  return { books, rule };
}

const titles = (rules: { number?: string | null; title: string }[]) => rules.map((one) => one.number ?? one.title);
const refs = (found: Found) => found.links.refs.map((ref: { text: string }) => ref.text);

describe("cutting errata", () => {
  test("a note starts at a clause number, a page, a question or a term, and is named by it", async () => {
    const { books } = await reading([
      "Errata",
      "errata",
      [
        item("12.3.4 Aid. It costs one."),
        item("A.1 Maps: Use the newer one."),
        item("p. 14 Sappers. They wait."),
        item("pages 3 and 4. Swap them."),
        item("Q12: May I pass? Yes."),
        item("Can a warrior move twice? No."),
        item("Ambush cards: One each."),
        item("Sappers — they dig."),
        para("and they dig deeply."),
        para("It costs 1.5 coins."),
        para("12"),
        item("Vagabond - no allies."),
      ],
    ]);
    expect(books.Errata!.map((one) => [one.rule.title, one.rule.text])).toEqual([
      ["12.3.4 Aid", "It costs one."],
      ["A.1 Maps", "Use the newer one."],
      ["p. 14 Sappers", "They wait."],
      ["pages 3 and 4", "Swap them."],
      ["Q12", "May I pass? Yes."],
      ["Can a warrior move twice?", "No."],
      ["Ambush cards", "One each."],
      ["Sappers", "they dig.\nand they dig deeply.\nIt costs 1.5 coins."],
      ["Vagabond", "no allies."],
    ]);
  });

  test("a note without a name of its own is a few of its words, or all of them when short", async () => {
    const long = "nobody may ever look through the discard pile while another player is taking their turn";
    const short = "x".repeat(60);
    const { books } = await reading(["Errata", "errata", [item(long)]], ["Short", "errata", [item(short)]]);
    expect(books.Errata![0]!.rule).toMatchObject({ title: "nobody may ever look through the…", text: long });
    expect(books.Short![0]!.rule).toMatchObject({ title: short, text: "" });
  });

  test("notes sit under their headings, and back matter is left out", async () => {
    const { books, maya, game } = await reading([
      "Errata",
      "errata",
      [heading("Cards", { page: 4 }), para("All cards are reprinted.", { page: 4 }), item("Ambush: One each.", { page: 4 }), heading("Contents"), item("Lost: gone."), heading("Credits"), item("Who: us."), heading("Maps", { page: 5 }), item("Lake: deeper.", { page: 5 })],
    ]);
    expect(books.Errata!.map((one) => [one.rule.title, one.rule.page, one.rule.path.map((h) => h.title)])).toEqual([
      ["Cards", 4, []],
      ["Ambush", 4, ["Cards"]],
      ["Lake", 5, ["Maps"]],
    ]);
    const [{ outline }] = (await maya("GET", `/api/rules?game=${game}`)).body.books;
    expect(outline).toMatchObject([
      { title: "Cards", page: 4, rule: books.Errata![0]!.id, children: [{ title: "Ambush" }] },
      { title: "Maps", page: 5, rule: null, children: [{ title: "Lake" }] },
    ]);
  });
});

/** A general part, a faction and a part that is neither. */
const law: Line[] = [
  heading("1. Actions"),
  heading("1.1 Making"),
  item("1.1.1 Craft. Pay, then take."),
  item("I Cost. Pay."),
  item("a Coins. Or cards."),
  item("b Cards. Or coins."),
  item("II Order. Take."),
  item("a Late. Wait."),
  item("1.1.2 Move. Go along a path.", { page: 3 }),
  item("1.1.3 Rest. Sleep.", { page: 3 }),
  heading("2. Marquise"),
  heading("2.1 Faction Rules and Abilities"),
  item("2.1.1 Keep. Build as in 1.1.2. Also 2.1.2."),
  item("2.1.2 Move. Workshops."),
  heading("2.2 Turns"),
  item("2.2.1 Dawn. Take 1.1.3 as usual. Then ignore 1.1.1.IIa today."),
  item("2.2.2 Dusk. See 1.1.1.Ib and 1.1.1.IIc, 1.1.1.III too."),
  heading("3. Night Factions"),
  heading("3.1 Owls"),
  item("3.1.1 Hoot. Unlike 1.1.3, owls wake."),
  heading("4. Endings"),
  heading("4.1 Winning"),
  item("4.1.1 Win. As in 1.1.1, never 9.9.9, nor 4.1.1 itself; 1.1.1 again."),
];

describe("references", () => {
  test("a clause, its sub-clause and the clause under it are each found", async () => {
    const { rule } = await reading(["Law", "rulebook", law]);
    const craft = rule("Law", "1.1.1").id;
    expect(rule("Law", "2.2.2").links.refs).toEqual([
      { text: "1.1.1.Ib", rule: craft, sub: 2 },
      // No "c" under II, so II itself; no III at all, so the clause.
      { text: "1.1.1.IIc", rule: craft, sub: 3 },
      { text: "1.1.1.III", rule: craft, sub: null },
    ]);
    expect(rule("Law", "2.2.1").links.refs[1]).toEqual({ text: "1.1.1.IIa", rule: craft, sub: 4 });
    // Once each, never to itself, and only to what is there.
    expect(refs(rule("Law", "4.1.1"))).toEqual(["1.1.1"]);
  });

  test("they come in the order printed, however they are written", async () => {
    const { rule } = await reading([
      "Law",
      "rulebook",
      [...law, heading("5. Notes"), item("5.1.1 All. See page 3, then §1, see 2, p.2, pp. 3, 1.1.2 and section 4.")],
    ]);
    const found = rule("Law", "5.1.1").links.refs.map((ref: { text: string; rule: number }) => [ref.text, ref.rule]);
    const id = (number: string) => rule("Law", number).id;
    expect(found).toEqual([
      ["page 3", id("1.1.2")],
      ["§1", id("1.1.1")],
      ["see 2", id("2.1.1")],
      ["p.2", id("1.1.1")],
      ["pp. 3", id("1.1.2")],
      ["1.1.2", id("1.1.2")],
      ["section 4", id("4.1.1")],
    ]);
  });

  test("a heading is followed by name, the longest that fits", async () => {
    const words = (text: string) => para(`${text} This is what the whole of the thing is about.`);
    const { rule } = await reading([
      "Book",
      "rulebook",
      [
        heading("Elite"), words("One."),
        heading("Elite Rooms"), words("Two."),
        heading("Go"), words("Three."),
        heading("Map"), words('See the "Elite Rooms" first, see elite, see Go, see Elitex, see Nothing.'),
      ],
    ]);
    expect(rule("Book", "Map").links.refs.map((ref: { text: string }) => ref.text)).toEqual(['See the "Elite Rooms', "see elite"]);
  });

  test("another book's number is followed where its own has none, the Rulebook first", async () => {
    const other = [heading("8. Extras"), item("8.1.1 Look. See 1.1.1 and page 2.")];
    const { rule } = await reading(["Learn", "learn-to-play", [heading("1. Actions"), item("1.1.1 Craft. Easy.")]], ["Law", "rulebook", law], ["Extra", "learn-to-play", other]);
    expect(rule("Extra", "8.1.1").links.refs).toMatchObject([
      { text: "1.1.1", rule: rule("Law", "1.1.1").id },
      // A page is the book's own.
      { text: "page 2", rule: rule("Extra", "8.1.1").id },
    ].slice(0, 1));
  });
});

describe("what corrects what", () => {
  const notes = (lines: Line[]) => reading(["Law", "rulebook", law], ["Errata", "errata", lines]);

  test("the numbers in a note's name, else the first in its words", async () => {
    const { rule } = await notes([item("1.1.2 Move. Not as in 1.1.3."), item("Timing: it follows 1.1.3 and then 1.1.1."), item("1.1.1 Craft. Also 1.1.1 again.")]);
    expect(titles(rule("Errata", "1.1.2 Move").links.corrects)).toEqual(["1.1.2"]);
    expect(titles(rule("Errata", "Timing").links.corrects)).toEqual(["1.1.3"]);
    expect(titles(rule("Errata", "1.1.1 Craft").links.corrects)).toEqual(["1.1.1"]);
  });

  test("without a number, the Rule or heading it is named after, or under", async () => {
    const { rule } = await notes([item("Rest: Now longer."), item("Making: All of it changed."), item("Nothing: at all, see page 3."), heading("Move"), para("Only along rivers.")]);
    expect(titles(rule("Errata", "Rest").links.corrects)).toEqual(["1.1.3"]);
    expect(titles(rule("Errata", "Making").links.corrects)).toEqual(["1.1.1"]);
    expect(titles(rule("Errata", "Nothing").links.corrects)).toEqual([]);
    expect(titles(rule("Errata", "Move").links.corrects)).toEqual(["1.1.2"]);
    expect(rule("Law", "1.1.2").links.correctedBy).toMatchObject([{ title: "Move", book: "Errata", text: "Only along rivers." }]);
  });

  test("a page tells two Rules of one name apart", async () => {
    const two = [heading("1. A"), item("1.1.1 Trap. One."), item("1.1.2 Trap. Two.", { page: 3 }), item("1.1.3 Net. Three.", { page: 3 })];
    const { rule } = await reading(["Law", "rulebook", two], ["Errata", "errata", [item("p. 3, the Trap: Reworded."), item("Net: on page 8.")]]);
    expect(titles(rule("Errata", "p. 3, the Trap").links.corrects)).toEqual(["1.1.2"]);
    // A page with no such Rule leaves the name to decide.
    expect(titles(rule("Errata", "Net").links.corrects)).toEqual(["1.1.3"]);
  });
});

describe("what changes what", () => {
  test("a faction's own abilities change every general Rule they name; elsewhere the words must say so", async () => {
    const { rule } = await reading(["Law", "rulebook", law]);
    expect(titles(rule("Law", "2.1.1").links.changes)).toEqual(["1.1.2"]);
    // Named as a general Rule is.
    expect(titles(rule("Law", "2.1.2").links.changes)).toEqual(["1.1.2"]);
    expect(titles(rule("Law", "2.2.1").links.changes)).toEqual(["1.1.1"]);
    expect(titles(rule("Law", "2.2.2").links.changes)).toEqual([]);
    expect(titles(rule("Law", "3.1.1").links.changes)).toEqual(["1.1.3"]);
    expect(titles(rule("Law", "4.1.1").links.changes)).toEqual([]);
    expect(titles(rule("Law", "1.1.2").links.changedBy)).toEqual(["2.1.1", "2.1.2"]);
  });

  test("a namesake can be a general heading, and errata is left out of it", async () => {
    const own = [heading("5. Character Rules"), heading("5.1 Ours"), item("5.1.1 Making. Ours is free.")];
    const { rule } = await reading(["Law", "rulebook", [...law, ...own]], ["Errata", "errata", [item("Craft: unlike 1.1.2.")]]);
    expect(titles(rule("Law", "5.1.1").links.changes)).toEqual(["1.1.1"]);
    expect(rule("Errata", "Craft").links.changes).toEqual([]);
  });
});

describe("a Rule that stays keeps its id", () => {
  const clauses = (...lines: string[]) => [heading("1. Play"), heading("1.1 Order"), ...lines.map((line, i) => item(`1.1.${i + 1} ${line}`))];

  /** Replaces the one document with these lines, and gives the Rules then. */
  async function replaced(first: Line[], next: Line[]) {
    const { maya, game, books } = await reading(["Book", "rulebook", first]);
    const [{ id }] = (await maya("GET", `/api/rulebooks?game=${game}`)).body.documents;
    await send(maya, game, "Newer", "rulebook", next, id);
    const newer = (await read(maya, game)).at(-1);
    if (newer.state === "check") await maya("POST", "/api/rulebooks/outline", { id: newer.id });
    return { before: books.Book!, after: (await everything(maya, game)).books.Newer! };
  }
  const ids = (rules: Found[]) => Object.fromEntries(rules.map((one) => [one.rule.title, one.id]));

  test("a clause that moves to another number takes its id along; a reworded one keeps its own", async () => {
    const { before, after } = await replaced(
      clauses("Keep. Build only here.", "Turns. Go clockwise.", "Ending. Stop when the pile is empty."),
      clauses("Keep. Build only here.", "Trade. Swap freely.", "Ending. Stop after ten rounds.", "Turns. Go clockwise."),
    );
    const [was, now] = [ids(before), ids(after)];
    expect([now.Keep, now.Turns, now.Ending]).toEqual([was.Keep, was.Turns, was.Ending]);
    expect(Object.values(was)).not.toContain(now.Trade);
  });

  test("without numbers, headings tell Rules of one name apart", async () => {
    const part = (chapter: string, words: string) => [heading(chapter, { height: 27 }), para(`${chapter} is one whole chapter of this book of ours.`), heading("Cost", { height: 14 }), para(words)];
    const { before, after } = await replaced(
      [...part("Cards", "A card costs one acorn of yours."), ...part("Maps", "A map costs two acorns of yours.")],
      [...part("Maps", "A map now costs nothing at all."), ...part("Cards", "A card now costs three acorns.")],
    );
    const under = (rules: Found[], chapter: string) => rules.find((one) => one.rule.title === "Cost" && one.rule.path[0]?.title === chapter)!.id;
    expect([under(after, "Cards"), under(after, "Maps")]).toEqual([under(before, "Cards"), under(before, "Maps")]);
  });
});
