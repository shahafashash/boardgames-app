import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestApp, type Phone, type TestApp } from "./harness";

let app: TestApp;
let dana: Phone;
let amir: Phone;
beforeEach(async () => {
  app = createTestApp({ now: "2026-12-10T20:00:00" });
  dana = await joinAs("Dana");
  amir = await joinAs("Amir");
});
afterEach(() => app.close());

async function joinAs(name: string) {
  const phone = app.phone();
  await phone.post("/api/me", { name });
  return phone;
}

describe("starting a Pick", () => {
  it("a present Member starts a Pick and every listening phone sees it", async () => {
    const feed = await amir.listen();
    expect(await feed.next("pick")).toEqual({ pick: null });

    const started = await dana.post("/api/pick");

    expect(started.status).toBe(201);
    expect(started.body.pick).toMatchObject({ phase: "filtering", starter: { name: "Dana" } });
    expect((await feed.next("pick")).pick).toEqual(started.body.pick);
    await feed.close();
  });

  it("only one Pick is open: starting another joins it", async () => {
    const first = await dana.post("/api/pick");

    const second = await amir.post("/api/pick");

    expect(second.status).toBe(200);
    expect(second.body.pick).toEqual(first.body.pick);
    expect(second.body.pick.starter.name).toBe("Dana");
  });

  it("when the Host restarts the server mid-Pick, phones reconnect and see the same Pick", async () => {
    const pick = (await dana.post("/api/pick")).body.pick;
    const feed = await amir.listen();
    await feed.next("pick");

    app.restart();

    await expect(feed.next("pick")).rejects.toThrow(/ended/);
    const again = await amir.listen();
    expect((await again.next("pick")).pick).toEqual(pick);
    await again.close();
  });

  it("a phone that has not picked a name cannot start a Pick", async () => {
    expect((await app.phone().post("/api/pick")).status).toBe(401);
    expect((await dana.get("/api/pick")).body.pick).toBeNull();
  });

  it("a Pick left open does not carry over to the next Game Night", async () => {
    await dana.post("/api/pick");

    app.setTime("2026-12-17T20:00:00");

    expect((await app.phone().get("/api/pick")).body.pick).toBeNull();
    const members = (await amir.get("/api/members")).body.members;
    await amir.post("/api/me", { memberId: members.find((m: { name: string }) => m.name === "Amir").id });
    expect((await amir.post("/api/pick")).status).toBe(201);
  });
});

async function addGame(details: Record<string, unknown>, expansions: Record<string, unknown>[] = []) {
  const game = (await dana.post("/api/games", details)).body.game;
  for (const expansion of expansions) await dana.post(`/api/games/${game.id}/expansions`, expansion);
  return game as { id: number; name: string };
}

const candidateNames = (pick: { candidates: { game: { name: string } }[] }) => pick.candidates.map((c) => c.game.name);

describe("filtering", () => {
  beforeEach(async () => {
    await addGame({ name: "Root", minPlayers: 2, maxPlayers: 4, playTime: 90, complexity: 3, modes: ["competitive"] }, [
      { name: "Homeland", minPlayers: 2, maxPlayers: 6 },
    ]);
    await addGame({ name: "Spirit Island", minPlayers: 1, maxPlayers: 4, playTime: 120, complexity: 4, modes: ["co-op"] });
    await addGame({ name: "Codenames", minPlayers: 4, maxPlayers: 8, playTime: 15, complexity: 1, modes: ["competitive"] });
  });

  it("the player filter defaults to the number of Members present", async () => {
    const pick = (await dana.post("/api/pick")).body.pick;

    expect(pick.filters).toEqual({ players: 2, time: null, complexity: null, modes: [] });
    expect(candidateNames(pick)).toEqual(["Root", "Spirit Island"]);
  });

  it("the starter sets the filters, and every phone sees the candidates that fit", async () => {
    await dana.post("/api/pick");
    const feed = await amir.listen();
    await feed.next("pick");

    const set = await dana.put("/api/pick/filters", { players: 3, time: 100, complexity: { min: 2, max: 3 }, modes: ["competitive"] });

    expect(set.status).toBe(200);
    expect(set.body.pick.phase).toBe("nominating");
    expect(candidateNames(set.body.pick)).toEqual(["Root"]);
    expect((await feed.next("pick")).pick).toEqual(set.body.pick);
    await feed.close();
  });

  it("a base Game matches if a combination of its Expansions fits, naming the Expansions it needs", async () => {
    await dana.post("/api/pick");

    const pick = (await dana.put("/api/pick/filters", { players: 5 })).body.pick;

    expect(candidateNames(pick)).toEqual(["Codenames", "Root"]);
    const root = pick.candidates.find((c: { game: { name: string } }) => c.game.name === "Root");
    expect(root.expansions.map((e: { name: string }) => e.name)).toEqual(["Homeland"]);
    expect(root.display.players).toBe("2–6");
    expect(pick.candidates[0].expansions).toEqual([]);
  });

  it("a Game names the fewest Expansions that make it fit", async () => {
    await addGame({ name: "Oath", minPlayers: 1, maxPlayers: 4, modes: ["competitive"] }, [
      { name: "Allies", minPlayers: 1, maxPlayers: 6 },
      { name: "Banners", modes: ["co-op"] },
      { name: "Crowns", minPlayers: 1, maxPlayers: 6, modes: ["co-op"] },
    ]);
    await dana.post("/api/pick");

    const pick = (await dana.put("/api/pick/filters", { players: 6, modes: ["co-op"] })).body.pick;

    expect(candidateNames(pick)).toEqual(["Oath"]);
    expect(pick.candidates[0].expansions.map((e: { name: string }) => e.name)).toEqual(["Crowns"]);
  });

  it("a Game that fits without its Expansions needs none", async () => {
    await dana.post("/api/pick");

    const pick = (await dana.put("/api/pick/filters", { players: 3 })).body.pick;

    expect(pick.candidates.find((c: { game: { name: string } }) => c.game.name === "Root").expansions).toEqual([]);
  });

  it("Modes match any of the ones chosen, including those an Expansion adds", async () => {
    await addGame({ name: "Oath", minPlayers: 1, maxPlayers: 6, modes: ["competitive"] }, [{ name: "Chronicle", modes: ["co-op"] }]);
    await dana.post("/api/pick");

    const pick = (await dana.put("/api/pick/filters", { players: 2, modes: ["co-op", "solo"] })).body.pick;

    expect(candidateNames(pick)).toEqual(["Oath", "Spirit Island"]);
    expect(pick.candidates[0].expansions.map((e: { name: string }) => e.name)).toEqual(["Chronicle"]);
  });

  it("Games with a \"not set\" detail still show, marked", async () => {
    await addGame({ name: "Mystery Box", minPlayers: 2, maxPlayers: 5 });
    await dana.post("/api/pick");

    const pick = (await dana.put("/api/pick/filters", { players: 2, time: 60, complexity: { min: 1, max: 2 } })).body.pick;

    expect(pick.candidates).toEqual([
      expect.objectContaining({ game: expect.objectContaining({ name: "Mystery Box" }), notSet: ["playTime", "complexity"] }),
    ]);
  });

  it("a Member who isn't here tonight doesn't count toward the player default", async () => {
    app.setTime("2026-12-03T20:00:00");
    await joinAs("Yael");
    app.setTime("2026-12-10T20:00:00");

    const pick = (await dana.post("/api/pick")).body.pick;

    expect(pick.filters.players).toBe(2);
  });

  it("a Game whose play time is exactly the time available fits", async () => {
    await dana.post("/api/pick");

    const pick = (await dana.put("/api/pick/filters", { players: 2, time: 90 })).body.pick;

    expect(candidateNames(pick)).toEqual(["Root"]);
  });

  it("the complexity range includes both its ends and nothing outside them", async () => {
    await dana.post("/api/pick");

    const pick = (await dana.put("/api/pick/filters", { players: 4, complexity: { min: 3, max: 3 } })).body.pick;

    expect(pick.filters.complexity).toEqual({ min: 3, max: 3 });
    expect(pick.candidates).toEqual([expect.objectContaining({ game: expect.objectContaining({ name: "Root" }), notSet: [] })]);
  });

  it("a Game with no Modes set still shows for a Modes filter, marked", async () => {
    await addGame({ name: "Mystery Box", minPlayers: 2, maxPlayers: 5 });
    await dana.post("/api/pick");

    const pick = (await dana.put("/api/pick/filters", { players: 2, modes: ["co-op"] })).body.pick;

    expect(candidateNames(pick)).toEqual(["Mystery Box", "Spirit Island"]);
    expect(pick.candidates.map((c: { notSet: string[] }) => c.notSet)).toEqual([["modes"], []]);
  });

  it("when nothing passes, the app offers to loosen the filter that removed the most Games", async () => {
    await dana.post("/api/pick");

    const pick = (await dana.put("/api/pick/filters", { players: 2, time: 10, complexity: { min: 4, max: 5 } })).body.pick;

    expect(pick.candidates).toEqual([]);
    expect(pick.loosen).toEqual({
      filter: "time",
      removed: 3,
      to: { players: 2, time: null, complexity: { min: 4, max: 5 }, modes: [] },
    });
    const loosened = (await dana.put("/api/pick/filters", pick.loosen.to)).body.pick;
    expect(candidateNames(loosened)).toEqual(["Spirit Island"]);
  });

  it("when the players filter removed the most, the app offers the nearest player count some Game fits", async () => {
    await dana.post("/api/pick");

    const pick = (await dana.put("/api/pick/filters", { players: 11, modes: ["competitive"] })).body.pick;

    expect(pick.candidates).toEqual([]);
    expect(pick.loosen).toEqual({ filter: "players", removed: 3, to: { players: 8, time: null, complexity: null, modes: ["competitive"] } });
    const loosened = (await dana.put("/api/pick/filters", pick.loosen.to)).body.pick;
    expect(candidateNames(loosened)).toEqual(["Codenames"]);
  });

  it("there is nothing to loosen while some Game passes", async () => {
    const pick = (await dana.post("/api/pick")).body.pick;

    expect(pick.loosen).toBeNull();
  });

  it("only the starter sets the filters", async () => {
    await dana.post("/api/pick");

    const set = await amir.put("/api/pick/filters", { players: 6 });

    expect(set.status).toBe(403);
    expect((await amir.get("/api/pick")).body.pick.filters.players).toBe(2);
  });

  it.each([
    ["no players", { players: 0 }],
    ["a time that is not a number", { time: "long" }],
    ["a complexity range upside down", { complexity: { min: 4, max: 2 } }],
    ["an unknown Mode", { modes: ["party"] }],
    ["more than 99 players", { players: 100 }],
    ["more time than a day", { time: 24 * 60 + 1 }],
    ["a complexity above 5", { complexity: { min: 1, max: 6 } }],
  ])("filters with %s are refused", async (_, filters) => {
    await dana.post("/api/pick");

    expect((await dana.put("/api/pick/filters", filters)).status).toBe(400);
  });

  it("there are no filters to set without an open Pick", async () => {
    expect((await dana.put("/api/pick/filters", { players: 2 })).status).toBe(404);
  });
});

async function addGames(...names: string[]) {
  const games = [];
  for (const name of names) games.push(await addGame({ name, minPlayers: 1, maxPlayers: 6 }));
  return games;
}

const nominatedNames = (pick: { nominations: { game: { name: string } }[] }) => pick.nominations.map((n) => n.game.name);

describe("nominating", () => {
  it("present Members nominate candidates, and every phone sees the shortlist form live", async () => {
    const [azul, brass] = await addGames("Azul", "Brass");
    await dana.post("/api/pick");
    await dana.put("/api/pick/filters", {});
    const feed = await app.phone().listen();
    await feed.next("pick");

    await amir.post("/api/pick/nominations", { gameId: brass.id });
    await dana.post("/api/pick/nominations", { gameId: azul.id });

    expect(nominatedNames((await feed.next("pick")).pick)).toEqual(["Brass"]);
    const shortlist = (await feed.next("pick")).pick;
    expect(nominatedNames(shortlist)).toEqual(["Brass", "Azul"]);
    expect(shortlist.nominations[0]).toMatchObject({ by: { name: "Amir" }, expansions: [] });
    await feed.close();
  });

  it("a nomination names the Expansions the filters need", async () => {
    const root = await addGame({ name: "Root", minPlayers: 2, maxPlayers: 4 }, [{ name: "Homeland", minPlayers: 2, maxPlayers: 6 }]);
    await dana.post("/api/pick");
    await dana.put("/api/pick/filters", { players: 6 });

    const pick = (await amir.post("/api/pick/nominations", { gameId: root.id })).body.pick;

    expect(pick.nominations[0].expansions.map((e: { name: string }) => e.name)).toEqual(["Homeland"]);
  });

  it("up to 6 candidates can be nominated", async () => {
    const games = await addGames("A", "B", "C", "D", "E", "F", "G");
    await dana.post("/api/pick");
    await dana.put("/api/pick/filters", {});
    for (const game of games.slice(0, 6)) await dana.post("/api/pick/nominations", { gameId: game.id });

    const seventh = await amir.post("/api/pick/nominations", { gameId: games[6].id });

    expect(seventh.status).toBe(409);
    expect(nominatedNames((await amir.get("/api/pick")).body.pick)).toEqual(["A", "B", "C", "D", "E", "F"]);
  });

  it("nominating a Game twice keeps one nomination", async () => {
    const [azul] = await addGames("Azul");
    await dana.post("/api/pick");
    await dana.put("/api/pick/filters", {});
    await dana.post("/api/pick/nominations", { gameId: azul.id });

    const again = await amir.post("/api/pick/nominations", { gameId: azul.id });

    expect(again.status).toBe(200);
    expect(again.body.pick.nominations).toEqual([expect.objectContaining({ by: { id: expect.any(Number), name: "Dana" } })]);
  });

  it("only a Game that fits the filters can be nominated", async () => {
    const [azul] = await addGames("Azul");
    await dana.post("/api/pick");
    await dana.put("/api/pick/filters", { players: 8 });

    expect((await amir.post("/api/pick/nominations", { gameId: azul.id })).status).toBe(409);
    expect((await amir.post("/api/pick/nominations", { gameId: 999 })).status).toBe(409);
  });

  it("a nomination can be withdrawn", async () => {
    const [azul, brass] = await addGames("Azul", "Brass");
    await dana.post("/api/pick");
    await dana.put("/api/pick/filters", {});
    await dana.post("/api/pick/nominations", { gameId: azul.id });
    await dana.post("/api/pick/nominations", { gameId: brass.id });

    const withdrawn = await amir.delete(`/api/pick/nominations/${azul.id}`);

    expect(nominatedNames(withdrawn.body.pick)).toEqual(["Brass"]);
  });

  it("changing the filters drops nominations that no longer fit", async () => {
    const [azul] = await addGames("Azul");
    const codenames = await addGame({ name: "Codenames", minPlayers: 4, maxPlayers: 8 });
    await dana.post("/api/pick");
    await dana.put("/api/pick/filters", { players: 4 });
    await amir.post("/api/pick/nominations", { gameId: azul.id });
    await amir.post("/api/pick/nominations", { gameId: codenames.id });

    const pick = (await dana.put("/api/pick/filters", { players: 8 })).body.pick;

    expect(nominatedNames(pick)).toEqual(["Codenames"]);
  });

  it("a nomination the filters dropped stays dropped when they are loosened again", async () => {
    const [azul] = await addGames("Azul");
    const codenames = await addGame({ name: "Codenames", minPlayers: 4, maxPlayers: 8 });
    await dana.post("/api/pick");
    await dana.put("/api/pick/filters", { players: 4 });
    await amir.post("/api/pick/nominations", { gameId: azul.id });
    await amir.post("/api/pick/nominations", { gameId: codenames.id });
    await dana.put("/api/pick/filters", { players: 8 });

    const pick = (await dana.put("/api/pick/filters", { players: 4 })).body.pick;

    expect(nominatedNames(pick)).toEqual(["Codenames"]);
  });

  it("a Game that doesn't fit can't be nominated while others do", async () => {
    const [azul] = await addGames("Azul");
    const codenames = await addGame({ name: "Codenames", minPlayers: 4, maxPlayers: 8 });
    await dana.post("/api/pick");
    await dana.put("/api/pick/filters", { players: 2 });

    expect((await amir.post("/api/pick/nominations", { gameId: codenames.id })).status).toBe(409);
    await amir.post("/api/pick/nominations", { gameId: azul.id });
    const pick = (await dana.put("/api/pick/filters", { players: 4 })).body.pick;
    expect(nominatedNames(pick)).toEqual(["Azul"]);
  });

  it("a removed Member's Pick and nominations carry on without their name", async () => {
    const [azul] = await addGames("Azul");
    await dana.post("/api/pick");
    await dana.put("/api/pick/filters", {});
    await dana.post("/api/pick/nominations", { gameId: azul.id });
    const danaId = (await dana.get("/api/me")).body.member.id;

    await amir.delete(`/api/members/${danaId}`);

    const pick = (await amir.get("/api/pick")).body.pick;
    expect(pick.starter).toBeNull();
    expect(pick.nominations.map((n: { by: unknown }) => n.by)).toEqual([null]);
  });

  it("nominations wait until the starter has set the filters", async () => {
    const [azul] = await addGames("Azul");
    await dana.post("/api/pick");

    expect((await amir.post("/api/pick/nominations", { gameId: azul.id })).status).toBe(409);
  });

  it("a phone that has not picked a name cannot nominate", async () => {
    const [azul] = await addGames("Azul");
    await dana.post("/api/pick");
    await dana.put("/api/pick/filters", {});

    expect((await app.phone().post("/api/pick/nominations", { gameId: azul.id })).status).toBe(401);
  });
});

async function nominated(...games: { id: number }[]) {
  await dana.post("/api/pick");
  await dana.put("/api/pick/filters", {});
  for (const game of games) await amir.post("/api/pick/nominations", { gameId: game.id });
}

const runningNames = (pick: { running: { candidates: { game: { name: string } }[] } }) =>
  pick.running.candidates.map((c) => c.game.name);

describe("spinning the Wheel", () => {
  it("the starter chooses the Wheel and taps Start; the server spins and every phone sees the same spin", async () => {
    const games = await addGames("Azul", "Brass", "Cascadia");
    await nominated(...games);
    const [onAmir, onThird] = [await amir.listen(), await app.phone().listen()];
    await Promise.all([onAmir.next("pick"), onThird.next("pick")]);
    app.setRandom(0.5);

    const started = await dana.post("/api/pick/start", { way: "wheel" });

    expect(started.status).toBe(200);
    const pick = started.body.pick;
    expect(pick).toMatchObject({ phase: "winner", way: "wheel", wheel: { landing: 0.5 } });
    expect(runningNames(pick)).toEqual(["Azul", "Brass", "Cascadia"]);
    expect(pick.winner.game.name).toBe("Brass");
    expect((await onAmir.next("pick")).pick).toEqual(pick);
    expect((await onThird.next("pick")).pick).toEqual(pick);
    await Promise.all([onAmir.close(), onThird.close()]);
  });

  it.each([
    [0, "Azul"],
    [0.33, "Azul"],
    [0.34, "Brass"],
    [0.66, "Brass"],
    [0.67, "Cascadia"],
    [0.99, "Cascadia"],
  ])("every candidate is equally likely: a spin landing at %s chooses %s", async (landing, winner) => {
    await nominated(...(await addGames("Azul", "Brass", "Cascadia")));
    app.setRandom(landing);

    const pick = (await dana.post("/api/pick/start", { way: "wheel" })).body.pick;

    expect(pick.winner.game.name).toBe(winner);
  });

  it("if nobody nominates, the app suggests up to 6 candidates that fit, and the Wheel spins over them", async () => {
    await addGames("A", "B", "C", "D", "E", "F", "G", "H");
    await nominated();
    app.setRandom(0.9, 0, 0, 0, 0, 0, 0.5);

    const pick = (await dana.post("/api/pick/start", { way: "wheel" })).body.pick;

    expect(pick.running.suggested).toBe(true);
    expect(runningNames(pick)).toEqual(["H", "A", "B", "C", "D", "E"]);
    expect(pick.winner.game.name).toBe("C");
  });

  it("nothing runs before Start; with nominations, the Wheel spins over them and none is suggested", async () => {
    const [azul, brass] = await addGames("Azul", "Brass", "Cascadia");
    await nominated(azul, brass);
    expect((await dana.get("/api/pick")).body.pick).toMatchObject({ way: null, running: null, wheel: null, winner: null, vote: null });

    const pick = (await dana.post("/api/pick/start", { way: "wheel" })).body.pick;

    expect(pick.running.suggested).toBe(false);
    expect(runningNames(pick)).toEqual(["Azul", "Brass"]);
  });

  it("with fewer than 6 Games that fit, the app suggests all of them", async () => {
    await addGames("Azul", "Brass");
    await nominated();

    const pick = (await dana.post("/api/pick/start", { way: "wheel" })).body.pick;

    expect(runningNames(pick).sort()).toEqual(["Azul", "Brass"]);
  });

  it("with nothing nominated and no Game that fits, there is nothing to spin", async () => {
    await addGame({ name: "Codenames", minPlayers: 4, maxPlayers: 8 });
    await nominated();

    const started = await dana.post("/api/pick/start", { way: "wheel" });

    expect(started.status).toBe(409);
    expect((await dana.get("/api/pick")).body.pick.phase).toBe("nominating");
  });

  it("only the starter taps Start", async () => {
    await nominated(...(await addGames("Azul")));

    expect((await amir.post("/api/pick/start", { way: "wheel" })).status).toBe(403);
  });

  it("Start needs a way to run the Pick", async () => {
    await nominated(...(await addGames("Azul")));

    expect((await dana.post("/api/pick/start", { way: "dice" })).status).toBe(400);
    expect((await dana.post("/api/pick/start", {})).status).toBe(400);
  });

  it("the choice is fixed at Start: filters, nominations and the way no longer change", async () => {
    const [azul, brass] = await addGames("Azul", "Brass");
    await nominated(azul);
    const pick = (await dana.post("/api/pick/start", { way: "wheel" })).body.pick;

    expect((await dana.post("/api/pick/start", { way: "wheel" })).status).toBe(409);
    expect((await dana.put("/api/pick/filters", { players: 3 })).status).toBe(409);
    expect((await amir.post("/api/pick/nominations", { gameId: brass.id })).status).toBe(409);
    expect((await amir.delete(`/api/pick/nominations/${azul.id}`)).status).toBe(409);
    expect((await amir.get("/api/pick")).body.pick).toEqual(pick);
  });
});

describe("the winner screen", () => {
  it("shows the winner, the Expansions it needs, and opens the Game's page", async () => {
    const root = await addGame({ name: "Root", minPlayers: 2, maxPlayers: 4 }, [{ name: "Homeland", minPlayers: 2, maxPlayers: 6 }]);
    await dana.post("/api/pick");
    await dana.put("/api/pick/filters", { players: 5 });
    await amir.post("/api/pick/nominations", { gameId: root.id });

    const winner = (await dana.post("/api/pick/start", { way: "wheel" })).body.pick.winner;

    expect(winner).toMatchObject({ game: { id: root.id, name: "Root" }, link: `/library/${root.id}` });
    expect(winner.expansions.map((e: { name: string }) => e.name)).toEqual(["Homeland"]);
    expect((await app.phone().get(winner.link.replace("/library", "/api/games"))).body.game.name).toBe("Root");
  });

  it("nothing is saved afterwards: once the group is done, the Pick is gone from every phone", async () => {
    await nominated(...(await addGames("Azul")));
    await dana.post("/api/pick/start", { way: "wheel" });
    const feed = await amir.listen();
    await feed.next("pick");

    const done = await amir.delete("/api/pick");

    expect(done.body).toEqual({ pick: null });
    expect(await feed.next("pick")).toEqual({ pick: null });
    expect((await dana.get("/api/pick")).body.pick).toBeNull();
    await feed.close();
  });

  it("the group can run another Pick later in the evening, starting afresh", async () => {
    const [azul] = await addGames("Azul");
    await nominated(azul);
    await dana.put("/api/pick/filters", { players: 3 });
    await dana.post("/api/pick/start", { way: "wheel" });

    const next = await amir.post("/api/pick");

    expect(next.status).toBe(201);
    expect(next.body.pick).toMatchObject({ phase: "filtering", starter: { name: "Amir" }, nominations: [], winner: null });
    expect(next.body.pick.filters.players).toBe(2);
  });
});
