// What the model writes is checked before any of it reaches a phone.
import { describe, expect, test } from "vitest";
import type { Question } from "../../src/shared/chats.ts";
import { askAndHear, askingTable } from "./chat.ts";
import { item, heading } from "./rulebook.ts";

const tie = "Who rules a burrow when moles are tied?";
const said = {
  quote: "",
  verdict: "No one",
  caption: "",
  answer: "A tie leaves it without a ruler.",
  body: "text",
  cited: [1],
  answerable: true,
  ask_back: "",
  suggestion: "Flip a coin.",
  visual: { kind: "none", brief: "" },
};

/** One table whose model writes whatever the test last gave it. */
async function table() {
  let written: object | string = said;
  const made = await askingTable({ model: { write: () => written } });
  return {
    ...made,
    async hear(changes: Record<string, unknown> | string = {}, text = tie) {
      written = typeof changes === "string" ? changes : { ...said, ...changes };
      return askAndHear(made.maya, made.game, text);
    },
  };
}

const ids = (question: Question, ...numbers: number[]) => numbers.map((n) => question.found[n - 1]!.id);

describe("citations", () => {
  test("a citation outside the supplied Rules never reaches a phone", async () => {
    const { hear } = await table();
    const question = await hear({ cited: [2, 0, -1, 99, 1.5, "1", 2, 1], answer: "See [99] and [1, 2] here [3-4]." });
    expect(question.found.length).toBeLessThan(99);
    expect(question.answer!.cites).toEqual(ids(question, 2, 1));
    expect(question.answer!.text).toBe("See and here.");
  });

  test("an answer that cites no supplied Rule is not settled: no Verdict, only the closest Rules", async () => {
    const { hear } = await table();
    const question = await hear({ cited: [99] });
    expect(question.answer).toMatchObject({ kind: "not-covered", verdict: "", suggestion: "Flip a coin." });
    expect(question.answer!.cites).toEqual(ids(question, 1, 2, 3));
  });

  test("citations that aren't a list are none", async () => {
    const { hear } = await table();
    expect((await hear({ cited: 1 })).answer!.kind).toBe("not-covered");
  });
});

describe("quotes", () => {
  test("a quote is shown in the Rule's own words, whatever its case and punctuation", async () => {
    const { hear } = await table();
    const question = await hear({ quote: "“Whoever HAS the most moles, in a burrow rules it”", cited: [] });
    const rulers = question.found.find((rule) => rule.title === "Rulers")!;
    expect(question.answer!.quote).toEqual({ text: "Whoever has the most moles in a burrow rules it", rule: rulers.id });
    // Quoting a Rule is relying on it.
    expect(question.answer!.cites).toContain(rulers.id);
    expect(question.answer!.kind).toBe("verdict");
  });

  test.each([
    ["words no Rule has", "a tie means everybody rules it"],
    ["words of a Rule with one left out", "a tie means rules it"],
    ["too few words to show anything", "a tie"],
    ["half a word", "a tie means nobody rules i"],
    ["words from two Rules", "rules it. Stubborn. Badgers rule"],
  ])("%s are never shown as a quote", async (_, quote) => {
    const { hear } = await table();
    const question = await hear({ quote });
    expect(question.answer!.quote).toBeNull();
    expect(question.answer!.kind).toBe("verdict");
  });

  test("three words are enough to show a quote, and what isn't words is none", async () => {
    const { hear } = await table();
    expect((await hear({ quote: "nobody rules it" })).answer!.quote!.text).toBe("nobody rules it.");
    expect((await hear({ quote: ["nobody", "rules", "it"] })).answer!.quote).toBeNull();
    expect((await hear({ quote: 7 })).answer).toMatchObject({ kind: "verdict", quote: null });
  });

  test("a quote across a line break is one line", async () => {
    const { maya, game } = await askingTable({
      lines: [heading("1. Burrows"), item("1.1 Digging. Dig once a turn,\n\n  under your own burrows.")],
      model: { write: () => ({ ...said, quote: "a turn, under your own burrows." }) },
    });
    expect((await askAndHear(maya, game, "Where do I dig?")).answer!.quote!.text).toBe("a turn, under your own burrows.");
  });
});

describe("the headline", () => {
  test("a Verdict never appears on an answer marked not answerable, and nothing is quoted as a ruling", async () => {
    const { hear } = await table();
    const question = await hear({ answerable: false, quote: "a tie means nobody rules it" });
    expect(question.answer).toMatchObject({ kind: "not-covered", verdict: "", quote: null, suggestion: "Flip a coin." });
    expect(question.answer!.cites).toContain(question.found[0]!.id);
  });

  test.each([undefined, "true", 1])("answerable is only true when the model says true, not %j", async (answerable) => {
    const { hear } = await table();
    expect((await hear({ answerable })).answer!.verdict).toBe("");
  });

  test("a settled answer has no suggestion", async () => {
    const { hear } = await table();
    expect((await hear()).answer).toMatchObject({ kind: "verdict", verdict: "No one", caption: "", suggestion: "", askBack: "" });
  });

  test("what isn't settled keeps the Rules the model cited as the closest", async () => {
    const { hear } = await table();
    const question = await hear({ answerable: false, cited: [2] });
    expect(question.answer!.cites).toEqual(ids(question, 2));
    expect((await hear({ ask_back: "In a battle?", cited: [] })).answer!.cites).toEqual([]);
  });

  test("the prompt's numbers never show, however the model writes them", async () => {
    const { hear } = await table();
    const question = await hear({ answer: "A tie[1] counts [ 12 , 13 ] for no one [4;15 ]." });
    expect(question.answer!.text).toBe("A tie counts for no one.");
  });

  test("a Rule the model names by its prompt number reads as a Rule, not as a gap in the sentence", async () => {
    const { hear } = await table();
    const question = await hear({ answer: "Rule [1] states a tie. Rules [1, 2] agree, and so does rule [ 2 ]. See the Rule [3] and that Rules [3] one." });
    expect(question.answer!.text).toBe("A Rule states a tie. The Rules agree, and so does a rule. See the Rule and that Rules one.");
  });

  test("a question back drops the Verdict, and stands in for a missing answer", async () => {
    const { hear } = await table();
    const question = await hear({ ask_back: "In a battle?", answer: "" });
    expect(question.answer).toMatchObject({ kind: "ask-back", verdict: "", askBack: "In a battle?", text: "In a battle?" });
  });

  test("a declined Question with a suggestion asks nothing back", async () => {
    const { hear } = await table();
    expect((await hear({ answerable: false, ask_back: "Which die?" })).answer).toMatchObject({ kind: "not-covered", askBack: "", suggestion: "Flip a coin." });
    expect((await hear({ answerable: false, ask_back: "Which die?", suggestion: "" })).answer).toMatchObject({ kind: "ask-back", askBack: "Which die?" });
  });

  test("a settled answer that only shows something leads with its Caption", async () => {
    const { hear } = await table();
    expect((await hear({ verdict: "", caption: "The order of a turn" })).answer).toMatchObject({ kind: "caption", caption: "The order of a turn", verdict: "" });
    expect((await hear({ caption: "The order of a turn" })).answer).toMatchObject({ kind: "verdict", caption: "" });
  });

  test.each([
    ["Flowchart", "draw that as a flowchart"],
    ["A flowchart", "draw it as a flowchart"],
    ["Diagram of a turn", "draw that"],
    ["Comparison", "show me that as a table"],
  ])("a Verdict that only names the picture (“%s”) is a Caption: nothing is ruled", async (verdict, text) => {
    const { hear } = await table();
    expect((await hear({ verdict }, text)).answer).toMatchObject({ kind: "caption", caption: verdict, verdict: "" });
    expect((await hear({ verdict, caption: "The order of a turn" }, text)).answer).toMatchObject({ kind: "caption", caption: "The order of a turn", verdict: "" });
  });

  test.each(["Yes", "No one", "Depends", "A flowchart is not needed", "Table first", "Not a table", "Use the table"])("a ruling (“%s”) stays a Verdict", async (verdict) => {
    const { hear } = await table();
    expect((await hear({ verdict })).answer).toMatchObject({ kind: "verdict", verdict });
  });

  test("a Caption keeps the form of the answer, like a Verdict", async () => {
    const { hear } = await table();
    expect((await hear({ verdict: "", caption: "The order of a turn", body: "steps", steps: ["Dig.", "Fill."] })).answer).toMatchObject({ kind: "caption", body: "steps", steps: ["Dig.", "Fill."] });
  });

  test("a settled answer without a Verdict or Caption still leads with something", async () => {
    const { hear } = await table();
    expect((await hear({ verdict: " " })).answer).toMatchObject({ kind: "verdict", verdict: "See the Rule" });
  });
});

describe("asked to be shown, with the model marking it not answerable", () => {
  const unsettled = { answerable: false, verdict: "", suggestion: "", answer: "An exhausted card leaves your deck." };

  test.each(["what does exhaust mean", "show me the order of a turn", "Can you draw the order of a turn?"])("“%s” gets a Caption with its citations", async (text) => {
    const { hear } = await table();
    const question = await hear({ ...unsettled, coverage: "full", caption: "Exhausted cards", verdict: "Removed" }, text);
    expect(question.answer).toMatchObject({ kind: "caption", caption: "Exhausted cards", verdict: "", coverage: "full", suggestion: "" });
    expect(question.answer!.cites).toEqual(ids(question, 1));
  });

  test.each([
    ["what does exhaust mean", "Exhaust"],
    ["So, what does “exhaust” mean?", "Exhaust"],
    ["What do the hollow tokens mean in a fight?", "The hollow tokens"],
    ["show me the order of a turn", "The order of a turn"],
    ["Please show us a burrow.", "A burrow"],
    ["what does that mean", "See the Rule"],
    ["draw that as a flowchart", "See the Rule"],
    ["and what does exhaust mean", "Exhaust"],
    ["show me a burrow ?!", "A burrow"],
    ["draw the order of a turn", "The order of a turn"],
    ["sketch a burrow like this", "A burrow like this"],
    ["Can I see a flow chart?", "See the Rule"],
    ["Could you make me a diagram of digging?", "See the Rule"],
    ["So, show me a burrow", "A burrow"],
    ["What is exhaust?", "Exhaust"],
    ["What's a burrow?", "A burrow"],
    ["what’s an outcast", "An outcast"],
    ["Explain ambush", "Ambush"],
    ["Please explain the hollow tokens to me.", "The hollow tokens"],
    [`show me ${"a".repeat(60)}`, `A${"a".repeat(59)}`],
    [`show me ${"a".repeat(61)}`, "See the Rule"],
  ])("with no Caption written, “%s” is headed by what was asked about", async (text, caption) => {
    const { hear } = await table();
    expect((await hear(unsettled, text)).answer).toMatchObject({ kind: "caption", caption });
    // The same when the model did count it answered.
    expect((await hear({ verdict: "" }, text)).answer).toMatchObject({ kind: "caption", caption });
  });

  test.each([
    ["a gap", { coverage: "gap" }],
    ["only part", { coverage: "part" }],
    ["not about the rules", { coverage: "outside", suggestion: "Ask around." }],
    ["a suggestion", { suggestion: "Ask around." }],
    ["no Rule cited", { cited: [] }],
    ["said so", { answer: "The Rulebook doesn't cover this. A burrow is near." }],
  ])("a Question the Rulebook doesn't cover still says so (%s)", async (_name, changes) => {
    const { hear } = await table();
    expect((await hear({ ...unsettled, caption: "Exhausted cards", ...changes }, "what does exhaust mean")).answer).toMatchObject({ kind: "not-covered", caption: "" });
  });

  test.each([
    tie,
    "Sam asks what does exhaust mean for a tie?",
    "Can I keep a card after a drawing?",
    "Does the chart let me move twice?",
    "Show me whether I can move after a battle",
    "Can you show me if a tie counts?",
    "Show me how many cards I keep",
    "A drawing lets me keep a card?",
    "What is the maximum hand size?",
    "What's the penalty?",
    "What is a hand limit?",
    "What is next?",
    "What is in my hand worth?",
    "Explain how ties work",
    "Explain whether I can dig",
  ])("a Question that asks for a ruling is still declined (“%s”)", async (text) => {
    const { hear } = await table();
    expect((await hear({ ...unsettled, coverage: "full", caption: "Ties" }, text)).answer).toMatchObject({ kind: "not-covered", caption: "" });
  });

  test("the model is told that such a request is answered from the Rules that describe it", async () => {
    const { hear, ollama } = await table();
    await hear({}, "what does exhaust mean");
    expect(JSON.stringify(ollama.chats[0])).toContain("what a word means");
  });
});

describe("the rest of the shape", () => {
  test("an unknown body or Sketch kind counts as none", async () => {
    const { hear } = await table();
    expect((await hear({ body: "poem", visual: { kind: "mural", brief: "all of it" } })).answer).toMatchObject({ body: "text", sketch: { kind: "none", brief: "all of it" } });
    expect((await hear({ body: "steps", steps: ["Dig.", "Fill."], visual: { kind: "grid", brief: "the clans [2]" } })).answer).toMatchObject({ body: "steps", sketch: { kind: "grid", brief: "the clans" } });
    expect((await hear({ visual: null })).answer!.sketch).toEqual({ kind: "none", brief: "" });
    expect((await hear({ visual: "grid" })).answer!.sketch).toEqual({ kind: "none", brief: "" });
  });

  test.each([
    ["not JSON", "The tie goes to the badgers."],
    ["JSON that isn't an object", "null"],
    ["a number", "7"],
    ["an empty answer", JSON.stringify({ ...said, answer: "  " })],
    ["an answer that isn't words", JSON.stringify({ ...said, answer: 7 })],
  ])("%s is no answer", async (_, written) => {
    const { hear } = await table();
    const question = await hear(written);
    expect(question.answer).toBeNull();
    expect(["stopped", "failed"]).toContain(question.state);
  });
});
