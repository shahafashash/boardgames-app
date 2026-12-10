import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  backdrop,
  clipped,
  contentsTable,
  heading,
  listItem,
  pageFooter,
  pageHeader,
  picture,
  rulebookPdf,
  table,
  text,
  title,
  unreadablePdf,
  words,
} from "./docling";
import { createTestApp, type Phone, type TestApp } from "./harness";

let app: TestApp;
let dana: Phone;
let gameId: number;
beforeEach(async () => {
  app = createTestApp({ now: "2026-12-10T20:00:00" });
  dana = app.phone();
  await dana.post("/api/me", { name: "Dana" });
  gameId = (await dana.post("/api/games", { name: "Spire Climb", minPlayers: 1, maxPlayers: 4 })).body.game.id;
});
afterEach(() => app.close());

/** Wait for Docling to finish and return the Rulebook as phones see it. */
async function imported(phone: Phone = dana, id = gameId, of: "games" | "expansions" = "games") {
  for (let i = 0; i < 200; i++) {
    const { body } = await phone.get(`/api/${of}/${id}/rulebook`);
    if (body.rulebook?.status !== "importing") return body.rulebook;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error("import never finished");
}

describe("importing a Rulebook", () => {
  it("a Member attaches a PDF and its headings become Rules named by heading, with their page", async () => {
    const attached = await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [
      rulebookPdf("Spire Rules", [
        [heading("Setup"), text(`Shuffle the deck. ${words(25)}`)],
        [heading("Taking a Turn"), text(`Draw five cards. ${words(25)}`), text("Then play cards.")],
      ]),
    ]);

    expect(attached.status).toBe(202);
    expect(attached.body.rulebook.status).toBe("importing");
    const rulebook = await imported(app.phone());
    expect(rulebook.status).toBe("review");
    expect(rulebook.documents).toEqual([expect.objectContaining({ name: "Spire Rules.pdf", pages: 2 })]);
    expect(rulebook.rules.map((r: any) => [r.label, r.citation, r.text])).toEqual([
      ["Setup", "Setup, p. 1", `Shuffle the deck. ${words(25)}`],
      ["Taking a Turn", "Taking a Turn, p. 2", `Draw five cards. ${words(25)}\n\nThen play cards.`],
    ]);
  });

  it("each Rule opens the image of its page", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [
      rulebookPdf("Spire Rules", [
        [heading("Setup"), text(`Shuffle the deck. ${words(25)}`)],
        [heading("Combat"), text(`Fight the enemy. ${words(25)}`)],
      ]),
    ]);
    const combat = (await imported()).rules[1];

    expect(combat.pages).toEqual([{ page: 2, image: expect.any(String) }]);
    const image = await app.phone().get(combat.pages[0].image);
    expect(image.status).toBe(200);
    expect(image.type).toBe("image/png");
    expect(image.body.toString()).toBe("PNG Spire Rules page 2");
  });

  it("the Rulebook shows how long each step of its import took", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [
      rulebookPdf("Spire Rules", [[heading("Setup"), text(`Shuffle the deck. ${words(25)}`)]]),
      rulebookPdf("Spire FAQ", [[heading("Questions"), text(`Can I pass? Yes. ${words(25)}`)]]),
    ]);

    const { timing } = await imported();

    // Milliseconds; embedding happens once the outline is accepted (and needs Ollama).
    expect(timing).toEqual({ extract: expect.any(Number), build: expect.any(Number), link: expect.any(Number), embed: null });
    expect(timing.extract).toBeGreaterThan(0); // Docling is a process of its own
  });

  it("a Rule that runs onto the next page lists both pages", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [
      rulebookPdf("Spire Rules", [[heading("Setup"), text(`Shuffle the deck. ${words(25)}`)], [text("Then deal.")]]),
    ]);

    const [setup] = (await imported()).rules;

    expect(setup.citation).toBe("Setup, pp. 1–2");
    expect(setup.pages.map((p: any) => p.page)).toEqual([1, 2]);
  });
});

describe("attaching a Rulebook", () => {
  it("a Rulebook can be several PDFs, and each Rule's citation names its document", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [
      rulebookPdf("Spire Rules", [[heading("Setup"), text(`Shuffle the deck. ${words(25)}`)]]),
      rulebookPdf("Spire FAQ", [[], [heading("Rewards"), text(`Skipping is allowed. ${words(25)}`)]]),
    ]);

    const rulebook = await imported();

    expect(rulebook.documents.map((d: any) => [d.name, d.pages])).toEqual([
      ["Spire Rules.pdf", 1],
      ["Spire FAQ.pdf", 2],
    ]);
    expect(rulebook.rules.map((r: any) => r.citation)).toEqual(["Setup, p. 1 (Spire Rules)", "Rewards, p. 2 (Spire FAQ)"]);
    const image = await dana.get(rulebook.rules[1].pages[0].image);
    expect(image.body.toString()).toBe("PNG Spire FAQ page 2");
  });

  it("a Game stays in the Library without a Rulebook", async () => {
    expect((await dana.get(`/api/games/${gameId}/rulebook`)).body).toEqual({ rulebook: null });
    expect((await dana.get(`/api/games/${gameId}/rules`)).status).toBe(404);
  });

  it("only PDFs are accepted, at least one", async () => {
    const notPdf = await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [{ name: "rules.docx", bytes: "PK not a pdf" }]);
    expect(notPdf.status).toBe(400);
    expect((await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [])).status).toBe(400);
    expect((await dana.get(`/api/games/${gameId}/rulebook`)).body).toEqual({ rulebook: null });
  });

  it("a phone that has not picked a name cannot attach a Rulebook", async () => {
    const attached = await app.phone().upload(`/api/games/${gameId}/rulebook`, "documents", [rulebookPdf("Spire Rules", [])]);
    expect(attached.status).toBe(401);
  });

  it("attaching to a Game that is not in the Library finds nothing", async () => {
    expect((await dana.upload("/api/games/999/rulebook", "documents", [rulebookPdf("Spire Rules", [])])).status).toBe(404);
  });

  it("a Game that already has a Rulebook does not take a second one", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [rulebookPdf("Spire Rules", [[heading("Setup"), text("Shuffle.")]])]);
    await imported();

    const again = await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [rulebookPdf("Other", [])]);

    expect(again.status).toBe(409);
  });

  it("when Docling cannot read a PDF the import fails with its reason, and the PDFs can be attached again", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [unreadablePdf("Broken Rules", "PDF is encrypted")]);

    const failed = await imported();

    expect(failed).toMatchObject({ status: "failed", rulesFeatures: false, rules: [] });
    expect(failed.problem).toContain("Broken Rules.pdf");
    expect(failed.problem).toContain("PDF is encrypted");
    const retried = await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [
      rulebookPdf("Spire Rules", [[heading("Setup"), text("Shuffle.")]]),
    ]);
    expect(retried.status).toBe(202);
    expect((await imported()).rules.map((r: any) => r.label)).toEqual(["Setup"]);
  });
});

describe("an Expansion's Rulebook", () => {
  async function addExpansion() {
    return (await dana.post(`/api/games/${gameId}/expansions`, { name: "Downfall" })).body.expansion.id as number;
  }

  it("an Expansion has a Rulebook of its own, reviewed and accepted like a Game's", async () => {
    const expansionId = await addExpansion();
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [rulebookPdf("Spire Rules", [[heading("Setup"), text("Shuffle.")]])]);

    const attached = await dana.upload(`/api/expansions/${expansionId}/rulebook`, "documents", [
      rulebookPdf("Downfall Rules", [[heading("Bosses"), text("Play the bosses in reverse.")]]),
    ]);

    expect(attached.status).toBe(202);
    const rulebook = await imported(dana, expansionId, "expansions");
    expect(rulebook).toMatchObject({ status: "review", gameId: null, expansionId });
    expect(rulebook.rules.map((r: any) => r.citation)).toEqual(["Bosses, p. 1"]);
    expect((await dana.get(`/api/expansions/${expansionId}/rules`)).status).toBe(409);
    expect((await dana.post(`/api/expansions/${expansionId}/rulebook/accept`)).body.rulebook.rulesFeatures).toBe(true);
    expect((await dana.get(`/api/expansions/${expansionId}/rules`)).body.rules.map((r: any) => r.label)).toEqual(["Bosses"]);
    expect((await imported()).rules.map((r: any) => r.label)).toEqual(["Setup"]);
  });

  it("a Game's Expansions say which have their rules features on, to offer only those as in play", async () => {
    const downfall = await addExpansion();
    const promos = (await dana.post(`/api/games/${gameId}/expansions`, { name: "Promo Cards" })).body.expansion.id as number;
    await dana.upload(`/api/expansions/${downfall}/rulebook`, "documents", [
      rulebookPdf("Downfall Rules", [[heading("Bosses"), text("Play the bosses in reverse.")]]),
    ]);
    await imported(dana, downfall, "expansions");
    await dana.post(`/api/expansions/${downfall}/rulebook/accept`);

    const game = (await app.phone().get(`/api/games/${gameId}`)).body.game;

    expect(game.rulesFeatures).toBe(false);
    expect(game.expansions.map((e: any) => [e.id, e.rulesFeatures])).toEqual([
      [downfall, true],
      [promos, false],
    ]);
    expect((await app.phone().get(`/api/expansions/${downfall}`)).body.expansion.rulesFeatures).toBe(true);
  });

  it("removing a Game lists and removes its Expansions' Rulebooks too", async () => {
    const expansionId = await addExpansion();
    await dana.upload(`/api/expansions/${expansionId}/rulebook`, "documents", [
      rulebookPdf("Downfall Rules", [[heading("Bosses"), text("Play the bosses in reverse.")]]),
    ]);
    const rulebook = await imported(dana, expansionId, "expansions");

    const confirm = await dana.get(`/api/games/${gameId}/removal`);
    expect(confirm.body.goesWith.rulebooks).toEqual([{ id: rulebook.id, name: "Downfall: Downfall Rules.pdf" }]);

    await dana.delete(`/api/games/${gameId}`);
    expect((await dana.get(rulebook.rules[0].pages[0].image)).status).toBe(404);
  });

  it("removing an Expansion removes its Rulebook", async () => {
    const expansionId = await addExpansion();
    await dana.upload(`/api/expansions/${expansionId}/rulebook`, "documents", [
      rulebookPdf("Downfall Rules", [[heading("Bosses"), text("Play the bosses in reverse.")]]),
    ]);
    const rulebook = await imported(dana, expansionId, "expansions");

    await dana.delete(`/api/expansions/${expansionId}`);

    expect((await dana.get(rulebook.rules[0].pages[0].image)).status).toBe(404);
    expect((await dana.get(`/api/expansions/${expansionId}/rulebook`)).status).toBe(404);
  });
});

describe("removing a Game with a Rulebook", () => {
  it("the confirmation lists the Rulebook, and removing the Game removes it with its page images", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [rulebookPdf("Spire Rules", [[heading("Setup"), text("Shuffle.")]])]);
    const rulebook = await imported();

    const confirm = await dana.get(`/api/games/${gameId}/removal`);
    expect(confirm.body.goesWith.rulebooks).toEqual([{ id: rulebook.id, name: "Spire Rules.pdf" }]);

    expect((await dana.delete(`/api/games/${gameId}`)).status).toBe(200);
    expect((await dana.get(rulebook.rules[0].pages[0].image)).status).toBe(404);
    expect((await dana.patch(`/api/rules/${rulebook.rules[0].id}`, { path: ["X"] })).status).toBe(404);
  });
});

describe("reviewing the outline", () => {
  const book = [
    [heading("Setup"), text(`Shuffle the deck. ${words(25)}`), text(`Pick a hero. ${words(25)}`)],
    [heading("Combat"), text(`Fight the enemy. ${words(25)}`)],
    [heading("Rewards"), text(`Take a card. ${words(25)}`)],
  ];

  it("rules features stay off until a Member accepts the outline", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [rulebookPdf("Spire Rules", book)]);
    const inReview = await imported();

    expect(inReview.rulesFeatures).toBe(false);
    expect((await dana.get(`/api/games/${gameId}/rules`)).status).toBe(409);

    const accepted = await dana.post(`/api/games/${gameId}/rulebook/accept`);

    expect(accepted.status).toBe(200);
    expect(accepted.body.rulebook).toMatchObject({ status: "accepted", rulesFeatures: true });
    const rules = await app.phone().get(`/api/games/${gameId}/rules`);
    expect(rules.status).toBe(200);
    expect(rules.body.rules.map((r: any) => r.label)).toEqual(["Setup", "Combat", "Rewards"]);
  });

  it("a Game says whether its rules features are on: off with no Rulebook or in review, on once accepted", async () => {
    const game = async () => (await app.phone().get(`/api/games/${gameId}`)).body.game;
    expect((await game()).rulesFeatures).toBe(false);

    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [rulebookPdf("Spire Rules", book)]);
    await imported();
    expect((await game()).rulesFeatures).toBe(false);

    await dana.post(`/api/games/${gameId}/rulebook/accept`);
    expect((await game()).rulesFeatures).toBe(true);
    expect((await app.phone().get("/api/games")).body.games[0].rulesFeatures).toBe(true);
  });

  it("a Member fixes a Rule's heading path", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [rulebookPdf("Spire Rules", book)]);
    const combat = (await imported()).rules[1];

    const fixed = await dana.patch(`/api/rules/${combat.id}`, { path: ["Playing", " Combat "] });

    expect(fixed.status).toBe(200);
    expect(fixed.body.rule).toMatchObject({ label: "Playing › Combat", citation: "Playing › Combat, p. 2" });
    expect((await imported()).rules[1].label).toBe("Playing › Combat");
    expect((await dana.patch(`/api/rules/${combat.id}`, { path: [] })).status).toBe(400);
  });

  it("a Member renames a heading everywhere it appears in the outline at once", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [
      rulebookPdf("Spire Rules", [
        [heading("lay pire", { size: 24 }), heading("Setup", { size: 16 }), text(`Shuffle the deck. ${words(25)}`)],
        [heading("Combat", { size: 16 }), text(`Fight the enemy. ${words(25)}`)],
        [heading("Variants", { size: 24 }), heading("lay pire", { size: 16 }), text(`Play alone. ${words(25)}`)],
      ]),
    ]);
    expect((await imported()).rules.map((r: any) => r.label)).toEqual(["lay pire › Setup", "lay pire › Combat", "Variants › lay pire"]);

    const renamed = await dana.patch(`/api/games/${gameId}/rulebook/headings`, { heading: " lay pire ", to: "Slay the Spire" });

    expect(renamed.status).toBe(200);
    expect(renamed.body.rulebook.rules.map((r: any) => r.citation)).toEqual([
      "Slay the Spire › Setup, p. 1",
      "Slay the Spire › Combat, p. 2",
      "Variants › Slay the Spire, p. 3",
    ]);
    expect((await imported(app.phone())).rules.map((r: any) => r.label)).toEqual([
      "Slay the Spire › Setup",
      "Slay the Spire › Combat",
      "Variants › Slay the Spire",
    ]);
  });

  it("a Member removes a heading from every path it appears in", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [
      rulebookPdf("Spire Rules", [
        [heading("Rules", { size: 24 }), heading("Setup", { size: 16 }), text(`Shuffle the deck. ${words(25)}`)],
        [heading("Combat", { size: 16 }), text(`Fight the enemy. ${words(25)}`)],
        [heading("Variants", { size: 24 }), heading("Solo", { size: 16 }), text(`Play alone. ${words(25)}`)],
      ]),
    ]);
    await imported();

    const removed = await dana.patch(`/api/games/${gameId}/rulebook/headings`, { heading: "Rules", to: "" });

    expect(removed.status).toBe(200);
    expect(removed.body.rulebook.rules.map((r: any) => r.label)).toEqual(["Setup", "Combat", "Variants › Solo"]);
  });

  it("renaming a heading names one the outline has, and never leaves a Rule without a heading", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [rulebookPdf("Spire Rules", book)]);
    await imported();
    const rename = (body: unknown) => dana.patch(`/api/games/${gameId}/rulebook/headings`, body);

    expect((await rename({ heading: "Shopping", to: "Shops" })).status).toBe(404);
    expect((await rename({ heading: "Combat", to: "" })).status).toBe(400);
    expect((await rename({ heading: "", to: "Fights" })).status).toBe(400);
    expect((await rename({ heading: "Combat" })).status).toBe(400);
    expect((await app.phone().patch(`/api/games/${gameId}/rulebook/headings`, { heading: "Combat", to: "Fights" })).status).toBe(401);
    expect((await imported()).rules.map((r: any) => r.label)).toEqual(["Setup", "Combat", "Rewards"]);

    await dana.post(`/api/games/${gameId}/rulebook/accept`);
    expect((await rename({ heading: "Combat", to: "Fights" })).status).toBe(409);
  });

  it("a Member merges a Rule into the one before it", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [rulebookPdf("Spire Rules", book)]);
    const combat = (await imported()).rules[1];

    const merged = await dana.post(`/api/rules/${combat.id}/merge`);

    expect(merged.status).toBe(200);
    const rules = (await imported()).rules;
    expect(rules.map((r: any) => [r.label, r.citation])).toEqual([
      ["Setup", "Setup, pp. 1–2"],
      ["Rewards", "Rewards, p. 3"],
    ]);
    expect(rules[0].text).toBe(`Shuffle the deck. ${words(25)}\n\nPick a hero. ${words(25)}\n\nFight the enemy. ${words(25)}`);
    expect((await dana.post(`/api/rules/${rules[0].id}/merge`)).status).toBe(400);
  });

  it("a Member splits a Rule before one of its paragraphs, naming the new Rule", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [rulebookPdf("Spire Rules", book)]);
    const setup = (await imported()).rules[0];

    const split = await dana.post(`/api/rules/${setup.id}/split`, { at: 1, path: ["Setup", "Heroes"] });

    expect(split.status).toBe(200);
    expect((await imported()).rules.map((r: any) => [r.label, r.text])).toEqual([
      ["Setup", `Shuffle the deck. ${words(25)}`],
      ["Setup › Heroes", `Pick a hero. ${words(25)}`],
      ["Combat", `Fight the enemy. ${words(25)}`],
      ["Rewards", `Take a card. ${words(25)}`],
    ]);
    expect((await dana.post(`/api/rules/${setup.id}/split`, { at: 0, path: ["Nope"] })).status).toBe(400);
  });

  it("a Member deletes a Rule from the outline", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [rulebookPdf("Spire Rules", book)]);
    const combat = (await imported()).rules[1];

    expect((await dana.delete(`/api/rules/${combat.id}`)).status).toBe(200);

    expect((await imported()).rules.map((r: any) => r.label)).toEqual(["Setup", "Rewards"]);
    expect((await dana.delete(`/api/rules/${combat.id}`)).status).toBe(404);
  });

  it("once accepted, the outline is settled", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [rulebookPdf("Spire Rules", book)]);
    const combat = (await imported()).rules[1];
    await dana.post(`/api/games/${gameId}/rulebook/accept`);

    expect((await dana.delete(`/api/rules/${combat.id}`)).status).toBe(409);
    expect((await dana.post(`/api/games/${gameId}/rulebook/accept`)).status).toBe(409);
  });

  it("a phone that has not picked a name cannot review or accept the outline", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [rulebookPdf("Spire Rules", book)]);
    const combat = (await imported()).rules[1];
    const stranger = app.phone();

    expect((await stranger.patch(`/api/rules/${combat.id}`, { path: ["X"] })).status).toBe(401);
    expect((await stranger.post(`/api/rules/${combat.id}/merge`)).status).toBe(401);
    expect((await stranger.post(`/api/rules/${combat.id}/split`, { at: 1 })).status).toBe(401);
    expect((await stranger.delete(`/api/rules/${combat.id}`)).status).toBe(401);
    expect((await stranger.post(`/api/games/${gameId}/rulebook/accept`)).status).toBe(401);
    expect((await imported()).rules.map((r: any) => r.label)).toEqual(["Setup", "Combat", "Rewards"]);
  });
});

async function importPages(pages: Parameters<typeof rulebookPdf>[1]) {
  await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [rulebookPdf("Spire Rules", pages)]);
  return (await imported()).rules as any[];
}

describe("cleaning up the outline", () => {
  it("a heading with about 20 words or fewer folds into the next heading's label, its words kept", async () => {
    const rules = await importPages([
      [
        heading("Combat Setup"),
        heading("Boss Setup"),
        text(`Place the boss. ${words(25)}`),
        heading("Card Types"),
        text("There are three types."),
        heading("Attacks"),
        text(`Attacks deal damage. ${words(25)}`),
      ],
    ]);

    expect(rules.map((r) => [r.label, r.text])).toEqual([
      ["Combat Setup › Boss Setup", `Place the boss. ${words(25)}`],
      ["Card Types › Attacks", `There are three types.\n\nAttacks deal damage. ${words(25)}`],
    ]);
  });

  it("a short heading folding into a sibling, then into its child, names each heading once", async () => {
    const rules = await importPages([
      [
        heading("Ironclad", { size: 30 }),
        text("The red one."),
        heading("Defect", { size: 30 }),
        heading("Channel", { size: 16 }),
        text(`Put an orb in play. ${words(25)}`),
        heading("Evoke", { size: 16 }),
        text(`Remove the orb. ${words(25)}`),
      ],
    ]);

    expect(rules.map((r) => [r.label, r.text])).toEqual([
      ["Ironclad › Defect › Channel", `The red one.\n\nPut an orb in play. ${words(25)}`],
      ["Defect › Evoke", `Remove the orb. ${words(25)}`],
    ]);
  });

  it("a short last section stays a Rule of its own", async () => {
    const rules = await importPages([[heading("Setup"), text(`Shuffle. ${words(25)}`), heading("Winning"), text("Beat the boss.")]]);

    expect(rules.map((r) => r.label)).toEqual(["Setup", "Winning"]);
  });

  it("example sections, designer's notes and sidebars attach to the Rule before them, marked as examples", async () => {
    const rules = await importPages([
      [heading("Attacks"), text("Attacks deal damage to one enemy."), heading("Attack Example"), text("Ann plays Strike on the slime.")],
      [
        heading("Blocking"),
        text(`Block absorbs damage. ${words(25)}`),
        text("Example: Ben blocks 5 and takes 2."),
        heading("Designer's Notes"),
        text("We wanted blocking to matter."),
        heading("Sidebar: Why Block?"),
        text("Because the boss hits hard."),
      ],
    ]);

    expect(rules.map((r) => [r.label, r.text, r.examples])).toEqual([
      ["Attacks", "Attacks deal damage to one enemy.", ["Attack Example\nAnn plays Strike on the slime."]],
      [
        "Blocking",
        `Block absorbs damage. ${words(25)}`,
        [
          "Example: Ben blocks 5 and takes 2.",
          "Designer's Notes\nWe wanted blocking to matter.",
          "Sidebar: Why Block?\nBecause the boss hits hard.",
        ],
      ],
    ]);
    expect(rules[0].pages.map((p: any) => p.page)).toEqual([1]);
  });

  it("hidden or clipped text, page headers and footers are left out; text read off pictures is kept", async () => {
    const rules = await importPages([
      [
        pageHeader("Spire Climb Rulebook"),
        heading("Setup"),
        text(`Shuffle the deck. ${words(25)}`),
        clipped("Leftover text from an older printing."),
        picture(heading("Boss Setup"), text(`Place the boss card face up. ${words(25)}`)),
        pageFooter("7"),
      ],
    ]);

    expect(rules.map((r) => [r.label, r.text])).toEqual([
      ["Setup", `Shuffle the deck. ${words(25)}`],
      ["Boss Setup", `Place the boss card face up. ${words(25)}`],
    ]);
  });

  it("a page Docling reads as one big picture is read top to bottom, left to right", async () => {
    const rules = await importPages([
      [heading("Your Play Area", { size: 27 }), text(`Keep your deck on the left. ${words(25)}`)],
      [
        backdrop(
          text("Gray banners are common.", { top: 500, indent: 150 }),
          heading("Common", { top: 480, size: 11, indent: 150 }),
          heading("Card Types", { top: 60, size: 16, indent: 300 }),
          text(`Attack - Attacks deal damage. ${words(25)}`, { top: 90, indent: 300 }),
          heading("Your Deck", { top: 58, size: 27 }),
          text("Each card has a cost.", { top: 100 }),
        ),
      ],
    ]);

    expect(rules.map((r) => [r.label, r.text])).toEqual([
      ["Your Play Area", `Keep your deck on the left. ${words(25)}`],
      ["Your Deck › Card Types", `Attack - Attacks deal damage. ${words(25)}\n\nEach card has a cost.`],
      ["Your Deck › Card Types › Common", "Gray banners are common."],
    ]);
  });

  it("contents, index, credits and key-rules summary pages are not Rules", async () => {
    const rules = await importPages([
      [title("Spire Climb"), heading("Contents"), table([["Setup", "2"], ["Combat", "3"], ["Index", "4"]])],
      [heading("Setup"), text(`Shuffle the deck. ${words(25)}`)],
      [heading("Key Rules"), text(`Always draw five. ${words(25)}`), heading("Index"), text("Block, 3"), heading("A"), text("Attack, 3"), heading("B"), text("Boss, 2")],
      [heading("Credits"), text(`Game design by Nobody. ${words(25)}`)],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Setup"]);
  });

  it("a list bullet in front of a heading is left out of its label", async () => {
    const rules = await importPages([
      [heading("· Start of Turn"), text(`Draw five cards. ${words(25)}`), heading("• End of Turn"), text(`Discard your hand. ${words(25)}`)],
      [heading("- 3 Energy"), text(`Gain energy. ${words(25)}`), heading("-1 Strength"), text(`Lose strength. ${words(25)}`)],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Start of Turn", "End of Turn", "3 Energy", "-1 Strength"]);
  });
});

// The app's guess at the outline nests headings: from a contents page that nests
// its entries, else from Docling's section header levels where it gives them,
// else from heading sizes (a one-level contents naming the chapters), else from a
// one-level contents alone. The cover's title heads no Rule. "Accept the app's
// guess" takes these paths.
describe("guessing the outline's hierarchy", () => {
  const long = (lead: string) => text(`${lead} ${words(25)}`);

  it("smaller headings nest under the bigger heading before them", async () => {
    const rules = await importPages([
      [
        heading("Combat", { size: 24 }),
        long("Fights happen on the board."),
        heading("Boss Setup", { size: 16 }),
        long("Place the boss."),
        heading("Monsters", { size: 16 }),
        long("Monsters attack first."),
      ],
      [heading("Scoring", { size: 24 }), long("Count your gold.")],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Combat", "Combat › Boss Setup", "Combat › Monsters", "Scoring"]);
  });

  it("three sizes make three levels, and a heading with no words of its own names the Rules under it", async () => {
    const rules = await importPages([
      [
        heading("Turns", { size: 28 }),
        heading("Day", { size: 20 }),
        heading("Draw", { size: 14 }),
        long("Draw two cards."),
        heading("Play", { size: 14 }),
        long("Play one card."),
        heading("Night", { size: 20 }),
        long("Monsters move."),
      ],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Turns › Day › Draw", "Turns › Day › Play", "Turns › Night"]);
  });

  it("Docling's section header levels win over sizes", async () => {
    const rules = await importPages([
      [
        heading("Combat", { level: 1 }),
        long("Fights happen on the board."),
        heading("Boss Setup", { level: 2 }),
        long("Place the boss."),
        heading("Scoring", { level: 1 }),
        long("Count your gold."),
      ],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Combat", "Combat › Boss Setup", "Scoring"]);
  });

  it("a contents page's indents nest the headings it lists; a heading it leaves out goes under the one before", async () => {
    const rules = await importPages([
      [
        heading("Contents"),
        text("Combat 2"),
        text("Boss Setup 2", { indent: 20 }),
        text("Monsters 2", { indent: 20 }),
        text("Scoring 3"),
      ],
      [
        heading("Combat"),
        long("Fights happen on the board."),
        heading("Boss Setup"),
        long("Place the boss."),
        heading("Monsters"),
        long("Monsters attack first."),
        heading("Lairs"),
        long("Monsters hide in lairs."),
      ],
      [heading("Scoring"), long("Count your gold.")],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Combat", "Combat › Boss Setup", "Combat › Monsters", "Combat › Monsters › Lairs", "Scoring"]);
  });

  it("a contents page listing the chapters at one level leaves the nesting to heading sizes", async () => {
    const rules = await importPages([
      [heading("Contents"), text("Setup 2"), text("Battling 3"), text("Winter Map 3")],
      [
        heading("Setup", { size: 22 }),
        long("Place the board."),
        heading("The Map 10 11", { size: 26 }),
        long("Clearings are linked by paths."),
        heading("Moving", { size: 16 }),
        long("Move along paths."),
      ],
      [
        heading("Battling", { size: 22 }),
        long("Roll two dice."),
        heading("Extra Hits", { size: 16 }),
        long("Defenseless pieces take a hit."),
        heading("Winter Map", { size: 22 }),
        heading("Setup", { size: 16 }),
        long("Use the winter side."),
      ],
    ]);

    expect(rules.map((r) => r.label)).toEqual([
      "Setup",
      "The Map 10 11",
      "The Map 10 11 › Moving",
      "Battling",
      "Battling › Extra Hits",
      "Winter Map › Setup",
    ]);
  });

  it("Docling's contents table names the chapters, even one set in a smaller size", async () => {
    const rules = await importPages([
      [heading("Contents"), contentsTable([["Components", "2"], ["Setup", "2"], ["FAQ", "3"], ["Keywords", "3"]])],
      [
        heading("Components", { size: 27 }),
        long("A deck of cards."),
        heading("Setup", { size: 27 }),
        heading("Setup for Act II", { size: 22 }),
        long("Heal."),
        heading("The Watcher", { size: 27 }),
        long("A character."),
        heading("Stances", { size: 16 }),
        long("Calm and Wrath."),
      ],
      [
        heading("FAQs & Random Rules", { size: 22 }),
        long("Hand size has no limit."),
        heading("Card Interactions", { size: 22 }),
        long("Buffer stops one hit."),
        heading("Keywords", { size: 27 }),
        long("Block, Weak."),
      ],
    ]);

    expect(rules.map((r) => r.label)).toEqual([
      "Components",
      "Setup › Setup for Act II",
      "The Watcher",
      "The Watcher › Stances",
      "FAQs & Random Rules",
      "FAQs & Random Rules › Card Interactions",
      "Keywords",
    ]);
  });

  it("contents read both as lines and as a table name each chapter once, the first heading of its name", async () => {
    const rules = await importPages([
      [heading("Contents"), text("Setup 2"), text("Winter Map 2"), contentsTable([["Setup", "2"], ["Winter Map", "2"]])],
      [
        heading("Setup", { size: 22 }),
        long("Place the board."),
        heading("Clearings", { size: 16 }),
        long("Clearings are linked."),
        heading("Winter Map", { size: 22 }),
        long("A colder board."),
        heading("Setup", { size: 16 }),
        long("Use the winter side."),
      ],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Setup", "Setup › Clearings", "Winter Map", "Winter Map › Setup"]);
  });

  it("a contents table's numbering nests the headings it lists", async () => {
    const rules = await importPages([
      [heading("Contents"), table([["1 Combat", "2"], ["1.1 Boss Setup", "2"], ["2 Scoring", "3"]])],
      [heading("Combat"), long("Fights happen on the board."), heading("Boss Setup"), long("Place the boss.")],
      [heading("Scoring"), long("Count your gold.")],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Combat", "Combat › Boss Setup", "Scoring"]);
  });

  it("a short last section of a chapter stays a Rule of its own instead of folding into the next chapter", async () => {
    const rules = await importPages([
      [
        heading("Combat", { size: 24 }),
        long("Fights happen on the board."),
        heading("Fleeing", { size: 16 }),
        text("You may flee once."),
        heading("Scoring", { size: 24 }),
        long("Count your gold."),
      ],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Combat", "Combat › Fleeing", "Scoring"]);
  });

  it("sizes within a tenth of each other are one level, wherever the biggest heading first appears", async () => {
    const rules = await importPages([
      [
        heading("Welcome", { size: 16 }),
        long("A game of climbing."),
        heading("Combat", { size: 20 }),
        long("Fights happen on the board."),
        heading("Scoring", { size: 18 }),
        long("Count your gold."),
        heading("Bonus Gold", { size: 14 }),
        long("Bosses pay double."),
      ],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Welcome", "Combat", "Scoring", "Scoring › Bonus Gold"]);
  });

  it("Docling's levels nest headings even when the Rulebook opens with a deeper one", async () => {
    const rules = await importPages([
      [
        heading("Welcome", { level: 2 }),
        long("A game of climbing."),
        heading("Combat", { level: 1 }),
        long("Fights happen on the board."),
        heading("Boss Setup", { level: 2 }),
        long("Place the boss."),
      ],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Welcome", "Combat", "Combat › Boss Setup"]);
  });

  it("a contents page's indents a few points apart are one level", async () => {
    const rules = await importPages([
      [heading("Contents"), text("Combat 2", { indent: 10 }), text("Boss Setup 2", { indent: 30 }), text("Scoring 3", { indent: 14 })],
      [heading("Combat"), long("Fights happen on the board."), heading("Boss Setup"), long("Place the boss.")],
      [heading("Scoring"), long("Count your gold.")],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Combat", "Combat › Boss Setup", "Scoring"]);
  });

  it("a contents table's numbering nests three levels deep and past chapter 9", async () => {
    const rules = await importPages([
      [heading("Contents"), table([["10 Combat", "2"], ["10.1 Bosses", "2"], ["10.1.1 Boss Setup", "2"], ["11 Scoring", "3"]])],
      [heading("Combat"), heading("Bosses"), long("Bosses are big."), heading("Boss Setup"), long("Place the boss.")],
      [heading("Scoring"), long("Count your gold.")],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Combat › Bosses", "Combat › Bosses › Boss Setup", "Scoring"]);
  });

  it("the cover's title, far bigger than any heading, names no Rule; its words open the first Rule", async () => {
    const rules = await importPages([
      [heading("lay pire", { size: 60 }), text("The Board Game"), text("A game of climbing.")],
      [heading("Setup", { size: 24 }), long("Shuffle the deck."), heading("Boss Setup", { size: 16 }), long("Place the boss.")],
      [heading("Scoring", { size: 24 }), long("Count your gold.")],
    ]);

    expect(rules.map((r) => [r.label, r.pages.map((p: any) => p.page)])).toEqual([
      ["Setup", [1, 2]],
      ["Setup › Boss Setup", [2]],
      ["Scoring", [3]],
    ]);
    expect(rules[0].text).toBe(`The Board Game\n\nA game of climbing.\n\nShuffle the deck. ${words(25)}`);
  });

  it("a cover title that ends in 'Table of Contents' lists the chapters instead of opening the first Rule", async () => {
    const rules = await importPages([
      [heading("Learning to Play Table of Contents", { size: 80 }), text("Introduction ........ 2"), text("Battling ........ 2")],
      [
        heading("Introduction", { size: 22 }),
        long("Root is a game of woodland might."),
        heading("Battling", { size: 22 }),
        long("Roll two dice."),
        heading("Extra Hits", { size: 16 }),
        long("Defenseless pieces take a hit."),
      ],
    ]);

    expect(rules.map((r) => [r.label, r.pages.map((p: any) => p.page)])).toEqual([
      ["Introduction", [2]],
      ["Battling", [2]],
      ["Battling › Extra Hits", [2]],
    ]);
  });

  it("a heading Docling reads as the document's title names no Rule either", async () => {
    const rules = await importPages([[title("Spire Climb"), text("A game of climbing."), heading("Setup"), long("Shuffle the deck."), heading("Scoring"), long("Count.")]]);

    expect(rules.map((r) => r.label)).toEqual(["Setup", "Scoring"]);
  });

  it("a bigger heading size that never opens a section of the next size down is the same level", async () => {
    const rules = await importPages([
      [heading("Setup", { size: 30 }), heading("Player Setup", { size: 18 }), long("Take a mat.")],
      [heading("Overview", { size: 26 }), long("Play four rounds."), heading("Turns", { size: 18 }), long("Take one action.")],
      [heading("Bird Powers", { size: 29 }), heading("Categories", { size: 18 }), long("Three kinds.")],
      [heading("Bonus Cards", { size: 26 }), long("Score at the end.")],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Setup › Player Setup", "Overview", "Overview › Turns", "Bird Powers › Categories", "Bonus Cards"]);
  });

  it("bigger headings that first appear after most chapters are chapters too, not parents of the ones after them", async () => {
    const rules = await importPages([
      [heading("Components", { size: 27 }), long("A deck of cards.")],
      [heading("Setup", { size: 27 }), long("Shuffle."), heading("Setup for Act II", { size: 22 }), long("Heal.")],
      [heading("Rewards", { size: 27 }), long("Take a card.")],
      [heading("Unlocks", { size: 33 }), long("Open a box."), heading("Act IV", { size: 33 }), heading("Quick Start", { size: 27 }), long("Skip ahead.")],
      [heading("Keywords", { size: 27 }), long("Block, Weak.")],
    ]);

    expect(rules.map((r) => r.label)).toEqual([
      "Components",
      "Setup",
      "Setup › Setup for Act II",
      "Rewards",
      "Unlocks",
      "Act IV › Quick Start",
      "Keywords",
    ]);
  });

  it("heading sizes nest at most three levels deep; smaller headings sit beside the third level", async () => {
    const rules = await importPages([
      [
        heading("Combat", { size: 30 }),
        long("Fights happen on the board."),
        heading("Player Turn", { size: 24 }),
        long("Players act first."),
        heading("Start of Turn", { size: 18 }),
        long("Draw five cards."),
        heading("Play", { size: 14 }),
        long("Play cards."),
        heading("Common", { size: 11 }),
        long("Gray banners."),
      ],
    ]);

    expect(rules.map((r) => r.label)).toEqual([
      "Combat",
      "Combat › Player Turn",
      "Combat › Player Turn › Start of Turn",
      "Combat › Player Turn › Play",
      "Combat › Player Turn › Common",
    ]);
  });

  it("a Rulebook whose headings all look alike keeps a flat outline", async () => {
    const rules = await importPages([[heading("Setup"), long("Shuffle."), heading("Turns"), long("Draw a card.")]]);

    expect(rules.map((r) => r.label)).toEqual(["Setup", "Turns"]);
  });
});

describe("splitting sections into smaller Rules", () => {
  it("each reference table is a Rule of its own, and the text around it stays with its section", async () => {
    const rules = await importPages([
      [],
      [
        heading("Ascension Levels"),
        text(`Harder games add these changes. ${words(25)}`),
        table([
          ["Level", "Change"],
          ["1", "Elites hit harder"],
          ["2", "Less gold"],
        ]),
        text("Levels stack."),
      ],
    ]);

    expect(rules.map((r) => [r.label, r.kind, r.text])).toEqual([
      ["Ascension Levels", "heading", `Harder games add these changes. ${words(25)}\n\nLevels stack.`],
      ["Ascension Levels › Table", "table", "Level | Change\n1 | Elites hit harder\n2 | Less gold"],
    ]);
  });

  it("each FAQ answer is a Rule of its own, named by its question", async () => {
    const rules = await importPages([
      [
        heading("Frequently Asked Questions"),
        text("Answers to common questions."),
        listItem("Can I play a card with no target? No, every card needs a target."),
        text("Does Block carry over between turns?"),
        text("No. Block is removed at the start of your turn."),
        text("Unless a relic says otherwise."),
        text("Q1. Can I skip a reward? Yes, any reward may be skipped. Q2. Do potions count as cards? No."),
      ],
    ]);

    expect(rules.map((r) => [r.label, r.kind, r.text])).toEqual([
      ["Frequently Asked Questions", "heading", "Answers to common questions."],
      [
        "Frequently Asked Questions › Can I play a card with no target?",
        "faq",
        "Can I play a card with no target? No, every card needs a target.",
      ],
      [
        "Frequently Asked Questions › Does Block carry over between turns?",
        "faq",
        "Does Block carry over between turns?\n\nNo. Block is removed at the start of your turn.\n\nUnless a relic says otherwise.",
      ],
      ["Frequently Asked Questions › Q1. Can I skip a reward?", "faq", "Q1. Can I skip a reward? Yes, any reward may be skipped."],
      ["Frequently Asked Questions › Q2. Do potions count as cards?", "faq", "Q2. Do potions count as cards? No."],
    ]);
  });

  it("a section headed as a glossary or keywords gets one Rule per entry", async () => {
    const rules = await importPages([
      [
        heading("Keywords"),
        text(`These words appear on cards. ${words(20)}`),
        listItem("Vulnerable - Takes 50% more damage from attacks."),
        listItem("Exhaust - Remove the card from play until the end of combat."),
        text("Exhausted cards return after combat."),
      ],
    ]);

    expect(rules.map((r) => [r.label, r.kind, r.text])).toEqual([
      ["Keywords", "heading", `These words appear on cards. ${words(20)}`],
      ["Keywords › Vulnerable", "entry", "Vulnerable - Takes 50% more damage from attacks."],
      [
        "Keywords › Exhaust",
        "entry",
        "Exhaust - Remove the card from play until the end of combat.\n\nExhausted cards return after combat.",
      ],
    ]);
  });

  it("four or more entries in alphabetical order are a glossary, whatever the heading", async () => {
    const rules = await importPages([
      [
        heading("Card Text"),
        text("Artifact - Negates the next debuff."),
        text("Block - Prevents damage this turn."),
        text("Draw: Take cards from your draw pile."),
        text("Strength - Adds damage to attacks."),
      ],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Card Text › Artifact", "Card Text › Block", "Card Text › Draw", "Card Text › Strength"]);
  });

  it("a section too long to search as one (over about 1,200 characters) is split into its entries", async () => {
    const rules = await importPages([
      [heading("Relics"), text(`Zeta Charm - ${words(130)}`), text(`Anchor - ${words(130)}`), text(`Bell - ${words(130)}`)],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Relics › Zeta Charm", "Relics › Anchor", "Relics › Bell"]);
  });

  it("procedure steps stay together in their section", async () => {
    const rules = await importPages([
      [
        heading("End of Turn"),
        text("At the end of your turn, in order:"),
        listItem("Reset - Discard your hand.", "1."),
        listItem("Draw - Draw five new cards.", "2."),
        listItem("Enemies - Each enemy acts.", "3."),
        listItem("Upkeep - Remove expired effects.", "4."),
      ],
    ]);

    expect(rules.map((r) => [r.label, r.text])).toEqual([
      [
        "End of Turn",
        "At the end of your turn, in order:\n\n1. Reset - Discard your hand.\n\n2. Draw - Draw five new cards.\n\n3. Enemies - Each enemy acts.\n\n4. Upkeep - Remove expired effects.",
      ],
    ]);
  });
});

describe("details of the outline a Member would notice", () => {
  it("a section with several reference tables numbers them", async () => {
    const rules = await importPages([
      [],
      [],
      [heading("Rewards"), text(`Rewards depend on the floor. ${words(25)}`), table([["Floor", "Gold"], ["1", "10"]]), table([["Floor", "Cards"], ["1", "3"]])],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Rewards", "Rewards › Table 1", "Rewards › Table 2"]);
  });

  it("a table of numbers later in the book is a Rule; one like a contents list in the first pages is not", async () => {
    const rules = await importPages([
      [heading("Welcome"), text(`Spire Climb is a game of climbing. ${words(25)}`)],
      [table([["Setup", "3"], ["Rewards", "3"]])],
      [heading("Rewards"), text(`Gold by floor. ${words(25)}`), table([["Floor", "Gold"], ["1", "10"], ["2", "20"], ["3", "30"]])],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Welcome", "Rewards", "Rewards › Table"]);
  });

  it("fewer than four entries, or entries out of alphabetical order, are not split as a glossary", async () => {
    const rules = await importPages([
      [heading("Turn"), text("Artifact - Use it once."), text("Block - Keep it a turn."), text(`Draw - Take five. ${words(25)}`)],
      [
        heading("Cleanup"),
        text("Reset - Discard your hand."),
        text("Draw - Draw five new cards."),
        text("Upkeep - Remove expired effects."),
        text(`Enemies - Each enemy acts. ${words(25)}`),
      ],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Turn", "Cleanup"]);
  });

  it("a section too long to search as one is split even when it has only two entries", async () => {
    const rules = await importPages([[heading("Relics"), text(`Zeta Charm - ${words(130)}`), text(`Anchor - ${words(130)}`)]]);

    expect(rules.map((r) => r.label)).toEqual(["Relics › Zeta Charm", "Relics › Anchor"]);
  });

  it("a question answered in ordinary rules text stays in its section", async () => {
    const rules = await importPages([[heading("Climbing"), text(`Can I climb twice in a turn? Only with a rope card. ${words(25)}`)]]);

    expect(rules.map((r) => r.label)).toEqual(["Climbing"]);
  });

  it("an index runs on under letter headings, and over entries ending in page numbers, until the Rules resume", async () => {
    const rules = await importPages([
      [heading("Setup"), text(`Shuffle the deck. ${words(25)}`)],
      [heading("Index"), text("Block, 3"), heading("A"), text("Attack, see Strike"), heading("Boss and Bosses"), text("Boss, 2"), text("Bosses, 5")],
      [heading("Earning Credits"), text(`Credits buy cards at the shop. ${words(25)}`)],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Setup", "Earning Credits"]);
  });

  it("an example section's heading opens its first paragraph only; designers' notes in any spelling are examples", async () => {
    const rules = await importPages([
      [
        heading("Attacks"),
        text(`Attacks deal damage to one enemy. ${words(25)}`),
        heading("Attack Example"),
        text("Ann plays Strike."),
        text("The slime loses 6."),
        heading("Designer's Note"),
        text("We liked it."),
        heading("Designers' Notes"),
        text("We still like it."),
      ],
    ]);

    expect(rules.map((r) => [r.label, r.examples])).toEqual([
      ["Attacks", ["Attack Example\nAnn plays Strike.", "The slime loses 6.", "Designer's Note\nWe liked it.", "Designers' Notes\nWe still like it."]],
    ]);
  });

  it("only a paragraph that opens with an example is one", async () => {
    const rules = await importPages([[heading("Moving"), text(`Move one pawn, for example to the camp. ${words(25)}`)]]);

    expect(rules[0]).toMatchObject({ text: `Move one pawn, for example to the camp. ${words(25)}`, examples: [] });
  });

  it("a heading with 20 words folds into the next one; with 21 it is a Rule of its own", async () => {
    const rules = await importPages([
      [heading("Twenty"), text(words(20)), heading("Next"), text(`Next words. ${words(25)}`)],
      [heading("Twenty-one"), text(words(21)), heading("Last"), text(`Last words. ${words(25)}`)],
    ]);

    expect(rules.map((r) => r.label)).toEqual(["Twenty › Next", "Twenty-one", "Last"]);
  });
});
