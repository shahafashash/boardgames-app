// Playing a Tutorial together: phones talking to the app, with a Tutorial the fake model wrote.
import { describe, expect, onTestFinished, test, vi } from "vitest";
import type { PlayingNow, PlayState } from "../../src/shared/play.ts";
import { fakeOllama, type ChatBody } from "../fakes/ollama.ts";
import { MODELS } from "./chat.ts";
import { listen } from "./live.ts";
import { app, clock, fakeReranker, freshDataDir, phone } from "./phone.ts";
import {
  attach,
  fakeDocling,
  heading,
  item,
  read,
  rulebook,
} from "./rulebook.ts";

const book = [
  heading("1. Setup"),
  item("1.1 Burrows. Deal every mole three burrows and put the rest aside."),
  item("1.2 Acorns. Every mole takes two acorns from the middle pile."),
  heading("2. Player Turn"),
  item("2.1 Digging. Dig once a turn, under your own burrows only."),
  item("2.2 Paying. An acorn pays for one dig and no more than one."),
  item("2.3 Resting. A mole that does not dig takes an acorn."),
  heading("3. Enemy Turn"),
  item("3.1 Badgers. Each badger moves one space toward the nearest mole."),
  item("3.2 Biting. A badger beside a mole takes one acorn from it."),
  heading("4. Winning"),
  item("4.1 Last burrow. The game ends when one burrow is left standing."),
  item("4.2 A tie. Two last burrows that fall together share the win."),
  item("4.3 Empty board. With no burrows left standing, the badgers win."),
];

const kindOf = (body: ChatBody) =>
  body.format.properties.lessons
    ? "plan"
    : body.format.properties.check
      ? "lesson"
      : "round";
const numberOf = (prompt: string, words: string) =>
  Number(new RegExp(`^\\[(\\d+)\\] .*${words}`, "m").exec(prompt)![1]);
const lesson = (
  title: string,
  kind: string,
  prompt: string,
  ...words: string[]
) => ({
  title,
  teaches: `Do ${title}.`,
  kind,
  rules: words.map((word) => numberOf(prompt, word)),
});
const plan = (prompt: string) => ({
  goal: "Keep your burrow.",
  lessons: [
    lesson("The aim", "overview", prompt, "Last burrow"),
    lesson("Getting ready", "setup", prompt, "Burrows", "Acorns"),
    lesson("Your turn", "turn", prompt, "Digging", "Paying", "Resting"),
    lesson("The badgers", "turn", prompt, "Badgers", "Biting"),
    lesson("Winning", "end", prompt, "Winning"),
  ],
});
const written = () => ({
  steps: [
    { say: "Do the first thing.", cites: [1] },
    { say: "Do the second thing.", cites: [] },
  ],
  try_it: "Dig once.",
  check: {
    question: "How often?",
    choices: ["Twice", "Once a turn", "Never"],
    answer: "Once a turn",
    why: "The Rule says so.",
    cites: [],
  },
  not_covered: "",
});
const round = (prompt: string) => ({
  title: "A round",
  part_1: [{ label: "Dig", rule: numberOf(prompt, "Digging") }],
  part_2: [{ label: "A badger bites", rule: numberOf(prompt, "Biting") }],
  ends_when: "one burrow is left",
});

type Who = ReturnType<typeof phone>;

/** Maya, Dan and Noa signed in on their own phones, a Game and its Tutorial written. */
async function atTheTable(
  options: Parameters<typeof app>[0] = {},
  noChecks = false,
) {
  const ollama = await fakeOllama({
    write: async (body: ChatBody) => {
      const prompt = body.messages[0]!.content;
      const kind = kindOf(body);
      if (kind === "plan") return plan(prompt);
      if (kind === "round") return round(prompt);
      const lesson = written();
      // The lessons' prompts name their own Rules, so a step can cite one; the first lesson has no check.
      return noChecks
        ? { ...lesson, check: { ...lesson.check, answer: "B" } }
        : lesson;
    },
  });
  onTestFinished(() => void ollama.close());
  const server = await app({
    docling: fakeDocling,
    ollama: { url: ollama.url, models: MODELS },
    liveEveryMs: 20,
    ...options,
  });
  const maya = phone(server.url);
  const dan = phone(server.url);
  const noa = phone(server.url);
  await maya("POST", "/api/members", { name: "Maya", pin: "4711" });
  await dan("POST", "/api/members", { name: "Dan", pin: "4711" });
  await noa("POST", "/api/members", { name: "Noa", pin: "4711" });
  const game = (
    await maya("POST", "/api/games", {
      name: "Root",
      minPlayers: 2,
      maxPlayers: 4,
    })
  ).body.game.id as number;
  await attach(maya, game, rulebook(book));
  await read(maya, game);
  await vi.waitFor(
    async () =>
      expect(
        (await maya("GET", `/api/tutorial?game=${game}`)).body.tutorial?.state,
      ).toBe("ready"),
    8000,
  );
  const tutorial = (await maya("GET", `/api/tutorial?game=${game}`)).body
    .tutorial;
  return { server, maya, dan, noa, game, tutorial, ollama };
}

const state = async (who: Who, game: number): Promise<PlayState> =>
  (await listenOnce(who, `play:${game}`)) as PlayState;
async function listenOnce(who: Who, topic: string) {
  const heard = await listen(who, topic);
  const found = await heard.state(topic);
  heard.stop();
  return found;
}
const start = (who: Who, gameId: number) =>
  who("POST", "/api/tutorial/start", { gameId });
const openId = async (who: Who, game: number) =>
  (await state(who, game)).current!.id;

describe("starting a Tutorial at the table", () => {
  test("opens it on every signed-in phone, led by the Member who started it", async () => {
    const { maya, dan, game, tutorial } = await atTheTable();
    const heard = await listen(dan, "play", `play:${game}`);
    await heard.state("play", (now) => expect(now).toBeNull());

    expect((await start(maya, game)).status).toBe(201);

    const now = await heard.state<PlayingNow>("play", (now) =>
      expect(now).not.toBeNull(),
    );
    expect(now).toMatchObject({
      gameId: game,
      game: "Root",
      leader: { name: "Maya" },
      lesson: "Getting ready",
      number: 1,
      of: 3,
    });
    const { current } = await heard.state<PlayState>(`play:${game}`, (it) =>
      expect(it.current).not.toBeNull(),
    );
    const firstRound = tutorial.lessons.flatMap(
      (one: { kind: string }, i: number) =>
        one.kind === "setup" || one.kind === "turn" ? [i] : [],
    );
    expect(current).toMatchObject({
      leader: { name: "Maya" },
      endedAt: null,
      at: { lesson: firstRound[0], checking: false },
      round: firstRound,
      ticks: [],
    });
    expect(current!.table.map((one) => one.name)).toEqual([
      "Maya",
      "Dan",
      "Noa",
    ]);
  });

  test("lets only one round be open, and the leader begin it again", async () => {
    const { maya, dan, game } = await atTheTable();
    await start(maya, game);
    const first = await openId(maya, game);
    const refused = await start(dan, game);
    expect(refused).toMatchObject({
      status: 409,
      body: { problem: "tutorial-open" },
    });

    await dan("POST", "/api/tutorial/tick", {
      id: first,
      lesson: 1,
      step: 0,
      on: true,
    });
    expect((await start(maya, game)).status).toBe(201);
    const again = (await state(maya, game)).current!;
    expect(again.id).not.toBe(first);
    expect(again.ticks).toEqual([]);
    expect(again.at.lesson).toBe(1);
  });

  test("is refused while the Game has no Tutorial", async () => {
    const { maya, game } = await atTheTable();
    const other = (
      await maya("POST", "/api/games", {
        name: "Cascadia",
        minPlayers: 1,
        maxPlayers: 4,
      })
    ).body.game.id as number;
    expect(await start(maya, other)).toMatchObject({
      status: 409,
      body: { problem: "no-round" },
    });
    expect(
      (await maya("POST", "/api/tutorial/start", { gameId: "x" })).status,
    ).toBe(400);
    expect(game).toBeGreaterThan(0);
  });

  test("shows the Rules each step cites, and leaves a step with none bare", async () => {
    const { maya, game, tutorial } = await atTheTable();
    await start(maya, game);
    const { cites } = await state(maya, game);
    const cited = tutorial.lessons[1].steps[0].cites[0];
    expect(cites[cited]).toEqual({ id: cited, title: "1.1 Burrows", page: 2 });
    expect(tutorial.lessons[1].steps[1].cites).toEqual([]);
    // Only the Rules the Tutorial cites are sent.
    expect(Object.keys(cites).length).toBeLessThan(book.length);
  });
});

describe("the ticks of a lesson", () => {
  test("show who has ticked each step on every phone, and can be taken back", async () => {
    const { maya, dan, game } = await atTheTable();
    await start(maya, game);
    const id = await openId(dan, game);
    const heard = await listen(maya, `play:${game}`);

    expect(
      (
        await dan("POST", "/api/tutorial/tick", {
          id,
          lesson: 1,
          step: 0,
          on: true,
        })
      ).status,
    ).toBe(200);
    await maya("POST", "/api/tutorial/tick", {
      id,
      lesson: 1,
      step: 0,
      on: true,
    });
    await maya("POST", "/api/tutorial/tick", {
      id,
      lesson: 1,
      step: 0,
      on: true,
    });
    const both = await heard.state<PlayState>(`play:${game}`, (it) =>
      expect(it.current!.ticks).toHaveLength(1),
    );
    expect(both.current!.ticks[0]).toMatchObject({ lesson: 1, step: 0 });
    expect(both.current!.ticks[0]!.by).toHaveLength(2);

    await dan("POST", "/api/tutorial/tick", {
      id,
      lesson: 1,
      step: 0,
      on: false,
    });
    const one = await heard.state<PlayState>(`play:${game}`, (it) =>
      expect(it.current!.ticks[0]!.by).toHaveLength(1),
    );
    expect(one.current!.table.map((x) => x.name)).toContain("Dan");
  });

  test("refuse a step the table is not at, a step that is not there, and a round that is over", async () => {
    const { maya, dan, game } = await atTheTable();
    await start(maya, game);
    const id = await openId(dan, game);
    expect(
      await dan("POST", "/api/tutorial/tick", {
        id,
        lesson: 2,
        step: 0,
        on: true,
      }),
    ).toMatchObject({ status: 409, body: { problem: "tutorial-moved" } });
    expect(
      await dan("POST", "/api/tutorial/tick", {
        id,
        lesson: 1,
        step: 9,
        on: true,
      }),
    ).toMatchObject({ status: 400, body: { problem: "no-such-step" } });
    expect(
      (await dan("POST", "/api/tutorial/tick", { id, lesson: 1, step: 0 }))
        .status,
    ).toBe(400);
    await maya("POST", "/api/tutorial/end", { id });
    expect(
      await dan("POST", "/api/tutorial/tick", {
        id,
        lesson: 1,
        step: 0,
        on: true,
      }),
    ).toMatchObject({ status: 404, body: { problem: "tutorial-gone" } });
  });
});

describe("moving the table on", () => {
  test("is the leader's alone, and needs no ticks", async () => {
    const { maya, dan, game } = await atTheTable();
    await start(maya, game);
    const id = await openId(maya, game);
    const from = { id, lesson: 1, checking: false };

    expect(await dan("POST", "/api/tutorial/next", from)).toMatchObject({
      status: 403,
      body: { problem: "not-the-leader" },
    });
    expect((await dan("POST", "/api/tutorial/end", { id })).status).toBe(403);
    // Nobody has ticked anything.
    expect((await maya("POST", "/api/tutorial/next", from)).status).toBe(200);
    expect((await state(dan, game)).current!.at).toEqual({
      lesson: 1,
      checking: true,
    });
  });

  test("shows a lesson's check before the next lesson, with no score kept", async () => {
    const { maya, dan, game, tutorial } = await atTheTable();
    await start(maya, game);
    const id = await openId(maya, game);
    expect(tutorial.lessons[1].check).not.toBeNull();

    await maya("POST", "/api/tutorial/next", {
      id,
      lesson: 1,
      checking: false,
    });
    expect((await state(dan, game)).current!.at).toEqual({
      lesson: 1,
      checking: true,
    });
    await maya("POST", "/api/tutorial/next", { id, lesson: 1, checking: true });
    expect((await state(dan, game)).current!.at).toEqual({
      lesson: 2,
      checking: false,
    });
    // Only the question is on the lesson; nothing about an answer is sent or kept.
    expect(JSON.stringify(await state(dan, game))).not.toMatch(/picked|score/i);
  });

  test("goes straight on from a lesson whose check matched no choice", async () => {
    const { maya, game } = await atTheTable({}, true);
    await start(maya, game);
    const id = await openId(maya, game);
    await maya("POST", "/api/tutorial/next", {
      id,
      lesson: 1,
      checking: false,
    });
    expect((await state(maya, game)).current!.at).toEqual({
      lesson: 2,
      checking: false,
    });
  });

  test("ends the round after the last lesson, and the table can play it again", async () => {
    const { maya, dan, game, tutorial } = await atTheTable({}, true);
    await start(maya, game);
    const id = await openId(maya, game);
    const last = tutorial.lessons.length;
    for (const lesson of [1, 2, 3])
      expect(
        (
          await maya("POST", "/api/tutorial/next", {
            id,
            lesson,
            checking: false,
          })
        ).status,
      ).toBe(200);
    const done = (await state(dan, game)).current!;
    expect(done.endedAt).not.toBeNull();
    expect(done.leader.name).toBe("Maya");
    expect(await listenOnce(dan, "play")).toBeNull();
    expect(last).toBe(5);

    expect((await start(dan, game)).status).toBe(201);
    expect((await state(maya, game)).current).toMatchObject({
      leader: { name: "Dan" },
      endedAt: null,
      at: { lesson: 1 },
    });
  });

  test("turns away a move from where the table no longer is", async () => {
    const { maya, game } = await atTheTable({}, true);
    await start(maya, game);
    const id = await openId(maya, game);
    await maya("POST", "/api/tutorial/next", {
      id,
      lesson: 1,
      checking: false,
    });
    expect(
      await maya("POST", "/api/tutorial/next", {
        id,
        lesson: 1,
        checking: false,
      }),
    ).toMatchObject({ status: 409, body: { problem: "tutorial-moved" } });
    expect((await state(maya, game)).current!.at.lesson).toBe(2);
    expect(
      (
        await maya("POST", "/api/tutorial/next", {
          id,
          lesson: "1",
          checking: false,
        })
      ).status,
    ).toBe(400);
  });
});

describe("flagging a step", () => {
  test("is open to any Member and seen by the next group", async () => {
    const { maya, dan, game } = await atTheTable();
    await start(maya, game);
    const id = await openId(maya, game);
    expect(
      (
        await dan("POST", "/api/tutorial/flag", {
          gameId: game,
          lesson: 1,
          step: 1,
          on: true,
        })
      ).status,
    ).toBe(200);
    await dan("POST", "/api/tutorial/flag", {
      gameId: game,
      lesson: 1,
      step: 1,
      on: true,
    });

    expect((await state(maya, game)).flags).toEqual([
      { lesson: 1, step: 1, by: ["Dan"], mine: false },
    ]);
    expect((await state(dan, game)).flags).toEqual([
      { lesson: 1, step: 1, by: ["Dan"], mine: true },
    ]);

    await maya("POST", "/api/tutorial/end", { id });
    await start(dan, game);
    expect((await state(dan, game)).flags).toHaveLength(1);

    await dan("POST", "/api/tutorial/flag", {
      gameId: game,
      lesson: 1,
      step: 1,
      on: false,
    });
    expect((await state(maya, game)).flags).toEqual([]);
  });

  test("works on a lesson outside the first round, and refuses a step that is not there", async () => {
    const { maya, game } = await atTheTable();
    expect(
      (
        await maya("POST", "/api/tutorial/flag", {
          gameId: game,
          lesson: 4,
          step: 0,
          on: true,
        })
      ).status,
    ).toBe(200);
    expect(
      await maya("POST", "/api/tutorial/flag", {
        gameId: game,
        lesson: 4,
        step: 5,
        on: true,
      }),
    ).toMatchObject({ status: 400, body: { problem: "no-such-step" } });
    expect(
      await maya("POST", "/api/tutorial/flag", {
        gameId: game + 9,
        lesson: 0,
        step: 0,
        on: true,
      }),
    ).toMatchObject({ status: 400 });
    const { flags } = await state(maya, game);
    expect(flags.map((one) => [one.lesson, one.step])).toEqual([[4, 0]]);
  });
});

describe("a dropped connection and a restart", () => {
  test("give a phone the table's ticks and place as they are", async () => {
    const dataDir = await freshDataDir();
    const first = await atTheTable({ dataDir });
    const { maya, dan, game } = first;
    await start(maya, game);
    const id = await openId(maya, game);
    await dan("POST", "/api/tutorial/tick", {
      id,
      lesson: 1,
      step: 0,
      on: true,
    });
    await maya("POST", "/api/tutorial/next", {
      id,
      lesson: 1,
      checking: false,
    });
    await dan("POST", "/api/tutorial/flag", {
      gameId: game,
      lesson: 1,
      step: 1,
      on: true,
    });
    await first.server.close();

    const server = await app({
      dataDir,
      docling: fakeDocling,
      reranker: fakeReranker,
      liveEveryMs: 20,
      writeTutorials: false,
    });
    const again = Object.assign(phone(server.url), {
      cookie: () => dan.cookie(),
    });
    const after = (await listenOnce(again, `play:${game}`)) as PlayState;
    expect(after.current).toMatchObject({
      id,
      at: { lesson: 1, checking: true },
      ticks: [{ lesson: 1, step: 0 }],
    });
    expect(after.flags).toHaveLength(1);
    expect(after.flags[0]!.mine).toBe(true);
  });

  test("forgets a round left open past tonight", async () => {
    const time = clock("2026-12-15T09:00:00.000Z");
    const { server, maya, game } = await atTheTable({ now: time.now });
    await start(maya, game);
    expect(await listenOnce(maya, "play")).not.toBeNull();
    // Everyone's sign-in ends with the evening, so a Member who comes late is the one to look.
    time.advance({ hours: 5 });
    const sam = phone(server.url);
    await sam("POST", "/api/members", { name: "Sam", pin: "4711" });
    time.advance({ hours: 4 });
    expect(await listenOnce(sam, "play")).toBeNull();
    expect((await start(sam, game)).status).toBe(201);
  });
});

describe("a Tutorial that is replaced", () => {
  test("takes its round and flags with it", async () => {
    const { maya, game } = await atTheTable();
    await start(maya, game);
    await maya("POST", "/api/tutorial/flag", {
      gameId: game,
      lesson: 1,
      step: 0,
      on: true,
    });
    const documents = (await maya("GET", `/api/rulebooks?game=${game}`)).body
      .documents as { id: number }[];
    for (const document of documents)
      await maya("POST", "/api/rulebooks/remove", { id: document.id, game });
    expect(documents.length).toBeGreaterThan(0);
    await vi.waitFor(async () =>
      expect(await listenOnce(maya, "play")).toBeNull(),
    );
  });
});

describe("bodies the app does not understand", () => {
  test("are answered with 400 not-understood, and change nothing", async () => {
    const { maya, game } = await atTheTable();
    const bad = async (path: string, body: object) =>
      expect(await maya("POST", path, body)).toMatchObject({
        status: 400,
        body: { problem: "not-understood" },
      });
    await bad("/api/tutorial/start", {});
    await bad("/api/tutorial/start", { gameId: "1" });
    await bad("/api/tutorial/start", { gameId: 1.5 });
    await start(maya, game);
    const id = await openId(maya, game);
    await bad("/api/tutorial/tick", { lesson: 1, step: 0, on: true });
    await bad("/api/tutorial/tick", { id, step: 0, on: true });
    await bad("/api/tutorial/tick", { id, lesson: 1, on: true });
    await bad("/api/tutorial/tick", { id, lesson: 1, step: 0, on: "yes" });
    await bad("/api/tutorial/tick", { id: 1.5, lesson: 1, step: 0, on: true });
    await bad("/api/tutorial/next", { id, lesson: 1 });
    await bad("/api/tutorial/next", { id, checking: false });
    await bad("/api/tutorial/next", { lesson: 1, checking: false });
    await bad("/api/tutorial/end", {});
    await bad("/api/tutorial/flag", { lesson: 1, step: 0, on: true });
    await bad("/api/tutorial/flag", { gameId: game, step: 0, on: true });
    await bad("/api/tutorial/flag", { gameId: game, lesson: 1, on: true });
    await bad("/api/tutorial/flag", { gameId: game, lesson: 1, step: 0 });
    expect((await state(maya, game)).current).toMatchObject({
      endedAt: null,
      ticks: [],
    });
  });
});
