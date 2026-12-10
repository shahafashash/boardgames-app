import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestApp, type Phone, type TestApp } from "./harness";

let app: TestApp;
let dana: Phone;
let amir: Phone;
let noa: Phone;
let azul: { id: number };
let brass: { id: number };
let cascadia: { id: number };
let dune: { id: number };

beforeEach(async () => {
  app = createTestApp({ now: "2026-12-10T20:00:00" });
  dana = await joinAs("Dana");
  amir = await joinAs("Amir");
  noa = await joinAs("Noa");
  [azul, brass, cascadia, dune] = await addGames("Azul", "Brass", "Cascadia", "Dune");
  await dana.post("/api/pick");
  await dana.put("/api/pick/filters", {});
  for (const game of [azul, brass, cascadia, dune]) await amir.post("/api/pick/nominations", { gameId: game.id });
});
afterEach(() => app.close());

async function joinAs(name: string) {
  const phone = app.phone();
  await phone.post("/api/me", { name });
  return phone;
}

async function addGames(...names: string[]) {
  const games = [];
  for (const name of names) games.push((await dana.post("/api/games", { name, minPlayers: 1, maxPlayers: 6 })).body.game);
  return games as { id: number; name: string }[];
}

const names = (refs: { name: string }[]) => refs.map((r) => r.name);
const ids = (...games: { id: number }[]) => games.map((g) => g.id);

describe("running a Vote", () => {
  it("the starter chooses the Vote and taps Start; every phone sees it open, with nobody voted yet", async () => {
    const feed = await amir.listen();
    await feed.next("pick");

    const started = await dana.post("/api/pick/start", { way: "vote" });

    expect(started.status).toBe(200);
    expect(started.body.pick).toMatchObject({ phase: "running", way: "vote", winner: null });
    expect(started.body.pick.vote).toMatchObject({ voted: [], timer: null, table: null, draw: null });
    expect(names(started.body.pick.vote.waitingFor)).toEqual(["Amir", "Dana", "Noa"]);
    expect((await feed.next("pick")).pick).toEqual(started.body.pick);
    await feed.close();
  });
});

describe("voting", () => {
  beforeEach(async () => {
    await dana.post("/api/pick/start", { way: "vote" });
  });

  it("a present Member ranks their top 3; every phone sees who has voted but not how", async () => {
    const feed = await noa.listen();
    await feed.next("pick");

    const voted = await amir.put("/api/pick/vote", { games: ids(brass, azul, dune) });

    expect(voted.status).toBe(200);
    const pick = (await feed.next("pick")).pick;
    expect(pick).toEqual(voted.body.pick);
    expect(names(pick.vote.voted)).toEqual(["Amir"]);
    expect(names(pick.vote.waitingFor)).toEqual(["Dana", "Noa"]);
    expect(pick.vote).toMatchObject({ table: null, rankings: null });
    expect(JSON.stringify(pick)).not.toMatch(/points/);
    expect(pick.phase).toBe("running");
    await feed.close();
  });

  it("a Member's own phone shows their ranking; nobody else's does", async () => {
    await amir.put("/api/pick/vote", { games: ids(brass, azul, dune) });

    expect(names((await amir.get("/api/pick/vote")).body.ranking)).toEqual(["Brass", "Azul", "Dune"]);
    expect((await noa.get("/api/pick/vote")).body.ranking).toBeNull();
    expect((await app.phone().get("/api/pick/vote")).status).toBe(401);
  });

  it("voting again before the Vote closes replaces the earlier ranking", async () => {
    await amir.put("/api/pick/vote", { games: ids(brass, azul, dune) });

    await amir.put("/api/pick/vote", { games: ids(dune, cascadia, azul) });

    expect(names((await amir.get("/api/pick/vote")).body.ranking)).toEqual(["Dune", "Cascadia", "Azul"]);
    expect(names((await dana.get("/api/pick")).body.pick.vote.voted)).toEqual(["Amir"]);
  });

  it.each([
    ["fewer than 3", () => ids(brass, azul)],
    ["more than 3", () => ids(brass, azul, dune, cascadia)],
    ["the same Game twice", () => ids(brass, brass, azul)],
    ["a Game that is not a candidate", () => [...ids(brass, azul), 9999]],
    ["no list", () => "Brass"],
  ])("a ranking of %s is rejected", async (_, games) => {
    const voted = await amir.put("/api/pick/vote", { games: games() });

    expect(voted.status).toBe(400);
    expect((await dana.get("/api/pick")).body.pick.vote.voted).toEqual([]);
  });

  it("a phone that has not picked a name cannot vote", async () => {
    expect((await app.phone().put("/api/pick/vote", { games: ids(brass, azul, dune) })).status).toBe(401);
  });
});

describe("voting outside a Vote", () => {
  it("there is nothing to vote on before Start, or when the Wheel runs the Pick", async () => {
    expect((await amir.put("/api/pick/vote", { games: ids(brass, azul, dune) })).status).toBe(409);
    await dana.post("/api/pick/start", { way: "wheel" });
    expect((await amir.put("/api/pick/vote", { games: ids(brass, azul, dune) })).status).toBe(409);
  });

  it("with no Pick open, a phone has no ranking to show", async () => {
    await dana.delete("/api/pick");

    const mine = await amir.get("/api/pick/vote");

    expect(mine.status).toBe(200);
    expect(mine.body.ranking).toBeNull();
  });

  it("with fewer than 3 candidates, a Member ranks them all", async () => {
    await dana.delete(`/api/pick/nominations/${cascadia.id}`);
    await dana.delete(`/api/pick/nominations/${dune.id}`);
    await dana.post("/api/pick/start", { way: "vote" });

    expect((await amir.put("/api/pick/vote", { games: ids(brass, azul, dune) })).status).toBe(400);
    expect((await amir.put("/api/pick/vote", { games: ids(brass, azul) })).status).toBe(200);
  });
});

const table = (pick: { vote: { table: { game: { name: string }; points: number }[] } }) =>
  pick.vote.table.map((row) => [row.game.name, row.points]);

describe("closing the Vote", () => {
  it("a Vote closes when every present Member has voted, and every phone sees the winner and the points table", async () => {
    await dana.post("/api/pick/start", { way: "vote" });
    const feed = await noa.listen();
    await feed.next("pick");
    await amir.put("/api/pick/vote", { games: ids(brass, azul, dune) });
    await dana.put("/api/pick/vote", { games: ids(azul, brass, cascadia) });
    await feed.next("pick");
    await feed.next("pick");

    const last = await noa.put("/api/pick/vote", { games: ids(brass, cascadia, azul) });

    const pick = (await feed.next("pick")).pick;
    expect(last.body.pick).toEqual(pick);
    expect(pick.phase).toBe("winner");
    expect(pick.winner).toMatchObject({ game: { name: "Brass" }, link: `/library/${brass.id}` });
    expect(table(pick)).toEqual([
      ["Brass", 8],
      ["Azul", 6],
      ["Cascadia", 3],
      ["Dune", 1],
    ]);
    expect(pick.vote.draw).toBeNull();
    expect(names(pick.vote.voted)).toEqual(["Amir", "Dana", "Noa"]);
    expect(pick.vote.rankings.map((r: { member: { name: string }; games: { name: string }[] }) => [r.member.name, names(r.games)])).toEqual([
      ["Amir", ["Brass", "Azul", "Dune"]],
      ["Dana", ["Azul", "Brass", "Cascadia"]],
      ["Noa", ["Brass", "Cascadia", "Azul"]],
    ]);
    await feed.close();
  });

  it("the starter closes the Vote; Members who didn't vote are left out of the count", async () => {
    await dana.post("/api/pick/start", { way: "vote" });
    await amir.put("/api/pick/vote", { games: ids(dune, azul, brass) });

    const closed = await dana.post("/api/pick/vote/close");

    expect(closed.status).toBe(200);
    expect(closed.body.pick.winner.game.name).toBe("Dune");
    expect(table(closed.body.pick)).toEqual([
      ["Dune", 3],
      ["Azul", 2],
      ["Brass", 1],
      ["Cascadia", 0],
    ]);
    expect(names(closed.body.pick.vote.voted)).toEqual(["Amir"]);
    expect(closed.body.pick.vote.waitingFor).toEqual([]);
  });

  it("only the starter closes the Vote", async () => {
    await dana.post("/api/pick/start", { way: "vote" });

    expect((await amir.post("/api/pick/vote/close")).status).toBe(403);
    expect((await dana.get("/api/pick")).body.pick.phase).toBe("running");
  });

  it("once closed, the Vote takes no more rankings", async () => {
    await dana.post("/api/pick/start", { way: "vote" });
    await amir.put("/api/pick/vote", { games: ids(dune, azul, brass) });
    const closed = (await dana.post("/api/pick/vote/close")).body.pick;

    expect((await noa.put("/api/pick/vote", { games: ids(brass, azul, cascadia) })).status).toBe(409);
    expect((await dana.post("/api/pick/vote/close")).status).toBe(409);
    expect((await dana.get("/api/pick")).body.pick).toEqual(closed);
  });

  it("a Vote closes when the starter's timer ends, on every phone", async () => {
    await dana.post("/api/pick/start", { way: "vote", timer: 90 });
    const feed = await noa.listen();
    expect((await feed.next("pick")).pick.vote.timer).toEqual({ endsAt: new Date("2026-12-10T20:01:30").toISOString() });
    await amir.put("/api/pick/vote", { games: ids(cascadia, azul, brass) });
    await feed.next("pick");

    app.setTime("2026-12-10T20:01:29");
    expect((await dana.get("/api/pick")).body.pick.phase).toBe("running");
    app.setTime("2026-12-10T20:01:30");

    const pick = (await feed.next("pick")).pick;
    expect(pick.phase).toBe("winner");
    expect(pick.winner.game.name).toBe("Cascadia");
    await feed.close();
  });

  it("the timer can be any length", async () => {
    await dana.post("/api/pick/start", { way: "vote", timer: 4 * 60 * 60 });
    app.setTime("2026-12-10T23:59:59");
    expect((await dana.get("/api/pick")).body.pick.phase).toBe("running");
    app.setTime("2026-12-11T00:00:00");
    expect((await dana.get("/api/pick")).body.pick.phase).toBe("winner");
  });

  it("the timer can last a whole day, no longer", async () => {
    expect((await dana.post("/api/pick/start", { way: "vote", timer: 24 * 60 * 60 + 1 })).status).toBe(400);

    const started = await dana.post("/api/pick/start", { way: "vote", timer: 24 * 60 * 60 });

    expect(started.body.pick.vote.timer).toEqual({ endsAt: new Date("2026-12-11T20:00:00").toISOString() });
  });

  it.each([[0], [-5], [1.5], ["soon"]])("a timer of %s is rejected", async (timer) => {
    expect((await dana.post("/api/pick/start", { way: "vote", timer })).status).toBe(400);
    expect((await dana.get("/api/pick")).body.pick.phase).toBe("nominating");
  });

  it("a timer that ended while the Host restarted the server has closed the Vote when phones reconnect", async () => {
    await dana.post("/api/pick/start", { way: "vote", timer: 60 });
    await amir.put("/api/pick/vote", { games: ids(azul, brass, cascadia) });

    app.restart();
    app.setTime("2026-12-10T20:05:00");

    const feed = await noa.listen();
    const pick = (await feed.next("pick")).pick;
    expect(pick.phase).toBe("winner");
    expect(pick.winner.game.name).toBe("Azul");
    await feed.close();
  });

  it("a tie is broken by a random draw every phone sees", async () => {
    await dana.post("/api/pick/start", { way: "vote" });
    await amir.put("/api/pick/vote", { games: ids(azul, brass, cascadia) });
    await dana.put("/api/pick/vote", { games: ids(brass, azul, cascadia) });
    const feed = await noa.listen();
    await feed.next("pick");
    app.setRandom(0.6);

    await dana.post("/api/pick/vote/close");

    const pick = (await feed.next("pick")).pick;
    expect(table(pick).slice(0, 2)).toEqual([
      ["Azul", 5],
      ["Brass", 5],
    ]);
    expect(pick.vote.draw).toEqual({
      between: [
        { id: azul.id, name: "Azul" },
        { id: brass.id, name: "Brass" },
      ],
      drawn: { id: brass.id, name: "Brass" },
    });
    expect(pick.winner.game.name).toBe("Brass");
    await feed.close();
  });

  it.each([
    [0, "Azul"],
    [0.49, "Azul"],
    [0.5, "Brass"],
  ])("each tied Game is equally likely: a draw of %s chooses %s", async (draw, winner) => {
    await dana.post("/api/pick/start", { way: "vote" });
    await amir.put("/api/pick/vote", { games: ids(azul, brass, cascadia) });
    await dana.put("/api/pick/vote", { games: ids(brass, azul, cascadia) });
    app.setRandom(draw);

    expect((await dana.post("/api/pick/vote/close")).body.pick.winner.game.name).toBe(winner);
  });

  it("a Vote closed with nobody voted is a draw between every candidate", async () => {
    await dana.post("/api/pick/start", { way: "vote" });
    app.setRandom(0.99);

    const pick = (await dana.post("/api/pick/vote/close")).body.pick;

    expect(names(pick.vote.draw.between)).toEqual(["Azul", "Brass", "Cascadia", "Dune"]);
    expect(pick.winner.game.name).toBe("Dune");
  });

  it("a present Member who has not voted keeps the Vote open", async () => {
    await joinAs("Tal");
    await dana.post("/api/pick/start", { way: "vote" });
    for (const phone of [dana, amir, noa]) await phone.put("/api/pick/vote", { games: ids(azul, brass, cascadia) });

    const pick = (await dana.get("/api/pick")).body.pick;

    expect(pick.phase).toBe("running");
    expect(names(pick.vote.waitingFor)).toEqual(["Tal"]);
  });

  it("a Vote closes as soon as every Member who picked their name tonight has voted", async () => {
    app.setTime("2026-12-17T20:00:00"); // next week: Noa has no phone with her tonight
    const members = (await dana.get("/api/members")).body.members as { id: number; name: string }[];
    for (const [phone, name] of [[dana, "Dana"], [amir, "Amir"]] as const) {
      await phone.post("/api/me", { memberId: members.find((m) => m.name === name)!.id });
    }
    await dana.post("/api/pick");
    await dana.put("/api/pick/filters", {});
    for (const game of [azul, brass, cascadia]) await amir.post("/api/pick/nominations", { gameId: game.id });
    const started = (await dana.post("/api/pick/start", { way: "vote" })).body.pick;
    expect(names(started.vote.waitingFor)).toEqual(["Amir", "Dana"]);
    await dana.put("/api/pick/vote", { games: ids(azul, brass, cascadia) });

    const pick = (await amir.put("/api/pick/vote", { games: ids(azul, brass, cascadia) })).body.pick;

    expect(pick.phase).toBe("winner");
  });

  it("after the winner screen, nothing of the Vote is kept", async () => {
    await dana.post("/api/pick/start", { way: "vote" });
    await amir.put("/api/pick/vote", { games: ids(azul, brass, cascadia) });
    await dana.post("/api/pick/vote/close");
    await amir.delete("/api/pick");

    await dana.post("/api/pick");

    const pick = (await amir.get("/api/pick")).body.pick;
    expect(pick).toMatchObject({ phase: "filtering", vote: null, winner: null });
    expect((await amir.get("/api/pick/vote")).body.ranking).toBeNull();
  });
});
