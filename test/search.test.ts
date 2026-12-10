import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { heading, listItem, rulebookPdf, text, words } from "./docling";
import { createTestApp, type Phone, type TestApp } from "./harness";
import { startModels, type ModelStub } from "./models";
import { fileURLToPath } from "node:url";
import type { SearchSettings } from "@/server/search/settings";

// Rule search: keyword + embedding candidates, reranked, over the Rules of a
// Game and the Expansions in play. The embedding model (Ollama) and the
// reranker sidecar are stub HTTP servers. Fixtures are a made-up "Lantern
// Harbor", never real Rulebook text.

let models: ModelStub;
beforeAll(async () => {
  models = await startModels();
});
afterAll(() => models.close());

let app: TestApp;
let dana: Phone;
let gameId: number;

/** A fresh app (with these search numbers, if given) where Dana has added Lantern Harbor. */
async function startApp(search?: Partial<SearchSettings>) {
  app?.close();
  app = createTestApp({ ollama: models.url, reranker: { url: models.url }, search });
  dana = app.phone();
  await dana.post("/api/me", { name: "Dana" });
  gameId = (await dana.post("/api/games", { name: "Lantern Harbor", minPlayers: 2, maxPlayers: 5 })).body.game.id;
}

beforeEach(async () => {
  models.reset();
  await startApp();
});
afterEach(() => app.close());

async function imported(path: string) {
  for (let i = 0; i < 200; i++) {
    const { body } = await dana.get(path);
    if (body.rulebook?.status !== "importing") return body.rulebook;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error("import never finished");
}

/** Import and accept a Rulebook for the Game (or an Expansion); returns its Rules. */
async function acceptedRulebook(whose: string, pdf: ReturnType<typeof rulebookPdf>) {
  await dana.upload(`${whose}/rulebook`, "documents", [pdf]);
  const rulebook = await imported(`${whose}/rulebook`);
  if (rulebook.status === "review") await dana.post(`${whose}/rulebook/accept`);
  return (await dana.get(`${whose}/rules`)).body.rules;
}

const harborRules = () =>
  rulebookPdf("Lantern Harbor Rules", [
    [heading("Setup"), text(`Each player takes three boats and a lantern. ${words(20)}`)],
    [heading("Fishing"), text(`Sail a boat to an open berth and take one fish token. ${words(20)}`)],
    [heading("Storms"), text(`When the storm card is drawn every boat at sea returns to port. ${words(20)}`)],
  ]);

const search = (q: string, expansions: number[] = []) =>
  dana.get(`/api/games/${gameId}/search?q=${encodeURIComponent(q)}${expansions.length ? `&expansions=${expansions.join(",")}` : ""}`);

describe("searching Rules", () => {
  it("a Member searches a Game's Rules and gets the best matching Rule first, with its citation and page images", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());

    const found = await search("what happens to boats when the storm card is drawn?");

    expect(found.status).toBe(200);
    expect(found.body.rules[0]).toMatchObject({
      label: "Storms",
      citation: "Storms, p. 3",
      pages: [{ page: 3, image: expect.stringMatching(/^\/api\/rulebook-documents\/\d+\/pages\/3$/) }],
      from: { gameId, expansionId: null, name: "Lantern Harbor" },
    });
  });

  it("only the Rules of the Game and the Expansions marked in play are searched", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    const krakenId = (await dana.post(`/api/games/${gameId}/expansions`, { name: "Kraken" })).body.expansion.id;
    await acceptedRulebook(
      `/api/expansions/${krakenId}`,
      rulebookPdf("Kraken Rules", [[heading("The Kraken"), text(`The kraken sinks one boat at sea each storm. ${words(20)}`)]]),
    );
    const otherId = (await dana.post("/api/games", { name: "Mill Town", minPlayers: 2, maxPlayers: 4 })).body.game.id;
    await acceptedRulebook(
      `/api/games/${otherId}`,
      rulebookPdf("Mill Town Rules", [[heading("Boats"), text(`Boats carry flour downstream in a storm. ${words(20)}`)]]),
    );

    const alone = await search("kraken boat storm");
    const withKraken = await search("kraken boat storm", [krakenId]);

    expect(alone.body.rules.map((r: any) => r.label)).toEqual(expect.not.arrayContaining(["The Kraken", "Boats"]));
    expect(withKraken.body.rules[0]).toMatchObject({ label: "The Kraken", from: { gameId: null, expansionId: krakenId, name: "Kraken" } });
    expect(withKraken.body.rules.map((r: any) => r.label)).not.toContain("Boats");
    expect((await search("kraken", [otherId])).status).toBe(400);
  });

  it("an Expansion in play without an accepted Rulebook is left out; a Game without one can't be searched", async () => {
    const krakenId = (await dana.post(`/api/games/${gameId}/expansions`, { name: "Kraken" })).body.expansion.id;
    expect((await search("storm")).status).toBe(404);

    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    const found = await search("storm", [krakenId]);

    expect(found.status).toBe(200);
    expect(found.body.rules[0].label).toBe("Storms");
  });

  it("a search needs words to look for", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());

    expect((await search("")).status).toBe(400);
    expect((await search("   ")).status).toBe(400);
  });

  it("about 20 candidates are reranked and the top 6 Rules come back", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, manyRules(30));

    const found = await search("tide harbor lantern");

    expect(found.body.rules).toHaveLength(6);
    expect(reranked()).toHaveLength(1);
    expect(reranked()[0].documents).toHaveLength(20);
    expect(found.body.rules.map((r: any) => r.score)).toEqual([...found.body.rules.map((r: any) => r.score)].sort((a, b) => b - a));
  });

  it("the numbers are settings: the app can run with other ones without restructuring", async () => {
    await startApp({ candidates: 10, topK: 3 });
    await acceptedRulebook(`/api/games/${gameId}`, manyRules(30));

    const found = await search("tide harbor lantern");

    expect(found.body.rules).toHaveLength(3);
    expect(reranked()[0].documents).toHaveLength(10);
  });

  it("a corrected Rule comes with its errata, and is found by what the errata say", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    await dana.upload(`/api/games/${gameId}/rulebook/documents`, "documents", [
      rulebookPdf("Lantern Harbor Errata", [[heading("Errata"), listItem("Storms (p. 3): Boats in port also lose one fish token.")]]),
    ]);
    await imported(`/api/games/${gameId}/rulebook`);
    await dana.post(`/api/games/${gameId}/rulebook/accept`);

    const found = await search("do boats in port lose a fish token?");

    expect(found.body.rules[0]).toMatchObject({
      label: "Storms",
      errata: [{ text: "Storms (p. 3): Boats in port also lose one fish token." }],
    });
    expect(found.body.rules.map((r: any) => r.kind)).not.toContain("errata");
  });
});

describe("linked and exception Rules", () => {
  // A made-up "Orchard Law" that numbers its clauses, with two factions.
  const orchardLaw = () =>
    rulebookPdf("Orchard Law", [
      [
        heading("1. Basics"),
        heading("1.1 Actions"),
        listItem("Crafting. To craft a card, a player exhausts workshops matching the card's suit.", "1.1.1"),
        listItem("Scoring. Each fruit picked scores one point at the end of the season.", "1.1.2"),
        listItem("Moving. A player moves one pawn to an adjacent grove.", "1.1.3"),
        heading("1.2 Seasons"),
        listItem("Winter. In winter all fruit left in the open is scored as in 1.1.2.", "1.2.1"),
      ],
      [
        heading("5. Badgers"),
        heading("5.1 Overview"),
        listItem("Badgers. The badgers live underground and dislike daylight.", "5.1.1"),
        heading("5.2 Faction Rules and Abilities"),
        listItem("Burrow Crafting. Badgers craft cards by exhausting burrows instead of workshops, matching the card's suit.", "5.2.1"),
        listItem("Hoarding. Unlike 1.1.2, badgers keep their fruit hidden until winter.", "5.2.2"),
      ],
      [
        heading("6. Hedgehogs"),
        heading("6.1 Overview"),
        listItem("Prickles. The prickly ones sleep through the day.", "6.1.1"),
        heading("6.2 Faction Rules and Abilities"),
        listItem("Rolling. They roll two groves instead of moving one.", "6.2.1"),
        listItem("Curling Up. They cannot be attacked while curled up.", "6.2.2"),
      ],
    ]);

  /** Score the documents whose clause number is listed; everything else 0.1. */
  const scores = (byClause: Record<string, number>) =>
    models.scoreWith((_, document) => byClause[/\b(\d\.\d\.\d) /.exec(document)?.[1] ?? ""] ?? 0.1);

  const clausesOf = (rules: { clause: string | null }[]) => rules.map((r) => r.clause);
  const pool = () => reranked().at(-1)!.documents.map((d) => /\b(\d\.\d\.\d) /.exec(d)?.[1]);
  /** Search Orchard Law with one candidate and one top Rule, so linked Rules show in the pool and the extra slots. */
  const lawSearch = async (q: string, settings: Partial<SearchSettings> = {}) => {
    await startApp({ candidates: 1, topK: 1, ...settings });
    await acceptedRulebook(`/api/games/${gameId}`, orchardLaw());
    return (await search(q)).body.rules;
  };

  it("clauses referencing a candidate and faction Rules changing it join the pool, and fill the extra slots when they score 0.5 or more", async () => {
    scores({ "1.1.2": 0.9, "1.2.1": 0.8, "5.2.2": 0.7 });

    const rules = await lawSearch("how is picked fruit scored");

    expect(pool()).toEqual(["1.1.2", "1.2.1", "5.2.2"]);
    expect(clausesOf(rules)).toEqual(["1.1.2", "1.2.1", "5.2.2"]);
  });

  it("linked Rules scoring under 0.5 are left out, and at most the extra slots are filled", async () => {
    scores({ "1.1.2": 0.9, "1.2.1": 0.45, "5.2.2": 0.7 });
    expect(clausesOf(await lawSearch("how is picked fruit scored"))).toEqual(["1.1.2", "5.2.2"]);

    scores({ "1.1.2": 0.9, "1.2.1": 0.8, "5.2.2": 0.7 });
    expect(clausesOf(await lawSearch("how is picked fruit scored", { extraSlots: 1 }))).toEqual(["1.1.2", "1.2.1"]);
  });

  it("a faction Rule among the candidates brings the general Rule it changes, so an answer can cite both", async () => {
    scores({ "5.2.2": 0.9, "1.1.2": 0.8 });

    const rules = await lawSearch("is hoarded fruit kept hidden?");

    expect(pool()).toEqual(["5.2.2", "1.1.2"]);
    expect(clausesOf(rules)).toEqual(["5.2.2", "1.1.2"]);
  });

  it("a linked Rule scoring exactly 0.5 fills an extra slot", async () => {
    scores({ "1.1.2": 0.9, "1.2.1": 0.5 });

    expect(clausesOf(await lawSearch("how is picked fruit scored"))).toEqual(["1.1.2", "1.2.1"]);
  });

  it("naming a faction brings all its faction Rules into the pool, however few of its Rules match the words", async () => {
    await lawSearch("what can the hedgehogs do?", { factionMatches: 0 });

    expect(pool()).toEqual(expect.arrayContaining(["6.2.1", "6.2.2"]));
    expect(pool()).not.toContain("5.2.1");
  });

  it("naming a faction adds that faction's Rules to the pool", async () => {
    await lawSearch("what can the hedgehogs do?");

    expect(pool()).toEqual(expect.arrayContaining(["6.1.1", "6.2.1", "6.2.2"]));
    expect(pool()).not.toContain("5.2.1");
  });
});

describe("embeddings", () => {
  /** The Rule texts sent to the embedding model so far (queries left out). */
  const embeddedRules = () =>
    models.calls
      .filter((c) => c.path === "/api/embed")
      .flatMap((c) => c.body.input as string[])
      .filter((t) => !t.startsWith("Instruct:"))
      .map((t) => t.split("\n")[0]);

  it("the Rulebook shows how long embedding its Rules took", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());

    let timing;
    for (let i = 0; i < 100 && !timing?.embed; i++) {
      timing = (await dana.get(`/api/games/${gameId}/rulebook`)).body.rulebook.timing;
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(timing.embed).toEqual(expect.any(Number));
  });

  it("Rules are embedded once, when the Rulebook is accepted, not on every search", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    for (let i = 0; i < 100 && embeddedRules().length < 3; i++) await new Promise((r) => setTimeout(r, 10));
    expect(embeddedRules()).toEqual(["Setup", "Fishing", "Storms"]);

    await search("storm");
    await search("fish");

    expect(embeddedRules()).toEqual(["Setup", "Fishing", "Storms"]);
    expect(models.calls.filter((c) => c.path === "/api/embed").at(-1)!.body).toMatchObject({
      model: "qwen3-embedding:0.6b",
      input: ["Instruct: Given a question asked while playing a board game, retrieve the rulebook passages that answer it\nQuery: fish"],
    });
  });

  it("a Rule is embedded again once what is searched for it changes, e.g. errata", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    await search("storm");
    await dana.upload(`/api/games/${gameId}/rulebook/documents`, "documents", [
      rulebookPdf("Lantern Harbor Errata", [[heading("Errata"), listItem("Storms (p. 3): Boats in port also lose one fish token.")]]),
    ]);
    await imported(`/api/games/${gameId}/rulebook`);
    await dana.post(`/api/games/${gameId}/rulebook/accept`);

    await search("storm");

    expect(embeddedRules()).toEqual(["Setup", "Fishing", "Storms", "Storms"]);
  });
});

describe("the reranker sidecar", () => {
  it("the app starts the reranker on the first search and keeps using it", async () => {
    app.close();
    app = createTestApp({
      ollama: models.url,
      reranker: { command: [process.execPath, fileURLToPath(new URL("./fake-reranker.mjs", import.meta.url))] },
    });
    dana = app.phone();
    await dana.post("/api/me", { name: "Dana" });
    gameId = (await dana.post("/api/games", { name: "Lantern Harbor", minPlayers: 2, maxPlayers: 5 })).body.game.id;
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());

    const first = await search("what happens to boats when the storm card is drawn?");
    const second = await search("take one fish token");

    expect(first.body.rules[0].label).toBe("Storms");
    expect(second.body.rules[0].label).toBe("Fishing");
    expect(reranked()).toEqual([]); // the stub reranker was never asked
  });
});

describe("follow-up Questions", () => {
  it("a follow-up is searched together with the Question before it", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    const asked = await dana.listen(`/api/games/${gameId}/questions`, "POST", { question: "What does a storm do to boats?" });
    const [{ data }] = await asked.rest();

    await (await dana.listen(`/api/threads/${data.question.threadId}/questions`, "POST", { question: "and the ones in port?" })).rest();

    expect(reranked().map((r) => r.query)).toEqual(["What does a storm do to boats?", "What does a storm do to boats? and the ones in port?"]);
  });
});

describe("when a model is not there", () => {
  it("search answers 503 with what to start when Ollama or the reranker can't be reached", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());

    models.failWith(500);
    const broken = await search("storm");
    expect(broken.status).toBe(503);
    expect(broken.body.error).toMatch(/Ollama/);

    models.failWith(0);
    const noReranker = createTestApp({ ollama: models.url, reranker: { url: "http://127.0.0.1:9" } });
    // (the app above is replaced; storage is fresh, so set the Game up again)
    const phone = noReranker.phone();
    await phone.post("/api/me", { name: "Dana" });
    const id = (await phone.post("/api/games", { name: "Lantern Harbor", minPlayers: 2, maxPlayers: 5 })).body.game.id;
    dana = phone;
    gameId = id;
    await acceptedRulebook(`/api/games/${id}`, harborRules());
    const unreachable = await search("storm");
    noReranker.close();

    expect(unreachable.status).toBe(503);
    expect(unreachable.body.error).toMatch(/reranker/);
  });
});

/** A Rulebook of `count` Rules, all a little alike ("Tide 1", "Tide 2", …). */
const manyRules = (count: number) =>
  rulebookPdf(
    "Lantern Harbor Rules",
    Array.from({ length: count }, (_, i) => [heading(`Tide ${i + 1}`), text(`At tide ${i + 1} the harbor lantern ${words(i % 7, "glows")} ${words(20)}`)]),
  );

/** What the reranker was asked, call by call. */
const reranked = () => models.calls.filter((c) => c.path === "/rerank").map((c) => c.body as { query: string; documents: string[] });
