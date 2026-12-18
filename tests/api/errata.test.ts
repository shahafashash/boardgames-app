// Errata wins, and an exception comes with the general Rule: in search, in what the model is given,
// and in what a phone is shown.
import { describe, expect, test } from "vitest";
import { askAndHear, askingTable } from "./chat.ts";
import { heading, item, read, rulebook, type Phone } from "./rulebook.ts";

const errata = (who: Phone, game: number, note: string) =>
  who("POST", `/api/rulebooks?game=${game}&name=Errata.pdf&kind=errata`, rulebook([item(note)]), { "content-type": "application/pdf" });

const said = { quote: "", verdict: "Two", answer: "It pays for two.", body: "text", cited: [1], answerable: true, ask_back: "", suggestion: "", visual: { kind: "none", brief: "" } };
const note = "2.1 Acorns. An acorn pays for two shovels.";

async function corrected(limits = { candidates: 1, best: 1 }) {
  const made = await askingTable({ model: { write: () => said }, limits });
  await errata(made.maya, made.game, note);
  await read(made.maya, made.game);
  return made;
}

describe("errata", () => {
  test("the note comes with the Rule it corrects, to the model and to the phone", async () => {
    const { maya, game, ollama } = await corrected();
    const question = await askAndHear(maya, game, "What pays for a dig with an acorn?");
    const [rule, correction] = question.found;
    expect([rule!.title, correction!.book.name]).toEqual(["Acorns", "Errata"]);
    expect(rule!.correctedBy).toEqual([{ id: correction!.id, book: "Errata", text: expect.stringContaining("two shovels") }]);
    expect(question.answer!.cites).toEqual([rule!.id, correction!.id]);
    expect(ollama.chats[0]!.messages[1]!.content).toMatch(/\[1\] Law of Root: .*one dig and no more\.\nCorrected by errata \[2\], which wins over the words above\./s);
  });

  test("looking a Rule up finds it by the new words and shows them in place of the old", async () => {
    const { maya, game } = await corrected();
    const search = async (q: string) => (await maya("GET", `/api/rules/search?game=${game}&q=${q}`)).body.rules;
    const acorns = (await search("shovels")).find((hit: { title: string; book: { name: string } }) => hit.book.name === "Law of Root");
    expect(acorns).toMatchObject({ title: "Acorns", correctedBy: "Errata", snippet: expect.stringContaining("two shovels") });
    expect(acorns.snippet).not.toContain("no more");
    expect((await search("digging")).every((hit: object) => !("correctedBy" in hit))).toBe(true);
  });
});

describe("a faction's exception", () => {
  const lines = [
    heading("1. The Burrow"),
    item("1.1 Rulers. Whoever has the most moles rules it; a tie means nobody does."),
    item("1.2 Digging. Dig once a turn."),
    heading("2. Factions"),
    heading("2.1 Badger Clan"),
    item("2.1.1 Stubborn. Badgers win ties, unlike 1.1 above."),
  ];

  test("is supplied and cited with the general Rule it changes", async () => {
    const { maya, game, ollama } = await askingTable({ lines, model: { write: () => ({ ...said, cited: [1] }) }, limits: { best: 1, linked: 0 } });
    const question = await askAndHear(maya, game, "Stubborn badgers");
    expect(question.found.map((rule) => rule.title)).toEqual(["Stubborn", "Rulers"]);
    expect(question.answer!.cites).toEqual(question.found.map((rule) => rule.id));
    expect(ollama.chats[0]!.messages[1]!.content).toContain("Changes the general Rule [2] for this faction or character.");
  });

  test("the number of general Rules added can be adjusted", async () => {
    const { maya, game, ollama } = await askingTable({ lines, limits: { best: 1, linked: 0, general: 0 } });
    expect((await askAndHear(maya, game, "Stubborn badgers")).found.map((rule) => rule.title)).toEqual(["Stubborn"]);
    expect(ollama.chats[0]!.messages[1]!.content).not.toContain("Changes the general Rule");
  });
});
