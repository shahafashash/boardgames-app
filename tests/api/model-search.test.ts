// Which Rules the model is given for a Question, and how it is asked.
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { fakeOllama } from "../fakes/ollama.ts";
import { askAndHear, askingTable, fakeReranker, MODELS } from "./chat.ts";
import { app, freshDataDir, phone } from "./phone.ts";
import { attach, heading, item, read, rulebook } from "./rulebook.ts";

const titles = (question: { found: { title: string }[] }) => question.found.map((rule) => rule.title);

/** Many Rules about moles, numbered 1.1 onwards. */
const many = (count: number, words = "moles burrow") => [heading("1. Clauses"), ...Array.from({ length: count }, (_, i) => item(`1.${i + 1} Clause${i}. About ${words}, number ${i}.`, { page: 2 + Math.floor(i / 20) }))];

describe("the Rules a Question is answered from", () => {
  test("come only from its own Game", async () => {
    const { maya, game, ollama } = await askingTable();
    const other = (await maya("POST", "/api/games", { name: "Wingspan", minPlayers: 1, maxPlayers: 5 })).body.game.id;
    await attach(maya, other, rulebook([heading("1. Birds"), item("1.1 Moles. A tied burrow goes to the oldest bird.")]), "Birds.pdf");
    await read(maya, other);
    const question = await askAndHear(maya, game, "Who rules a tied burrow of moles?");
    expect(titles(question)).not.toContain("Moles");
    expect(new Set(question.found.map((rule) => rule.book.name))).toEqual(new Set(["Law of Root"]));
    expect(ollama.chats[0]!.messages.at(-1)!.content).not.toContain("oldest bird");
  });

  test("are the ones the reranker likes best, and up to two linked ones it also likes", async () => {
    const lines = [
      ...many(12),
      // Each refers to a clause above, and has the Question's words.
      heading("2. Exceptions"),
      item("2.1 Alpha. Moles in a burrow dig twice, despite 1.1 above.", { page: 3 }),
      item("2.2 Beta. Moles in a burrow dig thrice, despite 1.2 above.", { page: 3 }),
      item("2.3 Gamma. Moles in a burrow never dig, despite 1.3 above.", { page: 3 }),
    ];
    const { maya, game } = await askingTable({ lines, limits: { candidates: 12, best: 6 } });
    const question = await askAndHear(maya, game, "moles burrow");
    expect(question.found.length).toBe(8);
  });

  test("never more than the reranker's best when nothing is linked", async () => {
    const { maya, game } = await askingTable({ lines: many(12) });
    expect((await askAndHear(maya, game, "moles burrow")).found).toHaveLength(8);
  });

  test("leave out the least liked when together they would not fit the model's context", async () => {
    const { maya, game } = await askingTable({ lines: many(12, "moles burrow ".repeat(300)) });
    // Eight of 2400 characters are more than there is room for.
    expect((await askAndHear(maya, game, "moles burrow")).found).toHaveLength(7);
  });

  test("what the two searches like best joins them even when the reranker likes it least", async () => {
    const { maya, game } = await askingTable({ lines: many(12), limits: { best: 3, fused: 2 } });
    const found = titles(await askAndHear(maya, game, "moles burrow [rerank:reverse]"));
    expect(found).toHaveLength(5);
    expect(found).toEqual(expect.arrayContaining(["Clause0", "Clause1"]));
  });

  test("the numbers can be adjusted", async () => {
    const { maya, game } = await askingTable({ lines: many(12), limits: { best: 3 } });
    expect((await askAndHear(maya, game, "moles burrow")).found).toHaveLength(3);
  });

  test("a clause that refers to a candidate joins them", async () => {
    // One candidate: the clause the Question's words lead to.
    const { maya, game } = await askingTable({ limits: { candidates: 1 } });
    const question = await askAndHear(maya, game, "Whoever has the most moles rules?");
    expect(titles(question)).toEqual(["Rulers", "Stubborn"]);
  });

  test("naming a faction adds its Rules", async () => {
    const { maya, game } = await askingTable({ limits: { candidates: 1 } });
    expect(titles(await askAndHear(maya, game, "Do acorns help the badger?"))).toContain("Stubborn");
    expect(titles(await askAndHear(maya, game, "Do acorns help the mole?"))).not.toContain("Stubborn");
  });

  test("without the reranker the two searches' own order is used", async () => {
    const { maya, game } = await askingTable({ reranker: ["/nowhere/rerank"], limits: { best: 2 } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const question = await askAndHear(maya, game, "What pays for a dig?");
    expect(question.state).toBe("answered");
    expect(question.found).toHaveLength(2);
    vi.restoreAllMocks();
  });

  test("a reranker that ends or never answers is started again for the next Question", async () => {
    const { maya, game } = await askingTable({ limits: { best: 2 } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await askAndHear(maya, game, "acorns dig [rerank:crash]")).state).toBe("answered");
    expect(titles(await askAndHear(maya, game, "What does an acorn pay for?"))[0]).toBe("Acorns");
    vi.restoreAllMocks();
  });
});

describe("how the model is asked", () => {
  test("fixed instructions first, then the Game, the numbered Rules and the Question, for JSON of the fixed shape", async () => {
    const { maya, game, ollama } = await askingTable();
    const add = (await maya("POST", "/api/expansions", { gameId: game, name: "Riverfolk" })).body.expansion.id;
    await askAndHear(maya, game, "What pays for a dig?");
    await askAndHear(maya, game, "Who rules a tied burrow?", { expansions: [add] });
    const [first, second] = ollama.chats;
    expect(first).toMatchObject({ model: MODELS.model, think: false, stream: true, keep_alive: -1, options: { temperature: 0, num_ctx: 8192, num_predict: 900 } });
    expect(Object.keys(first!.format.properties)).toEqual(["quote", "verdict", "caption", "answer", "coverage", "body", "steps", "sum", "table", "sides", "cases", "cited", "answerable", "ask_back", "suggestion", "visual"]);
    expect(first!.format.properties.cited.items.maximum).toBe((first!.messages[1]!.content.match(/^\[\d+\]/gm) ?? []).length);
    expect(first!.messages[0]!.role).toBe("system");
    expect(second!.messages[0]!.content).toBe(first!.messages[0]!.content);
    expect(first!.messages[1]!.content).toMatch(/^Game: Root\n\nRules:\n\[1\] Law of Root: .*Acorns\nAn acorn pays for one dig/s);
    expect(first!.messages[1]!.content).toMatch(/\n\nQuestion: What pays for a dig\?$/);
    expect(second!.messages[1]!.content).toMatch(/^Game: Root with Riverfolk\n/);
  });

  test("the Verdict is asked from the asker's side", async () => {
    const { maya, game, ollama } = await askingTable();
    await askAndHear(maya, game, "What pays for a dig?");
    expect(ollama.chats[0]!.messages[0]!.content).toContain("when their own side does what loses, they lose; when another side does it, the asker's side gains by it");
  });

  test("the Verdict can be asked for after the explanation instead, to compare the two", async () => {
    const { maya, game, ollama } = await askingTable({ verdictLast: true });
    await askAndHear(maya, game, "What pays for a dig?");
    const { format } = ollama.chats[0]!;
    expect(Object.keys(format.properties).slice(0, 5)).toEqual(["quote", "caption", "answer", "verdict", "coverage"]);
    expect(format.required.slice(0, 4)).toEqual(["quote", "answer", "verdict", "coverage"]);
  });

  test("the shape it must write is the spec's", async () => {
    const { maya, game, ollama } = await askingTable();
    await askAndHear(maya, game, "What pays for a dig?");
    const text = { type: "string" };
    const said = (description: string) => ({ type: "string", description });
    const side = () => ({ type: "object", properties: { text, cited: { type: "integer", minimum: 1, maximum: ollama.chats[0]!.format.properties.cited.items.maximum } }, required: ["text"] });
    expect(ollama.chats[0]!.format).toEqual({
      type: "object",
      properties: {
        quote: said('the sentence(s) from the Rules that settle it, word for word, or ""'),
        verdict: said("a few words, only when the Rules settle it"),
        caption: said("what is shown, only when nothing is ruled on"),
        answer: text,
        coverage: { type: "string", enum: ["full", "part", "gap", "outside"] },
        body: { type: "string", enum: ["text", "steps", "sum", "table", "base_vs_expansion"] },
        steps: { type: "array", items: text, description: "the steps in order, when body is steps" },
        sum: { type: "array", items: { type: "object", properties: { line: text, value: text }, required: ["line", "value"] }, description: "the working, when body is sum" },
        table: { type: "object", properties: { cols: { type: "array", items: text }, rows: { type: "array", items: { type: "array", items: text } } }, required: ["cols", "rows"], description: "when body is table" },
        sides: {
          type: "object",
          properties: { base: side(), expansion: side() },
          required: ["base", "expansion"],
          description: "when body is base_vs_expansion",
        },
        cases: { type: "array", items: { type: "object", properties: { when: text, then: text }, required: ["when", "then"] }, description: 'one per case, when the verdict is "Depends"' },
        cited: { type: "array", items: { type: "integer", minimum: 1, maximum: ollama.chats[0]!.format.properties.cited.items.maximum } },
        answerable: { type: "boolean" },
        ask_back: said('one short question back, or ""'),
        suggestion: said('the "Not from the Rulebook" block, or ""'),
        visual: { type: "object", properties: { kind: { type: "string", enum: ["none", "flowchart", "scene", "anatomy", "grid"] }, brief: text }, required: ["kind", "brief"] },
      },
      required: ["quote", "verdict", "answer", "coverage", "body", "cited", "answerable", "ask_back", "suggestion", "visual"],
    });
  });

  test("a long Rule is given in part, so that eight fit the model's context", async () => {
    const { maya, game, ollama } = await askingTable({ lines: [heading("1. Moles"), item(`1.1 Long. ${"moles ".repeat(1000)}`)] });
    await askAndHear(maya, game, "moles");
    expect(ollama.chats[0]!.messages[1]!.content.length).toBeLessThan(2600);
  });
});

describe("embedding", () => {
  test("a Rulebook is embedded as soon as it is read, once, and kept", async () => {
    const dataDir = await freshDataDir();
    const first = await askingTable({ dataDir, lines: many(40) });
    const inputs = () => first.ollama.embedded.flat();
    await vi.waitFor(() => expect(inputs()).toHaveLength(40));
    // In batches.
    expect(first.ollama.embedded.map((batch) => batch.length)).toEqual([32, 8]);
    await askAndHear(first.maya, first.game, "moles");
    expect(inputs()).toHaveLength(41);
    expect(inputs().at(-1)).toMatch(/^Instruct: .*\nQuery: moles$/);
    await first.server.close();

    // The next night the vectors are in the database already.
    const ollama = await fakeOllama();
    onTestFinished(() => void ollama.close());
    const again = await app({ dataDir, ollama: { url: ollama.url, models: MODELS }, reranker: fakeReranker });
    const maya = phone(again.url);
    await maya("POST", "/api/sign-ins", { memberId: 1, pin: "4711" });
    await askAndHear(maya, first.game, "moles");
    expect(ollama.embedded.flat()).toHaveLength(1);
  });
});
