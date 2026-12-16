import { describe, expect, it } from "vitest";
import { lanterns, setUpList } from "./made-up-list.ts";
import { app, freshDataDir, phone } from "./phone.ts";

async function member(url: string, name: string) {
  const send = phone(url);
  await send("POST", "/api/members", { name, pin: "4711" });
  return send;
}

const root = { name: "Root", minPlayers: 2, maxPlayers: 4 };
const noChange = { minPlayers: null, maxPlayers: null, bestWith: null, time: null, weight: null, modes: [] };
const full = { name: "Homeland", minPlayers: 1, maxPlayers: 6, bestWith: 4, time: { min: 90, max: 120 }, weight: 4, modes: ["coop", "solo"] };

async function library(options: { dataDir?: string } = {}) {
  const server = await app(options);
  const maya = await member(server.url, "Maya");
  const games = async () => (await maya("GET", "/api/games")).body.games;
  const add = async (details: object) => (await maya("POST", "/api/games", details)).body.game;
  const addExpansion = async (gameId: number, details: object) => (await maya("POST", "/api/expansions", { gameId, ...details })).body.expansion;
  return { ...server, maya, games, add, addExpansion };
}

describe("adding a Game with its Expansions", () => {
  it("adds the ticked and typed names, each changing nothing yet, A to Z", async () => {
    const { add, games } = await library();

    const game = await add({ ...root, expansions: ["The Riverfolk", "  Clockwork   Expansion ", "the riverfolk"] });

    expect(game.expansions).toEqual([
      { id: expect.any(Number), version: 1, name: "Clockwork Expansion", ...noChange },
      { id: expect.any(Number), version: 1, name: "The Riverfolk", ...noChange },
    ]);
    expect(await games()).toEqual([game]);
  });

  it("has none when none are given", async () => {
    const { add } = await library();

    expect((await add(root)).expansions).toEqual([]);
  });

  it.each([
    ["names that aren't a list", "Homeland"],
    ["a name that isn't text", [7]],
    ["a blank name", ["  "]],
    ["a name of 201 characters", ["x".repeat(201)]],
  ])("turns away %s, adding nothing", async (_, expansions) => {
    const { maya, games } = await library();

    expect(await maya("POST", "/api/games", { ...root, expansions })).toMatchObject({ status: 400, body: { problem: "not-understood" } });
    expect(await games()).toEqual([]);
  });
});

describe("adding an Expansion to a Game in the Library", () => {
  it("keeps what it changes, on that Game only, for every Member", async () => {
    const { url, add, maya, games } = await library();
    const game = await add(root);
    await add({ ...root, name: "Azul" });

    const added = await maya("POST", "/api/expansions", { gameId: game.id, ...full });

    expect(added).toMatchObject({ status: 201, body: { expansion: { ...full, version: 1 } } });
    const dan = await member(url, "Dan");
    expect((await dan("GET", "/api/games")).body.games).toEqual(await games());
    expect((await games()).map((one: { expansions: unknown[] }) => one.expansions)).toEqual([[], [added.body.expansion]]);
  });

  it("starts at no change for everything left out", async () => {
    const { add, addExpansion } = await library();
    const game = await add(root);

    expect(await addExpansion(game.id, { name: "Homeland" })).toMatchObject(noChange);
  });

  it("can change just the most players", async () => {
    const { add, addExpansion } = await library();
    const game = await add(root);

    expect(await addExpansion(game.id, { name: "Homeland", maxPlayers: 6 })).toMatchObject({ ...noChange, maxPlayers: 6 });
  });

  it("can change just the fewest players", async () => {
    const { add, addExpansion } = await library();
    const game = await add(root);

    expect(await addExpansion(game.id, { name: "Homeland", minPlayers: 1 })).toMatchObject({ ...noChange, minPlayers: 1 });
  });

  it("offers the Expansion that has the name already", async () => {
    const { add, addExpansion, maya } = await library();
    const game = await add(root);
    const first = await addExpansion(game.id, full);

    const again = await maya("POST", "/api/expansions", { gameId: game.id, name: " HOMELAND " });

    expect(again).toMatchObject({ status: 409, body: { problem: "expansion-exists", expansion: first } });
  });

  it("lets another Game have an Expansion of the same name", async () => {
    const { add, addExpansion, maya } = await library();
    const game = await add(root);
    const azul = await add({ ...root, name: "Azul" });
    await addExpansion(game.id, full);

    expect((await maya("POST", "/api/expansions", { gameId: azul.id, name: "Homeland" })).status).toBe(201);
  });

  it("says when the Game has been removed", async () => {
    const { maya } = await library();

    expect(await maya("POST", "/api/expansions", { gameId: 99, name: "Homeland" })).toMatchObject({ status: 404, body: { problem: "game-gone" } });
  });

  it.each([
    ["no name", { name: undefined }],
    ["a name of 201 characters", { name: "x".repeat(201) }],
    ["no players at all", { minPlayers: 0 }],
    ["1000 players", { maxPlayers: 1000 }],
    ["a fewest above the most", { minPlayers: 5, maxPlayers: 4 }],
    ["best with nobody", { bestWith: 0 }],
    ["a time that ends before it starts", { time: { min: 31, max: 30 } }],
    ["a weight over 5", { weight: 5.1 }],
    ["a Mode nobody has heard of", { modes: ["legacy"] }],
  ])("turns away %s", async (_, detail) => {
    const { add, maya, games } = await library();
    const game = await add(root);

    expect(await maya("POST", "/api/expansions", { gameId: game.id, name: "Homeland", ...detail })).toMatchObject({ status: 400, body: { problem: "not-understood" } });
    expect((await games())[0].expansions).toEqual([]);
  });

  it("takes a name of 200 characters", async () => {
    const { add, maya } = await library();
    const game = await add(root);

    expect((await maya("POST", "/api/expansions", { gameId: game.id, name: "x".repeat(200) })).status).toBe(201);
  });

  it("is only for Members who are signed in", async () => {
    const { url, add, addExpansion } = await library();
    const game = await add(root);
    const expansion = await addExpansion(game.id, full);
    const stranger = phone(url);

    for (const [method, path, body] of [
      ["GET", `/api/expansion-names?gameId=${game.id}`, undefined],
      ["POST", "/api/expansions", { gameId: game.id, name: "Clockwork" }],
      ["POST", "/api/expansions/edit", expansion],
      ["POST", "/api/expansions/remove", { id: expansion.id }],
    ] as const) {
      expect((await stranger(method, path, body)).status).toBe(401);
    }
  });
});

describe("changing an Expansion", () => {
  it("lets any Member correct it, including back to no change, leaving the Game as it was", async () => {
    const { url, add, addExpansion, games } = await library();
    const game = await add(root);
    const other = await addExpansion(game.id, { name: "Clockwork" });
    const expansion = await addExpansion(game.id, full);
    const dan = await member(url, "Dan");

    const changes = { ...noChange, name: "Homeland Expansion", id: expansion.id, version: 1 };
    const edited = await dan("POST", "/api/expansions/edit", changes);

    expect(edited).toMatchObject({ status: 200, body: { expansion: { ...changes, version: 2 } } });
    expect(await games()).toEqual([{ ...game, expansions: [other, edited.body.expansion] }]);
  });

  it("lets it keep its own name in new capitals", async () => {
    const { add, addExpansion, maya } = await library();
    const expansion = await addExpansion((await add(root)).id, full);

    expect((await maya("POST", "/api/expansions/edit", { ...expansion, name: "HOMELAND" })).status).toBe(200);
  });

  it("won't take another Expansion's name", async () => {
    const { add, addExpansion, maya } = await library();
    const game = await add(root);
    const other = await addExpansion(game.id, { name: "Clockwork" });
    const expansion = await addExpansion(game.id, full);

    expect(await maya("POST", "/api/expansions/edit", { ...expansion, name: "clockwork" })).toMatchObject({ status: 409, body: { problem: "expansion-exists", expansion: other } });
  });

  it("shows the newest version to a Member whose change came second", async () => {
    const { url, add, addExpansion, maya } = await library();
    const expansion = await addExpansion((await add(root)).id, full);
    const dan = await member(url, "Dan");
    const theirs = await dan("POST", "/api/expansions/edit", { ...expansion, maxPlayers: 5 });

    const late = await maya("POST", "/api/expansions/edit", { ...expansion, maxPlayers: 8 });

    expect(late).toMatchObject({ status: 409, body: { problem: "expansion-changed", by: "Dan", expansion: theirs.body.expansion } });
  });

  it("turns away changes that don't make sense", async () => {
    const { add, addExpansion, maya, games } = await library();
    const expansion = await addExpansion((await add(root)).id, full);

    expect(await maya("POST", "/api/expansions/edit", { ...expansion, weight: 9 })).toMatchObject({ status: 400, body: { problem: "not-understood" } });
    expect((await games())[0].expansions).toEqual([expansion]);
  });
});

describe("removing", () => {
  it("removes an Expansion for everyone, and nothing else", async () => {
    const { add, addExpansion, maya, games } = await library();
    const game = await add(root);
    const other = await addExpansion(game.id, { name: "Clockwork" });
    const expansion = await addExpansion(game.id, full);

    expect((await maya("POST", "/api/expansions/remove", { id: expansion.id })).status).toBe(200);

    expect(await games()).toEqual([{ ...game, expansions: [other] }]);
    for (const [path, body] of [
      ["/api/expansions/remove", { id: expansion.id }],
      ["/api/expansions/edit", expansion],
    ] as const) {
      expect(await maya("POST", path, body)).toMatchObject({ status: 404, body: { problem: "expansion-gone" } });
    }
  });

  it("removes a Game's Expansions with it", async () => {
    const { add, addExpansion, maya } = await library();
    const game = await add(root);
    const expansion = await addExpansion(game.id, full);

    await maya("POST", "/api/games/remove", { id: game.id });

    expect(await maya("POST", "/api/expansions/edit", expansion)).toMatchObject({ status: 404, body: { problem: "expansion-gone" } });
  });
});

describe("the list's Expansion names", () => {
  it("are offered for a Game that came from the list, even once renamed", async () => {
    const dataDir = await freshDataDir();
    await setUpList(dataDir, [lanterns]);
    const { add, maya } = await library({ dataDir });
    const game = await add({ ...root, name: "Our Lanterns", listId: lanterns.id });

    const offered = await maya("GET", `/api/expansion-names?gameId=${game.id}`);

    expect(offered).toMatchObject({ status: 200, body: { names: lanterns.expansions } });
  });

  it("are none for a Game typed by hand, one that's gone, or without a list", async () => {
    const dataDir = await freshDataDir();
    const { add, maya } = await library({ dataDir });
    const fromList = await add({ ...root, name: "Our Lanterns", listId: lanterns.id });
    const names = async (gameId: unknown) => (await maya("GET", `/api/expansion-names?gameId=${gameId}`)).body.names;
    expect(await names(fromList.id)).toEqual([]);

    await setUpList(dataDir, [lanterns]);
    const typed = await add(root);

    expect(await names(typed.id)).toEqual([]);
    expect(await names(99)).toEqual([]);
  });
});
