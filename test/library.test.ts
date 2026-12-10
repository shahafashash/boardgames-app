import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestApp, type Phone, type TestApp } from "./harness";

let app: TestApp;
let dana: Phone;
beforeEach(async () => {
  app = createTestApp({ now: "2026-12-10T20:00:00" });
  dana = app.phone();
  await dana.post("/api/me", { name: "Dana" });
});
afterEach(() => app.close());

describe("never adding the same Game twice", () => {
  it("typing part of a name suggests the Games already in the Library that match it", async () => {
    for (const name of ["Root", "Spirit Island", "Brass: Birmingham", "Terraforming Mars"]) {
      await dana.post("/api/games", { name, minPlayers: 2, maxPlayers: 4 });
    }

    const typed = await dana.get(`/api/games?name=${encodeURIComponent(" ro")}`);

    expect(typed.body.games.map((g: { name: string }) => g.name)).toEqual(["Root"]);
    const more = await dana.get("/api/games?name=MAR");
    expect(more.body.games.map((g: { name: string }) => g.name)).toEqual(["Terraforming Mars"]);
  });

  it("suggestions that start with what was typed come first", async () => {
    for (const name of ["Terraforming Mars", "Marvel Champions"]) {
      await dana.post("/api/games", { name, minPlayers: 1, maxPlayers: 4 });
    }

    const typed = await dana.get("/api/games?name=mar");

    expect(typed.body.games.map((g: { name: string }) => g.name)).toEqual(["Marvel Champions", "Terraforming Mars"]);
  });

  it("a Game whose name starts with what was typed comes first even when another sorts before it", async () => {
    for (const name of ["Ark Nova", "Nova Luna"]) await dana.post("/api/games", { name, minPlayers: 1, maxPlayers: 4 });

    const typed = await dana.get("/api/games?name=NOVA");

    expect(typed.body.games.map((g: { name: string }) => g.name)).toEqual(["Nova Luna", "Ark Nova"]);
  });

  it("names are kept and matched with their spacing tidied, up to 100 characters", async () => {
    const added = await dana.post("/api/games", { name: "  Ark   Nova ", minPlayers: 1, maxPlayers: 4 });

    expect(added.body.game.name).toBe("Ark Nova");
    expect((await dana.get(`/api/games?name=${encodeURIComponent("ark   nova")}`)).body.games.map((g: { name: string }) => g.name)).toEqual(["Ark Nova"]);
    expect((await dana.post("/api/games", { name: "x".repeat(101), minPlayers: 1, maxPlayers: 4 })).status).toBe(400);
    expect((await dana.post("/api/games", { name: "x".repeat(100), minPlayers: 1, maxPlayers: 4 })).status).toBe(201);
  });

  it("picking a suggestion opens the existing Game", async () => {
    const root = (await dana.post("/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4, complexity: 4 })).body
      .game;
    const [suggested] = (await dana.get("/api/games?name=roo")).body.games;

    const opened = await app.phone().get(`/api/games/${suggested.id}`);

    expect(opened.status).toBe(200);
    expect(opened.body.game).toEqual(root);
  });

  it("opening a Game that is not in the Library finds nothing", async () => {
    expect((await dana.get("/api/games/999")).status).toBe(404);
  });

  it("adding a name already in the Library is refused and points to the existing Game", async () => {
    const root = (await dana.post("/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4 })).body.game;

    const again = await dana.post("/api/games", { name: "  rOOT ", minPlayers: 1, maxPlayers: 6 });

    expect(again.status).toBe(409);
    expect(again.body.game).toEqual(root);
    expect((await dana.get("/api/games")).body.games).toEqual([root]);
  });
});

describe("adding a Game to the Library", () => {
  it("a Member adds a Game with its name and player count, and every phone sees it in the Library", async () => {
    const added = await dana.post("/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4 });

    expect(added.status).toBe(201);
    expect(added.body.game).toMatchObject({ name: "Root", minPlayers: 2, maxPlayers: 4 });
    const library = await app.phone().get("/api/games");
    expect(library.body.games).toEqual([expect.objectContaining({ name: "Root", minPlayers: 2, maxPlayers: 4 })]);
  });

  it("a Member can add the best player count, play time, complexity and Modes too", async () => {
    const added = await dana.post("/api/games", {
      name: "Spirit Island",
      minPlayers: 1,
      maxPlayers: 4,
      bestPlayers: 2,
      playTime: 120,
      complexity: 4,
      modes: ["solo", "co-op"],
    });

    expect(added.status).toBe(201);
    const [game] = (await dana.get("/api/games")).body.games;
    expect(game).toMatchObject({
      name: "Spirit Island",
      bestPlayers: 2,
      playTime: 120,
      complexity: 4,
      modes: ["co-op", "solo"],
    });
    expect(game.display).toEqual({
      players: "1–4",
      bestPlayers: "2",
      playTime: "120 min",
      complexity: "4 / 5",
      modes: "co-op, solo",
    });
  });

  it('details nobody has filled in show as "not set"', async () => {
    await dana.post("/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4 });

    const [game] = (await dana.get("/api/games")).body.games;

    expect(game).toMatchObject({ bestPlayers: null, playTime: null, complexity: null, modes: [] });
    expect(game.display).toEqual({
      players: "2–4",
      bestPlayers: "not set",
      playTime: "not set",
      complexity: "not set",
      modes: "not set",
    });
  });

  it("a Game for exactly one player count shows a single number", async () => {
    await dana.post("/api/games", { name: "Chess", minPlayers: 2, maxPlayers: 2 });

    const [game] = (await dana.get("/api/games")).body.games;

    expect(game.display.players).toBe("2");
  });

  it.each([
    ["a complexity above 5", { complexity: 6 }],
    ["a complexity below 1", { complexity: 0 }],
    ["a best player count outside the player count", { bestPlayers: 5 }],
    ["a play time of zero minutes", { playTime: 0 }],
    ["an unknown Mode", { modes: ["party"] }],
    ["Modes that are not a list", { modes: "solo" }],
  ])("a Game with %s is refused", async (_, details) => {
    const added = await dana.post("/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4, ...details });

    expect(added.status).toBe(400);
    expect((await dana.get("/api/games")).body.games).toEqual([]);
  });

  it.each([
    ["no name", { minPlayers: 2, maxPlayers: 4 }],
    ["a blank name", { name: "   ", minPlayers: 2, maxPlayers: 4 }],
    ["no player count", { name: "Root" }],
    ["only a minimum player count", { name: "Root", minPlayers: 2 }],
    ["a maximum below the minimum", { name: "Root", minPlayers: 4, maxPlayers: 2 }],
    ["zero players", { name: "Root", minPlayers: 0, maxPlayers: 4 }],
    ["a fractional player count", { name: "Root", minPlayers: 1.5, maxPlayers: 4 }],
    ["a player count that is not a number", { name: "Root", minPlayers: "two", maxPlayers: 4 }],
  ])("a Game with %s is refused", async (_, details) => {
    const added = await dana.post("/api/games", details);

    expect(added.status).toBe(400);
    expect(added.body.error).toEqual(expect.any(String));
    expect((await dana.get("/api/games")).body.games).toEqual([]);
  });

  it("a phone that has not picked a name cannot add a Game", async () => {
    const added = await app.phone().post("/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4 });

    expect(added.status).toBe(401);
    expect((await dana.get("/api/games")).body.games).toEqual([]);
  });
});

describe("removing a Game", () => {
  it("before removing, a Member sees what will go with the Game", async () => {
    const root = (await dana.post("/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4 })).body.game;

    const confirm = await dana.get(`/api/games/${root.id}/removal`);

    expect(confirm.status).toBe(200);
    expect(confirm.body).toEqual({ game: root, goesWith: { expansions: [], rulebooks: [], threads: [] } });
    expect((await dana.get("/api/games")).body.games).toEqual([root]);
  });

  it("any Member removes a Game and it leaves the Library for every phone", async () => {
    const root = (await dana.post("/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4, modes: ["competitive"] }))
      .body.game;
    await dana.post("/api/games", { name: "Oath", minPlayers: 1, maxPlayers: 6 });
    const amir = app.phone();
    await amir.post("/api/me", { name: "Amir" });

    const removed = await amir.delete(`/api/games/${root.id}`);

    expect(removed.status).toBe(200);
    const names = (await app.phone().get("/api/games")).body.games.map((g: { name: string }) => g.name);
    expect(names).toEqual(["Oath"]);
    expect((await dana.get(`/api/games/${root.id}`)).status).toBe(404);
  });

  it("a removed Game's name can be added again", async () => {
    const root = (await dana.post("/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4 })).body.game;
    await dana.delete(`/api/games/${root.id}`);

    const again = await dana.post("/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4 });

    expect(again.status).toBe(201);
    expect(again.body.game.modes).toEqual([]);
  });

  it("removing a Game that is not in the Library finds nothing", async () => {
    expect((await dana.get("/api/games/999/removal")).status).toBe(404);
    expect((await dana.delete("/api/games/999")).status).toBe(404);
  });

  it("a phone that has not picked a name cannot remove a Game", async () => {
    const root = (await dana.post("/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4 })).body.game;

    expect((await app.phone().delete(`/api/games/${root.id}`)).status).toBe(401);
    expect((await dana.get("/api/games")).body.games).toEqual([root]);
  });
});

describe("editing a Game", () => {
  it("any Member fixes another Member's mistake in a Game's details", async () => {
    const root = (await dana.post("/api/games", { name: "Rooot", minPlayers: 2, maxPlayers: 4 })).body.game;
    const amir = app.phone();
    await amir.post("/api/me", { name: "Amir" });

    const edited = await amir.patch(`/api/games/${root.id}`, {
      name: "Root",
      maxPlayers: 6,
      playTime: 90,
      modes: ["competitive"],
    });

    expect(edited.status).toBe(200);
    expect(edited.body.game).toMatchObject({
      id: root.id,
      name: "Root",
      minPlayers: 2,
      maxPlayers: 6,
      playTime: 90,
      complexity: null,
      modes: ["competitive"],
    });
    app.restart();
    expect((await dana.get(`/api/games/${root.id}`)).body.game).toEqual(edited.body.game);
  });

  it('clearing a detail sets it back to "not set"', async () => {
    const root = (
      await dana.post("/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4, complexity: 4, modes: ["competitive"] })
    ).body.game;

    const edited = await dana.patch(`/api/games/${root.id}`, { complexity: null, modes: [] });

    expect(edited.body.game.display).toMatchObject({ complexity: "not set", modes: "not set" });
  });

  it('null clears the Modes too, back to "not set"', async () => {
    const root = (await dana.post("/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4, modes: ["competitive"] })).body.game;

    const edited = await dana.patch(`/api/games/${root.id}`, { modes: null });

    expect(edited.status).toBe(200);
    expect(edited.body.game).toMatchObject({ modes: [], display: { modes: "not set" } });
  });

  it("renaming a Game to a name already in the Library is refused", async () => {
    const root = (await dana.post("/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4 })).body.game;
    const oath = (await dana.post("/api/games", { name: "Oath", minPlayers: 1, maxPlayers: 6 })).body.game;

    const renamed = await dana.patch(`/api/games/${oath.id}`, { name: "root" });

    expect(renamed.status).toBe(409);
    expect(renamed.body.game).toEqual(root);
  });

  it("a Game can be renamed to the same name in different case", async () => {
    const root = (await dana.post("/api/games", { name: "root", minPlayers: 2, maxPlayers: 4 })).body.game;

    const renamed = await dana.patch(`/api/games/${root.id}`, { name: "Root" });

    expect(renamed.status).toBe(200);
    expect(renamed.body.game.name).toBe("Root");
  });

  it.each([
    ["removing its name", { name: "" }],
    ["removing its player count", { minPlayers: null }],
    ["a maximum below the minimum", { maxPlayers: 1 }],
    ["a best player count outside the new player count", { minPlayers: 3 }],
    ["a complexity above 5", { complexity: 7 }],
  ])("an edit with %s is refused and the Game is unchanged", async (_, change) => {
    const root = (await dana.post("/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4, bestPlayers: 2 })).body
      .game;

    const edited = await dana.patch(`/api/games/${root.id}`, change);

    expect(edited.status).toBe(400);
    expect((await dana.get(`/api/games/${root.id}`)).body.game).toEqual(root);
  });

  it("editing a Game that is not in the Library finds nothing", async () => {
    expect((await dana.patch("/api/games/999", { name: "Root" })).status).toBe(404);
  });

  it("a phone that has not picked a name cannot edit a Game", async () => {
    const root = (await dana.post("/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4 })).body.game;

    expect((await app.phone().patch(`/api/games/${root.id}`, { name: "X" })).status).toBe(401);
  });
});
