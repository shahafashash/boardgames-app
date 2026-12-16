import { describe, expect, it } from "vitest";
import { app, freshDataDir, phone } from "./phone.ts";

async function member(url: string, name: string) {
  const send = phone(url);
  await send("POST", "/api/members", { name, pin: "4711" });
  return send;
}

const root = { name: "Root", minPlayers: 2, maxPlayers: 4 };

describe("adding a Game", () => {
  it("adds a Game by its name and players to the Library every Member sees", async () => {
    const { url } = await app();
    const maya = await member(url, "Maya");
    expect((await maya("GET", "/api/games")).body).toEqual({ games: [] });

    const added = await maya("POST", "/api/games", root);

    expect(added.status).toBe(201);
    expect(added.body.game).toEqual({ id: expect.any(Number), version: 1, ...root, bestWith: null, time: null, weight: null, modes: [], expansions: [] });
    const dan = await member(url, "Dan");
    expect((await dan("GET", "/api/games")).body.games).toEqual([added.body.game]);
  });
});

const full = {
  name: "Slay the Spire",
  minPlayers: 1,
  maxPlayers: 4,
  bestWith: 2,
  time: { min: 30, max: 150 },
  weight: 2.94,
  modes: ["coop", "solo"],
};

async function library() {
  const server = await app();
  const maya = await member(server.url, "Maya");
  const games = async () => (await maya("GET", "/api/games")).body.games;
  const add = async (details: object) => (await maya("POST", "/api/games", details)).body.game;
  return { ...server, maya, games, add };
}

describe("a Game's details", () => {
  it("keeps every detail a Member gives", async () => {
    const { add, games } = await library();

    const added = await add(full);

    expect(added).toMatchObject(full);
    expect(await games()).toEqual([added]);
  });

  it("tidies the name, and keeps each Mode once, in the usual order", async () => {
    const { add } = await library();

    expect(await add({ ...root, name: "  Blood   Rage ", modes: ["solo", "competitive", "solo"] })).toMatchObject({
      name: "Blood Rage",
      modes: ["competitive", "solo"],
    });
  });

  it.each([
    ["the shortest name", { name: "X" }],
    ["a name of 120 characters", { name: "x".repeat(120) }],
    ["one player", { minPlayers: 1, maxPlayers: 1 }],
    ["999 players", { maxPlayers: 999, bestWith: 999 }],
    ["one minute", { time: { min: 1, max: 1 } }],
    ["100,000 minutes", { time: { min: 100_000, max: 100_000 } }],
    ["weight 1", { weight: 1 }],
    ["weight 5", { weight: 5 }],
  ])("takes %s", async (_, detail) => {
    const { maya } = await library();

    expect(await maya("POST", "/api/games", { ...root, ...detail })).toMatchObject({ status: 201, body: { game: detail } });
  });

  it.each([
    ["no name", { name: undefined }],
    ["a blank name", { name: "   " }],
    ["a name that isn't text", { name: 7 }],
    ["a name of 121 characters", { name: "x".repeat(121) }],
    ["no fewest players", { minPlayers: undefined }],
    ["no most players", { maxPlayers: undefined }],
    ["no players at all", { minPlayers: 0 }],
    ["half a player", { minPlayers: 1.5 }],
    ["players as text", { maxPlayers: "4" }],
    ["1000 players", { maxPlayers: 1000 }],
    ["a fewest above the most", { minPlayers: 5 }],
    ["best with nobody", { bestWith: 0 }],
    ["best with as text", { bestWith: "2" }],
    ["a time with no minutes", { time: {} }],
    ["a time that is a number", { time: 30 }],
    ["a time of nothing", { time: { min: 0, max: 30 } }],
    ["a time with no end", { time: { min: 30 } }],
    ["a time over 100,000 minutes", { time: { min: 30, max: 100_001 } }],
    ["a time that ends before it starts", { time: { min: 31, max: 30 } }],
    ["a weight under 1", { weight: 0.9 }],
    ["a weight over 5", { weight: 5.1 }],
    ["a weight as text", { weight: "3" }],
    ["a Mode nobody has heard of", { modes: ["coop", "legacy"] }],
    ["Modes that aren't a list", { modes: "coop" }],
  ])("turns away %s", async (_, detail) => {
    const { maya, games } = await library();

    expect(await maya("POST", "/api/games", { ...root, ...detail })).toMatchObject({ status: 400, body: { problem: "not-understood" } });
    expect(await games()).toEqual([]);
  });
});

describe("the Library", () => {
  it("offers the Game that has the name already, whatever its capitals and spacing", async () => {
    const { maya, add, games } = await library();
    const first = await add({ ...root, name: "Blood Rage" });

    const again = await maya("POST", "/api/games", { ...root, name: " blood  RAGE" });

    expect(again).toMatchObject({ status: 409, body: { problem: "game-exists", game: first } });
    expect(await games()).toEqual([first]);
  });

  it("lists Games A to Z, capitals or not", async () => {
    const { add, games } = await library();
    for (const name of ["root", "Azul", "Wingspan", "Blood Rage"]) await add({ ...root, name });

    expect((await games()).map((game: { name: string }) => game.name)).toEqual(["Azul", "Blood Rage", "root", "Wingspan"]);
  });

  it("is only for Members who are signed in", async () => {
    const { url, add } = await library();
    const game = await add(root);
    const stranger = phone(url);

    for (const [method, path, body] of [
      ["GET", "/api/games", undefined],
      ["POST", "/api/games", { ...root, name: "Azul" }],
      ["POST", "/api/games/edit", { ...game, name: "Azul" }],
      ["POST", "/api/games/remove", { id: game.id }],
    ] as const) {
      expect((await stranger(method, path, body)).status).toBe(401);
    }
  });
});

describe("changing a Game", () => {
  it("lets any Member correct it, including back to not set", async () => {
    const { url, add, games } = await library();
    const game = await add(full);
    const dan = await member(url, "Dan");

    const changes = { ...full, id: game.id, version: 1, name: "Slay", maxPlayers: 5, bestWith: null, time: null, weight: null, modes: [] };
    const edited = await dan("POST", "/api/games/edit", changes);

    expect(edited).toMatchObject({ status: 200, body: { game: { ...changes, version: 2 } } });
    expect(await games()).toEqual([edited.body.game]);
  });

  it("changes only that Game, and lets it keep its own name in new capitals", async () => {
    const { maya, add, games } = await library();
    const azul = await add({ ...root, name: "Azul" });
    const game = await add(root);

    expect((await maya("POST", "/api/games/edit", { ...game, name: "ROOT" })).status).toBe(200);
    expect(await games()).toEqual([azul, { ...game, name: "ROOT", version: 2 }]);
  });

  it("shows the newest version to a Member whose change came second", async () => {
    const { url, maya, add, games } = await library();
    const game = await add(root);
    const dan = await member(url, "Dan");
    const theirs = await dan("POST", "/api/games/edit", { ...game, maxPlayers: 6 });

    const late = await maya("POST", "/api/games/edit", { ...game, maxPlayers: 5 });

    expect(late).toMatchObject({ status: 409, body: { problem: "game-changed", by: "Dan", game: theirs.body.game } });
    expect(await games()).toEqual([theirs.body.game]);
    expect((await maya("POST", "/api/games/edit", { ...theirs.body.game, maxPlayers: 5 })).status).toBe(200);
  });

  it("won't take another Game's name", async () => {
    const { maya, add, games } = await library();
    const azul = await add({ ...root, name: "Azul" });
    const game = await add(root);

    const renamed = await maya("POST", "/api/games/edit", { ...game, name: "azul" });

    expect(renamed).toMatchObject({ status: 409, body: { problem: "game-exists", game: azul } });
    expect(await games()).toEqual([azul, game]);
  });

  it("turns away details that don't make sense", async () => {
    const { maya, add, games } = await library();
    const game = await add(root);

    expect(await maya("POST", "/api/games/edit", { ...game, minPlayers: 9 })).toMatchObject({ status: 400, body: { problem: "not-understood" } });
    expect(await games()).toEqual([game]);
  });

  it("says when the Game has been removed meanwhile", async () => {
    const { maya, add } = await library();
    const game = await add(root);
    await maya("POST", "/api/games/remove", { id: game.id });

    expect(await maya("POST", "/api/games/edit", game)).toMatchObject({ status: 404, body: { problem: "game-gone" } });
  });
});

describe("removing a Game", () => {
  it("removes it for everyone, and no other Game", async () => {
    const { url, add, games } = await library();
    const azul = await add({ ...root, name: "Azul" });
    const game = await add(root);
    const dan = await member(url, "Dan");

    expect((await dan("POST", "/api/games/remove", { id: game.id })).status).toBe(200);

    expect(await games()).toEqual([azul]);
  });

  it("says when it is already gone", async () => {
    const { maya, add } = await library();
    const game = await add(root);
    await maya("POST", "/api/games/remove", { id: game.id });

    expect(await maya("POST", "/api/games/remove", { id: game.id })).toMatchObject({ status: 404, body: { problem: "game-gone" } });
  });

  it("never gives a removed Game's place to the next one", async () => {
    const { maya, add } = await library();
    const game = await add(root);
    await maya("POST", "/api/games/remove", { id: game.id });

    expect((await add(root)).id).not.toBe(game.id);
  });
});

it("keeps the Library when the app restarts", async () => {
  const dataDir = await freshDataDir();
  const before = await app({ dataDir });
  const { body } = await (await member(before.url, "Maya"))("POST", "/api/games", full);
  await before.close();

  const after = await app({ dataDir });

  expect((await (await member(after.url, "Dan"))("GET", "/api/games")).body.games).toEqual([body.game]);
});
