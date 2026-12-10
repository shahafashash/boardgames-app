import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { heading, listItem, rulebookPdf, text, unreadablePdf, words } from "./docling";
import { createTestApp, type Phone, type TestApp } from "./harness";
import { startModels, type ModelStub } from "./models";

let models: ModelStub;
beforeAll(async () => {
  models = await startModels();
});
afterAll(() => models.close());

let app: TestApp;
let dana: Phone;
let gameId: number;
beforeEach(async () => {
  models.reset();
  app = createTestApp({ now: "2026-12-10T20:00:00", ollama: models.url, reranker: { url: models.url } });
  dana = app.phone();
  await dana.post("/api/me", { name: "Dana" });
  gameId = (await dana.post("/api/games", { name: "Spire Climb", minPlayers: 1, maxPlayers: 4 })).body.game.id;
});
afterEach(() => app.close());

/** Wait for Docling to finish and return the Rulebook as phones see it. */
async function imported(phone: Phone = dana, path = `/api/games/${gameId}/rulebook`) {
  for (let i = 0; i < 200; i++) {
    const { body } = await phone.get(path);
    if (body.rulebook?.status !== "importing") return body.rulebook;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error("import never finished");
}

const spireRules = () =>
  rulebookPdf("Spire Rules", [
    [heading("Setup"), text(`Deal five cards to each player. ${words(25)}`)],
    [heading("Combat"), text(`Fight the enemy. ${words(25)}`)],
  ]);

/** The Spire Rules, imported and accepted. */
async function acceptedRulebook() {
  await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [spireRules()]);
  await imported();
  return (await dana.post(`/api/games/${gameId}/rulebook/accept`)).body.rulebook;
}

/** Add a document to the Game's Rulebook and wait for the re-import. */
async function addAndImport(pdf: ReturnType<typeof rulebookPdf>) {
  expect((await dana.upload(`/api/games/${gameId}/rulebook/documents`, "documents", [pdf])).status).toBe(202);
  return imported();
}

describe("adding documents to a Rulebook", () => {
  it("a Member adds a document to an accepted Rulebook; its Rules join, the others keep their identity", async () => {
    const before = await acceptedRulebook();

    const added = await dana.upload(`/api/games/${gameId}/rulebook/documents`, "documents", [
      rulebookPdf("Spire FAQ", [[heading("Rewards"), text(`Skipping a reward is allowed. ${words(25)}`)]]),
    ]);

    expect(added.status).toBe(202);
    expect(added.body.rulebook.status).toBe("importing");
    const after = await imported();
    expect(after.documents.map((d: any) => d.name)).toEqual(["Spire Rules.pdf", "Spire FAQ.pdf"]);
    expect(after.rules.map((r: any) => [r.id, r.citation])).toEqual([
      [before.rules[0].id, "Setup, p. 1 (Spire Rules)"],
      [before.rules[1].id, "Combat, p. 2 (Spire Rules)"],
      [expect.any(Number), "Rewards, p. 1 (Spire FAQ)"],
    ]);
  });
});

describe("errata", () => {
  it("an errata document's notes link automatically to the Rules they correct, which show their errata", async () => {
    await acceptedRulebook();

    await dana.upload(`/api/games/${gameId}/rulebook/documents`, "documents", [
      rulebookPdf("Spire Errata", [[heading("Errata"), listItem("Setup (p. 1): Deal six cards to each player, not five.")]]),
    ]);
    await imported();

    const rules = (await app.phone().get(`/api/games/${gameId}/rules`)).body.rules;
    const setup = rules.find((r: any) => r.label === "Setup");
    const errata = rules.find((r: any) => r.kind === "errata");
    expect(errata).toMatchObject({
      label: "Errata › Setup (p. 1)",
      text: "Setup (p. 1): Deal six cards to each player, not five.",
      corrects: { id: setup.id, label: "Setup", citation: "Setup, p. 1 (Spire Rules)" },
    });
    expect(setup.errata).toEqual([
      { id: errata.id, label: errata.label, citation: errata.citation, text: "Setup (p. 1): Deal six cards to each player, not five." },
    ]);
    expect(rules.find((r: any) => r.label === "Combat").errata).toEqual([]);
  });

  it("an errata note under a heading corrects the Rule with that heading, however short the note", async () => {
    await acceptedRulebook();

    await addAndImport(rulebookPdf("Spire Corrections", [[heading("Combat"), text("Enemies act twice.")]]));

    const rules = (await dana.get(`/api/games/${gameId}/rules`)).body.rules;
    expect(rules.find((r: any) => r.kind === "errata")).toMatchObject({ label: "Combat", corrects: { label: "Combat" } });
  });

  it("an errata section of another document, e.g. a FAQ, has one Rule per note", async () => {
    await acceptedRulebook();

    await addAndImport(
      rulebookPdf("Spire FAQ", [
        [
          heading("Rewards"),
          text(`Skipping a reward is allowed. ${words(25)}`),
          heading("Errata"),
          text("These correct the first printing."),
          text("Setup: Deal six cards."),
          text("Page 2 - Fight two enemies."),
        ],
      ]),
    );

    const rules = (await dana.get(`/api/games/${gameId}/rules`)).body.rules;
    expect(rules.slice(2).map((r: any) => [r.label, r.kind, r.corrects?.label ?? null])).toEqual([
      ["Rewards", "heading", null],
      ["Errata", "heading", null],
      ["Errata › Setup", "errata", "Setup"],
      ["Errata › Page 2", "errata", "Combat"],
    ]);
  });

  it("a note that could correct several Rules equally well is linked to none", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [
      rulebookPdf("Spire Rules", [
        [heading("Setup"), text(`Deal five cards. ${words(25)}`), heading("Boss Setup"), text(`Place the boss. ${words(25)}`)],
      ]),
    ]);
    await imported();

    await addAndImport(rulebookPdf("Spire Errata", [[text("Page 1: Deal six cards.")]]));

    const errata = (await imported()).rules.find((r: any) => r.kind === "errata");
    expect(errata).toMatchObject({ label: "Page 1", corrects: null });
  });

  it("a note under an errata heading alone names what it corrects in its first sentence", async () => {
    await acceptedRulebook();

    await addAndImport(rulebookPdf("Spire Errata", [[heading("Errata"), text("In Combat, enemies act twice. Ignore the old wording about Setup.")]]));

    const errata = (await dana.get(`/api/games/${gameId}/rules`)).body.rules.find((r: any) => r.kind === "errata");
    expect(errata).toMatchObject({ label: "Errata", corrects: { label: "Combat" } });
  });

  it("a note naming more of a Rule's headings corrects that Rule", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [
      rulebookPdf("Spire Rules", [
        [heading("Combat", { level: 1 }), text(`Fight the enemy. ${words(25)}`)],
        [heading("Boss", { level: 1 }), heading("Combat", { level: 2 }), text(`Fight the boss. ${words(25)}`)],
      ]),
    ]);
    await imported();

    await addAndImport(rulebookPdf("Spire Errata", [[text("Boss Combat: The boss acts first.")]]));

    const errata = (await imported()).rules.find((r: any) => r.kind === "errata");
    expect(errata.corrects.label).toBe("Boss › Combat");
  });

  it("an errata document's notes: cover text is left out, headings straight after each other name a note together, and a note runs on until the next", async () => {
    await acceptedRulebook();

    await addAndImport(
      rulebookPdf("Spire Errata", [
        [
          text("These corrections apply to the first printing."),
          heading("Errata"),
          heading("Combat"),
          text("Enemies act twice."),
          text("This replaces the old count."),
          heading("Setup"),
          text("Deal six cards."),
        ],
      ]),
    );

    const errata = (await dana.get(`/api/games/${gameId}/rules`)).body.rules.filter((r: any) => r.kind === "errata");
    expect(errata.map((r: any) => [r.label, r.text, r.corrects?.label])).toEqual([
      ["Errata › Combat", "Enemies act twice.\n\nThis replaces the old count.", "Combat"],
      ["Setup", "Deal six cards.", "Setup"],
    ]);
  });

  it("an errata section nested in a FAQ chapter has a Rule per note, each note running on until the next", async () => {
    await acceptedRulebook();

    await addAndImport(
      rulebookPdf("Spire FAQ", [
        [
          heading("Spire FAQ", { level: 1 }),
          text(`Answers about rewards. ${words(25)}`),
          heading("Errata", { level: 2 }),
          text("Setup: Deal six cards."),
          text("Shuffle the deck first."),
        ],
      ]),
    );

    const rules = (await dana.get(`/api/games/${gameId}/rules`)).body.rules;
    expect(rules.slice(2).map((r: any) => [r.label, r.kind, r.text])).toEqual([
      ["Spire FAQ", "heading", `Answers about rewards. ${words(25)}`],
      ["Spire FAQ › Errata › Setup", "errata", "Setup: Deal six cards.\n\nShuffle the deck first."],
    ]);
  });

  it("an errata section whose notes name nothing is one errata Rule", async () => {
    await acceptedRulebook();

    await addAndImport(
      rulebookPdf("Spire FAQ", [[heading("Rewards"), text(`Skipping a reward is allowed. ${words(25)}`), heading("Errata"), text("the boss card shows 12 health; it has 15.")]]),
    );

    const rules = (await dana.get(`/api/games/${gameId}/rules`)).body.rules;
    expect(rules.slice(2).map((r: any) => [r.label, r.kind])).toEqual([
      ["Rewards", "heading"],
      ["Errata", "errata"],
    ]);
  });

  it("errata win over Rules of the same Rulebook only", async () => {
    const expansionId = (await dana.post(`/api/games/${gameId}/expansions`, { name: "Downfall" })).body.expansion.id;
    await acceptedRulebook();
    await dana.upload(`/api/expansions/${expansionId}/rulebook`, "documents", [
      rulebookPdf("Downfall Rules", [[heading("Bosses"), text(`Play the bosses in reverse. ${words(25)}`)]]),
    ]);
    await imported(dana, `/api/expansions/${expansionId}/rulebook`);

    const added = await dana.upload(`/api/expansions/${expansionId}/rulebook/documents`, "documents", [
      rulebookPdf("Downfall Errata", [[text("Bosses: Play them in order. Setup: Deal four cards.")]]),
    ]);

    expect(added.status).toBe(202);
    const rules = (await imported(dana, `/api/expansions/${expansionId}/rulebook`)).rules;
    expect(rules.find((r: any) => r.kind === "errata").corrects.label).toBe("Bosses");
    expect((await imported()).rules.every((r: any) => r.errata.length === 0)).toBe(true);
  });
});

describe("replacing a document", () => {
  const firstPrinting = () =>
    rulebookPdf("Spire Rules", [
      [heading("Setup"), text(`Deal five cards to each player. ${words(25)}`)],
      [heading("Combat"), text(`Fight the enemy. ${words(25)}`)],
      [heading("Shop"), text(`Buy cards with gold. ${words(25)}`)],
    ]);
  const secondPrinting = () =>
    rulebookPdf("Spire Rules 2nd printing", [
      [heading("Rewards"), text(`Take one reward. ${words(25)}`)],
      [heading("Setup"), text(`Deal five cards to each player. ${words(25)}`)],
      [heading("Combat"), text(`Fight every enemy at once. ${words(25)}`)],
    ]);

  it("unchanged Rules keep their identity, changed Rules keep it with their new text, lost Rules go", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [firstPrinting()]);
    await imported();
    const before = (await dana.post(`/api/games/${gameId}/rulebook/accept`)).body.rulebook;
    const [setup, combat, shop] = before.rules;

    const replaced = await dana.upload(`/api/rulebook-documents/${before.documents[0].id}`, "documents", [secondPrinting()], "PUT");

    expect(replaced.status).toBe(202);
    const after = await imported();
    expect(after.documents.map((d: any) => d.name)).toEqual(["Spire Rules 2nd printing.pdf"]);
    expect(after.rules.map((r: any) => [r.id, r.citation, r.text])).toEqual([
      [expect.any(Number), "Rewards, p. 1", `Take one reward. ${words(25)}`],
      [setup.id, "Setup, p. 2", `Deal five cards to each player. ${words(25)}`],
      [combat.id, "Combat, p. 3", `Fight every enemy at once. ${words(25)}`],
    ]);
    expect(after.rules[0].id).not.toBe(shop.id);
    expect((await dana.get(after.rules[1].pages[0].image)).body.toString()).toBe("PNG Spire Rules 2nd printing page 2");
  });

  it("a heading fixed in review stays fixed when its Rule is unchanged", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [firstPrinting()]);
    const [setup] = (await imported()).rules;
    await dana.patch(`/api/rules/${setup.id}`, { path: ["Getting Ready"] });
    const document = (await imported()).documents[0];

    await dana.upload(`/api/rulebook-documents/${document.id}`, "documents", [secondPrinting()], "PUT");

    expect((await imported()).rules.find((r: any) => r.id === setup.id).label).toBe("Getting Ready");
  });

  it("only an imported document of a settled Rulebook can be replaced, with one PDF, by a Member", async () => {
    const before = await acceptedRulebook();
    const document = before.documents[0].id;

    expect((await dana.upload(`/api/rulebook-documents/999`, "documents", [secondPrinting()], "PUT")).status).toBe(404);
    expect((await dana.upload(`/api/rulebook-documents/${document}`, "documents", [secondPrinting(), firstPrinting()], "PUT")).status).toBe(400);
    expect((await app.phone().upload(`/api/rulebook-documents/${document}`, "documents", [secondPrinting()], "PUT")).status).toBe(401);
    await dana.upload(`/api/rulebook-documents/${document}`, "documents", [secondPrinting()], "PUT");
    expect((await dana.upload(`/api/rulebook-documents/${document}`, "documents", [secondPrinting()], "PUT")).status).toBe(409);
    await imported();
    expect((await dana.upload(`/api/rulebook-documents/${document}`, "documents", [secondPrinting()], "PUT")).status).toBe(404);
  });
});

// Which Rules changed or went is what marks an answer "may be out of date"
// (#33): each test asks a Question whose answer cites every Rule it was given,
// then reads the marks on it.
describe("which Rules changed or went", () => {
  /** Ask a Question now; the stand-in model cites every Rule supplied. Resolves to its id. */
  async function askCitingEverything() {
    models.answerWith((body: any) => ({
      quote: "",
      answer: "See the Rules.",
      cited: [...(body.messages[0].content as string).matchAll(/^\[(\d+)\] /gm)].map((m) => Number(m[1])),
      answerable: true,
      ask_back: "",
      suggestion: "",
      visual: { kind: "none", brief: "" },
    }));
    const feed = await dana.listen(`/api/games/${gameId}/questions`, "POST", { question: "How do Setup, Combat and the Shop work?" });
    const { question } = (await feed.rest()).at(-1)!.data;
    expect(question.status).toBe("answered");
    return question.id as number;
  }

  /** The cited Rules marked as changed since the Question was asked: [rule, change, at]. */
  async function changedSince(questionId: number) {
    const { question } = (await dana.get(`/api/questions/${questionId}`)).body;
    return (question.outOfDate?.rules ?? []).map((r: any) => [r.id, r.change, r.at]);
  }

  it("a replaced document's changed and lost Rules are recorded with the time of the re-import", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [
      rulebookPdf("Spire Rules", [
        [heading("Setup"), text(`Deal five cards to each player. ${words(25)}`)],
        [heading("Combat"), text(`Fight the enemy. ${words(25)}`)],
        [heading("Shop"), text(`Buy cards with gold. ${words(25)}`)],
      ]),
    ]);
    await imported();
    const before = (await dana.post(`/api/games/${gameId}/rulebook/accept`)).body.rulebook;
    const [, combat, shop] = before.rules.map((r: any) => r.id);
    app.setTime("2026-12-10T20:30:00");
    const asked = await askCitingEverything();
    app.setTime("2026-12-10T21:00:00");

    await dana.upload(
      `/api/rulebook-documents/${before.documents[0].id}`,
      "documents",
      [
        rulebookPdf("Spire Rules", [
          [heading("Setup"), text(`Deal five cards to each player. ${words(25)}`)],
          [heading("Combat"), text(`Fight every enemy at once. ${words(25)}`)],
        ]),
      ],
      "PUT",
    );
    await imported();

    const at = new Date("2026-12-10T21:00:00").toISOString();
    expect(await changedSince(asked)).toEqual([
      [combat, "changed", at],
      [shop, "removed", at],
    ]);
    expect(await changedSince(await askCitingEverything())).toEqual([]); // asked at the time of the re-import
  });

  it("a Rule changes when errata come to correct it, change, or go", async () => {
    const [setup, combat] = (await acceptedRulebook()).rules.map((r: any) => r.id);
    const changes = async (asked: number) => (await changedSince(asked)).map(([rule, change]: unknown[]) => [rule, change]);

    app.setTime("2026-12-10T20:30:00");
    const first = await askCitingEverything();
    app.setTime("2026-12-10T21:00:00");
    const errataDocument = (await addAndImport(rulebookPdf("Spire Errata", [[text("Setup: Deal six cards.")]]))).documents[1].id;
    expect(await changes(first)).toEqual([[setup, "changed"]]);

    app.setTime("2026-12-10T21:30:00");
    const second = await askCitingEverything();
    app.setTime("2026-12-10T22:00:00");
    await dana.upload(`/api/rulebook-documents/${errataDocument}`, "documents", [rulebookPdf("Spire Errata", [[text("Setup: Deal seven cards.")]])], "PUT");
    await imported();
    expect(await changes(second)).toEqual([[setup, "changed"]]);

    app.setTime("2026-12-10T22:30:00");
    const third = await askCitingEverything();
    app.setTime("2026-12-10T23:00:00");
    const replaced = (await imported()).documents[1].id;
    await dana.upload(`/api/rulebook-documents/${replaced}`, "documents", [rulebookPdf("Spire Errata", [[text("Combat: Fight twice.")]])], "PUT");
    await imported();
    expect(await changes(third)).toEqual([
      [setup, "changed"],
      [combat, "changed"],
    ]);
  });

  it("edits in a later outline review are recorded too", async () => {
    const before = await acceptedRulebook();
    const [setup, combat] = before.rules.map((r: any) => r.id);
    await addAndImport(rulebookPdf("Spire FAQ", [[heading("Rewards"), text(`Skipping a reward is allowed. ${words(25)}`)]]));
    app.setTime("2026-12-10T20:30:00");
    const asked = await askCitingEverything();
    app.setTime("2026-12-10T21:00:00");

    await dana.post(`/api/rules/${combat}/merge`);

    expect((await changedSince(asked)).map(([rule, change]: unknown[]) => [rule, change])).toEqual([
      [setup, "changed"],
      [combat, "removed"],
    ]);
  });
});

describe("re-importing", () => {
  it("rules features stay on while added documents import, and the new outline goes back to review", async () => {
    await acceptedRulebook();

    const added = await dana.upload(`/api/games/${gameId}/rulebook/documents`, "documents", [
      rulebookPdf("Spire FAQ", [[heading("Rewards"), text(`Skipping a reward is allowed. ${words(25)}`)]]),
    ]);

    expect(added.body.rulebook).toMatchObject({ status: "importing", rulesFeatures: true });
    expect((await dana.get(`/api/games/${gameId}/rules`)).status).toBe(200);
    expect((await dana.upload(`/api/games/${gameId}/rulebook/documents`, "documents", [spireRules()])).status).toBe(409);
    const after = await imported();
    expect(after).toMatchObject({ status: "review", rulesFeatures: true });
    expect((await dana.get(`/api/games/${gameId}/rules`)).body.rules).toHaveLength(3);
    expect((await dana.delete(`/api/rules/${after.rules[2].id}`)).status).toBe(200);
    expect((await dana.post(`/api/games/${gameId}/rulebook/accept`)).body.rulebook.status).toBe("accepted");
  });

  it("a document Docling cannot read leaves the Rulebook as it was, saying why", async () => {
    const before = await acceptedRulebook();

    await dana.upload(`/api/games/${gameId}/rulebook/documents`, "documents", [unreadablePdf("Spire FAQ", "scrambled")]);

    const after = await imported();
    expect(after).toMatchObject({ status: "accepted", rulesFeatures: true, problem: expect.stringContaining("Spire FAQ.pdf") });
    expect(after.documents).toEqual(before.documents);
    expect(after.rules.map((r: any) => r.id)).toEqual(before.rules.map((r: any) => r.id));
  });

  it("documents are added only to a Rulebook that has been imported, by a Member", async () => {
    expect((await dana.upload(`/api/games/${gameId}/rulebook/documents`, "documents", [spireRules()])).status).toBe(404);
    await acceptedRulebook();
    const stranger = app.phone();
    expect((await stranger.upload(`/api/games/${gameId}/rulebook/documents`, "documents", [spireRules()])).status).toBe(401);
    expect((await dana.upload(`/api/games/${gameId}/rulebook/documents`, "documents", [])).status).toBe(400);
  });
});
