import { describe, expect, test } from "vitest";
import { app, clock, freshDataDir, phone } from "./phone.ts";
import { listen } from "./live.ts";

/** An app with Maya, who starts Picks, and Dan, and four Games in the Library. */
async function table(options: Parameters<typeof app>[0] = {}) {
  const server = await app({ liveEveryMs: 20, spinMs: 20, ...options });
  const maya = phone(server.url);
  const dan = phone(server.url);
  const mayaId = (await maya("POST", "/api/members", { name: "Maya", pin: "4711" })).body.member.id;
  const danId = (await dan("POST", "/api/members", { name: "Dan", pin: "1234" })).body.member.id;
  const add = async (name: string, details: object = {}) =>
    (await maya("POST", "/api/games", { name, minPlayers: 2, maxPlayers: 4, ...details })).body.game;
  const root = await add("Root", { weight: 3.8, time: { min: 60, max: 90 }, modes: ["competitive"], expansions: ["The Riverfolk Expansion"] });
  const cascadia = await add("Cascadia", { weight: 1.8, time: { min: 30, max: 45 }, modes: ["competitive", "solo"] });
  const spirit = await add("Spirit Island", { weight: 4, modes: ["coop"] });
  const codenames = await add("Codenames", { minPlayers: 4, maxPlayers: 8, weight: 1.3, modes: ["coop"] });
  return { server, maya, dan, mayaId, danId, add, games: { root, cascadia, spirit, codenames } };
}

type Phone = ReturnType<typeof phone>;

/** What a phone connecting now is told about the Pick. */
const pickNow = async (who: Phone) => (await listen(who, "pick")).state("pick");

const names = (list: { name?: string; game?: { name: string } }[]) => list.map((one) => one.name ?? one.game!.name);

describe("starting a Pick", () => {
  test("opens it on every phone, on the filters, with the Games that play that many", async () => {
    const { maya, dan, mayaId } = await table();
    const theirs = await listen(dan, "pick");
    expect(await theirs.state("pick")).toEqual({ open: null, last: null, games: 4 });

    expect((await maya("POST", "/api/pick", { players: 3 })).status).toBe(201);

    const { open } = await theirs.state("pick", (state) => expect(state.open).not.toBeNull());
    expect(open).toMatchObject({ starter: { id: mayaId, name: "Maya" }, players: 3, step: "filters", time: null, weight: null, modes: [], shortlist: [], spin: null });
    expect(names(open.fitting)).toEqual(["Cascadia", "Root", "Spirit Island"]);
    expect(open.leftOut).toEqual([{ name: "Codenames", why: ["players"] }]);
  });
});

/** A Pick Maya has started, moved on to `step`, with its id. */
async function pickAt(step: "filters" | "shortlist" | "way" | "wheel", options: Parameters<typeof app>[0] = {}, players = 4) {
  const all = await table(options);
  const { maya, games } = all;
  await maya("POST", "/api/pick", { players });
  const id: number = (await pickNow(maya)).open.id;
  const to = async (path: string, body: object = {}) => expect((await maya("POST", `/api/pick/${path}`, { id, ...body })).status).toBe(200);
  if (step !== "filters") await to("next", { from: "filters" });
  if (step === "way" || step === "wheel") {
    for (const game of [games.root, games.cascadia, games.spirit]) await to("nominate", { gameId: game.id });
    await to("next", { from: "shortlist" });
  }
  if (step === "wheel") await to("way", { way: "wheel" });
  return { ...all, id };
}

const none = { time: null, weight: null, modes: [] };

describe("there is one Pick at a time", () => {
  test("a second one can't be started, by anyone", async () => {
    const { maya, dan } = await table();
    await maya("POST", "/api/pick", { players: 4 });
    expect(await dan("POST", "/api/pick", { players: 2 })).toMatchObject({ status: 409, body: { problem: "pick-open" } });
    expect(await maya("POST", "/api/pick", { players: 2 })).toMatchObject({ status: 409 });
    expect((await pickNow(dan)).open).toMatchObject({ players: 4, starter: { name: "Maya" } });
  });

  test("it is still open on a phone that connects later, and after the app restarts", async () => {
    const dataDir = await freshDataDir();
    const { server, dan } = await pickAt("shortlist", { dataDir });
    await server.close();
    const again = await app({ dataDir });
    const back = phone(again.url);
    await back("POST", "/api/members", { name: "Noa", pin: "1111" });
    expect((await pickNow(back)).open).toMatchObject({ step: "shortlist", starter: { name: "Maya" } });
    expect(dan).toBeDefined();
  });

  test("how many are playing is a whole number from 1 to 99", async () => {
    const { maya } = await table();
    for (const players of [0, 100, 2.5, "4", null, undefined]) {
      expect(await maya("POST", "/api/pick", { players })).toMatchObject({ status: 400, body: { problem: "not-understood" } });
    }
    expect((await pickNow(maya)).open).toBeNull();
    expect((await maya("POST", "/api/pick", { players: 1 })).status).toBe(201);
    expect((await maya("POST", "/api/pick/close", { id: 1 })).status).toBe(200);
    expect((await maya("POST", "/api/pick", { players: 99 })).status).toBe(201);
  });

  test("one nobody finished is forgotten after eight hours, so another can start", async () => {
    const time = clock();
    const { maya, games } = await pickAt("way", { now: time.now });
    time.advance({ hours: 7, minutes: 59 });
    await maya("POST", "/api/members", { name: "Noa", pin: "1111" });
    expect((await pickNow(maya)).open).not.toBeNull();
    time.advance({ minutes: 1 });
    await maya("POST", "/api/members", { name: "Gil", pin: "2222" });
    expect(await pickNow(maya)).toMatchObject({ open: null, last: null });
    expect((await maya("POST", "/api/games/remove", { id: games.root.id })).status).toBe(200);
    expect((await maya("POST", "/api/pick", { players: 4 })).status).toBe(201);
    expect((await pickNow(maya)).open.id).toBe(2);
  });
});

describe("the filters", () => {
  test("Expansions count, and each Game left out says why", async () => {
    const { maya, dan, games } = await table();
    const [riverfolk] = games.root.expansions;
    await maya("POST", "/api/expansions/edit", { id: riverfolk.id, version: riverfolk.version, name: riverfolk.name, maxPlayers: 6 });
    await maya("POST", "/api/pick", { players: 5 });
    const { open } = await pickNow(dan);
    expect(open.fitting).toMatchObject([
      { game: { name: "Codenames" }, needs: [] },
      { game: { name: "Root" }, needs: [{ name: "The Riverfolk Expansion" }] },
    ]);
    expect(open.leftOut).toEqual([
      { name: "Cascadia", why: ["players"] },
      { name: "Spirit Island", why: ["players"] },
    ]);
  });

  test("the starter's time, weight and Modes show on every phone as they are chosen", async () => {
    const { maya, dan, id } = await pickAt("filters");
    const theirs = await listen(dan, "pick");
    const chosen = { time: 60, weight: "light", modes: ["solo", "competitive"] };
    expect((await maya("POST", "/api/pick/filters", { id, ...chosen })).status).toBe(200);
    const { open } = await theirs.state("pick", (state) => expect(state.open.time).toBe(60));
    expect(open).toMatchObject({ step: "filters", weight: "light", modes: ["competitive", "solo"] });
    expect(names(open.fitting)).toEqual(["Cascadia"]);
    expect(open.leftOut).toEqual([
      { name: "Codenames", why: ["modes"] },
      { name: "Root", why: ["time", "weight"] },
      { name: "Spirit Island", why: ["weight", "modes"] },
    ]);
  });

  test("a Game that fails only the filters taken together says so", async () => {
    const { maya, add, id } = await pickAt("filters");
    const game = await add("Gloomhaven", { modes: ["coop"], weight: 1.5, expansions: ["Jaws of the Lion"] });
    const [jaws] = game.expansions;
    // Only Jaws of the Lion makes it solo, and that makes it heavy.
    await maya("POST", "/api/expansions/edit", { id: jaws.id, version: jaws.version, name: jaws.name, modes: ["solo"], weight: 4.5 });
    await maya("POST", "/api/pick/filters", { id, time: null, weight: "light", modes: ["solo"] });
    const { open } = await pickNow(maya);
    expect(open.leftOut).toContainEqual({ name: "Gloomhaven", why: ["together"] });
  });

  test("only the starter sets them, only on that step, and only to real choices", async () => {
    const { maya, dan, id } = await pickAt("filters");
    expect(await dan("POST", "/api/pick/filters", { id, ...none })).toMatchObject({ status: 403, body: { problem: "not-the-starter" } });
    for (const wrong of [{ time: 45 }, { weight: "huge" }, { modes: "coop" }, { modes: ["team"] }, { time: undefined }, { weight: undefined }, { modes: undefined }]) {
      expect(await maya("POST", "/api/pick/filters", { id, ...none, ...wrong })).toMatchObject({ status: 400, body: { problem: "not-understood" } });
    }
    expect(await maya("POST", "/api/pick/filters", { id: id + 1, ...none })).toMatchObject({ status: 404, body: { problem: "pick-gone" } });
    expect(await maya("POST", "/api/pick/filters", { id: String(id), ...none })).toMatchObject({ status: 400 });
    await maya("POST", "/api/pick/next", { id, from: "filters" });
    expect(await maya("POST", "/api/pick/filters", { id, ...none })).toMatchObject({ status: 409, body: { problem: "pick-moved" } });
  });
});

describe("moving on", () => {
  test("is the starter's, one step for one tap", async () => {
    const { maya, dan, id } = await pickAt("filters");
    expect(await dan("POST", "/api/pick/next", { id, from: "filters" })).toMatchObject({ status: 403, body: { problem: "not-the-starter" } });
    expect((await maya("POST", "/api/pick/next", { id, from: "filters" })).status).toBe(200);
    expect(await maya("POST", "/api/pick/next", { id, from: "filters" })).toMatchObject({ status: 409, body: { problem: "pick-moved" } });
    expect((await pickNow(dan)).open.step).toBe("shortlist");
    for (const from of ["way", "wheel", undefined]) expect(await maya("POST", "/api/pick/next", { id, from })).toMatchObject({ status: 400 });
  });

  test("needs something on the shortlist", async () => {
    const { maya, id } = await pickAt("shortlist");
    expect(await maya("POST", "/api/pick/next", { id, from: "shortlist" })).toMatchObject({ status: 409, body: { problem: "nothing-shortlisted" } });
    expect((await pickNow(maya)).open.step).toBe("shortlist");
  });
});

describe("the shortlist", () => {
  test("any Member nominates, and every phone sees it with their name at once", async () => {
    const { maya, dan, danId, mayaId, games, id } = await pickAt("shortlist");
    const theirs = await listen(maya, "pick");
    expect((await dan("POST", "/api/pick/nominate", { id, gameId: games.root.id })).status).toBe(200);
    await theirs.state("pick", (state) => expect(state.open.shortlist).toMatchObject([{ game: { name: "Root" }, needs: [], unsure: [], by: { id: danId, name: "Dan" } }]));
    await maya("POST", "/api/pick/nominate", { id, gameId: games.cascadia.id });
    // Nominating what is already there changes nothing.
    expect((await maya("POST", "/api/pick/nominate", { id, gameId: games.root.id })).status).toBe(200);
    const { open } = await pickNow(dan);
    expect(open.shortlist.map((one: any) => [one.game.name, one.by.id])).toEqual([["Root", danId], ["Cascadia", mayaId]]);
  });

  test("holds six, only of the Games that fit", async () => {
    const { maya, add, games, id } = await pickAt("shortlist");
    expect(await maya("POST", "/api/pick/nominate", { id, gameId: 999 })).toMatchObject({ status: 409, body: { problem: "does-not-fit" } });
    const more = [];
    for (const name of ["Azul", "Brass", "Concordia", "Dune"]) more.push(await add(name));
    const tiny = await add("Onirim", { minPlayers: 1, maxPlayers: 2 });
    expect(await maya("POST", "/api/pick/nominate", { id, gameId: tiny.id })).toMatchObject({ status: 409, body: { problem: "does-not-fit" } });
    for (const game of [games.root, games.cascadia, ...more]) expect((await maya("POST", "/api/pick/nominate", { id, gameId: game.id })).status).toBe(200);
    expect(await maya("POST", "/api/pick/nominate", { id, gameId: games.spirit.id })).toMatchObject({ status: 409, body: { problem: "shortlist-full" } });
    expect((await pickNow(maya)).open.shortlist).toHaveLength(6);
  });

  test("a Member takes back only their own", async () => {
    const { maya, dan, games, id } = await pickAt("shortlist");
    await dan("POST", "/api/pick/nominate", { id, gameId: games.root.id });
    await maya("POST", "/api/pick/nominate", { id, gameId: games.cascadia.id });
    expect(await maya("POST", "/api/pick/withdraw", { id, gameId: games.root.id })).toMatchObject({ status: 403, body: { problem: "not-yours" } });
    expect((await dan("POST", "/api/pick/withdraw", { id, gameId: games.root.id })).status).toBe(200);
    // Taking back what isn't there is already done.
    expect((await dan("POST", "/api/pick/withdraw", { id, gameId: games.root.id })).status).toBe(200);
    expect(names((await pickNow(dan)).open.shortlist)).toEqual(["Cascadia"]);
  });

  test("nominations are made on the shortlist step only, and name a Game", async () => {
    const { maya, games, id } = await pickAt("way");
    for (const path of ["nominate", "withdraw"]) {
      expect(await maya("POST", `/api/pick/${path}`, { id, gameId: games.root.id })).toMatchObject({ status: 409, body: { problem: "pick-moved" } });
      expect(await maya("POST", `/api/pick/${path}`, { id, gameId: "1" })).toMatchObject({ status: 400 });
    }
    expect(await maya("POST", "/api/pick/suggest", { id })).toMatchObject({ status: 409 });
  });

  test("with no nominations the app suggests four of the Games that fit", async () => {
    const drawn: number[] = [];
    const draw = (candidates: number) => (drawn.push(candidates), candidates - 1);
    const { dan, add, id } = await pickAt("shortlist", { draw });
    for (const name of ["Azul", "Brass"]) await add(name);
    expect((await dan("POST", "/api/pick/suggest", { id })).status).toBe(200);
    const { open } = await pickNow(dan);
    expect(open.shortlist.map((one: any) => [one.game.name, one.by])).toEqual([["Spirit Island", null], ["Root", null], ["Codenames", null], ["Cascadia", null]]);
    // Drawn from those still left each time.
    expect(drawn).toEqual([6, 5, 4, 3]);
  });

  test("suggests only as many as fit, and nothing once somebody has nominated", async () => {
    const { maya, games, id } = await pickAt("shortlist", {}, 8);
    await maya("POST", "/api/pick/suggest", { id });
    expect(names((await pickNow(maya)).open.shortlist)).toEqual(["Codenames"]);
    await maya("POST", "/api/pick/withdraw", { id, gameId: games.codenames.id });
    await maya("POST", "/api/pick/nominate", { id, gameId: games.codenames.id });
    await maya("POST", "/api/pick/suggest", { id });
    expect((await pickNow(maya)).open.shortlist).toHaveLength(1);
  });

  test("a suggestion is the app's, so only the starter takes it out", async () => {
    const { maya, dan, games, id } = await pickAt("shortlist", {}, 8);
    await maya("POST", "/api/pick/suggest", { id });
    expect(await dan("POST", "/api/pick/withdraw", { id, gameId: games.codenames.id })).toMatchObject({ status: 403, body: { problem: "not-yours" } });
    expect((await maya("POST", "/api/pick/withdraw", { id, gameId: games.codenames.id })).status).toBe(200);
    expect((await pickNow(maya)).open.shortlist).toEqual([]);
  });

  test("a shortlisted Game can't be removed until the Pick ends", async () => {
    const { maya, games, id } = await pickAt("way");
    expect(await maya("POST", "/api/games/remove", { id: games.root.id })).toMatchObject({ status: 409, body: { problem: "game-in-pick" } });
    expect((await maya("POST", "/api/games/remove", { id: games.codenames.id })).status).toBe(200);
    await maya("POST", "/api/pick/close", { id });
    expect((await maya("POST", "/api/games/remove", { id: games.root.id })).status).toBe(200);
  });

  test("a Game edited so it no longer fits stays nominated", async () => {
    const { maya, games } = await pickAt("way");
    await maya("POST", "/api/games/edit", { id: games.root.id, version: games.root.version, name: "Root", minPlayers: 2, maxPlayers: 3 });
    const { open } = await pickNow(maya);
    expect(open.shortlist[0]).toMatchObject({ game: { name: "Root" }, needs: [], unsure: [] });
    expect(open.leftOut).toEqual([{ name: "Root", why: ["players"] }]);
  });
});

describe("the way", () => {
  test("is the starter's to choose, once", async () => {
    const { maya, dan, id } = await pickAt("way");
    expect(await dan("POST", "/api/pick/way", { id, way: "wheel" })).toMatchObject({ status: 403, body: { problem: "not-the-starter" } });
    for (const way of ["coin", undefined]) expect(await maya("POST", "/api/pick/way", { id, way })).toMatchObject({ status: 400 });
    expect((await pickNow(dan)).open).toMatchObject({ step: "way", way: null });
    expect((await maya("POST", "/api/pick/way", { id, way: "wheel" })).status).toBe(200);
    expect(await maya("POST", "/api/pick/way", { id, way: "wheel" })).toMatchObject({ status: 409, body: { problem: "pick-moved" } });
    expect((await pickNow(dan)).open).toMatchObject({ step: "wheel", way: "wheel" });
  });
});

describe("the Wheel", () => {
  test("the laptop draws the winner, and every phone is told the same spin", async () => {
    const drawn: number[] = [];
    const { maya, dan, id, games } = await pickAt("wheel", { draw: (n) => (drawn.push(n), 1), spinMs: 60_000 });
    const mine = await listen(maya, "pick");
    const theirs = await listen(dan, "pick");
    expect(await dan("POST", "/api/pick/spin", { id })).toMatchObject({ status: 403, body: { problem: "not-the-starter" } });
    expect((await maya("POST", "/api/pick/spin", { id })).status).toBe(200);

    const spin = {
      wheel: [games.root, games.cascadia, games.spirit].map((game) => ({ id: game.id, name: game.name })),
      land: 1,
    };
    for (const phone of [mine, theirs]) await phone.state("pick", (state) => expect(state.open.spin).toEqual(spin));
    expect(drawn).toEqual([3]);
    // Not on the table while the Wheel turns, and there is no second spin.
    expect(await (await listen(dan, "now-playing")).state("now-playing")).toBeNull();
    expect(await maya("POST", "/api/pick/spin", { id })).toMatchObject({ status: 409, body: { problem: "pick-moved" } });
    expect(await maya("POST", "/api/pick/close", { id })).toMatchObject({ status: 409, body: { problem: "pick-moved" } });
  });

  test("can't be spun before the way is chosen", async () => {
    const { maya, id } = await pickAt("way");
    expect(await maya("POST", "/api/pick/spin", { id })).toMatchObject({ status: 409, body: { problem: "pick-moved" } });
  });

  test("every candidate comes up when the draw is left to the laptop", async () => {
    const { maya, games } = await table({ liveEveryMs: 20 });
    const landed = new Set<number>();
    const theirs = await listen(maya, "pick");
    for (let id = 1; id <= 40 && landed.size < 2; id++) {
      await maya("POST", "/api/pick", { players: 4 });
      await maya("POST", "/api/pick/next", { id, from: "filters" });
      for (const game of [games.root, games.cascadia]) await maya("POST", "/api/pick/nominate", { id, gameId: game.id });
      await maya("POST", "/api/pick/next", { id, from: "shortlist" });
      await maya("POST", "/api/pick/way", { id, way: "wheel" });
      await maya("POST", "/api/pick/spin", { id });
      const { last } = await theirs.state("pick", (state) => expect(state.last?.id).toBe(id));
      landed.add(last.spin.land);
    }
    expect([...landed].sort()).toEqual([0, 1]);
  });

  test("its winner goes on the table, with what it replaced, and the Pick is closed", async () => {
    const time = clock();
    const { maya, dan, id, games } = await pickAt("wheel", { now: time.now, draw: () => 0 });
    await maya("POST", "/api/now-playing", { gameId: games.cascadia.id });
    const theirs = await listen(dan, "pick", "now-playing");
    time.advance({ minutes: 2 });
    await maya("POST", "/api/pick/spin", { id });

    const { last, open } = await theirs.state("pick", (state) => expect(state.open).toBeNull());
    expect(open).toBeNull();
    expect(last).toEqual({
      id,
      outcome: "won",
      way: "wheel",
      results: null,
      startedBy: "Maya",
      startedAt: "2026-12-15T19:48:00.000Z",
      endedAt: "2026-12-15T19:50:00.000Z",
      spin: { wheel: expect.any(Array), land: 0 },
      winner: { id: games.root.id, name: "Root" },
      played: { name: "Root", minPlayers: 2, maxPlayers: 4, bestWith: null, time: { min: 60, max: 90 }, weight: 3.8, modes: ["competitive"] },
      needs: [],
      replaced: "Cascadia",
    });
    await theirs.state("now-playing", (state) => expect(state).toMatchObject({ game: { id: games.root.id }, inPlay: [] }));
  });

  test("a winner that needs an Expansion goes on the table with it", async () => {
    const { maya, games } = await table({ draw: () => 0 });
    const [riverfolk] = games.root.expansions;
    await maya("POST", "/api/expansions/edit", { id: riverfolk.id, version: riverfolk.version, name: riverfolk.name, maxPlayers: 6 });
    const theirs = await listen(maya, "pick", "now-playing");
    await maya("POST", "/api/pick", { players: 6 });
    await maya("POST", "/api/pick/next", { id: 1, from: "filters" });
    await maya("POST", "/api/pick/nominate", { id: 1, gameId: games.root.id });
    await maya("POST", "/api/pick/next", { id: 1, from: "shortlist" });
    await maya("POST", "/api/pick/way", { id: 1, way: "wheel" });
    await maya("POST", "/api/pick/spin", { id: 1 });
    const { last } = await theirs.state("pick", (state) => expect(state.last).not.toBeNull());
    expect(last).toMatchObject({ needs: ["The Riverfolk Expansion"], played: { maxPlayers: 6 }, replaced: null });
    await theirs.state("now-playing", (state) => expect(state.inPlay).toEqual([riverfolk.id]));
  });

  test("the winner already on the table replaced nothing", async () => {
    const { maya, id, games } = await pickAt("wheel", { draw: () => 0 });
    await maya("POST", "/api/now-playing", { gameId: games.root.id });
    const theirs = await listen(maya, "pick");
    await maya("POST", "/api/pick/spin", { id });
    await theirs.state("pick", (state) => expect(state.last).toMatchObject({ winner: { name: "Root" }, replaced: null }));
  });

  test("a spin the app stopped in the middle of still has its winner", async () => {
    const dataDir = await freshDataDir();
    const { server, maya, id } = await pickAt("wheel", { dataDir, draw: () => 2, spinMs: 60_000 });
    await maya("POST", "/api/pick/spin", { id });
    await server.close();
    const again = await app({ dataDir });
    const back = phone(again.url);
    await back("POST", "/api/members", { name: "Noa", pin: "1111" });
    expect(await pickNow(back)).toMatchObject({ open: null, last: { outcome: "won", winner: { name: "Spirit Island" } } });
    expect(await (await listen(back, "now-playing")).state("now-playing")).toMatchObject({ game: { name: "Spirit Island" } });
  });
});

describe("closing without a result", () => {
  test("is the starter's, and everyone is told", async () => {
    const { maya, dan, id } = await pickAt("way");
    const theirs = await listen(dan, "pick");
    expect(await dan("POST", "/api/pick/close", { id })).toMatchObject({ status: 403, body: { problem: "not-the-starter" } });
    expect((await maya("POST", "/api/pick/close", { id })).status).toBe(200);
    const { last } = await theirs.state("pick", (state) => expect(state.open).toBeNull());
    expect(last).toEqual({ id, outcome: "closed", startedBy: "Maya", startedAt: expect.any(String), endedAt: expect.any(String) });
    expect(await maya("POST", "/api/pick/close", { id })).toMatchObject({ status: 404, body: { problem: "pick-gone" } });
    expect(await (await listen(dan, "now-playing")).state("now-playing")).toBeNull();
  });

  test("tonight's last Pick is shown for eight hours, and only the last", async () => {
    const time = clock();
    const { maya, id } = await pickAt("way", { now: time.now });
    await maya("POST", "/api/pick/close", { id });
    await maya("POST", "/api/pick", { players: 2 });
    expect((await pickNow(maya)).last).toMatchObject({ id });
    await maya("POST", "/api/pick/close", { id: id + 1 });
    expect((await pickNow(maya)).last).toMatchObject({ id: id + 1 });
    time.advance({ hours: 8 });
    await maya("POST", "/api/members", { name: "Noa", pin: "1111" });
    expect((await pickNow(maya)).last).toBeNull();
  });
});

test("the Pick is for signed-in phones", async () => {
  const { server } = await table();
  expect(await phone(server.url)("POST", "/api/pick", { players: 4 })).toMatchObject({ status: 401 });
});
