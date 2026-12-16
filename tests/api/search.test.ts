// Looking up a word or a number among a Game's Rules, seen as a phone sees it.
import { describe, expect, test } from "vitest";
import { attach, heading, item, para, read, readingTable, rulebook, table } from "./rulebook.ts";

type Lines = Parameters<typeof rulebook>[0];
type Hit = { id: number; number: string | null; title: string; page: number; path: { title: string }[]; book: { name: string }; snippet: string };

/** A made-up Game's Law: no real Rulebook's text. */
const law: Lines = [
  heading("1. Golden Rules"),
  item("Precedence. A card beats this book when they disagree.", { marker: "1.1" }),
  heading("2. The Burrow"),
  heading("2.1 Morning"),
  item("2.1.1 Acorns. An acorn pays for one dig."),
  item("I Hoarding. Keep at most five."),
  item("2.1.2 Digging. Dig once a turn, under your own burrows."),
  heading("2.2 Evening"),
  item("2.2.1 Sleep. Every mole sleeps after counting an acorn."),
];

/** Attaches Rulebooks of these lines and gives a phone's search. */
async function searching(...books: Lines[]) {
  const { maya, game, server } = await readingTable();
  for (const [i, lines] of books.entries()) await attach(maya, game, rulebook(lines), i ? `Book ${i + 1}.pdf` : "Law.pdf");
  await read(maya, game);
  const search = async (q: string) => (await maya("GET", `/api/rules/search?game=${game}&q=${encodeURIComponent(q)}`)).body;
  return { search, maya, game, server };
}

const titles = (found: { rules: Hit[] }) => found.rules.map((rule) => rule.title);

describe("looking up a word", () => {
  test("gives each Rule with its number, path, page, book and words", async () => {
    const { search } = await searching(law);
    const { rules, total, partial } = await search("hoarding");

    expect({ total, partial }).toEqual({ total: 1, partial: false });
    expect(rules).toEqual([
      {
        id: expect.any(Number),
        number: "2.1.1",
        title: "Acorns",
        path: [
          { number: "2", title: "The Burrow" },
          { number: "2.1", title: "Morning" },
        ],
        page: 2,
        book: { id: expect.any(Number), name: "Law" },
        snippet: "An acorn pays for one dig. Hoarding. Keep at most five.",
      },
    ]);
  });

  test("treats plurals alike", async () => {
    const { search } = await searching(law);
    expect(titles(await search("burrow"))).toContain("Digging");
    expect(titles(await search("moles "))).toEqual(["Sleep"]);
    expect(titles(await search("cards "))).toEqual(["Precedence"]);
  });

  test("takes the last word as typed so far", async () => {
    const { search } = await searching(law);
    expect(titles(await search("hoar"))).toEqual(["Acorns"]);
    expect((await search("hoar ")).total).toBe(0);
  });

  test("puts a Rule named by the words first", async () => {
    const { search } = await searching(law);
    expect(titles(await search("acorn"))).toEqual(["Acorns", "Sleep"]);
  });

  test("wants all the words, and looks past the small ones", async () => {
    const { search } = await searching(law);
    const found = await search("can a mole sleep after counting");
    expect([titles(found), found.partial]).toEqual([["Sleep"], false]);
  });

  test("offers Rules with some of the words when none has them all", async () => {
    const { search } = await searching(law);
    const found = await search("hoarding moles");
    expect(found.partial).toBe(true);
    expect(titles(found).sort()).toEqual(["Acorns", "Sleep"]);
  });

  test("finds nothing for a word the books don't have, or no words at all", async () => {
    const { search } = await searching(law);
    for (const q of ["dragon", "", "  ", "?!"]) expect(await search(q)).toMatchObject({ terms: [], rules: [], total: 0, partial: false });
  });

  test("covers every one of the Game's documents, and only that Game's", async () => {
    const other: Lines = [heading("1. Golden Rules"), item("Weather. Rain floods a burrow.", { marker: "1.1" })];
    const { search, maya } = await searching(law, other);
    expect((await search("burrow")).rules.map((rule: Hit) => rule.book.name)).toContain("Book 2");

    const elsewhere = (await maya("POST", "/api/games", { name: "Moles", minPlayers: 2, maxPlayers: 4 })).body.game.id;
    expect((await maya("GET", `/api/rules/search?game=${elsewhere}&q=burrow`)).body.rules).toEqual([]);
  });

  /** A long Rule's snippet, for a word put between `before` and `after` other words. */
  async function around(before: number, after: number) {
    const long = [...Array(before).fill("moles"), "badger", ...Array(after).fill("waits")].join(" ");
    const { search } = await searching([heading("1. Golden Rules"), item(`Waiting. ${long}`, { marker: "1.1" })]);
    return (await search("badger")).rules[0].snippet as string;
  }
  const said = (word: string, times: number) => Array(times).fill(word).join(" ");

  test("shows the words around the first one found in a long Rule, cut between words", async () => {
    // Sixty characters before it, from the next whole word, and two hundred in all.
    expect(await around(40, 40)).toBe(`…${said("moles", 9)} badger ${said("waits", 23)}…`);
  });

  test("starts a long Rule at its beginning when the word is near it, and runs to its end when that is near", async () => {
    expect(await around(2, 60)).toBe(`moles moles badger ${said("waits", 30)}…`);
    expect(await around(40, 3)).toBe(`…${said("moles", 9)} badger ${said("waits", 3)}`);
  });

  test("gives a Rule of two hundred characters whole, and cuts a longer one", async () => {
    const sized = async (length: number) => {
      const body = `badger ${"x".repeat(length - 14)} wakes.`.slice(0, length);
      const { search } = await searching([heading("1. Golden Rules"), item(`Waiting. ${body}`, { marker: "1.1" })]);
      return [(await search("badger")).rules[0].snippet, body];
    };
    const [whole, body] = await sized(200);
    expect(whole).toBe(body);
    expect((await sized(201))[0]).toBe(`badger ${"x".repeat(187)}…`);
  });

  test("finds a Rule by the headings it sits under", async () => {
    const { search } = await searching(law);
    expect(titles(await search("burrow morning "))).toContain("Acorns");
  });

  test("ranks a Rule named by all the words over one that only says them", async () => {
    const { search } = await searching([
      heading("1. Golden Rules"),
      item("Night. Owls hunt, owls hoot, moles hide, moles sleep.", { marker: "1.1" }),
      item("Owls Night. Only the owls.", { marker: "1.2" }),
      item("Moles and Owls. They meet.", { marker: "1.3" }),
    ]);
    expect(titles(await search("moles owls "))[0]).toBe("Moles and Owls");
  });

  test("offers at most four with some of the words, those with most first", async () => {
    const some = Array.from({ length: 6 }, (_, i) => item(`Rule ${i}. A mole.`, { marker: `1.${i + 1}` }));
    const { search } = await searching([heading("1. Golden Rules"), ...some, item("Last. A long tale of a mole and an owl and much else besides.", { marker: "1.7" })]);
    const found = await search("mole owl dragon");
    expect([found.partial, found.total, found.rules.length, found.rules[0].title]).toEqual([true, 4, 4, "Last"]);
    expect((await search("hoarding dragon")).total).toBe(0);
  });

  test("lists twenty and says how many there are", async () => {
    const many = Array.from({ length: 25 }, (_, i) => item(`Burrow ${i}. A burrow.`, { marker: `1.${i + 1}` }));
    const { search } = await searching([heading("1. Golden Rules"), ...many]);
    const found = await search("burrow");
    expect([found.rules.length, found.total]).toEqual([20, 25]);
  });

  test("needs someone signed in", async () => {
    const { server, game } = await searching(law);
    expect((await fetch(`${server.url}/api/rules/search?game=${game}&q=acorn`)).status).toBe(401);
  });
});

describe("looking up a number", () => {
  test("finds that clause first and then those under it", async () => {
    const { search } = await searching(law);
    expect((await search("2.1")).byNumber).toBe(true);
    expect((await search("acorn")).byNumber).toBe(false);
    expect((await search("2.1")).rules.map((rule: Hit) => rule.number)).toEqual(["2.1.1", "2.1.2"]);
    expect((await search("§ 2.1.2")).rules.map((rule: Hit) => rule.number)).toEqual(["2.1.2"]);
    expect((await search("2")).rules.map((rule: Hit) => rule.number)).toEqual(["2.1.1", "2.1.2", "2.2.1"]);
    expect((await search("1.1.")).rules.map((rule: Hit) => rule.number)).toEqual(["1.1"]);
    expect((await search(" 2.1.2 ")).rules.map((rule: Hit) => rule.number)).toEqual(["2.1.2"]);
    expect((await search("§2.1.2")).byNumber).toBe(true);
    for (const q of ["clause 2.1", "2.1 and", "§ x"]) expect((await search(q)).byNumber).toBe(false);
  });

  test("a sub-clause's number finds its clause", async () => {
    const { search } = await searching(law);
    expect(titles(await search("2.1.1.I"))).toEqual(["Acorns"]);
  });

  test("goes by lettered and long numbers too", async () => {
    const { search } = await searching([
      heading("10. Late Rules"),
      item("10.1 Twelfth. Late.", {}),
      heading("G. Words"),
      item("G.1 Burrow. A home.", {}),
    ]);
    for (const [q, title] of [["10.1", "Twelfth"], ["g.1", "Burrow"], ["G.1.II", "Burrow"], ["10.1.a", "Twelfth"]]) expect(titles(await search(q!))).toEqual([title]);
  });

  test("says whether the books number their clauses", async () => {
    expect((await (await searching(law)).search("")).numbered).toBe(true);
  });

  test("is looked up as a word where no clause has it", async () => {
    const { search } = await searching([heading("1. Golden Rules"), item("Score. Reach 30 points to win.", { marker: "1.1" })]);
    expect(titles(await search("30"))).toEqual(["Score"]);
  });
});

describe("the Rulebook's own index", () => {
  const indexed: Lines = [
    ...law,
    heading("A. Advanced Setup"),
    item("A.1 Draft. Moles are picked in turn."),
    heading("Credits", { page: 3 }),
    para("Acorn drawings by nobody.", { page: 3 }),
    heading("Index", { page: 3 }),
    heading("A", { page: 3 }),
    para("Acorns, 2.1.1, 2.2.1", { page: 3 }),
    para("hoarding of, 2.1.1.I sharing, 2.1.2", { page: 3 }),
    heading("Evenings", { page: 3 }),
    para("drafting in, Appendix A", { page: 3 }),
    para("Digging, 2.1.2 Night, 9.9.9", { page: 3 }),
    heading("Shelter, 2.1–2.2", { page: 3 }),
    table([["Weather", "1.1"]], { page: 3 }),
    heading("Key Rules", { page: 3 }),
    para("Ambush, 2.2.1", { page: 3 }),
  ];

  const refs = (found: { terms: { term: string; refs: { number: string }[] }[] }) => found.terms.map(({ term, refs }) => [term, refs.map((r) => r.number)]);

  test("its terms come with the Rules they point at", async () => {
    const { search } = await searching(indexed);
    expect(refs(await search("digging"))).toEqual([["Digging", ["2.1.2"]]]);
    expect(refs(await search("weather"))).toEqual([["Weather", ["1.1"]]]);
  });

  test("an entry in small letters goes with the one above it, and the shortest term is first", async () => {
    const { search } = await searching(indexed);
    expect(refs(await search("acorn"))).toEqual([
      ["Acorns", ["2.1.1", "2.2.1"]],
      ["Acorns, sharing", ["2.1.2"]],
      ["Acorns, hoarding of", ["2.1.1"]],
    ]);
    expect(refs(await search("acorn shar"))).toEqual([["Acorns, sharing", ["2.1.2"]]]);
  });

  test("an appendix is a section like any other", async () => {
    const { search } = await searching(indexed);
    expect(refs(await search("drafting"))).toEqual([["Evenings, drafting in", ["A"]]]);
  });

  test("a range points at both its ends, at the first Rule under a heading", async () => {
    const { search } = await searching(indexed);
    const [shelter] = (await search("shelter")).terms;
    expect(shelter.refs.map((ref: { number: string; title: string }) => [ref.number, ref.title])).toEqual([
      ["2.1", "Acorns"],
      ["2.2", "Sleep"],
    ]);
  });

  test("a term finds Rules that don't say its words, before those that do", async () => {
    const { search } = await searching(indexed);
    const found = await search("shelter");
    expect([titles(found), found.partial]).toEqual([["Acorns", "Sleep"], false]);
    expect(titles(await search("digging"))[0]).toBe("Digging");
  });

  test("a term that points nowhere, and other back matter, is not offered", async () => {
    const { search } = await searching(indexed);
    for (const q of ["night", "ambush", "drawings"]) expect((await search(q)).terms).toEqual([]);
  });

  test("its entries may run over several lines, and stop where the book goes on", async () => {
    const { search } = await searching([
      ...law,
      heading("Index of things", { page: 3 }),
      para("Unsaid, 1.1", { page: 3 }),
      heading("Index", { page: 3 }),
      para("Rule 2 stands, 1.1", { page: 3 }),
      para("1.1, leftover", { page: 3 }),
      para("Two Moles", { page: 3 }),
      para("meeting, 1.1; 2.1.1", { page: 3 }),
      para("In a long winded aside", { page: 3 }),
      para("sleeping, 2.2.1", { page: 3 }),
      heading("3. After", { page: 3 }),
      para("Later, 1.1", { page: 3 }),
      item("3.1 Stray, 1.1", { page: 3 }),
    ]);
    for (const q of ["unsaid", "later", "stray", "leftover"]) expect((await search(q)).terms).toEqual([]);
    expect(refs(await search("meeting"))).toEqual([["Two Moles, meeting", ["1.1", "2.1.1"]]]);
    // A longer line with no number of its own names no group.
    expect(refs(await search("sleeping"))).toEqual([["Two Moles, sleeping", ["2.2.1"]]]);
  });

  test("says which book a term is from, and offers six at most", async () => {
    const many = Array.from({ length: 8 }, (_, i) => para(`Mole ${"very ".repeat(8 - i)}old, 1.1`, { page: 3 }));
    const { search } = await searching([...law, heading("Index", { page: 3 }), ...many]);
    const { terms } = await search("mole");
    expect(terms).toHaveLength(6);
    expect(terms[0]).toMatchObject({ term: "Mole very old", book: { id: expect.any(Number), name: "Law" } });
  });

  test("a book without one has no terms", async () => {
    const { search } = await searching(law);
    expect((await search("acorn")).terms).toEqual([]);
  });
});
