// What the app owns in a Tutorial, whatever the model writes.
import { describe, expect, onTestFinished, test, vi } from "vitest";
import type { Tutorial } from "../../src/shared/tutorials.ts";
import { fakeOllama, type ChatBody } from "../fakes/ollama.ts";
import { MODELS } from "./chat.ts";
import { attach, heading, item, read, readingTable, rulebook } from "./rulebook.ts";

const clause = (number: string, title: string) => item(`${number} ${title}. The rule about ${title.toLowerCase()} has words enough to plan from.`);
/** A made-up Game whose Rules are numbered in the plan's list as they stand here. */
const chapters = (...all: [string, ...string[]][]) =>
  all.flatMap(([name, ...rules], c) => [heading(`${c + 1}. ${name}`), ...rules.map((title, i) => clause(`${c + 1}.${i + 1}`, title))]);

const plain = chapters(
  ["Game Set-up", "Burrows", "Acorns"],
  ["Player Turn", "Digging", "Paying", "Resting", "Peeking", "Hiding", "Waving"],
  ["Winning", "Last burrow", "Ties"],
);

type Lesson = { title: string; teaches: string; kind: string; rules: number[] };
const lesson = (title: string, kind: string, ...rules: number[]): Lesson => ({ title, teaches: title, kind, rules });
const five = [lesson("One", "overview", 9), lesson("Two", "turn", 3, 4), lesson("Three", "turn", 5), lesson("Four", "concept", 6), lesson("Five", "end", 10)];
const written = { steps: [{ say: "First.", cites: [1] }, { say: "Second.", cites: [1] }], try_it: "", check: { question: "Which?", choices: ["Red", "Blue", "Green"], answer: "Blue", why: "", cites: [] }, not_covered: "" };
const boxes = { title: "Round", steps: [{ label: "Dig", rule: 1 }, { label: "Pay", rule: 2 }], ends_when: "" };

type Writes = { lines?: typeof plain; plan?: unknown; lesson?: unknown; round?: unknown };

async function taught({ lines = plain, plan = { goal: "Win.", lessons: five }, lesson: said = written, round = boxes }: Writes = {}) {
  const write = (body: ChatBody) => (body.format.properties.lessons ? plan : body.format.properties.check ? said : round) as object | string;
  const ollama = await fakeOllama({ write });
  onTestFinished(() => void ollama.close());
  const table = await readingTable({ ollama: { url: ollama.url, models: MODELS }, liveEveryMs: 20 });
  await attach(table.maya, table.game, rulebook(lines));
  await read(table.maya, table.game);
  const done = await vi.waitFor(async () => {
    const found = (await table.maya("GET", `/api/tutorial?game=${table.game}`)).body.tutorial as Tutorial;
    expect(found.state).not.toBe("writing");
    return found;
  }, 5000);
  const books = (await table.maya("GET", `/api/rules?game=${table.game}`)).body.books;
  const titles = new Map<number, string>();
  const walk = (node: { title: string; rule: number | null; children: any[] }) => {
    if (node.rule !== null) titles.set(node.rule, node.title);
    node.children.forEach(walk);
  };
  for (const one of books) one.outline.forEach(walk);
  return { ...done, taughtIn: done.lessons.map((one) => [one.title, one.rules.map((id) => titles.get(id))] as const), ollama };
}

describe("the Setup and what must be taught", () => {
  test("a plan with no setup lesson is given one, after the overview", async () => {
    const { taughtIn, lessons } = await taught();
    expect(taughtIn[1]).toEqual(["Setting up", ["Burrows", "Acorns"]]);
    expect(taughtIn[0]![0]).toBe("One");
    expect(lessons[1]!.kind).toBe("setup");
  });

  test("Setup Rules gather in the setup lesson that has most of them, and a lesson left empty goes", async () => {
    const lessons = [lesson("Aim", "overview", 1), lesson("Little", "setup", 2, 3), lesson("Most", "setup", 1, 2), lesson("Turn", "turn", 4), lesson("End", "end", 9), lesson("Ties", "concept", 10)];
    const { taughtIn } = await taught({ plan: { goal: "", lessons } });
    expect(taughtIn.map(([title]) => title)).toEqual(["Little", "Most", "Turn", "End", "Ties"]);
    expect(taughtIn[0]![1]).toEqual(["Digging"]);
    expect(taughtIn[1]![1]).toEqual(["Burrows", "Acorns"]);
  });

  const more = chapters(
    ["Setup", "Burrows", "Acorns"],
    ["Player Turn", "Digging", "Paying", "Resting", "Peeking", "Hiding", "Waving"],
    ["Winning", "Last burrow", "Ties"],
    ["Preparing each fight", "Lines"],
    ["After the battle", "Counting"],
    ["End of round", "Sweeping"],
    ["Reward", "Spoils"],
  );

  test("a full plan takes what it missed into its lessons about a turn", async () => {
    const eight = [...five, lesson("Six", "concept", 7), lesson("Seven", "concept", 8), lesson("Eight", "concept", 4)];
    const { taughtIn } = await taught({ lines: more, plan: { goal: "", lessons: eight.slice(1) } });
    expect(taughtIn).toHaveLength(8);
    const rules = Object.fromEntries(taughtIn);
    expect(rules["Two"]).toEqual(["Digging", "Paying", "Lines"]);
    expect(rules["Three"]).toEqual(["Resting", "Counting", "Spoils"]);
    // A round's end is part of the turn lessons, not something that must be added.
    expect(Object.values(rules).flat()).not.toContain("Sweeping");
  });

  test("a plan that teaches them already is left alone", async () => {
    const { taughtIn } = await taught({ lines: more, plan: { goal: "", lessons: [lesson("All", "turn", 3, 11, 12, 14), ...five.slice(1)] } });
    expect(taughtIn.map(([title]) => title)).toEqual(["Setting up", "All", "Two", "Three", "Four", "Five"]);
  });

  test("a lesson given only the opening Rule of such a part gets the rest of it", async () => {
    const lines = chapters(["Setup", "Burrows", "Acorns"], ["Player Turn", "Digging", "Paying", "Resting", "Peeking"], ["Combat Setup", "Lines", "Rows", "Wings"], ["Winning", "Last burrow"]);
    const { taughtIn } = await taught({ lines, plan: { goal: "", lessons: [lesson("Fight", "concept", 7), lesson("Two", "turn", 3, 4), lesson("Three", "turn", 5), lesson("Four", "concept", 6), lesson("Five", "end", 10)] } });
    expect(Object.fromEntries(taughtIn)["Fight"]).toEqual(["Lines", "Rows", "Wings"]);
  });

  test("what follows a fight comes at the end of a plan", async () => {
    const { taughtIn } = await taught({ lines: more });
    expect(taughtIn.map(([title]) => title)).toEqual(["One", "Setting up", "Preparing each fight", "Two", "Three", "After the battle", "Four", "Five"]);
    // With eight lessons there, the rewards join the last about a turn.
    expect(taughtIn[4]![1]).toContain("Spoils");
  });

  test("a plan keeps eight lessons at most, and unknown kinds and numbers are not taken", async () => {
    const many = [...five, lesson("Six", "rules", 7, 99), lesson("", "concept", 8), lesson("Empty", "concept", 99), lesson("Seven", "concept", 7), lesson("Eight", "concept", 8), lesson("Nine", "concept", 4), lesson("Ten", "concept", 4)];
    const { lessons } = await taught({ plan: { goal: "Win [3].", lessons: many } });
    // The ninth is cut, and the setup lesson takes the place of the last about something else.
    expect(lessons.map((one) => one.title)).toEqual(["One", "Setting up", "Two", "Three", "Four", "Five", "Six", "Seven"]);
    expect(lessons[6]!.kind).toBe("concept");
    expect(lessons[6]!.rules).toHaveLength(1);
  });

  test("a turn lesson takes the rest of the turn it teaches from, as far as a lesson holds", async () => {
    const steps = Array.from({ length: 16 }, (_, i) => `Act ${i}`);
    const lines = chapters(["Setup", "Burrows"], ["Player Turn", ...steps], ["Enemy Turn", "Biting", "Sleeping"], ["Winning", "Last burrow"]);
    const lessons = [lesson("Aim", "overview", 20), lesson("Mine", "turn", 3), lesson("Theirs", "turn", 18), lesson("Extra", "concept", 4), lesson("End", "end", 20)];
    const { taughtIn } = await taught({ lines, plan: { goal: "", lessons } });
    const rules = Object.fromEntries(taughtIn);
    expect(rules["Mine"]).toEqual(["Act 0", "Act 1", ...steps.slice(3, 15)]);
    expect(rules["Theirs"]).toEqual(["Biting", "Sleeping"]);
    expect(rules["Extra"]).toEqual(["Act 2"]);
    expect(rules["Aim"]).toEqual(["Last burrow"]);
  });

  test("a plan with no lesson about a turn is no plan", async () => {
    const lessons = five.map((one) => ({ ...one, kind: "concept" }));
    expect((await taught({ plan: { goal: "", lessons } })).state).toBe("failed");
  });
});

describe("which part of the Rulebook, and how much of it", () => {
  const turn = ["Player Turn", "Digging", "Paying", "Resting", "Peeking", "Hiding", "Waving"] as [string, ...string[]];
  const end = ["Winning", "Last burrow", "Ties"] as [string, ...string[]];
  const names = (n: number, word: string) => Array.from({ length: n }, (_, i) => `${word} ${i}`);

  test.each([
    ["the second says more", ["Lines"], ["Rows", "Wings"], "Round set-up"],
    ["they say as much", ["Lines"], ["Bytes"], "Combat Setup"],
  ])("of two parts about setting up a fight, when %s", async (_, one, two, title) => {
    const lines = chapters(["Setup", "Burrows"], turn, ["Combat Setup", ...(one as [string])], ["Round set-up", ...(two as [string])], end);
    const { taughtIn } = await taught({ lines, plan: { goal: "", lessons: [lesson("Aim", "overview", 2), lesson("Mine", "turn", 3), lesson("A", "concept", 4), lesson("B", "concept", 5), lesson("End", "end", 6)] } });
    expect(taughtIn.map(([name]) => name)).toContain(title);
    expect(taughtIn.map(([name]) => name)).not.toContain(title === "Combat Setup" ? "Round set-up" : "Combat Setup");
  });

  test("a Game with no Setup heading is given no setup lesson", async () => {
    const lines = chapters(turn, end, ["Extras", "Shouting", "Singing"]);
    const { taughtIn } = await taught({ lines, plan: { goal: "", lessons: [lesson("Aim", "overview", 7), lesson("Mine", "turn", 1), lesson("A", "concept", 9), lesson("B", "concept", 10), lesson("End", "end", 8)] } });
    expect(taughtIn.map(([name]) => name)).toEqual(["Aim", "Mine", "A", "B", "End"]);
  });

  test("every Setup Rule is in the setup lesson, however many, while the model's own choice is capped", async () => {
    const lines = chapters(["Setup", ...(names(16, "Lay") as [string])], turn, end, ["Extras", ...(names(16, "Extra") as [string])]);
    const lessons = [lesson("Aim", "overview", 23), lesson("Ready", "setup", 1, 24), lesson("Mine", "turn", 17), lesson("Lots", "concept", ...Array.from({ length: 16 }, (_, i) => 25 + i)), lesson("End", "end", 24)];
    const { taughtIn } = await taught({ lines, plan: { goal: "", lessons } });
    const rules = Object.fromEntries(taughtIn);
    expect(rules["Ready"]).toEqual(names(16, "Lay"));
    expect(rules["Lots"]).toEqual(names(14, "Extra"));
  });

  test("an added part is capped, and a part taught past its opening is left as planned", async () => {
    const lines = chapters(["Setup", "Burrows"], turn, ["Combat Setup", ...(names(16, "Line") as [string])], ["Rewards", "Spoils", "Trophies", "Medals"], end);
    const rewards = 24;
    const base = [lesson("Aim", "overview", 27), lesson("Mine", "turn", 2), lesson("A", "concept", 3), lesson("B", "concept", 4), lesson("End", "end", 28)];
    const fresh = await taught({ lines, plan: { goal: "", lessons: base } });
    expect(Object.fromEntries(fresh.taughtIn)["Combat Setup"]).toEqual(names(14, "Line"));
    expect(fresh.lessons.find((one) => one.title === "Rewards")!.teaches).toBe("Know what the Rulebook says about Rewards.");

    for (const chosen of [[rewards, rewards + 1], [rewards + 1]]) {
      const { taughtIn } = await taught({ lines, plan: { goal: "", lessons: [...base, lesson("Loot", "concept", ...chosen)] } });
      expect(Object.fromEntries(taughtIn)["Loot"]).toHaveLength(chosen.length);
    }
  });

  test("of two setup lessons holding as much, the first takes all of the Setup", async () => {
    const { taughtIn } = await taught({ plan: { goal: "", lessons: [lesson("Early", "setup", 1), lesson("Late", "setup", 2), ...five.slice(1)] } });
    expect(Object.fromEntries(taughtIn)["Early"]).toEqual(["Burrows", "Acorns"]);
  });

  test("a full plan with nothing to spare gives up its last lesson for the setup", async () => {
    const lessons = [lesson("A", "overview", 9), ...Array.from({ length: 6 }, (_, i) => lesson(`T${i}`, "turn", 3 + i)), lesson("Z", "end", 10)];
    const { taughtIn, lessons: done } = await taught({ plan: { goal: "", lessons } });
    expect(taughtIn.map(([name]) => name)).toEqual(["A", "Setting up", "T0", "T1", "T2", "T3", "T4", "T5"]);
    expect(done[1]!.teaches).toBe("Set the game up.");
  });
});

describe("the headings the app knows", () => {
  const filler = ["Player Turn", "Digging", "Paying", "Resting", "Peeking", "Hiding", "Waving", "Napping", "Humming"] as [string, ...string[]];
  const lessons = [lesson("Aim", "overview", 3), lesson("Mine", "turn", 4), lesson("A", "concept", 5), lesson("B", "concept", 6), lesson("End", "end", 7)];
  const under = async (name: string) => (await taught({ lines: chapters([name, "Burrows", "Acorns"], filler), plan: { goal: "", lessons } })).taughtIn.map(([title]) => title);

  test.each(["Setup", "Set up", "Set-up", "Game setup", "Setting up", "Setting up the game"])("takes %j for the Setup", async (name) => {
    expect(await under(name)).toContain("Setting up");
  });

  test.each(["Solo setup rules", "A game setup", "Setting up the game table", "Quickly setting up the game"])("does not take %j for the Setup", async (name) => {
    expect(await under(name)).not.toContain("Setting up");
  });

  const added = async (name: string) => {
    const lines = chapters(["Burrows", "One", "Two"], filler, [name, "Lines"]);
    return (await taught({ lines, plan: { goal: "", lessons } })).taughtIn.map(([title]) => title).includes(name);
  };

  test.each([
    "Combat Setup",
    "Encounter set-up",
    "Fight set up",
    "Battle-setup",
    "Round setup",
    "Skirmish Setup",
    "Set up a fight",
    "Setting up an encounter",
    "Setup for each round",
    "Preparing the battle",
    "Preparing for combat",
    "End of Combat",
    "End of an encounter",
    "End of the fight",
    "End of each battle",
    "After combat",
    "After a fight",
    "After an encounter",
    "After the battle",
    "After each round",
    "After the skirmish",
    "Rewards",
    "Reward",
    "Combat Rewards",
  ])("teaches what is under %j though the plan does not", async (name) => {
    expect(await added(name)).toBe(true);
  });

  test.each(["End of round", "End of Turn", "Ascension Rewards", "Rewards of patience", "After dinner"])("leaves %j to the plan", async (name) => {
    expect(await added(name)).toBe(false);
  });
});

describe("a lesson", () => {
  const check = async (changes: object) => (await taught({ lesson: { ...written, check: { ...written.check, ...changes } } })).lessons[0]!.check;

  test.each(["b) blue.", "  BLUE ", "Blue!"])("matches the answer %j to its choice", async (answer) => {
    expect((await check({ answer }))!.answer).toBe("Blue");
  });

  test.each([
    { choices: ["Red", "Blue", "Blue", "Green"] },
    { choices: ["ab) Blue", "Red", "Green"] },
    { choices: ["Red", "Blue", "Green", "Pink"] },
    { choices: ["Red", "Blue"] },
    { choices: ["Red", "Blue", "blue."] },
    { choices: ["Red", "Blue", ""] },
    { question: "" },
    { answer: "1" },
    { answer: "" },
  ])("has no check with %j", async (changes) => {
    expect(await check(changes)).toBeNull();
  });

  test("loses the numbers the model puts in its words", async () => {
    const steps = [{ say: "Reset it [3.1, 3.2].", cites: [1] }, { say: "  Draw [2] cards (Rule 2) (Rules 3 and 4) [ 1 – 2; 3-4 ] (Rules 5, 6 & 7)( Rule 8 – 9 ) [3.1.2] [12] [3.10.21] [10, 11] (Rules 12, 13 & 14) (Rule 15).  ", cites: [1] }];
    const { lessons } = await taught({ lesson: { ...written, steps } });
    expect(lessons[0]!.steps.map((step) => step.say)).toEqual(["Reset it.", "Draw cards."]);
  });

  test.each([
    ["Once - a turn!", ["Twice", "Once a turn", "Never"], "Once a turn"],
    ["Goon", ["Stay", "Go on", "Never"], null],
    ["plan now", ["Plan a) now", "Stay", "Never"], null],
  ])("reads the answer %j as words", async (answer, choices, named) => {
    expect((await check({ choices, answer }))?.answer ?? null).toBe(named);
  });

  const start = '{"steps":[{"say":"First.","cites":[1]},{"say":"Second.","cites":[1]}';
  test.each([
    ["in the middle of a third step", `${start},{"say":"Third.","cites":[1`, ["First.", "Second.", "Third."]],
    ["inside words with quotes and brackets", `${start},{"say":"He says \\"go}]\\", then, {stop`, ["First.", "Second.", 'He says "go}]", then, {stop']],
    ["inside words, at a line's end", `${start},{"say":"Third, and\n`, ["First.", "Second.", "Third, and"]],
  ])("cut off %s is closed", async (_, cut, said) => {
    const { lessons } = await taught({ lesson: cut as unknown as typeof written });
    expect(lessons[0]!.steps.map((step) => step.say)).toEqual(said);
  });

  test("keeps eight steps at most and drops an empty one", async () => {
    const steps = [{ say: "", cites: [1] }, ...Array.from({ length: 10 }, (_, i) => ({ say: `Step ${i}`, cites: [1, 1] }))];
    const { lessons } = await taught({ lesson: { ...written, steps, not_covered: "Nothing on ties [2]." } });
    expect(lessons[0]!.steps.map((step) => step.say)).toEqual(Array.from({ length: 8 }, (_, i) => `Step ${i}`));
    expect(lessons[0]!.steps[0]!.cites).toHaveLength(1);
    expect(lessons[0]!.notCovered).toBe("Nothing on ties.");
  });

  test.each([
    ["one step", { ...written, steps: written.steps.slice(1) }],
    ["no JSON", "[1, 2]"],
    ["nothing", ""],
  ])("with %s fails the Tutorial", async (_, said) => {
    expect((await taught({ lesson: said as typeof written })).state).toBe("failed");
  });

  const json = JSON.stringify(written);
  test.each([
    ["inside a string", json.slice(0, json.indexOf("Which?") + 3)],
    ["after a key", json.slice(0, json.indexOf('"check"') + 8)],
    ["after a comma", json.slice(0, json.indexOf('"check"'))],
    ["inside a list", json.slice(0, json.indexOf('"Green"'))],
    ["after an escape", `${json.slice(0, json.indexOf("Which?"))}\\"{[`],
  ])("cut off %s keeps what was written whole", async (_, cut) => {
    const { state, lessons } = await taught({ lesson: cut as unknown as typeof written });
    expect(state).toBe("ready");
    expect(lessons[0]!.steps.map((step) => step.say)).toEqual(["First.", "Second."]);
  });
});

describe("the plan", () => {
  const mixed = [lesson("C0", "concept", 9), ...Array.from({ length: 5 }, (_, i) => lesson(`T${i}`, "turn", 3 + i)), lesson("C1", "concept", 8), lesson("End", "end", 10)];

  test("a full plan with no setup lesson gives up its last concept, wherever it is", async () => {
    const { lessons } = await taught({ plan: { goal: "", lessons: mixed } });
    expect(lessons.map((one) => one.title)).toEqual(["Setting up", "C0", "T0", "T1", "T2", "T3", "T4", "End"]);
    const first = await taught({ plan: { goal: "", lessons: [lesson("C", "concept", 9), ...mixed.slice(1, 6), lesson("Mid", "turn", 8), lesson("End", "end", 10)] } });
    expect(first.lessons.map((one) => one.title)).toEqual(["Setting up", "T0", "T1", "T2", "T3", "T4", "Mid", "End"]);
  });

  test("a Game with nothing to set up keeps all eight lessons", async () => {
    const lines = chapters(["Player Turn", "Digging", "Paying", "Resting", "Peeking", "Hiding", "Waving", "Napping", "Humming"], ["Winning", "Last burrow", "Ties"]);
    const eight = [lesson("A", "overview", 9), ...Array.from({ length: 6 }, (_, i) => lesson(`T${i}`, "turn", 1 + i)), lesson("Z", "end", 8)];
    expect((await taught({ lines, plan: { goal: "", lessons: eight } })).lessons).toHaveLength(8);
  });

  test("a part named as setting up a fight inside the Setup is no part of its own", async () => {
    const lines = chapters(["Setup", "Burrows", "Acorns", "Combat Setup"], ["Player Turn", "Digging", "Paying", "Resting", "Peeking", "Hiding", "Waving", "Napping"], ["Winning", "Last burrow"]);
    const { lessons } = await taught({ lines, plan: { goal: "", lessons: [lesson("A", "overview", 11), lesson("T", "turn", 4), lesson("U", "turn", 5), lesson("V", "concept", 6), lesson("Z", "end", 7)] } });
    expect(lessons.map((one) => one.title)).toEqual(["A", "Setting up", "T", "U", "V", "Z"]);
  });

  test("two turn lessons under one heading share what is left of it once", async () => {
    const lines = chapters(["Setup", "Burrows"], ["Player Turn", "Digging", "Paying", "Resting", "Peeking", "Hiding", "Waving"], ["Winning", "Last burrow", "Ties"], ["Odds", "Bits", "Bobs"]);
    const { taughtIn } = await taught({ lines, plan: { goal: "", lessons: [lesson("A", "overview", 9), lesson("T1", "turn", 2), lesson("T2", "turn", 3), lesson("C", "concept", 10), lesson("Z", "end", 8)] } });
    const rules = Object.fromEntries(taughtIn);
    expect(rules["T1"]).toEqual(["Digging", "Resting", "Peeking", "Hiding", "Waving"]);
    expect(rules["T2"]).toEqual(["Paying"]);
  });
});

describe("blank in the model's writing", () => {
  const whole = JSON.stringify(written);
  test.each([
    ["a little before it", `${" ".repeat(12)}${whole}`],
    ["exactly as much as a run, before it", `${" ".repeat(40)}${whole}`],
  ])("%s is spacing", async (_, said) => {
    expect((await taught({ lesson: said as unknown as typeof written })).state).toBe("ready");
  });

  test("a cut inside the check is closed in the order it was opened", async () => {
    const checked = JSON.stringify({ ...written, check: { ...written.check, cites: [1] } });
    const cut = checked.slice(0, checked.lastIndexOf("]"));
    const { lessons } = await taught({ lesson: cut as unknown as typeof written });
    expect(lessons[0]!.check!.cites).toEqual([lessons[0]!.rules[0]]);
  });
});

describe("the round", () => {
  test("cuts a long label, keeps eight boxes a phase and leaves out what cites nothing", async () => {
    const steps = [{ label: "Dig and dig ".repeat(10), rule: 1 }, ...Array.from({ length: 10 }, (_, i) => ({ label: `Box ${i}`, rule: 2 })), { label: "", rule: 3 }, { label: "Elsewhere", rule: 9 }];
    const { round } = await taught({ round: { title: "R [1]", steps, ends_when: "dusk [2]" } });
    expect(round!.title).toBe("R");
    expect(round!.endsWhen).toBe("dusk");
    expect(round!.phases.map((phase) => [phase.name, phase.steps.length])).toEqual([["Two", 8]]);
    expect(round!.phases[0]!.steps[0]!.label).toHaveLength(60);
    expect(round!.phases[0]!.steps[0]!.label.endsWith("…")).toBe(true);
  });

  test("cuts a label at the last whole word's end", async () => {
    const label = `${"x".repeat(58)} ${"y".repeat(10)}`;
    const { round } = await taught({ round: { ...boxes, steps: [{ label, rule: 1 }, { label: "Pay", rule: 2 }] } });
    expect(round!.phases[0]!.steps[0]!.label).toBe(`${"x".repeat(58)}…`);
  });

  test("of two boxes is drawn, and a label that just fits is whole", async () => {
    const label = "x".repeat(60);
    const { round } = await taught({ round: { ...boxes, steps: [{ label, rule: 1 }, { label: "Pay", rule: 2 }] } });
    expect(round!.phases[0]!.steps.map((box) => box.label)).toEqual([label, "Pay"]);
  });

  test("of one box is not drawn", async () => {
    const { state, round, ollama } = await taught({ round: { ...boxes, steps: boxes.steps.slice(1) } });
    expect([state, round]).toEqual(["ready", null]);
    // Asked twice.
    expect(ollama.chats).toHaveLength(1 + 6 + 2);
  });
});
