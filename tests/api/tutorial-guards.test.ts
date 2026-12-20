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

describe("a lesson", () => {
  const check = async (changes: object) => (await taught({ lesson: { ...written, check: { ...written.check, ...changes } } })).lessons[0]!.check;

  test.each(["b) blue.", "  BLUE ", "Blue!"])("matches the answer %j to its choice", async (answer) => {
    expect((await check({ answer }))!.answer).toBe("Blue");
  });

  test.each([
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
    const steps = [{ say: "Reset it [3.1, 3.2].", cites: [1] }, { say: "Draw [2] cards (Rule 2) (Rules 3 and 4).", cites: [1] }];
    const { lessons } = await taught({ lesson: { ...written, steps } });
    expect(lessons[0]!.steps.map((step) => step.say)).toEqual(["Reset it.", "Draw cards."]);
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

  test("of one box is not drawn", async () => {
    const { state, round, ollama } = await taught({ round: { ...boxes, steps: boxes.steps.slice(1) } });
    expect([state, round]).toEqual(["ready", null]);
    // Asked twice.
    expect(ollama.chats).toHaveLength(1 + 6 + 2);
  });
});
