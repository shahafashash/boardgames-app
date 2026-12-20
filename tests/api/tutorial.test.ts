// Writing a Tutorial, from a made-up Game's Rulebook with a fake model.
import { describe, expect, test, vi } from "vitest";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Tutorial } from "../../src/shared/tutorials.ts";
import type { ChatBody } from "../fakes/ollama.ts";
import { fakeOllama } from "../fakes/ollama.ts";
import { ask, answered, MODELS } from "./chat.ts";
import { listen } from "./live.ts";
import { app, fakeReranker, freshDataDir, phone } from "./phone.ts";
import { attach, fakeDocling, heading, item, read, readingTable, rulebook } from "./rulebook.ts";
import { onTestFinished } from "vitest";

/** Every clause numbered, so no outline needs a look. In book order: the fake plan cites by these places. */
const book = [
  heading("1. Setup"),
  item("1.1 Burrows. Deal every mole three burrows and put the rest aside."),
  item("1.2 Acorns. Every mole takes two acorns from the middle pile."),
  heading("2. Combat Setup"),
  item("2.1 Lines. Each side lines its moles up across the tunnel."),
  heading("3. Player Turn"),
  item("3.1 Digging. Dig once a turn, under your own burrows only."),
  item("3.2 Paying. An acorn pays for one dig and no more than one."),
  heading("4. Enemy Turn"),
  item("4.1 Badgers. Each badger moves one space toward the nearest mole."),
  item("4.2 Biting. A badger beside a mole takes one acorn from it."),
  heading("5. Rewards"),
  item("5.1 Spoils. Whoever drove the badger off takes its acorns."),
  heading("6. Winning"),
  item("6.1 Last burrow. The game ends when one burrow is left standing."),
  item("6.2 A tie. Two last burrows that fall together share the win between them."),
];

type Asked = { kind: "plan" | "lesson" | "round"; prompt: string };
const kindOf = (body: ChatBody): Asked["kind"] => (body.format.properties.lessons ? "plan" : body.format.properties.check ? "lesson" : "round");
/** The number the prompt gives the Rule whose heading has these words. */
const numberOf = (prompt: string, words: string) => Number(new RegExp(`^\\[(\\d+)\\] .*${words}`, "m").exec(prompt)![1]);

const lesson = (title: string, kind: string, prompt: string, ...words: string[]) => ({ title, teaches: `Do ${title}.`, kind, rules: words.map((word) => numberOf(prompt, word)) });

/** A plan that misses the fight setup, the rewards and half of the Setup. */
const plan = (prompt: string) => ({
  goal: "Keep your burrow.",
  lessons: [
    lesson("The aim", "overview", prompt, "Last burrow"),
    lesson("Getting ready", "setup", prompt, "Burrows"),
    lesson("Your turn", "turn", prompt, "Digging", "Paying"),
    lesson("The badgers", "turn", prompt, "Badgers", "Biting", "Acorns"),
    lesson("Winning", "end", prompt, "Winning"),
  ],
});
const written = {
  steps: [{ say: "Do the first thing [1].", cites: [1, 99] }, { say: "Do the second thing.", cites: [99] }],
  try_it: "Dig once.",
  check: { question: "How often?", choices: ["Twice", "Once a turn", "Never"], answer: "once a turn.", why: "The Rule says so.", cites: [1, 40] },
  not_covered: "",
};
const round = (prompt: string) => ({
  title: "A round",
  steps: [
    { label: "A badger bites", rule: numberOf(prompt, "Biting") },
    { label: "Dig", rule: numberOf(prompt, "Digging") },
    { label: "Nothing cited", rule: 77 },
    { label: "Pay an acorn", rule: numberOf(prompt, "Paying") },
  ],
  ends_when: "one burrow is left",
});

type Writes = (asked: Asked) => object | string | Promise<object | string> | undefined;

const writer = (changed: Writes = () => undefined) => async (body: ChatBody) => {
  const asked: Asked = { kind: kindOf(body), prompt: body.messages[0]!.content };
  return (await changed(asked)) ?? (asked.kind === "plan" ? plan(asked.prompt) : asked.kind === "lesson" ? written : round(asked.prompt));
};

async function teaching(changed?: Writes, options: Parameters<typeof readingTable>[0] = {}, lines = book) {
  const ollama = await fakeOllama({ write: writer(changed) });
  onTestFinished(() => void ollama.close());
  const table = await readingTable({ ollama: { url: ollama.url, models: MODELS }, liveEveryMs: 20, ...options });
  if (lines.length) {
    await attach(table.maya, table.game, rulebook(lines));
    await read(table.maya, table.game);
  }
  return { ...table, ollama };
}

const tutorial = async (who: ReturnType<typeof phone>, game: number): Promise<Tutorial | null> => (await who("GET", `/api/tutorial?game=${game}`)).body.tutorial;
const until = (who: ReturnType<typeof phone>, game: number, state: Tutorial["state"]) =>
  vi.waitFor(async () => {
    const found = await tutorial(who, game);
    expect(found?.state).toBe(state);
    return found!;
  }, 5000);

/** The ids of the Rules, by their titles. */
async function ids(who: ReturnType<typeof phone>, game: number) {
  const books = (await who("GET", `/api/rules?game=${game}`)).body.books;
  const found: Record<string, number> = {};
  const walk = (node: { title: string; rule: number | null; children: any[] }) => {
    if (node.rule !== null) found[node.title] = node.rule;
    node.children.forEach(walk);
  };
  for (const one of books) one.outline.forEach(walk);
  return found;
}

describe("writing a Tutorial", () => {
  test("starts after reading and writes the lessons the plan asks for, with what it missed", async () => {
    const { maya, game, ollama } = await teaching();
    const done = await until(maya, game, "ready");
    const rule = await ids(maya, game);

    expect(done.goal).toBe("Keep your burrow.");
    const [planned, ...lessons] = ollama.chats.map((body) => body.messages[0]!.content);
    expect(planned).toMatch(/On winning:\n.*one burrow is left standing/);
    expect(lessons.filter((prompt) => prompt.includes("This is setting up"))).toHaveLength(2);
    expect(done.lessons.map((one) => one.title)).toEqual(["The aim", "Getting ready", "Combat Setup", "Your turn", "The badgers", "Rewards", "Winning"]);
    expect(done.stages).toEqual(["Planning the lessons", ...done.lessons.map((one) => one.title), "Drawing the round"]);
    expect(done.done).toBe(done.stages.length);
    // Everything under Setup is in the setup lesson, and nowhere else.
    for (const title of ["Burrows", "Acorns"]) {
      expect(done.lessons.filter((one) => one.rules.includes(rule[title]!)).map((one) => one.title)).toEqual(["Getting ready"]);
    }
    expect(done.lessons[2]!.rules).toContain(rule["Lines"]);
    expect(done.lessons[5]!.rules).toContain(rule["Spoils"]);
    // One call for the plan, one a lesson, one for the round.
    expect(ollama.chats.map(kindOf)).toEqual(["plan", ...Array(7).fill("lesson"), "round"]);
    expect(done.secondsLeft).toBeNull();
    expect(done.seconds).toBeGreaterThanOrEqual(0);
  });

  test("keeps only the citations of a lesson's own Rules, and matches the answer as text", async () => {
    const { maya, game } = await teaching();
    const done = await until(maya, game, "ready");
    const first = done.lessons[0]!;

    expect(first.steps).toEqual([{ say: "Do the first thing.", cites: [first.rules[0]] }, { say: "Do the second thing.", cites: [] }]);
    expect(first.check).toEqual({ question: "How often?", choices: ["Twice", "Once a turn", "Never"], answer: "Once a turn", why: "The Rule says so.", cites: [first.rules[0]] });
    expect(first.tryIt).toBe("Dig once.");
  });

  test("shows no check whose answer matches no choice", async () => {
    const { maya, game } = await teaching(({ kind }) => (kind === "lesson" ? { ...written, check: { ...written.check, answer: "B" } } : undefined));
    const done = await until(maya, game, "ready");
    expect(done.lessons.map((one) => one.check)).toEqual(Array(7).fill(null));
  });

  test("draws the round in the order of the turn lessons", async () => {
    const { maya, game, ollama } = await teaching();
    const done = await until(maya, game, "ready");
    const rule = await ids(maya, game);

    expect(done.round).toEqual({
      title: "A round",
      phases: [
        { name: "Your turn", steps: [{ label: "Dig", rule: rule["Digging"], page: 2 }, { label: "Pay an acorn", rule: rule["Paying"], page: 2 }] },
        { name: "The badgers", steps: [{ label: "A badger bites", rule: rule["Biting"], page: 2 }] },
      ],
      repeats: "Your turn",
      endsWhen: "one burrow is left",
    });
    // A list of boxes is asked for each turn lesson, so that no side is left out.
    const asked = ollama.chats.at(-1)!;
    expect(Object.keys(asked.format.properties)).toEqual(["title", "part_1", "part_2", "ends_when"]);
    expect(asked.messages[0]!.content).toContain('- "part_2": The badgers, from Rules');
  });

  test("cuts off a run of blank and keeps what was written", async () => {
    const whole = JSON.stringify(written);
    const { maya, game } = await teaching(({ kind }) => (kind === "lesson" ? `${whole.slice(0, -1)}${" \n".repeat(400)}}` : undefined));
    const done = await until(maya, game, "ready");
    expect(done.lessons[0]!.steps).toHaveLength(2);
  });

  test("tells open phones each stage and the time left", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    let lessons = 0;
    const { maya, game } = await teaching(async ({ kind }) => {
      if (kind === "lesson" && ++lessons === 2) await held;
      return undefined;
    });
    const heard = await listen(maya, `tutorial:${game}`);
    const writing = await heard.state<Tutorial>(`tutorial:${game}`, (state) => expect(state).toMatchObject({ state: "writing", done: 2, working: true }));
    expect(writing.stages).toHaveLength(9);
    expect(writing.lessons).toEqual([]);
    expect(writing.secondsLeft).toBeGreaterThanOrEqual(5);
    release();
    await heard.state<Tutorial>(`tutorial:${game}`, (state) => expect(state.state).toBe("ready"));
    heard.stop();
  });

  test("gives way to a Question and writes that stage again after it", async () => {
    let lessons = 0;
    const order: string[] = [];
    const { maya, game } = await teaching(async ({ kind, prompt }) => {
      // A Question's request has another shape, so it lands here as "round" with its own instructions.
      if (!prompt.includes("Tutorial") && !prompt.startsWith("Draw one round")) {
        order.push("question");
        return { quote: "", verdict: "Yes", answer: "It does.", body: "text", cited: [1], answerable: true, ask_back: "", suggestion: "", visual: { kind: "none", brief: "" } };
      }
      order.push(kind);
      // The first try at the first lesson never ends by itself.
      if (kind === "lesson" && ++lessons === 1) await new Promise((resolve) => setTimeout(resolve, 1500));
      return undefined;
    });
    await vi.waitFor(() => expect(lessons).toBe(1));
    const asked = await ask(maya, game, "Who digs first?");
    expect((await answered(maya, asked.body.chatId)).state).toBe("answered");
    await until(maya, game, "ready");
    expect(order.slice(0, 4)).toEqual(["plan", "lesson", "question", "lesson"]);
  });

  test("goes on after a restart from what was written", async () => {
    const dataDir = await freshDataDir();
    let lessons = 0;
    const before = await teaching(async ({ kind }) => {
      if (kind === "lesson" && ++lessons === 3) await new Promise(() => {});
      return undefined;
    }, { dataDir });
    await vi.waitFor(() => expect(lessons).toBe(3));
    await before.server.close();

    const ollama = await fakeOllama({ write: writer() });
    onTestFinished(() => void ollama.close());
    const after = await app({ dataDir, docling: fakeDocling, ollama: { url: ollama.url, models: MODELS }, reranker: fakeReranker });
    const maya = phone(after.url);
    await maya("POST", "/api/members", { name: "Noa", pin: "1234" });
    const done = await until(maya, before.game, "ready");
    expect(done.lessons).toHaveLength(7);
    expect(ollama.chats.map(kindOf)).toEqual([...Array(5).fill("lesson"), "round"]);
  });

  test("fails leaving the Rules usable, and Try again goes on", async () => {
    let good = false;
    const { maya, game, ollama } = await teaching(({ kind }) => (kind === "lesson" && !good ? "Sorry." : undefined));
    const failed = await until(maya, game, "failed");
    expect(failed.done).toBe(1);
    expect(failed.lessons).toEqual([]);
    expect(failed.secondsLeft).toBeNull();
    // Asked twice before giving up.
    expect(ollama.chats.map(kindOf)).toEqual(["plan", "lesson", "lesson"]);
    expect(Object.keys(await ids(maya, game))).toContain("Digging");

    good = true;
    expect((await maya("POST", "/api/tutorial/retry", { gameId: game })).status).toBe(200);
    await until(maya, game, "ready");
    expect(ollama.chats.map(kindOf).filter((kind) => kind === "plan")).toHaveLength(1);
    expect((await maya("POST", "/api/tutorial/retry", { gameId: game })).status).toBe(409);
  });

  test("fails on a plan that is no plan", async () => {
    const { maya, game } = await teaching(({ kind, prompt }) => (kind === "plan" ? { ...plan(prompt), lessons: plan(prompt).lessons.slice(0, 4) } : undefined));
    expect((await until(maya, game, "failed")).done).toBe(0);
  });

  test("waits for a model that can't be reached", async () => {
    const ollama = await fakeOllama({ write: writer() });
    const { url } = ollama;
    await ollama.close();
    const table = await readingTable({ ollama: { url, models: MODELS }, tutorialAwayMs: 100 });
    await attach(table.maya, table.game, rulebook(book));
    await read(table.maya, table.game);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect((await tutorial(table.maya, table.game))!.state).toBe("writing");
    const back = await fakeOllama({ port: Number(new URL(url).port), write: writer() });
    onTestFinished(() => void back.close());
    await until(table.maya, table.game, "ready");
  });

  test("draws no round it can't make out, and is ready without it", async () => {
    const { maya, game } = await teaching(({ kind }) => (kind === "round" ? "No." : undefined));
    expect((await until(maya, game, "ready")).round).toBeNull();
  });

  test("writes none for a Rulebook too short to teach from", async () => {
    const { maya, game, ollama } = await teaching(undefined, {}, book.slice(0, 8));
    expect(await tutorial(maya, game)).toBeNull();
    expect(ollama.chats).toEqual([]);
  });

  test("is written again for a replaced Rulebook, and goes with the Game", async () => {
    const { maya, game, ollama } = await teaching();
    await until(maya, game, "ready");
    const [document] = (await maya("GET", `/api/rulebooks?game=${game}`)).body.documents;
    await maya("POST", `/api/rulebooks?game=${game}&name=New.pdf&replaces=${document.id}`, rulebook(book), { "content-type": "application/pdf" });
    await vi.waitFor(() => expect(ollama.chats.filter((body) => kindOf(body) === "plan")).toHaveLength(2));
    await until(maya, game, "ready");
    await maya("POST", "/api/games/remove", { id: game });
    expect(await tutorial(maya, game)).toBeNull();
  });

  test("cuts a long book down to what the model can hold, keeping the Setup", async () => {
    const chapters = Array.from({ length: 40 }, (_, c) => [
      heading(`${c + 7}. A chapter of the long law, number ${c}, about rare things`, { page: 3 + c }),
      item(`${c + 7}.1 Outer rule ${c}. ${"Moles seldom do this. ".repeat(3)}`, { page: 3 + c }),
      ...Array.from({ length: 6 }, (_, i) => item(`${c + 7}.1.${i + 1} A very particular clause about a rare thing, number ${c} and ${i}. It hardly ever happens.`, { page: 3 + c })),
    ]).flat();
    const long = [book[0]!, item(`1.1 Burrows. ${"Deal every mole three burrows. ".repeat(900)}`), ...book.slice(2), ...chapters];
    const { maya, game, ollama } = await teaching(undefined, {}, long);
    await until(maya, game, "ready");

    const [first, ...rest] = ollama.chats;
    expect(first!.messages[0]!.content.length).toBeLessThan(18_000);
    expect(first!.messages[0]!.content).toMatch(/^\[\d+\] .*Burrows/m);
    const setup = rest.find((body) => body.messages[0]!.content.includes("Lesson: Getting ready."))!.messages[0]!.content;
    expect(setup.length).toBeLessThan(19_000);
    // The short Rule keeps all its words beside the long one.
    expect(setup).toContain("Every mole takes two acorns from the middle pile.");
  });

  test("gives the model a corrected Rule with the errata that wins", async () => {
    const { maya, game, ollama } = await teaching(async () => undefined, {}, []);
    await maya("POST", `/api/rulebooks?game=${game}&name=Errata.pdf&kind=errata`, rulebook([item("3.1 Digging. Dig twice a turn, under your own burrows.")]), { "content-type": "application/pdf" });
    await read(maya, game);
    await attach(maya, game, rulebook(book));
    await read(maya, game);
    await until(maya, game, "ready");
    expect(ollama.chats.some((body) => /Corrected by errata, which wins over the words above: .*Dig twice/.test(body.messages[0]!.content))).toBe(true);
  });
});
