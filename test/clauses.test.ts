import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { heading, listItem, rulebookPdf, table, text, words, type Block } from "./docling";
import { createTestApp, type Phone, type TestApp } from "./harness";

// Rulebooks that number their clauses, like the Law of Root. The fixtures are a
// made-up "Orchard Law": never real Rulebook text.

let app: TestApp;
let dana: Phone;
let gameId: number;
beforeEach(async () => {
  app = createTestApp({ now: "2026-12-10T20:00:00" });
  dana = app.phone();
  await dana.post("/api/me", { name: "Dana" });
  gameId = (await dana.post("/api/games", { name: "Orchard", minPlayers: 2, maxPlayers: 4 })).body.game.id;
});
afterEach(() => app.close());

async function imported() {
  for (let i = 0; i < 200; i++) {
    const { body } = await dana.get(`/api/games/${gameId}/rulebook`);
    if (body.rulebook?.status !== "importing") return body.rulebook;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error("import never finished");
}

async function importPages(...documents: Block[][][]): Promise<any[]> {
  await dana.upload(
    `/api/games/${gameId}/rulebook`,
    "documents",
    documents.map((pages, i) => rulebookPdf(i === 0 ? "Orchard Law" : `Orchard Extra ${i}`, pages)),
  );
  return (await imported()).rules;
}

describe("Rulebooks that number their clauses", () => {
  it("each three-level clause is a Rule labelled with its number and title path, whether Docling put the number in the marker or the text", async () => {
    const rules = await importPages([
      [
        heading("1. Basics"),
        heading("1.1 Turns"),
        listItem("Taking Turns. Players take turns clockwise.", "1.1.1"),
        listItem("1.1.2 Passing. A player may pass instead.", ""),
      ],
    ]);

    expect(rules.map((r) => [r.label, r.clause, r.text, r.citation])).toEqual([
      ["1 Basics › 1.1 Turns › 1.1.1 Taking Turns", "1.1.1", "1.1.1 Taking Turns. Players take turns clockwise.", "1 Basics › 1.1 Turns › 1.1.1 Taking Turns, p. 1"],
      ["1 Basics › 1.1 Turns › 1.1.2 Passing", "1.1.2", "1.1.2 Passing. A player may pass instead.", "1 Basics › 1.1 Turns › 1.1.2 Passing, p. 1"],
    ]);
  });

  it("sub-clauses (I, II, a, b) stay inside their clause", async () => {
    const rules = await importPages([
      [
        heading("2. Harvest"),
        heading("2.1 Picking"),
        listItem("Ripe Fruit. Pick one ripe fruit from your tree.", "2.1.1"),
        listItem("Apples. Apples score one point.", "I"),
        listItem("Pears. Pears score two points.", "II"),
        listItem("Bruised pears score nothing.", "a"),
        listItem("Rotten Fruit. Discard rotten fruit.", "2.1.2"),
      ],
    ]);

    expect(rules.map((r) => [r.clause, r.text])).toEqual([
      [
        "2.1.1",
        "2.1.1 Ripe Fruit. Pick one ripe fruit from your tree.\n\nI Apples. Apples score one point.\n\nII Pears. Pears score two points.\n\na Bruised pears score nothing.",
      ],
      ["2.1.2", "2.1.2 Rotten Fruit. Discard rotten fruit."],
    ]);
  });

  it("tables inside a numbered clause stay in it", async () => {
    const rules = await importPages([
      [
        heading("3. Weather"),
        heading("3.1 Seasons"),
        listItem("Frost. Frost depends on the season:", "3.1.1"),
        table([
          ["Season", "Frost"],
          ["Spring", "1"],
          ["Winter", "3"],
        ]),
        listItem("Rain. Rain waters every tree.", "3.1.2"),
      ],
    ]);

    expect(rules.map((r) => [r.clause, r.kind, r.text])).toEqual([
      ["3.1.1", "clause", "3.1.1 Frost. Frost depends on the season:\n\nSeason | Frost\nSpring | 1\nWinter | 3"],
      ["3.1.2", "clause", "3.1.2 Rain. Rain waters every tree."],
    ]);
  });

  it("a numbered heading is a Rule of its own only with about 20 tokens or more of its own intro", async () => {
    const rules = await importPages([
      [
        heading("4. Seasons"),
        text(`Each round is one season, and the seasons follow each other in a fixed order. ${words(10)}`),
        heading("4.1 Spring"),
        text("Spring has two steps."),
        listItem("Blossom. Every tree blossoms.", "4.1.1"),
        listItem("Bees. Bees visit one tree.", "4.1.2"),
        heading("4.2 Summer"),
        listItem("Growth. Fruit grows.", "4.2.1"),
        listItem("Drought. Trees may wilt.", "4.2.2"),
      ],
    ]);

    expect(rules.map((r) => [r.label, r.text])).toEqual([
      ["4 Seasons", `Each round is one season, and the seasons follow each other in a fixed order. ${words(10)}`],
      ["4 Seasons › 4.1 Spring › 4.1.1 Blossom", "Spring has two steps.\n\n4.1.1 Blossom. Every tree blossoms."],
      ["4 Seasons › 4.1 Spring › 4.1.2 Bees", "4.1.2 Bees. Bees visit one tree."],
      ["4 Seasons › 4.2 Summer › 4.2.1 Growth", "4.2.1 Growth. Fruit grows."],
      ["4 Seasons › 4.2 Summer › 4.2.2 Drought", "4.2.2 Drought. Trees may wilt."],
    ]);
  });

  it("two-level numbers with nothing under them, as in a glossary appendix, are Rules like clauses", async () => {
    const rules = await importPages([
      [heading("1. Basics"), heading("1.1 Turns"), listItem("Order. Play clockwise.", "1.1.1"), listItem("End. The game ends.", "1.1.2")],
      [heading("G. Glossary"), listItem("Blight. A tree that bears no fruit.", "G.1"), listItem("Grove. Three adjacent trees.", "G.2")],
    ]);

    expect(rules.map((r) => [r.label, r.clause])).toEqual([
      ["1 Basics › 1.1 Turns › 1.1.1 Order", "1.1.1"],
      ["1 Basics › 1.1 Turns › 1.1.2 End", "1.1.2"],
      ["G Glossary › G.1 Blight", "G.1"],
      ["G Glossary › G.2 Grove", "G.2"],
    ]);
  });

  it("unnumbered front matter is built from its headings, and index, credits and key-rules pages after the clauses are not Rules", async () => {
    const rules = await importPages([
      [heading("Reading the Law"), text(`This book settles disputes about the orchard. ${words(25)}`)],
      [heading("1. Basics"), heading("1.1 Turns"), listItem("Order. Play clockwise.", "1.1.1"), listItem("End. The game ends.", "1.1.2")],
      [heading("Credits"), text(`Designed by Nobody. ${words(25)}`), heading("Index"), text("ending the game, 1.1.2"), text("order of play, 1.1.1")],
      [heading("Key Rules"), heading("Turns (1.1)"), text(`Players always play clockwise. ${words(25)}`)],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Reading the Law", "1 Basics › 1.1 Turns › 1.1.1 Order", "1 Basics › 1.1 Turns › 1.1.2 End"]);
  });
});

describe("details of numbered Rulebooks", () => {
  it("chapters and clauses numbered past 9 are found, their titles lose the faction's icon letters, and they can be cited", async () => {
    const rules = await importPages([
      [
        heading("10. Otters OO"),
        heading("10.1 Rivers"),
        listItem("Swimming. Otters swim across rivers, then dive as in 10.1.10.", "10.1.9"),
        listItem("Diving. Otters dive under a raft.", "10.1.10"),
      ],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["10 Otters › 10.1 Rivers › 10.1.9 Swimming", "10 Otters › 10.1 Rivers › 10.1.10 Diving"]);
    expect(rules[0].links.references).toEqual([rules[1].id]);
  });

  it("a clause citing another clause twice links to it once", async () => {
    const rules = await importPages([
      [heading("1. Basics"), heading("1.1 Turns"), listItem("Order. Play clockwise (1.1.2), skipping as in 1.1.2.II.", "1.1.1"), listItem("Skip. Skip a turn.", "1.1.2")],
    ]);

    expect(rules[0].links.references).toEqual([rules[1].id]);
  });

  it("a clause title with no full stop in its first 60 characters is cut at a word, marked with …", async () => {
    const rules = await importPages([
      [
        heading("1. Basics"),
        heading("1.1 Moving"),
        listItem("Pawns move between neighbouring groves along the river bank when the moon is full", "1.1.1"),
        listItem("Rafts. Rafts carry two pawns.", "1.1.2"),
      ],
    ]);

    expect(rules[0].label).toBe("1 Basics › 1.1 Moving › 1.1.1 Pawns move between neighbouring groves along the river bank…");
  });

  it("a two-level number in running text is a quantity, not a clause", async () => {
    const rules = await importPages([
      [
        heading("1. Basics"),
        heading("1.1 Scoring"),
        listItem("Winter. Fruit left out is scored.", "1.1.1"),
        text("1.5 points are scored for each pear."),
        listItem("Spring. Nothing is scored.", "1.1.2"),
      ],
    ]);

    expect(rules.map((r) => [r.clause, r.text])).toEqual([
      ["1.1.1", "1.1.1 Winter. Fruit left out is scored.\n\n1.5 points are scored for each pear."],
      ["1.1.2", "1.1.2 Spring. Nothing is scored."],
    ]);
  });

  it("examples after a clause stay with it as examples; an unnumbered heading after the clauses starts a Rule of its own", async () => {
    const rules = await importPages([
      [
        heading("1. Basics"),
        heading("1.1 Turns"),
        listItem("Order. Play clockwise.", "1.1.1"),
        text("Example: Ann plays, then Ben."),
        heading("Ordering Example"),
        text("Cara plays last."),
        listItem("End. The game ends after winter.", "1.1.2"),
        heading("Variants"),
        text(`Play with open hands for a gentler game. ${words(25)}`),
      ],
    ]);

    expect(rules.map((r) => [r.label, r.text, r.examples])).toEqual([
      ["1 Basics › 1.1 Turns › 1.1.1 Order", "1.1.1 Order. Play clockwise.", ["Example: Ann plays, then Ben.", "Ordering Example", "Cara plays last."]],
      ["1 Basics › 1.1 Turns › 1.1.2 End", "1.1.2 End. The game ends after winter.", []],
      ["Variants", `Play with open hands for a gentler game. ${words(25)}`, []],
    ]);
  });
});

describe("the outline review of a numbered Rulebook", () => {
  it("is skipped when the clause numbers form a complete tree: rules features turn on at once", async () => {
    await importPages([
      [heading("1. Basics"), heading("1.1 Turns"), listItem("Order. Play clockwise.", "1.1.1"), listItem("End. The game ends.", "1.1.2")],
    ]);

    expect(await imported()).toMatchObject({ status: "accepted", rulesFeatures: true });
    expect((await dana.get(`/api/games/${gameId}/rules`)).body.rules.map((r: any) => r.clause)).toEqual(["1.1.1", "1.1.2"]);
  });

  it("stays when a clause's heading is missing", async () => {
    await importPages([[heading("1. Basics"), listItem("Order. Play clockwise.", "1.1.1"), listItem("End. The game ends.", "1.1.2")]]);

    expect(await imported()).toMatchObject({ status: "review", rulesFeatures: false });
  });

  it("stays when another document of the Rulebook has no clause numbers", async () => {
    await importPages(
      [[heading("1. Basics"), heading("1.1 Turns"), listItem("Order. Play clockwise.", "1.1.1"), listItem("End. The game ends.", "1.1.2")]],
      [[heading("Learning to Play"), text(`Start by planting trees. ${words(25)}`)]],
    );

    expect((await imported()).status).toBe("review");
  });
});

describe("clause cross-references", () => {
  it("a Rule citing a clause number links to that clause's Rule, and a sub-clause reference opens its clause", async () => {
    const rules = await importPages([
      [
        heading("1. Basics"),
        heading("1.1 Turns"),
        listItem("Order. Play clockwise, skipping blighted players (1.1.2.II).", "1.1.1"),
        listItem("Blight. Blight weakens a player.", "1.1.2"),
        listItem("Blighted players skip their turn. See 1.1.1 and 9.9.9.", "II"),
      ],
    ]);
    const [order, blight] = rules;

    expect(order.links).toEqual({ references: [blight.id], referencedBy: [blight.id], changes: [], changedBy: [] });
    expect(blight.links).toEqual({ references: [order.id], referencedBy: [order.id], changes: [], changedBy: [] });
  });

  it("a reference to a numbered heading links to the Rules under it", async () => {
    const rules = await importPages([
      [
        heading("1. Basics"),
        heading("1.1 Turns"),
        listItem("Order. Play clockwise.", "1.1.1"),
        listItem("End. The game ends after winter.", "1.1.2"),
        heading("1.2 Trees"),
        listItem("Planting. Plant on your turn as in 1.1.", "1.2.1"),
      ],
    ]);

    expect(rules[2].links.references).toEqual([rules[0].id, rules[1].id]);
  });

  it("another document of the Rulebook citing a clause links to it", async () => {
    const rules = await importPages(
      [[heading("1. Basics"), heading("1.1 Turns"), listItem("Order. Play clockwise.", "1.1.1"), listItem("End. The game ends.", "1.1.2")]],
      [[heading("Learning to Play"), text(`Take turns in order (see the Law, 1.1.1). ${words(25)}`)]],
    );

    expect(rules.map((r) => [r.label, r.links.references])).toEqual([
      ["1 Basics › 1.1 Turns › 1.1.1 Order", []],
      ["1 Basics › 1.1 Turns › 1.1.2 End", []],
      ["Learning to Play", [rules[0].id]],
    ]);
  });

  it("merging a cited Rule into the one before it in the review keeps the reference", async () => {
    const [order, end, skip] = await importPages([
      [
        heading("1. Basics"),
        listItem("Order. Play clockwise.", "1.1.1"),
        listItem("End. The game ends.", "1.1.2"),
        listItem("Skip. Skipped players still check 1.1.2.", "1.1.3"),
      ],
    ]);

    await dana.post(`/api/rules/${end.id}/merge`);

    const rules = (await imported()).rules;
    expect(rules.map((r: any) => [r.id, r.links.references, r.links.referencedBy])).toEqual([
      [order.id, [], [skip.id]],
      [skip.id, [order.id], []],
    ]);
  });
});

describe("exception links", () => {
  const law = [
    [
      heading("1. Basics"),
      heading("1.1 Actions"),
      listItem("Crafting. To craft a card, a player exhausts workshops matching the card's suit.", "1.1.1"),
      listItem("Scoring. Each fruit picked scores one point at the end of the season.", "1.1.2"),
      listItem("Moving. A player moves one pawn to an adjacent grove.", "1.1.3"),
    ],
    [
      heading("5. Badgers"),
      heading("5.1 Overview"),
      listItem("Badgers. The badgers live underground and dislike daylight.", "5.1.1"),
      heading("5.2 Faction Rules and Abilities"),
      listItem("Burrow Crafting. Badgers craft cards by exhausting burrows instead of workshops, matching the card's suit.", "5.2.1"),
      listItem("Hoarding. Unlike 1.1.2, badgers keep their fruit hidden until winter.", "5.2.2"),
      listItem("Tunnels. Badgers may dig tunnels beneath sleeping hedgehogs.", "5.2.3"),
    ],
  ];

  it("a faction Rule is linked to the general Rule it changes", async () => {
    const rules = await importPages(law);
    const byClause = Object.fromEntries(rules.map((r) => [r.clause, r]));

    expect(byClause["5.2.1"].links.changes).toEqual([byClause["1.1.1"].id]);
    expect(byClause["1.1.1"].links.changedBy).toEqual([byClause["5.2.1"].id]);
  });

  it("a faction Rule citing a general clause changes it", async () => {
    const rules = await importPages(law);
    const byClause = Object.fromEntries(rules.map((r) => [r.clause, r]));

    expect(byClause["5.2.2"].links).toMatchObject({ references: [byClause["1.1.2"].id], changes: [byClause["1.1.2"].id] });
  });

  it("a faction Rule like no general Rule, and Rules outside the faction rules, change nothing", async () => {
    const rules = await importPages(law);
    const byClause = Object.fromEntries(rules.map((r) => [r.clause, r]));

    expect(byClause["5.2.3"].links.changes).toEqual([]);
    expect(byClause["5.1.1"].links.changes).toEqual([]);
    expect(byClause["1.1.3"].links.changedBy).toEqual([]);
  });

  it("a faction Rule like several general Rules changes the one it is most like", async () => {
    const rules = await importPages([
      [
        heading("1. Basics"),
        heading("1.1 Actions"),
        listItem("Crafting. To craft a card, a player exhausts workshops matching the card's suit.", "1.1.1"),
        listItem("Crafting Tools. To craft a tool, a player exhausts workshops and burrows.", "1.1.2"),
      ],
      [
        heading("5. Badgers"),
        heading("5.2 Faction Rules and Abilities"),
        listItem("Burrow Crafting. Badgers craft cards by exhausting burrows instead of workshops, matching the card's suit.", "5.2.1"),
        listItem("Tunnels. Badgers dig tunnels.", "5.2.2"),
      ],
    ]);
    const byClause = Object.fromEntries(rules.map((r) => [r.clause, r]));

    expect(byClause["5.2.1"].links.changes).toEqual([byClause["1.1.1"].id]);
  });

  it("replacing a numbered document keeps its clause links", async () => {
    const before = await importPages(law);
    const byClause = Object.fromEntries(before.map((r) => [r.clause, r]));
    const document = (await imported()).documents[0];
    const secondPrinting = law.map((page) => [...page]);
    secondPrinting[0][3] = listItem("Scoring. Each fruit picked scores two points at the end of the season.", "1.1.2");
    secondPrinting[0].push(listItem("Ending. The game ends after winter; score as in 1.1.2.", "1.1.4"));

    await dana.upload(`/api/rulebook-documents/${document.id}`, "documents", [rulebookPdf("Orchard Law", secondPrinting)], "PUT");

    const after = Object.fromEntries((await imported()).rules.map((r: any) => [r.clause, r]));
    expect(after["1.1.2"].id).toBe(byClause["1.1.2"].id);
    expect(after["5.2.1"].links.changes).toEqual([byClause["1.1.1"].id]);
    expect(after["5.2.2"].links).toMatchObject({ references: [byClause["1.1.2"].id], changes: [byClause["1.1.2"].id] });
    expect(after["1.1.2"].links.referencedBy).toEqual([after["1.1.4"].id, byClause["5.2.2"].id]);
  });
});

describe("errata of a numbered Rulebook", () => {
  it("an errata note naming a clause number corrects that clause's Rule", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [
      rulebookPdf("Orchard Law", [
        [heading("1. Basics"), heading("1.1 Turns"), listItem("Order. Play clockwise.", "1.1.1"), listItem("End. The game ends after winter.", "1.1.2")],
      ]),
      rulebookPdf("Orchard Errata", [[text("1.1.2: The game ends after the second winter.")]]),
    ]);
    const { rules } = await imported();
    const end = rules.find((r: any) => r.clause === "1.1.2");
    const note = rules.find((r: any) => r.kind === "errata");

    expect(note.corrects).toMatchObject({ id: end.id });
    expect(end.errata.map((e: any) => e.id)).toEqual([note.id]);
  });
});
