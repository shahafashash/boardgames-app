import { describe, expect, test } from "vitest";
import { app, freshDataDir, phone } from "./phone.ts";
import { listen } from "./live.ts";

type Phone = ReturnType<typeof phone>;

/** Maya, who starts, with Dan and Noa, and a Pick taken to its Vote on the named Games. */
async function voteOn(way: "ranked" | "unranked", names = ["Root", "Cascadia", "Spirit Island", "Azul"], options: Parameters<typeof app>[0] = {}) {
  const server = await app({ liveEveryMs: 20, spinMs: 20, ...options });
  const [maya, dan, noa] = [phone(server.url), phone(server.url), phone(server.url)];
  const join = async (who: Phone, name: string, pin: string) => (await who("POST", "/api/members", { name, pin })).body.member.id as number;
  const mayaId = await join(maya, "Maya", "4711");
  const danId = await join(dan, "Dan", "1234");
  const noaId = await join(noa, "Noa", "1111");
  await maya("POST", "/api/pick", { players: 4 });
  const id = 1;
  await maya("POST", "/api/pick/next", { id, from: "filters" });
  const games: number[] = [];
  for (const name of names) {
    const gameId = (await maya("POST", "/api/games", { name, minPlayers: 2, maxPlayers: 4 })).body.game.id;
    games.push(gameId);
    expect((await maya("POST", "/api/pick/nominate", { id, gameId })).status).toBe(200);
  }
  await maya("POST", "/api/pick/next", { id, from: "shortlist" });
  expect((await maya("POST", "/api/pick/way", { id, way })).status).toBe(200);
  const vote = (who: Phone, ...picks: number[]) => who("POST", "/api/pick/vote", { id, picks });
  const show = (who: Phone = maya) => who("POST", "/api/pick/results", { id });
  return { server, maya, dan, noa, mayaId, danId, noaId, id, games, vote, show };
}

const pickNow = async (who: Phone) => (await listen(who, "pick")).state("pick");

describe("a Vote", () => {
  test("choosing it opens the Vote on every phone, with nobody locked", async () => {
    const { dan } = await voteOn("ranked");
    expect((await pickNow(dan)).open).toMatchObject({ step: "vote", way: "ranked", vote: { locked: 0, mine: false }, results: null });
  });

  test("phones hear only how many have locked, and whether they have", async () => {
    const { maya, dan, noa, games, vote } = await voteOn("ranked");
    const [root, cascadia, spirit] = games as [number, number, number];
    const heard = [await listen(maya, "pick"), await listen(dan, "pick"), await listen(noa, "pick")];
    const reply = await vote(dan, spirit, root, cascadia);
    expect(reply).toMatchObject({ status: 200 });
    expect(reply.body).toEqual({});
    const [mine, his, theirs] = heard;
    await his!.state("pick", (state) => expect(state.open.vote).toEqual({ locked: 1, mine: true }));
    await theirs!.state("pick", (state) => expect(state.open.vote).toEqual({ locked: 1, mine: false }));
    await vote(maya, cascadia, root, spirit);
    await mine!.state("pick", (state) => expect(state.open.vote).toEqual({ locked: 2, mine: true }));
  });

  test("nothing of a ballot is in anything sent before the results are shown", async () => {
    const { maya, dan, noa, games, vote, show, id } = await voteOn("ranked");
    const [root, cascadia, spirit, azul] = games as [number, number, number, number];
    const without = await pickNow(noa);
    const his = await pickNow(dan);
    const replies = [await vote(dan, azul, spirit, cascadia)];
    replies.push(await vote(dan, root, cascadia, azul), await show(dan), await maya("POST", "/api/pick/spin", { id }));
    const after = await pickNow(noa);
    // The one difference a ballot makes is the count.
    expect(after).toEqual({ ...without, open: { ...without.open, vote: { locked: 1, mine: false } } });
    expect(await pickNow(dan)).toEqual({ ...his, open: { ...his.open, vote: { locked: 1, mine: true } } });
    expect(replies.map((one) => one.body)).toEqual([{}, { problem: "already-voted" }, { problem: "not-the-starter" }, { problem: "pick-moved" }]);
  });


  test("a locked vote can't change", async () => {
    const { maya, dan, games, vote, show } = await voteOn("unranked");
    const [root, cascadia] = games as [number, number];
    await vote(dan, root);
    expect(await vote(dan, cascadia)).toMatchObject({ status: 409, body: { problem: "already-voted" } });
    await show(maya);
    expect((await pickNow(dan)).last.results.ballots).toMatchObject([{ by: { name: "Dan" }, picks: [root] }]);
  });

  test("a ranked ballot is three different shortlisted Games", async () => {
    const { dan, games, vote } = await voteOn("ranked");
    const [a, b, c, d] = games as [number, number, number, number];
    for (const picks of [[], [a], [a, b], [a, b, c, d], [a, a, b], [a, b, 999]]) {
      expect(await vote(dan, ...picks)).toMatchObject({ status: 409, body: { problem: "not-a-ballot" } });
    }
    expect((await pickNow(dan)).open.vote).toEqual({ locked: 0, mine: false });
  });

  test("with fewer than three candidates all are ranked", async () => {
    const { dan, games, vote } = await voteOn("ranked", ["Root", "Cascadia"]);
    const [a, b] = games as [number, number];
    expect(await vote(dan, a)).toMatchObject({ status: 409 });
    expect(await vote(dan, b, a)).toMatchObject({ status: 200 });
  });

  test("an unranked ballot is one Game", async () => {
    const { dan, games, vote } = await voteOn("unranked");
    const [a, b] = games as [number, number];
    expect(await vote(dan, a, b)).toMatchObject({ status: 409, body: { problem: "not-a-ballot" } });
    expect(await vote(dan)).toMatchObject({ status: 409 });
    expect(await vote(dan, a, a)).toMatchObject({ status: 409, body: { problem: "not-a-ballot" } });
    expect(await vote(dan, a)).toMatchObject({ status: 200 });
  });

  test("ballots are only taken in a Vote, from signed-in phones, as a list of Games", async () => {
    const { server, maya, dan, id, games, vote } = await voteOn("unranked");
    expect(await vote(phone(server.url), games[0]!)).toMatchObject({ status: 401 });
    for (const picks of [undefined, "1", 1, ["1"], [1.5]]) {
      expect(await dan("POST", "/api/pick/vote", { id, picks })).toMatchObject({ status: 400 });
    }
    expect(await dan("POST", "/api/pick/vote", { id: id + 1, picks: [games[0]] })).toMatchObject({ status: 404 });
    expect(await maya("POST", "/api/pick/spin", { id })).toMatchObject({ status: 409, body: { problem: "pick-moved" } });
    await maya("POST", "/api/pick/close", { id });
    expect(await vote(dan, games[0]!)).toMatchObject({ status: 404 });
  });
});


describe("showing the results", () => {
  test("is the starter's, and needs a locked vote", async () => {
    const { maya, dan, games, vote, show } = await voteOn("unranked");
    expect(await show(maya)).toMatchObject({ status: 409, body: { problem: "no-votes" } });
    await vote(dan, games[0]!);
    expect(await show(dan)).toMatchObject({ status: 403, body: { problem: "not-the-starter" } });
    expect((await pickNow(dan)).open.step).toBe("vote");
    expect((await show(maya)).status).toBe(200);
    expect(await show(maya)).toMatchObject({ status: 404, body: { problem: "pick-gone" } });
  });

  test("ranked scores 3, 2 and 1, shows every ballot and puts the winner on the table", async () => {
    const { maya, dan, noa, mayaId, danId, games, vote, show } = await voteOn("ranked");
    const [root, cascadia, spirit, azul] = games as [number, number, number, number];
    await vote(dan, spirit, root, cascadia);
    await vote(maya, spirit, cascadia, root);
    await vote(noa, root, spirit, cascadia);
    const theirs = await listen(noa, "pick", "now-playing");
    await show(maya);
    const { last } = await theirs.state("pick", (state) => expect(state.open).toBeNull());
    expect(last).toMatchObject({ outcome: "won", way: "ranked", winner: { id: spirit, name: "Spirit Island" }, spin: null });
    expect(last.results).toMatchObject({
      rows: [
        { id: spirit, name: "Spirit Island", score: 8 },
        { id: root, name: "Root", score: 6 },
        { id: cascadia, name: "Cascadia", score: 4 },
        { id: azul, name: "Azul", score: 0 },
      ],
      ballots: [
        { by: { id: danId, name: "Dan" }, picks: [spirit, root, cascadia] },
        { by: { id: mayaId, name: "Maya" }, picks: [spirit, cascadia, root] },
        { by: { name: "Noa" }, picks: [root, spirit, cascadia] },
      ],
      tied: [],
    });
    await theirs.state("now-playing", (state) => expect(state.game.id).toBe(spirit));
  });

  test("unranked counts one each", async () => {
    const { maya, dan, noa, games, vote, show } = await voteOn("unranked", ["Root", "Cascadia"]);
    const [root, cascadia] = games as [number, number];
    await vote(maya, root);
    await vote(dan, cascadia);
    await vote(noa, cascadia);
    await show();
    const { last } = await pickNow(dan);
    expect(last.results.rows).toMatchObject([{ id: cascadia, score: 2 }, { id: root, score: 1 }]);
    expect(last.winner.id).toBe(cascadia);
  });
});


describe("a tie", () => {
  async function tied(way: "ranked" | "unranked", options: Parameters<typeof app>[0] = {}) {
    const all = await voteOn(way, ["Root", "Cascadia", "Spirit Island"], options);
    const [root, cascadia, spirit] = all.games as [number, number, number];
    if (way === "ranked") {
      await all.vote(all.maya, root, spirit, cascadia);
      await all.vote(all.dan, spirit, root, cascadia);
    } else {
      await all.vote(all.maya, root);
      await all.vote(all.dan, spirit);
    }
    expect((await all.show()).status).toBe(200);
    return { ...all, root, cascadia, spirit };
  }

  for (const way of ["ranked", "unranked"] as const) {
    test(`in the ${way} Vote is named on every phone, with nothing on the table yet`, async () => {
      const { noa, root, spirit } = await tied(way);
      const { open, last } = await pickNow(noa);
      expect(last).toBeNull();
      expect(open).toMatchObject({ step: "results", results: { tied: [root, spirit] }, spin: null });
      expect(open.results.ballots).toHaveLength(2);
      expect(await (await listen(noa, "now-playing")).state("now-playing")).toBeNull();
    });
  }

  test("is settled by the Wheel between the tied Games only, spun by the starter", async () => {
    const drawn: number[] = [];
    const { maya, noa, id, root, spirit, vote } = await tied("unranked", { draw: (n) => (drawn.push(n), 1) });
    expect(await vote(noa, root)).toMatchObject({ status: 409, body: { problem: "pick-moved" } });
    expect(await noa("POST", "/api/pick/spin", { id })).toMatchObject({ status: 403 });
    const theirs = await listen(noa, "pick", "now-playing");
    expect((await maya("POST", "/api/pick/spin", { id })).status).toBe(200);
    const spin = { wheel: [{ id: root, name: "Root" }, { id: spirit, name: "Spirit Island" }], land: 1 };
    const { last } = await theirs.state("pick", (state) => expect(state.open).toBeNull());
    expect(drawn).toEqual([2]);
    expect(last).toMatchObject({ way: "unranked", spin, winner: { id: spirit }, results: { tied: [root, spirit] } });
    await theirs.state("now-playing", (state) => expect(state.game.id).toBe(spirit));
  });

  test("has its results shown once", async () => {
    const { show } = await tied("unranked");
    expect(await show()).toMatchObject({ status: 409, body: { problem: "pick-moved" } });
  });

  test("shows the spin while it turns", async () => {
    const { maya, noa, id } = await tied("ranked", { spinMs: 60_000 });
    await maya("POST", "/api/pick/spin", { id });
    expect((await pickNow(noa)).open).toMatchObject({ step: "wheel", spin: { wheel: [{ name: "Root" }, { name: "Spirit Island" }] }, results: { tied: expect.any(Array) } });
  });

  test("can be closed without a result", async () => {
    const { maya, noa, id } = await tied("ranked");
    expect((await maya("POST", "/api/pick/close", { id })).status).toBe(200);
    expect((await pickNow(noa)).last).toMatchObject({ outcome: "closed" });
  });
});

test("a Vote survives the app restarting", async () => {
  const dataDir = await freshDataDir();
  const { server, games, vote, dan } = await voteOn("unranked", ["Root", "Cascadia"], { dataDir });
  await vote(dan, games[0]!);
  await server.close();
  const again = await app({ dataDir });
  const back = phone(again.url);
  await back("POST", "/api/members", { name: "Gil", pin: "2222" });
  expect((await pickNow(back)).open).toMatchObject({ step: "vote", vote: { locked: 1, mine: false } });
});
