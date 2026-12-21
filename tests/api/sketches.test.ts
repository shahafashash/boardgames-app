// Sketches: the picture that follows an answer, from a second call to a fake model.
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { DatabaseSync } from "node:sqlite";
import type { Answer, Chat, FoundRule, Question } from "../../src/shared/chats.ts";
import { describe as inWords } from "../../src/shared/sketches.ts";
import { checkDrawing, pointsBack, SHAPES, wanted } from "../../src/server/sketches/kinds.ts";
import { openSketches, sketchesMigrations, type Answered } from "../../src/server/sketches/index.ts";
import { openModelQueue } from "../../src/server/queue/index.ts";
import type { ServerOptions } from "../../src/server/app.ts";
import { askAndHear, ask, askingTable, type ModelOptions } from "./chat.ts";
import { listen } from "./live.ts";
import { app, freshDataDir, phone } from "./phone.ts";
import type { Phone } from "./rulebook.ts";

const base = {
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
const flow = {
  title: "Ruling a burrow",
  phases: [{ name: "Count", steps: [{ label: "Count the moles" }, { label: "Tied?", decision: true, if_yes_go_to: "Count" }] }],
  repeats: "Count",
  ends_when: "the burrows are full",
};
const scene = {
  title: "A burrow at dusk",
  rows: [
    { name: "Hand", objects: [{ id: "deck", type: "pile", label: "Draw pile", count: 12 }, { id: "hand", type: "card", label: "Hand", count: 3 }] },
    { name: "Board", objects: [{ id: "clearing", type: "clearing", label: "Fox clearing" }, { id: "w", type: "warrior", label: "Moles", count: 4 }] },
  ],
  arrows: [{ from: "deck", to: "hand", label: "draw" }],
};
const anatomy = {
  title: "A faction board",
  parts: [
    { label: "Reserve", region: "left", note: "Warriors not yet placed" },
    { label: "Track", region: "top", note: "Counts points" },
  ],
};
const table = { title: "Clans", columns: ["Clan", "Ties"], rows: [["Moles", "No ruler"], ["Badgers", "Rule"]] };

const withVisual = (kind: string) => ({ ...base, visual: { kind, brief: "how a burrow is ruled" } });
/** Whether this call asks for a Sketch rather than an answer. */
const drawing = (body: { format: any }) => !("verdict" in body.format.properties);

type Options = { said?: object; drawn?: object | string; model?: ModelOptions } & Partial<ServerOptions>;

const sketching = ({ said = withVisual("flowchart"), drawn = flow, model, ...options }: Options = {}) =>
  askingTable({ model: { write: (body) => (drawing(body) ? drawn : said), ...model }, ...options });

/** The Chat once its last Question's Sketch has ended. */
async function drawn(who: Phone, chatId: number): Promise<Question> {
  const heard = await listen(who, `chat:${chatId}`);
  const chat = await heard.state<Chat>(`chat:${chatId}`, (chat) => expect(["ready", "failed"]).toContain(chat.questions.at(-1)!.sketch?.state));
  heard.stop();
  return chat.questions.at(-1)!;
}

async function askAndDraw(who: Phone, gameId: number, text: string) {
  const asked = await ask(who, gameId, text);
  return drawn(who, asked.body.chatId);
}

/** Something a fake model waits for until the test lets it go. */
function gate() {
  let open!: () => void;
  const opened = new Promise<void>((resolve) => (open = resolve));
  return { open, opened };
}

describe("a Sketch under an answer", () => {
  test("the answer is saved first, then the Sketch is drawn from the cited Rules alone", async () => {
    const held = gate();
    const made = await sketching({ model: { write: async (body) => (drawing(body) ? (await held.opened, flow) : withVisual("flowchart")) } });
    const asked = await ask(made.maya, made.game, "Who rules a tied burrow?");
    const heard = await listen(made.maya, `chat:${asked.body.chatId}`);
    const before = await heard.state<Chat>(`chat:${asked.body.chatId}`, (chat) => expect(chat.questions[0]!.sketch?.state).toBe("drawing"));
    heard.stop();
    expect(before.questions[0]).toMatchObject({ state: "answered", answer: { verdict: "No one" }, sketch: { drawing: null } });

    held.open();
    const question = await drawn(made.maya, asked.body.chatId);
    expect(question.sketch).toEqual({
      state: "ready",
      drawing: {
        kind: "flowchart",
        title: "Ruling a burrow",
        phases: [{ name: "Count", steps: [{ label: "Count the moles", decision: false, goTo: "" }, { label: "Tied?", decision: true, goTo: "Count" }] }],
        repeats: "Count",
        endsWhen: "the burrows are full",
      },
    });

    const call = made.ollama.chats.at(-1)!;
    expect(Object.keys(call.format.properties)).toEqual(["title", "phases", "repeats", "ends_when"]);
    expect(call.options.num_predict).toBe(900);
    const cited = question.found.filter((rule) => question.answer!.cites.includes(rule.id));
    const [system, user] = call.messages;
    for (const rule of cited) expect(system!.content).toContain(rule.title);
    for (const rule of question.found.filter((one) => !cited.includes(one))) expect(system!.content).not.toContain(`${rule.number} ${rule.title}`);
    expect(system!.content).toContain("about Root.");
    expect(system!.content).toContain("never add things they don't say");
    expect(system!.content).toContain(`${cited[0]!.book.name}: ${cited[0]!.number}`);
    expect(user!.content).toBe("Question: Who rules a tied burrow?\nWhat to draw: how a burrow is ruled");
  });

  test("a comparison is drawn as a table, and a Caption gets its Sketch like a Verdict", async () => {
    const made = await sketching({ said: { ...withVisual("grid"), verdict: "", caption: "The clans" }, drawn: table });
    const question = await askAndDraw(made.maya, made.game, "Compare the clans");
    expect(question.answer).toMatchObject({ kind: "caption", caption: "The clans" });
    expect(question.sketch).toEqual({ state: "ready", drawing: { kind: "grid", ...table } });
  });

  test("no Sketch where nothing is ruled, none wanted, or a kind the app can't draw yet", async () => {
    let said: object = base;
    const made = await askingTable({ model: { write: () => said } });
    for (const next of [base, withVisual("none"), { ...withVisual("flowchart"), answerable: false, coverage: "gap", verdict: "" }]) {
      said = next;
      const question = await askAndHear(made.maya, made.game, "Who rules a tied burrow?");
      expect(question.sketch).toBeNull();
    }
    expect(made.ollama.chats).toHaveLength(3);
  });

  test.each([
    ["isn't JSON", "Here is your flowchart!"],
    ["has nothing to draw", { title: "Empty", phases: [], repeats: "" }],
  ])("a Sketch that %s leaves the answer as it was and says it failed", async (_name, written) => {
    const made = await sketching({ drawn: written });
    const question = await askAndDraw(made.maya, made.game, "Who rules a tied burrow?");
    expect(question).toMatchObject({ state: "answered", answer: { verdict: "No one" }, sketch: { state: "failed", drawing: null } });
  });

  test("a model that breaks while drawing leaves the answer and says it failed", async () => {
    const made = await sketching({ model: { crash: (body) => drawing(body) } });
    const question = await askAndDraw(made.maya, made.game, "Who rules a tied burrow?");
    expect(question).toMatchObject({ state: "answered", sketch: { state: "failed" } });
  });

  test("every Question that arrives while a Sketch is drawn goes first, and the Sketch is drawn after", async () => {
    const held = gate();
    let sketches = 0;
    const made = await sketching({
      model: {
        write: async (body) => {
          if (!drawing(body)) return body.messages.at(-1)!.content.includes("Question: Digging?") ? base : withVisual("flowchart");
          // The first two drawings never end by themselves.
          if (++sketches <= 2) await held.opened;
          return flow;
        },
      },
    });
    const first = await ask(made.maya, made.game, "Who rules a tied burrow?");
    await expect.poll(() => sketches).toBe(1);
    const second = await askAndHear(made.maya, made.game, "Digging?");
    expect(second.state).toBe("answered");
    // Drawn anew, and put aside again for the next.
    await expect.poll(() => sketches).toBe(2);
    const third = await askAndHear(made.maya, made.game, "Digging?");
    expect(third.state).toBe("answered");
    await expect.poll(async () => (await chatOf(made.maya, first.body.chatId)).questions[0]!.sketch?.state).toBe("ready");
    expect(sketches).toBe(3);
    held.open();
  });
});

async function chatOf(who: Phone, chatId: number) {
  const heard = await listen(who, `chat:${chatId}`);
  const chat = await heard.state<Chat>(`chat:${chatId}`, () => {});
  heard.stop();
  return chat;
}

describe("asking for a Sketch", () => {
  test("a follow-up that asks to draw the last answer keeps it, even where its own words find other Rules", async () => {
    const made = await sketching();
    const first = await askAndDraw(made.maya, made.game, "Who rules a tied burrow?");
    const asked = await ask(made.maya, made.game, "Draw that for me", { follows: first.id });
    await drawn(made.maya, asked.body.chatId);
    const answer = made.ollama.chats.filter((call) => !drawing(call)).at(-1)!;
    expect(answer.messages.at(-1)!.content).toContain("Earlier Question: Who rules a tied burrow?");
    expect(answer.messages.at(-1)!.content).toContain("Follow-up Question: Draw that for me");
    expect(made.ollama.embedded.at(-1)![0]).toContain("Who rules a tied burrow? Draw that for me");
  });

  test.each([
    ["Draw the order of a turn", "flowchart"],
    ["Sketch how digging goes", "flowchart"],
    ["A diagram of digging?", "flowchart"],
    ["Can I see a flow chart?", "flowchart"],
    ["A flowchart of digging?", "flowchart"],
    ["  Draw me a turn", "flowchart"],
    ["  Please sketch how a burrow fills", "flowchart"],
    ["A diagram of the differences between the clans", "grid"],
    ["Show me how the Moles differ from the Badgers", "grid"],
    ["Please draw me moles versus badgers", "grid"],
    ["Could you show us a turn?", "flowchart"],
    ["Could you draw how a burrow fills?", "flowchart"],
    ["A chart comparing the clans", "grid"],
  ])("“%s” gets a %s though the model saw no use in one", (question, kind) => {
    expect(wanted(question, { kind: "verdict", sketch: { kind: "none", brief: "" } })).toBe(kind);
  });

  test.each([
    "Can I draw a card twice?",
    "Draw the top card first?",
    "If I draw it, must I play it?",
    "Do I show my hand?",
    "What does the picture on a card mean?",
    "When do the Moles show me their acorns?",
    "When do we draw a new round?",
  ])("“%s” is about the game, not a request for a picture", (question) => {
    expect(wanted(question, { kind: "verdict", sketch: { kind: "none", brief: "" } })).toBeNull();
  });

  test("otherwise the model's kind stands, and only under something ruled or shown", () => {
    const sketch = (kind: "none" | "flowchart" | "grid" | "scene" | "anatomy") => ({ kind, brief: "" });
    expect(wanted("How does digging go?", { kind: "verdict", sketch: sketch("none") })).toBeNull();
    expect(wanted("Compare them", { kind: "verdict", sketch: sketch("none") })).toBeNull();
    expect(wanted("How does digging go?", { kind: "caption", sketch: sketch("grid") })).toBe("grid");
    expect(wanted("How is the table set?", { kind: "verdict", sketch: sketch("scene") })).toBe("scene");
    expect(wanted("What is on the card?", { kind: "caption", sketch: sketch("anatomy") })).toBe("anatomy");
    expect(wanted("How is the table set?", { kind: "not-covered", sketch: sketch("scene") })).toBeNull();
    expect(wanted("Draw it", { kind: "not-covered", sketch: sketch("flowchart") })).toBeNull();
    expect(wanted("Draw it", { kind: "ask-back", sketch: sketch("flowchart") })).toBeNull();
  });
});

describe("what may be drawn", () => {
  const check = (said: unknown, kind: "flowchart" | "grid" | "scene" | "anatomy" = "flowchart") => checkDrawing(kind, typeof said === "string" ? said : JSON.stringify(said));
  const steps = (...labels: string[]) => labels.map((label) => ({ label }));

  test("a flowchart needs two steps, and empty steps and phases are left out", () => {
    expect(check("nonsense")).toBeNull();
    expect(check("null")).toBeNull();
    expect(check({})).toBeNull();
    expect(check({ phases: "Dig" })).toBeNull();
    expect(check({ phases: [null, { name: "Dig", steps: steps("Dig") }] })).toBeNull();
    expect(check({ phases: [{ steps: [null, ...steps("Dig", "  ", "Fill")] }, { name: "Nothing", steps: [] }] })).toEqual({
      kind: "flowchart",
      title: "",
      phases: [{ name: "", steps: [{ label: "Dig", decision: false, goTo: "" }, { label: "Fill", decision: false, goTo: "" }] }],
      repeats: "",
      endsWhen: "",
    });
  });

  test("arrows lead only to what is drawn, whatever its case", () => {
    const chart = check({
      title: "Turn [2]",
      phases: [
        { name: "Dig", steps: [{ label: "Dig [1]", decision: true, if_yes_go_to: "fill" }, { label: "Rest", decision: true, if_yes_go_to: "the pub" }, { label: "Wash", decision: "yes", if_yes_go_to: "Fill" }] },
        { name: "Fill", steps: [{ label: "Fill", decision: true, if_yes_go_to: "REST" }] },
      ],
      repeats: "dig",
    });
    expect(chart).toMatchObject({
      title: "Turn",
      repeats: "Dig",
      phases: [{ steps: [{ label: "Dig", decision: true, goTo: "Fill" }, { goTo: "" }, { label: "Wash", decision: false, goTo: "" }] }, { steps: [{ goTo: "Rest" }] }],
    });
    expect(check({ phases: [{ name: "Dig", steps: steps("Dig", "Fill") }], repeats: "Fill" })).toMatchObject({ repeats: "" });
  });

  test("a model running on is cut to size", () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => ({ label: `Step ${i}` }));
    const chart = check({ title: "x".repeat(200), phases: Array.from({ length: 7 }, () => ({ name: "Dig", steps: many(9) })) });
    expect(chart).toMatchObject({ title: `${"x".repeat(89)}…` });
    const { phases } = chart as { phases: { steps: unknown[] }[] };
    expect(phases).toHaveLength(6);
    expect(phases[0]!.steps).toHaveLength(8);
    expect(check({ title: "x".repeat(90), phases: [{ steps: many(2) }] })).toMatchObject({ title: "x".repeat(90) });
  });

  test("a comparison keeps only rows that fit two to five columns", () => {
    const grid = (columns: string[], rows: unknown) => check({ title: "T", columns, rows }, "grid");
    expect(grid(["a"], [["1"]])).toBeNull();
    expect(grid(["a", "b", "c", "d", "e", "f"], [["1", "2", "3", "4", "5", "6"]])).toBeNull();
    expect(grid(["a", "b"], [["1"], ["1", "2", "3"], ["", ""], "no"])).toBeNull();
    expect(grid(["a", "b", "c", "d", "e"], [["1", "2", "3", "4", "5"]])).toMatchObject({ rows: [["1", "2", "3", "4", "5"]] });
    expect(grid(["a", "b"], [["1", ""], ["x"]])).toEqual({ kind: "grid", title: "T", columns: ["a", "b"], rows: [["1", ""]] });
    expect((grid(["a", "b"], Array.from({ length: 9 }, () => ["1", "2"])) as { rows: unknown[] }).rows).toHaveLength(8);
    expect(check({ columns: ["a", "b"] }, "grid")).toBeNull();
  });

  test("a Sketch is said in words", () => {
    expect(
      inWords({
        kind: "flowchart",
        title: "A turn",
        phases: [
          { name: "Dig", steps: [{ label: "Dig", decision: false, goTo: "" }, { label: "Tied?", decision: true, goTo: "Dig" }] },
          { name: "", steps: [{ label: "Rest.", decision: false, goTo: "" }] },
        ],
        repeats: "Dig",
        endsWhen: "the acorns run out",
      }),
    ).toBe("Flowchart. A turn. Dig: Dig, then Tied? (if yes, go to Dig). Rest. Then back to Dig. Ends when the acorns run out.");
    expect(inWords({ kind: "flowchart", title: "", phases: [], repeats: "", endsWhen: "" })).toBe("Flowchart.");
    const step = (label: string) => ({ label, decision: false, goTo: "" });
    expect(inWords({ kind: "flowchart", title: "", phases: [{ name: "Night", steps: [step("night")] }, { name: "Dig", steps: [step("Dig"), step("Rest")] }], repeats: "", endsWhen: "" })).toBe(
      "Flowchart. night. Dig: Dig, then Rest.",
    );
    expect(inWords({ kind: "flowchart", title: "", phases: [{ name: "Night", steps: [step("Rest")] }], repeats: "", endsWhen: "" })).toBe("Flowchart. Night: Rest.");
    expect(inWords({ kind: "grid", ...table })).toBe("Comparison. Clans. Moles, Ties: No ruler. Badgers, Ties: Rule.");
  });
});

describe("a table scene and the parts of a component", () => {
  const check = (said: unknown, kind: "scene" | "anatomy") => checkDrawing(kind, typeof said === "string" ? said : JSON.stringify(said));

  test("a scene and a component are drawn from their own shapes, under a Verdict or a Caption", async () => {
    const made = await sketching({ said: withVisual("scene"), drawn: scene });
    const first = await askAndDraw(made.maya, made.game, "How is a burrow set up?");
    expect(first.sketch).toMatchObject({ state: "ready", drawing: { kind: "scene", title: "A burrow at dusk" } });
    expect(Object.keys(made.ollama.chats.at(-1)!.format.properties)).toEqual(["title", "rows", "arrows"]);

    const parts = await sketching({ said: { ...withVisual("anatomy"), verdict: "", caption: "A faction board" }, drawn: anatomy });
    const second = await askAndDraw(parts.maya, parts.game, "What is on a faction board?");
    expect(second.answer).toMatchObject({ kind: "caption" });
    expect(second.sketch).toMatchObject({ state: "ready", drawing: { kind: "anatomy", parts: [{ label: "Reserve", region: "left" }, { label: "Track", region: "top" }] } });
    expect(Object.keys(parts.ollama.chats.at(-1)!.format.properties)).toEqual(["title", "parts"]);
  });

  test("a scene keeps its rows, counts and arrows, and is cut to what a phone holds", () => {
    expect(check(scene, "scene")).toEqual({
      kind: "scene",
      title: "A burrow at dusk",
      rows: [
        { name: "Hand", objects: [{ type: "pile", label: "Draw pile", count: 12 }, { type: "card", label: "Hand", count: 3 }] },
        { name: "Board", objects: [{ type: "clearing", label: "Fox clearing", count: 0 }, { type: "warrior", label: "Moles", count: 4 }] },
      ],
      arrows: [{ from: "Draw pile", to: "Hand", label: "draw" }],
    });
    const object = (i: number) => ({ id: `o${i}`, type: "card", label: `Card ${i}` });
    const big = check({ rows: Array.from({ length: 6 }, () => ({ name: "Row", objects: Array.from({ length: 8 }, (_, i) => object(i)) })), arrows: Array.from({ length: 12 }, (_, i) => ({ from: "o0", to: "o1", label: `l${i}` })) }, "scene") as {
      rows: { objects: unknown[] }[];
      arrows: unknown[];
    };
    expect(big.rows).toHaveLength(4);
    expect(big.rows[0]!.objects).toHaveLength(6);
    expect(big.arrows).toHaveLength(8);
  });

  test("an object of a kind nobody knows is still drawn, and an arrow to nothing is left out", () => {
    const drawn = check(
      {
        rows: [{ name: "", objects: [{ id: "A", type: "Spaceship", label: "Odd thing", count: -2 }, { id: "b", type: "DIE", label: "Die", count: 2.7 }, { id: "c", type: "token", label: "" }, null] }, { name: "x", objects: [] }, "no"],
        arrows: [{ from: "a", to: "B", label: "rolls" }, { from: "a", to: "zzz" }, { from: "zzz", to: "b" }, { from: "a", to: "a" }, { from: "a", to: "b", label: "rolls" }, null, { to: "a" }],
      },
      "scene",
    );
    expect(drawn).toMatchObject({
      rows: [{ objects: [{ type: "other", label: "Odd thing", count: 0 }, { type: "die", label: "Die", count: 2 }] }],
      arrows: [{ from: "Odd thing", to: "Die", label: "rolls" }],
    });
    expect((drawn as { arrows: unknown[] }).arrows).toHaveLength(1);
  });

  test("a scene with no object, or nothing drawn at all, is no drawing", () => {
    expect(check("nonsense", "scene")).toBeNull();
    expect(check({ rows: [{ objects: [{ id: "a", type: "card", label: "" }] }] }, "scene")).toBeNull();
    expect(check({ rows: "no" }, "scene")).toBeNull();
    expect(check({}, "scene")).toBeNull();
  });

  test("an arrow goes to the first object that has the name", () => {
    const drawn = check({ rows: [{ objects: [{ id: "x", type: "card", label: "Card" }, { id: "x", type: "card", label: "Card again" }, { type: "pile", label: "Pile" }] }], arrows: [{ from: "x", to: "Pile" }] }, "scene");
    expect(drawn).toMatchObject({ arrows: [{ from: "Card", to: "Pile" }] });
  });

  test("a component is its parts by region, each with its note", () => {
    expect(check(anatomy, "anatomy")).toEqual({
      kind: "anatomy",
      title: "A faction board",
      parts: [
        { label: "Reserve", region: "left", note: "Warriors not yet placed" },
        { label: "Track", region: "top", note: "Counts points" },
      ],
    });
    const drawn = check({ parts: [{ label: "Hub", region: "MIDDLE", note: "" }, { label: "Edge", region: " Bottom " }, { label: "", region: "top" }, null, { label: "x".repeat(200), region: "top" }] }, "anatomy") as { parts: any[] };
    expect(drawn.parts.map((part) => [part.label.slice(0, 5), part.region, part.note])).toEqual([["Hub", "center", ""], ["Edge", "bottom", ""], ["xxxxx", "top", ""]]);
    expect(check({ parts: [{ label: "Alone", region: "top" }] }, "anatomy")).toBeNull();
    expect(check({ parts: "no" }, "anatomy")).toBeNull();
    expect((check({ parts: Array.from({ length: 12 }, (_, i) => ({ label: `P${i}`, region: "top" })) }, "anatomy") as { parts: unknown[] }).parts).toHaveLength(8);
  });

  test("they are said in words", () => {
    expect(inWords(check(scene, "scene") as never)).toBe("Table scene. A burrow at dusk. Hand: Draw pile (12), Hand (3). Board: Fox clearing, Moles (4). Draw pile to Hand: draw.");
    expect(inWords(check(anatomy, "anatomy") as never)).toBe("Component. A faction board. Reserve, on the left: Warriors not yet placed. Track, at the top: Counts points.");
    expect(inWords({ kind: "scene", title: "", rows: [{ name: "", objects: [{ type: "card", label: "Card", count: 0 }] }], arrows: [{ from: "Card", to: "Card 2", label: "" }] })).toBe("Table scene. Card. Card to Card 2.");
    expect(inWords({ kind: "anatomy", title: "", parts: [{ label: "Hub", region: "center", note: "" }, { label: "Foot", region: "bottom", note: "" }, { label: "Side", region: "right", note: "" }] })).toBe(
      "Component. Hub, in the middle. Foot, at the bottom. Side, on the right.",
    );
  });
});

describe("a Sketch that outlives what it was for", () => {
  test("a Game removed while its Question is answered gets no Sketch and no error", async () => {
    const held = gate();
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    onTestFinished(() => errors.mockRestore());
    const made = await sketching({ model: { write: async (body) => (drawing(body) ? flow : (await held.opened, withVisual("flowchart"))) } });
    await ask(made.maya, made.game, "Who rules a tied burrow?");
    await expect.poll(() => made.ollama.chats.length).toBe(1);
    expect((await made.maya("POST", "/api/games/remove", { id: made.game })).status).toBeLessThan(300);
    held.open();
    const next = await made.maya("POST", "/api/games", { name: "Wingspan", minPlayers: 1, maxPlayers: 5 });
    expect(next.status).toBe(201);
    expect(made.ollama.chats).toHaveLength(1);
    expect(errors).not.toHaveBeenCalled();
  });

  test("one the app closed on is said to have failed after a restart", async () => {
    const dataDir = await freshDataDir();
    const made = await sketching({ model: { write: (body) => (drawing(body) ? new Promise<object>(() => {}) : withVisual("flowchart")) }, dataDir });
    const asked = await ask(made.maya, made.game, "Who rules a tied burrow?");
    await expect.poll(() => made.ollama.chats.length).toBe(2);
    await made.server.close();
    const again = await app({ dataDir });
    const maya = phone(again.url);
    await maya("POST", "/api/sign-ins", { memberId: 1, pin: "4711" });
    expect((await chatOf(maya, asked.body.chatId)).questions[0]).toMatchObject({ state: "answered", sketch: { state: "failed", drawing: null } });
  });
});

describe("what the model is asked to fill", () => {
  const text = { type: "string" };

  test("a scene and a component are asked for in their own shapes", () => {
    const types = ["card", "pile", "mat", "enemy", "token", "die", "warrior", "clearing", "other"];
    expect(SHAPES.scene.format).toEqual({
      type: "object",
      properties: {
        title: text,
        rows: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: text,
              objects: { type: "array", items: { type: "object", properties: { id: text, type: { type: "string", enum: types }, label: text, count: { type: "integer" } }, required: ["id", "type", "label"] } },
            },
            required: ["objects"],
          },
        },
        arrows: { type: "array", items: { type: "object", properties: { from: text, to: text, label: text }, required: ["from", "to"] } },
      },
      required: ["title", "rows", "arrows"],
    });
    expect(SHAPES.anatomy.format).toEqual({
      type: "object",
      properties: {
        title: text,
        parts: { type: "array", items: { type: "object", properties: { label: text, region: { type: "string", enum: ["top", "left", "center", "right", "bottom"] }, note: text }, required: ["label", "region"] } },
      },
      required: ["title", "parts"],
    });
    expect(SHAPES.scene.guide).toContain("1-4 rows, up to 6 things in a row");
    expect(SHAPES.anatomy.guide).toContain("2-8 parts");
  });

  test("is the spec's shape for each kind, with no positions, and how to fill it", () => {
    expect(SHAPES.flowchart.format).toEqual({
      type: "object",
      properties: {
        title: text,
        phases: {
          type: "array",
          items: {
            type: "object",
            properties: { name: text, steps: { type: "array", items: { type: "object", properties: { label: text, decision: { type: "boolean" }, if_yes_go_to: text }, required: ["label"] } } },
            required: ["name", "steps"],
          },
        },
        repeats: text,
        ends_when: text,
      },
      required: ["title", "phases", "repeats"],
    });
    expect(SHAPES.grid.format).toEqual({
      type: "object",
      properties: { title: text, columns: { type: "array", items: text }, rows: { type: "array", items: { type: "array", items: text } } },
      required: ["title", "columns", "rows"],
    });
    expect(SHAPES.flowchart.guide).toContain("phases in order");
    expect(SHAPES.grid.guide).toContain("First column names the things compared.");
  });

  test("only a request that points at what was said is read with it", () => {
    expect(pointsBack("Draw that for me")).toBe(true);
    expect(pointsBack("Can you put it in a diagram?")).toBe(true);
    expect(pointsBack("Draw me a turn")).toBe(false);
    expect(pointsBack("Is that allowed?")).toBe(false);
  });

  test("a label cut short ends on a word, not a space", () => {
    const chart = checkDrawing("flowchart", JSON.stringify({ title: `${"x".repeat(88)} yyy`, phases: [{ steps: [{ label: "Dig" }, { label: "Fill" }] }] }));
    expect(chart!.title).toBe(`${"x".repeat(88)}…`);
  });
});

/** The Sketches alone, over a database that has only what they need. */
function sketchbook(write: (signal: AbortSignal) => Promise<string> = async () => JSON.stringify(flow)) {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON; CREATE TABLE questions (id INTEGER PRIMARY KEY); INSERT INTO questions VALUES (1);");
  for (const migration of sketchesMigrations) db.exec(migration.sql as string);
  let time = Date.parse("2026-12-18T21:00:00Z");
  const queue = openModelQueue();
  const calls: { messages: { content: string }[] }[] = [];
  const told: (string | undefined)[] = [];
  const rules: Record<number, object> = {
    7: { book: { name: "Law" }, rule: { number: "1.1", title: "Rulers", text: "Most moles rule.", subs: [{ mark: "a)", text: "A tie rules nothing." }] } },
    8: { book: { name: "Errata" }, rule: { number: null, title: "Digging", text: "", subs: [] } },
  };
  const parts = {
    queue,
    ollama: {
      chat: async (asked: { messages: { content: string }[] }, signal: AbortSignal) => {
        calls.push(asked);
        time += 7400;
        return write(signal);
      },
    },
    rulebooks: { rule: (id: number) => (rules[id] ?? null) as never },
    changed: () => void told.push(sketches.of(1)?.state),
  };
  const now = () => new Date(time);
  const sketches = openSketches(db, now, parts);
  onTestFinished(() => queue.close());
  const note = (id: number, words: string) => ({ id, correctedBy: [{ id: 0, book: "Errata", text: words }] }) as FoundRule;
  const about = (cites: number[], brief = "the turn"): Answered => ({
    questionId: 1,
    game: "Root",
    text: "Draw me a turn",
    answer: { kind: "verdict", cites, sketch: { kind: "flowchart", brief } } as Answer,
    found: [note(7, "Fewest moles rule."), note(9, "Not cited.")],
  });
  const seconds = () => (db.prepare("SELECT seconds FROM sketches").get() as { seconds: number | null }).seconds;
  return { db, queue, sketches, calls, told, about, seconds, reopen: () => openSketches(db, now, parts) };
}

describe("the second call", () => {
  test("is given each cited Rule whole, with the errata on it, and tells the phones as it goes", async () => {
    const book = sketchbook();
    expect(book.sketches.of(1)).toBeNull();
    book.sketches.answered(book.about([7, 99, 8], ""));
    await expect.poll(() => book.sketches.of(1)?.state).toBe("ready");
    const [system, user] = book.calls[0]!.messages;
    expect(system!.content.split("Rules:\n")[1]).toBe(
      "Law: 1.1 Rulers\nMost moles rule.\na) A tie rules nothing.\nCorrected by errata, which wins over the words above: Fewest moles rule.\n\nErrata: Digging",
    );
    expect(user!.content).toBe("Question: Draw me a turn\nWhat to draw: Draw me a turn");
    expect(book.told).toEqual(["queued", "drawing", "ready"]);
    expect(book.seconds()).toBe(7);
  });

  test("is not made when the cited Rules are gone", async () => {
    const book = sketchbook();
    book.sketches.answered(book.about([99]));
    await expect.poll(() => book.sketches.of(1)?.state).toBe("failed");
    expect(book.calls).toHaveLength(0);
  });

  test("that fails is logged, timed and marked so", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    onTestFinished(() => errors.mockRestore());
    const broke = new Error("no memory");
    const book = sketchbook(() => Promise.reject(broke));
    book.sketches.answered(book.about([7]));
    await expect.poll(() => book.sketches.of(1)?.state).toBe("failed");
    expect(errors).toHaveBeenCalledWith(broke);
    expect(book.seconds()).toBe(7);
  });

  test("ended by the app closing is left for the next start to mark, with nothing logged", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    onTestFinished(() => errors.mockRestore());
    const book = sketchbook((signal) => new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error("aborted")))));
    book.sketches.answered(book.about([7]));
    await expect.poll(() => book.calls.length).toBe(1);
    book.queue.close();
    await new Promise((resolve) => setImmediate(resolve));
    expect(book.sketches.of(1)).toEqual({ state: "drawing", drawing: null });
    expect(errors).not.toHaveBeenCalled();
    expect(book.reopen().of(1)).toEqual({ state: "failed", drawing: null });
  });

  test("a finished Sketch is still there after a restart", async () => {
    const book = sketchbook();
    book.sketches.answered(book.about([7]));
    await expect.poll(() => book.sketches.of(1)?.state).toBe("ready");
    expect(book.reopen().of(1)?.state).toBe("ready");
  });

  test("no longer watches the line once it has ended", async () => {
    const book = sketchbook();
    const stopped = vi.fn();
    const watch = book.queue.watch;
    book.queue.watch = (heard) => {
      const stop = watch(heard);
      return () => (stopped(), stop());
    };
    book.sketches.answered(book.about([7]));
    await expect.poll(() => stopped.mock.calls.length).toBe(1);
  });
});
