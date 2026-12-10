import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestApp, type Phone, type TestApp } from "./harness";

let app: TestApp;
let dana: Phone;
let root: { id: number };
beforeEach(async () => {
  app = createTestApp({ now: "2026-12-10T20:00:00" });
  dana = app.phone();
  await dana.post("/api/me", { name: "Dana" });
  root = (
    await dana.post("/api/games", {
      name: "Root",
      minPlayers: 2,
      maxPlayers: 4,
      bestPlayers: 4,
      playTime: 90,
      complexity: 3,
      modes: ["competitive"],
    })
  ).body.game;
});
afterEach(() => app.close());

const names = (list: { name: string }[]) => list.map((x) => x.name);

describe("adding an Expansion", () => {
  it("a Member adds an Expansion under a base Game, and every phone sees it listed on the Game", async () => {
    const added = await dana.post(`/api/games/${root.id}/expansions`, {
      name: "Homeland",
      minPlayers: 2,
      maxPlayers: 6,
    });

    expect(added.status).toBe(201);
    expect(added.body.expansion).toMatchObject({ name: "Homeland", minPlayers: 2, maxPlayers: 6, gameId: root.id });
    const game = (await app.phone().get(`/api/games/${root.id}`)).body.game;
    expect(names(game.expansions)).toEqual(["Homeland"]);
  });

  it("an Expansion under a Game that is not in the Library is refused", async () => {
    const added = await dana.post("/api/games/999/expansions", { name: "Homeland", minPlayers: 2, maxPlayers: 6 });

    expect(added.status).toBe(404);
  });

  it("an Expansion is not a Game of its own in the Library list", async () => {
    await dana.post(`/api/games/${root.id}/expansions`, { name: "Homeland", minPlayers: 2, maxPlayers: 6 });

    expect(names((await dana.get("/api/games")).body.games)).toEqual(["Root"]);
  });

  it("a phone that has not picked a name cannot add an Expansion", async () => {
    const added = await app.phone().post(`/api/games/${root.id}/expansions`, { name: "Homeland" });

    expect(added.status).toBe(401);
    expect((await dana.get(`/api/games/${root.id}`)).body.game.expansions).toEqual([]);
  });

  it("a base Game cannot have two Expansions by the same name", async () => {
    const first = (await dana.post(`/api/games/${root.id}/expansions`, { name: "Homeland" })).body.expansion;

    const again = await dana.post(`/api/games/${root.id}/expansions`, { name: " homeland " });

    expect(again.status).toBe(409);
    expect(again.body.expansion).toEqual(first);
  });

  it("two base Games can each have an Expansion by the same name", async () => {
    const oath = (await dana.post("/api/games", { name: "Oath", minPlayers: 1, maxPlayers: 6 })).body.game;
    await dana.post(`/api/games/${root.id}/expansions`, { name: "Deluxe" });

    expect((await dana.post(`/api/games/${oath.id}/expansions`, { name: "Deluxe" })).status).toBe(201);
  });

  it.each([
    ["no name", { minPlayers: 2, maxPlayers: 6 }],
    ["only a maximum player count", { name: "Homeland", maxPlayers: 6 }],
    ["a maximum below the minimum", { name: "Homeland", minPlayers: 6, maxPlayers: 2 }],
    ["a complexity above 5", { name: "Homeland", complexity: 6 }],
    ["a best count outside the players it plays with the base", { name: "Homeland", minPlayers: 2, maxPlayers: 6, bestPlayers: 7 }],
    ["an unknown Mode", { name: "Homeland", modes: ["party"] }],
  ])("an Expansion with %s is refused", async (_, details) => {
    const added = await dana.post(`/api/games/${root.id}/expansions`, details);

    expect(added.status).toBe(400);
    expect((await dana.get(`/api/games/${root.id}`)).body.game.expansions).toEqual([]);
  });
});

describe("a Game's page with its Expansions", () => {
  it("shows base values with a note for each detail an Expansion changes", async () => {
    await dana.post(`/api/games/${root.id}/expansions`, { name: "Homeland", minPlayers: 2, maxPlayers: 6, playTime: 120 });
    await dana.post(`/api/games/${root.id}/expansions`, { name: "Clockwork", minPlayers: 1, maxPlayers: 4, modes: ["solo", "co-op"] });

    const game = (await dana.get(`/api/games/${root.id}`)).body.game;

    expect(game).toMatchObject({ minPlayers: 2, maxPlayers: 4, playTime: 90, modes: ["competitive"] });
    expect(game.display).toEqual({
      players: "2–4 (1–4 with Clockwork; 2–6 with Homeland)",
      bestPlayers: "4",
      playTime: "90 min (120 min with Homeland)",
      complexity: "3 / 5",
      modes: "competitive (adds co-op, solo with Clockwork)",
    });
    expect(names(game.expansions)).toEqual(["Clockwork", "Homeland"]);
  });

  it("an Expansion that changes nothing appears only in the list of Expansions", async () => {
    await dana.post(`/api/games/${root.id}/expansions`, { name: "Deluxe Box" });
    await dana.post(`/api/games/${root.id}/expansions`, { name: "Same Again", minPlayers: 2, maxPlayers: 4, complexity: 3 });

    const game = (await dana.get(`/api/games/${root.id}`)).body.game;

    expect(game.display).toEqual({
      players: "2–4",
      bestPlayers: "4",
      playTime: "90 min",
      complexity: "3 / 5",
      modes: "competitive",
    });
    expect(names(game.expansions)).toEqual(["Deluxe Box", "Same Again"]);
  });

  it("a detail the base Game has not set shows the Expansion's value as a note", async () => {
    const oath = (await dana.post("/api/games", { name: "Oath", minPlayers: 1, maxPlayers: 6 })).body.game;
    await dana.post(`/api/games/${oath.id}/expansions`, { name: "Empire and Exile", playTime: 150 });

    const game = (await dana.get(`/api/games/${oath.id}`)).body.game;

    expect(game.display.playTime).toBe("not set (150 min with Empire and Exile)");
  });

  it("an Expansion reads as what it changes", async () => {
    const added = await dana.post(`/api/games/${root.id}/expansions`, { name: "Clockwork", modes: ["co-op", "solo"] });

    expect(added.body.expansion).toMatchObject({
      minPlayers: null,
      maxPlayers: null,
      bestPlayers: null,
      playTime: null,
      complexity: null,
      modes: ["co-op", "solo"],
      display: {
        players: "no change",
        bestPlayers: "no change",
        playTime: "no change",
        complexity: "no change",
        modes: "adds co-op, solo",
      },
    });
  });
});

describe("an Expansion's own page", () => {
  it("reads each detail it changes as the value it plays with, and 'no change' for the rest", async () => {
    const added = await dana.post(`/api/games/${root.id}/expansions`, {
      name: "Homeland",
      minPlayers: 2,
      maxPlayers: 6,
      bestPlayers: 5,
      playTime: 120,
      complexity: 4,
    });

    expect(added.body.expansion.display).toEqual({
      players: "2–6",
      bestPlayers: "5",
      playTime: "120 min",
      complexity: "4 / 5",
      modes: "no change",
    });
  });
});

describe("playing a Game with several Expansions in play", () => {
  async function expansion(details: Record<string, unknown>) {
    return (await dana.post(`/api/games/${root.id}/expansions`, details)).body.expansion as { id: number };
  }
  const playedWith = (...inPlay: { id: number }[]) =>
    dana.get(`/api/games/${root.id}/played-with?expansions=${inPlay.map((e) => e.id).join(",")}`);

  it("combines by the fixed rules: widest players, union of Modes, highest time and complexity", async () => {
    const homeland = await expansion({ name: "Homeland", minPlayers: 2, maxPlayers: 6, playTime: 120 });
    const clockwork = await expansion({ name: "Clockwork", minPlayers: 1, maxPlayers: 4, complexity: 4, modes: ["solo", "co-op"] });
    const riverfolk = await expansion({ name: "Riverfolk", minPlayers: 2, maxPlayers: 5, playTime: 100, complexity: 2 });

    const played = await playedWith(homeland, clockwork, riverfolk);

    expect(played.status).toBe(200);
    expect(played.body.expansions.map((e: { name: string }) => e.name)).toEqual(["Clockwork", "Homeland", "Riverfolk"]);
    expect(played.body.played).toMatchObject({
      minPlayers: 1,
      maxPlayers: 6,
      bestPlayers: 4,
      playTime: 120,
      complexity: 4,
      modes: ["competitive", "co-op", "solo"],
      display: { players: "1–6", bestPlayers: "4", playTime: "120 min", complexity: "4 / 5", modes: "competitive, co-op, solo" },
    });
  });

  it("the best count is the base Game's unless exactly one Expansion in play sets it", async () => {
    const homeland = await expansion({ name: "Homeland", minPlayers: 2, maxPlayers: 6, bestPlayers: 5 });
    const clockwork = await expansion({ name: "Clockwork", minPlayers: 1, maxPlayers: 4, bestPlayers: 1 });
    const riverfolk = await expansion({ name: "Riverfolk", minPlayers: 2, maxPlayers: 5 });

    expect((await playedWith(homeland, riverfolk)).body.played.bestPlayers).toBe(5);
    expect((await playedWith(homeland, clockwork)).body.played.bestPlayers).toBe(4);
    expect((await playedWith()).body.played.bestPlayers).toBe(4);
  });

  it("an Expansion of another Game cannot be put in play", async () => {
    const oath = (await dana.post("/api/games", { name: "Oath", minPlayers: 1, maxPlayers: 6 })).body.game;
    const other = (await dana.post(`/api/games/${oath.id}/expansions`, { name: "Empire and Exile" })).body.expansion;

    expect((await playedWith(other)).status).toBe(400);
    expect((await dana.get("/api/games/999/played-with")).status).toBe(404);
  });
});

describe("removing", () => {
  it("removing a base Game removes its Expansions, and the confirmation lists them first", async () => {
    const homeland = (
      await dana.post(`/api/games/${root.id}/expansions`, { name: "Homeland", minPlayers: 2, maxPlayers: 6 })
    ).body.expansion;
    const clockwork = (await dana.post(`/api/games/${root.id}/expansions`, { name: "Clockwork" })).body.expansion;

    const confirm = await dana.get(`/api/games/${root.id}/removal`);
    expect(confirm.body.goesWith.expansions).toEqual([
      { id: clockwork.id, name: "Clockwork" },
      { id: homeland.id, name: "Homeland" },
    ]);

    await dana.delete(`/api/games/${root.id}`);
    expect((await dana.get(`/api/expansions/${homeland.id}`)).status).toBe(404);
    expect((await dana.get(`/api/expansions/${clockwork.id}`)).status).toBe(404);
  });

  it("any Member removes one Expansion and its note leaves the Game's page", async () => {
    const homeland = (
      await dana.post(`/api/games/${root.id}/expansions`, { name: "Homeland", minPlayers: 2, maxPlayers: 6 })
    ).body.expansion;

    expect((await app.phone().delete(`/api/expansions/${homeland.id}`)).status).toBe(401);
    expect((await dana.delete(`/api/expansions/${homeland.id}`)).status).toBe(200);

    const game = (await dana.get(`/api/games/${root.id}`)).body.game;
    expect(game.expansions).toEqual([]);
    expect(game.display.players).toBe("2–4");
  });
});

describe("editing an Expansion", () => {
  it("an Expansion for exactly one player count is fine", async () => {
    const added = await dana.post(`/api/games/${root.id}/expansions`, { name: "Solo Box", minPlayers: 1, maxPlayers: 1, modes: ["solo"] });

    expect(added.status).toBe(201);
    expect(added.body.expansion.display.players).toBe("1");
  });

  it("an Expansion's Modes can be changed, but not its name to another Expansion's of the same Game", async () => {
    const homeland = (await dana.post(`/api/games/${root.id}/expansions`, { name: "Homeland", modes: ["co-op"] })).body.expansion;
    await dana.post(`/api/games/${root.id}/expansions`, { name: "Clockwork" });

    const edited = await dana.patch(`/api/expansions/${homeland.id}`, { modes: ["solo"] });
    const renamed = await dana.patch(`/api/expansions/${homeland.id}`, { name: "clockwork" });

    expect(edited.body.expansion.modes).toEqual(["solo"]);
    expect((await dana.get(`/api/expansions/${homeland.id}`)).body.expansion).toMatchObject({ name: "Homeland", modes: ["solo"] });
    expect(renamed.status).toBe(409);
  });

  it("removing an Expansion that is not in the Library finds nothing", async () => {
    expect((await dana.delete("/api/expansions/999")).status).toBe(404);
  });

  it("any Member fixes what an Expansion changes, and null clears a detail to no change", async () => {
    const homeland = (
      await dana.post(`/api/games/${root.id}/expansions`, { name: "Homeland", minPlayers: 2, maxPlayers: 5, playTime: 120 })
    ).body.expansion;

    const edited = await app.phone().patch(`/api/expansions/${homeland.id}`, { maxPlayers: 6 });
    expect(edited.status).toBe(401);

    const fixed = await dana.patch(`/api/expansions/${homeland.id}`, { maxPlayers: 6, playTime: null });

    expect(fixed.status).toBe(200);
    expect(fixed.body.expansion).toMatchObject({ name: "Homeland", minPlayers: 2, maxPlayers: 6, playTime: null });
    const display = (await dana.get(`/api/games/${root.id}`)).body.game.display;
    expect(display).toMatchObject({ players: "2–4 (2–6 with Homeland)", playTime: "90 min" });
  });
});
