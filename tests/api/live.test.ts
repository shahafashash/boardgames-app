import { describe, expect, test, vi } from "vitest";
import { app, clock, phone } from "./phone.ts";
import { listen } from "./live.ts";

/** An app and two signed-in phones, with Root and Cascadia in the Library. */
async function twoPhones(options: Parameters<typeof app>[0] = {}) {
  const server = await app({ liveEveryMs: 20, ...options });
  const maya = phone(server.url);
  const dan = phone(server.url);
  await maya("POST", "/api/members", { name: "Maya", pin: "4711" });
  await dan("POST", "/api/members", { name: "Dan", pin: "1234" });
  const add = async (name: string, expansions: string[] = []) =>
    (await maya("POST", "/api/games", { name, minPlayers: 2, maxPlayers: 4, expansions })).body.game;
  const root = await add("Root", ["The Riverfolk Expansion", "The Underworld Expansion"]);
  const cascadia = await add("Cascadia");
  return { server, maya, dan, root, cascadia };
}

describe("a Game put on the table", () => {
  test("shows at once on every phone, with the Expansions in play", async () => {
    const { maya, dan, root } = await twoPhones();
    const theirs = await listen(dan, "now-playing");
    expect(theirs.response.status).toBe(200);
    expect(await theirs.state("now-playing")).toBeNull();

    const [riverfolk] = root.expansions;
    const answer = await maya("POST", "/api/now-playing", { gameId: root.id, expansions: [riverfolk.id] });
    expect(answer.status).toBe(200);

    const now = await theirs.state("now-playing", (state) => expect(state).not.toBeNull());
    expect(now).toMatchObject({ game: { id: root.id, name: "Root" }, inPlay: [riverfolk.id], hasRulebook: false, since: expect.any(String) });
  });
});

/** What a phone connecting now is told is on the table. */
const onTable = async (who: ReturnType<typeof phone>) => (await listen(who, "now-playing")).state("now-playing");

describe("changing the table", () => {
  test("a phone that connects again is told the current state, not the changes it missed", async () => {
    const { maya, dan, root, cascadia } = await twoPhones();
    const before = await listen(dan, "now-playing");
    await before.state("now-playing");
    before.stop();
    await maya("POST", "/api/now-playing", { gameId: root.id });
    await maya("POST", "/api/now-playing", { gameId: cascadia.id });

    const after = await listen(dan, "now-playing");
    await after.state("now-playing");
    expect(after.states("now-playing")).toMatchObject([{ game: { name: "Cascadia" }, inPlay: [] }]);
  });

  test("the Expansions in play change without the Game being put on again", async () => {
    const time = clock();
    const { maya, root } = await twoPhones({ now: time.now });
    const [riverfolk, underworld] = root.expansions;
    await maya("POST", "/api/now-playing", { gameId: root.id, expansions: [riverfolk.id] });
    time.advance({ minutes: 30 });

    const changed = await maya("POST", "/api/now-playing/expansions", { gameId: root.id, expansions: [underworld.id, riverfolk.id, 999] });
    expect(changed.status).toBe(200);
    expect(await onTable(maya)).toMatchObject({ inPlay: [riverfolk.id, underworld.id], since: "2026-12-15T19:48:00.000Z" });

    // Putting the same Game on again keeps the time too; another Game starts its own.
    await maya("POST", "/api/now-playing", { gameId: root.id });
    expect(await onTable(maya)).toMatchObject({ inPlay: [], since: "2026-12-15T19:48:00.000Z" });
  });

  test("another Game has been on the table since it was put there", async () => {
    const time = clock();
    const { maya, root, cascadia } = await twoPhones({ now: time.now });
    await maya("POST", "/api/now-playing", { gameId: root.id });
    time.advance({ minutes: 30 });
    await maya("POST", "/api/now-playing", { gameId: cascadia.id });
    expect(await onTable(maya)).toMatchObject({ game: { id: cascadia.id }, since: "2026-12-15T20:18:00.000Z" });
  });

  test("Expansions of a Game that is no longer on the table are not changed", async () => {
    const { maya, root, cascadia } = await twoPhones();
    const nothingYet = await maya("POST", "/api/now-playing/expansions", { gameId: root.id, expansions: [] });
    expect(nothingYet).toMatchObject({ status: 409, body: { problem: "not-on-the-table" } });
    await maya("POST", "/api/now-playing", { gameId: cascadia.id });
    const moved = await maya("POST", "/api/now-playing/expansions", { gameId: root.id, expansions: [] });
    expect(moved).toMatchObject({ status: 409, body: { problem: "not-on-the-table" } });
    expect(await onTable(maya)).toMatchObject({ game: { id: cascadia.id } });
  });

  test("a removed Game can't be put on the table, and nonsense is turned away", async () => {
    const { maya, root } = await twoPhones();
    expect(await maya("POST", "/api/now-playing", { gameId: 999 })).toMatchObject({ status: 404, body: { problem: "game-gone" } });
    for (const body of [{}, { gameId: "1" }, { gameId: root.id, expansions: "all" }, { gameId: root.id, expansions: [1.5] }, { gameId: root.id, expansions: [1, "2"] }]) {
      expect(await maya("POST", "/api/now-playing", body)).toMatchObject({ status: 400, body: { problem: "not-understood" } });
    }
    expect(await onTable(maya)).toBeNull();
  });

  test("removing the Game on the table clears it for everyone", async () => {
    const { maya, dan, root } = await twoPhones();
    await maya("POST", "/api/now-playing", { gameId: root.id });
    const theirs = await listen(dan, "now-playing");
    await theirs.state("now-playing", (state) => expect(state).not.toBeNull());
    await maya("POST", "/api/games/remove", { id: root.id });
    await theirs.state("now-playing", (state) => expect(state).toBeNull());
  });

  test("what changes about the Game on the table reaches every phone", async () => {
    const { maya, dan, root } = await twoPhones();
    const [riverfolk] = root.expansions;
    await maya("POST", "/api/now-playing", { gameId: root.id, expansions: [riverfolk.id] });
    const theirs = await listen(dan, "now-playing");

    await maya("POST", "/api/games/edit", { id: root.id, version: root.version, name: "Root, second edition", minPlayers: 2, maxPlayers: 4 });
    await theirs.state("now-playing", (state) => expect(state.game.name).toBe("Root, second edition"));

    await maya("POST", "/api/expansions/remove", { id: riverfolk.id });
    await theirs.state("now-playing", (state) => expect(state.inPlay).toEqual([]));
  });
});

describe("the live connection", () => {
  test("is for signed-in phones only", async () => {
    const { server } = await twoPhones();
    const stranger = await listen(phone(server.url), "now-playing");
    expect(stranger.response.status).toBe(401);
    expect(stranger.response.headers.get("content-type")).toBe("application/json");
    expect(await stranger.response.json()).toEqual({ problem: "signed-out" });
  });

  test("is a stream of events that nothing may keep a copy of", async () => {
    const { maya } = await twoPhones();
    const { response } = await listen(maya, "now-playing");
    expect(response.headers.get("content-type")).toBe("text/event-stream");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  test("ends when its phone signs out", async () => {
    const { dan } = await twoPhones({ liveEveryMs: 60_000 });
    const theirs = await listen(dan, "now-playing");
    await theirs.state("now-playing");
    await dan("POST", "/api/sign-outs", {});
    await vi.waitFor(() => expect(theirs.ended()).toBe(true));
  });

  test("ends when the sign-in does", async () => {
    const time = clock();
    const { dan } = await twoPhones({ now: time.now });
    const theirs = await listen(dan, "now-playing");
    await theirs.state("now-playing");
    time.advance({ hours: 8 });
    await vi.waitFor(() => expect(theirs.ended()).toBe(true));
  });

  test("says it is still there, and doesn't repeat what hasn't changed", async () => {
    const { maya } = await twoPhones();
    const mine = await listen(maya, "now-playing");
    await vi.waitFor(() => expect(mine.sent.filter((one) => one.event === "ping").length).toBeGreaterThan(2));
    expect(mine.states("now-playing")).toEqual([null]);
  });

  test("carries every topic a page asks for, and nothing for one it doesn't know", async () => {
    const { maya, root } = await twoPhones();
    const mine = await listen(maya, "now-playing", `documents:${root.id}`, "weather", "constructor");
    expect(await mine.state(`documents:${root.id}`)).toEqual([]);
    expect(await mine.state("now-playing")).toBeNull();
    expect(mine.states("weather")).toEqual([]);
    expect(mine.states("constructor")).toEqual([]);
  });

  test("lets the app stop with phones still connected", async () => {
    const { server, maya } = await twoPhones();
    const mine = await listen(maya, "now-playing");
    await mine.state("now-playing");
    await server.close();
    await vi.waitFor(() => expect(mine.ended()).toBe(true));
  });
});
