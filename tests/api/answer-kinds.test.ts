// Every kind of answer, and the guards that keep a combination the spec forbids from reaching a phone.
import { describe, expect, test } from "vitest";
import type { Answer, Question } from "../../src/shared/chats.ts";
import { askAndHear, askingTable } from "./chat.ts";

const tie = "Who rules a burrow when moles are tied?";
const said = {
  quote: "",
  verdict: "No one",
  caption: "",
  answer: "A tie leaves it without a ruler.",
  coverage: "full",
  body: "text",
  cited: [1],
  answerable: true,
  ask_back: "",
  suggestion: "",
  visual: { kind: "none", brief: "" },
};
const unsettled = { verdict: "", answerable: false, cited: [2] };

/** A table whose model writes what the test last gave it, and the Question as the model was given it. */
async function table() {
  let written: object | string = said;
  const made = await askingTable({ model: { write: () => written } });
  const hear = async (changes: Record<string, unknown> | string = {}, more: Record<string, unknown> = {}, text = tie) => {
    written = typeof changes === "string" ? changes : { ...said, ...changes };
    return askAndHear(made.maya, made.game, text, more);
  };
  /** Every case on this one table, so that a long list costs one start. */
  const each = async (cases: [name: string, changes: Record<string, unknown>, expected: Partial<Answer>, more?: Record<string, unknown>][]) => {
    for (const [name, changes, expected, more] of cases) expect((await hear(changes, more)).answer, name).toMatchObject(expected);
  };
  /** An Expansion of the made-up Game, to put in play. */
  const expansion = async () => (await made.maya("POST", "/api/expansions", { gameId: made.game, name: "Riverfolk" })).body.expansion.id as number;
  return { ...made, hear, each, expansion };
}

const ids = (question: Question, ...numbers: number[]) => numbers.map((n) => question.found[n - 1]!.id);

describe("not in the Rulebook", () => {
  test("a gap shows the closest Rules and only the table to agree, never a suggestion or a ruling", async () => {
    const { hear } = await table();
    const question = await hear({ ...unsettled, coverage: "gap", suggestion: "Reroll it, that's fair.", quote: "a tie means nobody rules it" });
    expect(question.answer).toMatchObject({ kind: "not-covered", coverage: "gap", verdict: "", quote: null, suggestion: "" });
    expect(question.answer!.cites).toContain(ids(question, 2)[0]);
  });

  test("a Question outside the rules gets its suggestion, which is never cited", async () => {
    const { hear } = await table();
    const question = await hear({ ...unsettled, coverage: "outside", suggestion: "Pack the moles by clan [1]." });
    expect(question.answer).toMatchObject({ kind: "not-covered", coverage: "outside", suggestion: "Pack the moles by clan." });
  });

  test("what the model doesn't say about coverage is worked out from its suggestion", async () => {
    const { each } = await table();
    await each([
      ["with one", { ...unsettled, coverage: undefined, suggestion: "Flip a coin." }, { coverage: "outside", suggestion: "Flip a coin." }],
      ["without", { ...unsettled, coverage: undefined }, { coverage: "gap", suggestion: "" }],
      ["a word nobody knows", { ...unsettled, coverage: "mostly", suggestion: "Flip a coin." }, { coverage: "outside" }],
      ["outside, with nothing to suggest", { ...unsettled, coverage: "outside" }, { coverage: "gap" }],
      ["full but not answerable", { ...unsettled, coverage: "full" }, { kind: "not-covered", coverage: "gap" }],
    ]);
  });

  test("a Rulebook that is silent or only partly answers never gives a Verdict, even if the model says it is answerable", async () => {
    const { each } = await table();
    await each([
      ["silent", { coverage: "gap", answerable: true }, { kind: "not-covered", verdict: "", quote: null }],
      ["outside", { coverage: "outside", answerable: true, suggestion: "Sleep on it." }, { kind: "not-covered", verdict: "" }],
      ["part", { coverage: "part", answerable: true }, { kind: "not-covered", coverage: "part", verdict: "" }],
    ]);
  });

  test("a partly covered Question says what is covered, citing it, with its suggestion", async () => {
    const { hear } = await table();
    const question = await hear({ ...unsettled, coverage: "part", cited: [1], answer: "Digging is once a turn. How many moles dig isn't said.", suggestion: "Ask each mole." });
    expect(question.answer).toMatchObject({ kind: "not-covered", coverage: "part", cites: ids(question, 1), suggestion: "Ask each mole." });
    expect(question.answer!.text).toContain("Digging is once a turn.");
  });

  test("nothing but a settled answer or a question back has full coverage", async () => {
    const { each } = await table();
    await each([
      ["settled", {}, { kind: "verdict", coverage: "full" }],
      ["caption", { verdict: "", caption: "The order of a turn" }, { kind: "caption", coverage: "full" }],
      ["asking back", { ask_back: "In a battle?" }, { kind: "ask-back", coverage: "full" }],
    ]);
  });

  test("forms and cases are shown only for a settled answer", async () => {
    const { each } = await table();
    const forms = { body: "steps", steps: ["Dig.", "Fill."], cases: [{ when: "a", then: "b" }, { when: "c", then: "d" }] };
    await each([
      ["not covered", { ...unsettled, ...forms, verdict: "Depends" }, { kind: "not-covered", body: "text", steps: [], cases: [] }],
      ["asking back", { ...forms, ask_back: "In a battle?", verdict: "Depends" }, { kind: "ask-back", body: "text", steps: [], cases: [] }],
    ]);
  });
});

describe("a question back", () => {
  // Each on its own table: a question back makes the next Question its reply.
  test.each([
    ["two questions", "In a battle? Or on your own turn?", { kind: "ask-back", askBack: "In a battle?", verdict: "" }],
    ["one with a rider", "In a battle? I need to know.", { askBack: "In a battle?" }],
    ["no mark", "  Which burrow  ", { askBack: "Which burrow" }],
    ["as long as allowed", `${"a".repeat(139)}?`, { kind: "ask-back" }],
    ["too long to be short", `${"a".repeat(140)}?`, { kind: "verdict", askBack: "" }],
  ])("is one short question, with the Verdict gone: %s", async (_, ask_back, expected) => {
    const { hear } = await table();
    expect((await hear({ ask_back })).answer).toMatchObject(expected);
  });

  test("a long one that is all there is makes no answer", async () => {
    const { hear } = await table();
    const question = await hear({ ask_back: `${"a".repeat(200)}?`, answer: "" });
    expect(question.answer).toBeNull();
  });

  test("is never asked about a Question the Rulebook is silent on, or only partly answers", async () => {
    const { each } = await table();
    await each([
      ["gap", { ...unsettled, coverage: "gap", ask_back: "Which die?" }, { kind: "not-covered", askBack: "" }],
      ["part", { ...unsettled, coverage: "part", ask_back: "Which die?" }, { kind: "not-covered", askBack: "" }],
      ["outside", { ...unsettled, coverage: "outside", ask_back: "Which die?", suggestion: "Roll again." }, { kind: "not-covered", askBack: "" }],
    ]);
  });

  test("the Member's reply continues from it, and may not be asked back again", async () => {
    const { hear, ollama, maya, game } = await table();
    const first = await hear({ ask_back: "In a battle?", answer: "It depends." }, {}, "can I dig");
    expect(first.answer!.kind).toBe("ask-back");
    const reply = await askAndHear(maya, game, "yes in a battle", { chatId: first.id && undefined, follows: first.id });
    // The model sees both, and what it asked.
    const prompt = ollama.chats.at(-1)!.messages.at(-1)!.content;
    expect(prompt).toContain("Earlier Question: can I dig");
    expect(prompt).toContain("Your question back: In a battle?");
    expect(prompt).toContain("The Member's reply: yes in a battle");
    // The model asked again anyway: the app answers instead.
    expect(reply.answer).toMatchObject({ kind: "verdict", askBack: "" });
    // Without the link it is a Question again.
    await askAndHear(maya, game, "and a new one");
    expect(ollama.chats.at(-1)!.messages.at(-1)!.content).toContain("Question: and a new one");
    expect(ollama.chats.at(-1)!.messages.at(-1)!.content).not.toContain("Earlier Question");
  });
});

describe("a Caption", () => {
  test("leads when something is shown and nothing is ruled on; a Verdict, if there is one, wins", async () => {
    const { each } = await table();
    await each([
      ["shown", { verdict: "", caption: "How a turn goes", visual: { kind: "flowchart", brief: "turn" } }, { kind: "caption", caption: "How a turn goes", verdict: "", sketch: { kind: "flowchart", brief: "turn" } }],
      ["ruled too", { verdict: "No", caption: "How a turn goes" }, { kind: "verdict", caption: "", verdict: "No" }],
      ["not settled", { ...unsettled, caption: "How a turn goes" }, { kind: "not-covered", caption: "" }],
      ["asking back", { verdict: "", caption: "How a turn goes", ask_back: "Which turn?" }, { kind: "ask-back", caption: "" }],
    ]);
  });
});

describe("it depends", () => {
  const cases = [
    { when: "Without the Last Stand [1]", then: "The game ends at once." },
    { when: "With it", then: "The others fight on." },
  ];

  test("shows one box per case", async () => {
    const { hear } = await table();
    const question = await hear({ verdict: "Depends", answer: "It turns on one optional rule:", cases });
    expect(question.answer).toMatchObject({ kind: "verdict", verdict: "Depends", cases: [{ when: "Without the Last Stand", then: "The game ends at once." }, cases[1]] });
  });

  test.each([
    ["one case is no choice", { verdict: "Depends", cases: [cases[0]] }, 0],
    ["a case without its outcome is none", { verdict: "Depends", cases: [cases[0], { when: "With it", then: " " }, { when: "", then: "x" }] }, 0],
    ["a Verdict of anything else has no cases", { verdict: "Yes", cases }, 0],
    ["a word that only starts like it", { verdict: "Dependable", cases }, 0],
    ["any case of the word", { verdict: "DEPENDS, on the clan.", cases }, 2],
    ["at most four", { verdict: "Depends", cases: [...cases, ...cases, ...cases] }, 4],
    ["not a list", { verdict: "Depends", cases: "a" }, 0],
  ])("%s", async (_, changes, count) => {
    const { hear } = await table();
    expect((await hear(changes)).answer!.cases).toHaveLength(count);
  });
});

describe("bodies", () => {
  const rows = [
    ["The Ironclad", "Easiest"],
    ["The Defect", "Harder"],
  ];

  test("steps, a sum, a table and base beside Expansion each keep only their own form", async () => {
    const { each } = await table();
    const all = { steps: ["Dig.", "Fill [2]."], sum: [{ line: "1 + 2", value: "3" }, { line: "then double", value: "" }], table: { cols: ["Who", "When"], rows }, sides: { base: { text: "Dig once.", cited: 2 }, expansion: { text: "Dig twice.", cited: 1 } } };
    await each([
      ["steps", { ...all, body: "steps" }, { body: "steps", steps: ["Dig.", "Fill."], sum: [], table: null, sides: null }],
      ["sum", { ...all, body: "sum" }, { body: "sum", steps: [], sum: all.sum, table: null, sides: null }],
      ["table", { ...all, body: "table" }, { body: "table", steps: [], sum: [], table: { cols: ["Who", "When"], rows }, sides: null }],
      ["text", { ...all, body: "text" }, { body: "text", steps: [], sum: [], table: null, sides: null }],
    ]);
  });

  test("base beside Expansion shows both Rules, and counts as relying on them", async () => {
    const { hear, expansion } = await table();
    const sides = { base: { text: "Dig once.", cited: 2 }, expansion: { text: "Dig twice [1].", cited: 1 } };
    const question = await hear({ body: "base_vs_expansion", sides, cited: [] }, { expansions: [await expansion()] });
    expect(question.answer).toMatchObject({ body: "base_vs_expansion", sides: { base: { text: "Dig once.", rule: ids(question, 2)[0] }, expansion: { text: "Dig twice.", rule: ids(question, 1)[0] } } });
    expect(question.answer!.cites).toEqual(ids(question, 2, 1));
  });

  test("a form that isn't whole is plain text", async () => {
    const { each, expansion } = await table();
    const ok = { text: "Dig once.", cited: 1 };
    const inPlay = { expansions: [await expansion()] };
    await each([
      ["steps with one step", { body: "steps", steps: ["Dig."] }, { body: "text", steps: [] }],
      ["steps that are blank, or not words", { body: "steps", steps: ["Dig.", " ", 7, "[1]"] }, { body: "text", steps: [] }],
      ["steps that aren't a list", { body: "steps", steps: "Dig. Fill." }, { body: "text" }],
      ["steps beyond eight", { body: "steps", steps: Array.from({ length: 9 }, (_, i) => `Step ${i}`) }, { steps: Array.from({ length: 8 }, (_, i) => `Step ${i}`) }],
      ["a sum with one line", { body: "sum", sum: [{ line: "1 + 2", value: "3" }] }, { body: "text", sum: [] }],
      ["a sum of blank lines", { body: "sum", sum: [{ line: "", value: "3" }, { line: " ", value: "4" }, null] }, { body: "text", sum: [] }],
      ["a sum with a value that isn't text", { body: "sum", sum: [{ line: "a", value: 3 }, { line: "b" }] }, { body: "sum", sum: [{ line: "a", value: "" }, { line: "b", value: "" }] }],
      ["a sum beyond eight lines", { body: "sum", sum: Array.from({ length: 9 }, (_, i) => ({ line: `l${i}`, value: "" })) }, { sum: Array.from({ length: 8 }, (_, i) => ({ line: `l${i}`, value: "" })) }],
      ["a table with one column", { body: "table", table: { cols: ["Who"], rows } }, { body: "text", table: null }],
      ["a table with five columns", { body: "table", table: { cols: ["a", "b", "c", "d", "e"], rows: [["1", "2", "3", "4", "5"]] } }, { body: "text", table: null }],
      ["a table with five columns' worth of cells in four", { body: "table", table: { cols: ["a", "b", "c", "d", "e"], rows: [["1", "2", "3", "4"]] } }, { body: "table", table: { cols: ["a", "b", "c", "d"], rows: [["1", "2", "3", "4"]] } }],
      ["a table with a blank column name", { body: "table", table: { cols: ["Who", ""], rows } }, { body: "text", table: null }],
      ["a table without rows", { body: "table", table: { cols: ["Who", "When"], rows: [] } }, { body: "text", table: null }],
      ["a table whose rows don't fit", { body: "table", table: { cols: ["Who", "When"], rows: [["a"], ["a", "b", "c"], "ab", ["x", "y"]] } }, { body: "table", table: { cols: ["Who", "When"], rows: [["x", "y"]] } }],
      ["a table beyond twelve rows", { body: "table", table: { cols: ["a", "b"], rows: Array.from({ length: 13 }, (_, i) => [`r${i}`, "x"]) } }, { table: { cols: ["a", "b"], rows: Array.from({ length: 12 }, (_, i) => [`r${i}`, "x"]) } }],
      ["a table that isn't one", { body: "table", table: "Who|When" }, { body: "text", table: null }],
      ["sides with one side blank", { body: "base_vs_expansion", sides: { base: ok, expansion: { text: " " } } }, { body: "text", sides: null }, inPlay],
      ["sides with a side missing", { body: "base_vs_expansion", sides: { base: ok } }, { body: "text", sides: null }, inPlay],
      ["sides without a Rule cited", { body: "base_vs_expansion", sides: { base: { text: "a" }, expansion: { text: "b", cited: 99 } } }, { body: "base_vs_expansion", sides: { base: { text: "a", rule: null }, expansion: { text: "b", rule: null } } }, inPlay],
      ["sides with no Expansion in play", { body: "base_vs_expansion", sides: { base: ok, expansion: ok } }, { body: "text", sides: null }],
      ["a form nobody knows", { body: "poem", steps: ["a", "b"] }, { body: "text", steps: [] }],
    ]);
  });
});
