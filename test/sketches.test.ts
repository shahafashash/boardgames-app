import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { heading, rulebookPdf, text, words } from "./docling";
import { createTestApp, type Phone, type TestApp } from "./harness";
import { startModels, type ModelStub } from "./models";
import { layoutSketch } from "@/sketch/kinds";

// Sketches: when the answer says a picture would help (its `visual.kind`), or
// a Member asks for one, a second call to the model fills that kind's schema
// with game objects (never coordinates), and the Sketch is stored on the
// Question and shown after the answer. Fixtures are a made-up "Lantern
// Harbor", never real Rulebook text.

let models: ModelStub;
beforeAll(async () => {
  models = await startModels();
});
afterAll(() => models.close());

let app: TestApp;
let dana: Phone;
let gameId: number;
beforeEach(async () => {
  models.reset();
  app = createTestApp({ ollama: models.url, reranker: { url: models.url } });
  dana = app.phone();
  await dana.post("/api/me", { name: "Dana" });
  gameId = (await dana.post("/api/games", { name: "Lantern Harbor", minPlayers: 2, maxPlayers: 5 })).body.game.id;
});
afterEach(() => app.close());

async function imported(phone: Phone, path: string) {
  for (let i = 0; i < 200; i++) {
    const { body } = await phone.get(path);
    if (body.rulebook?.status !== "importing") return body.rulebook;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error("import never finished");
}

async function acceptedRulebook(whose: string, pdf: ReturnType<typeof rulebookPdf>) {
  await dana.upload(`${whose}/rulebook`, "documents", [pdf]);
  const rulebook = await imported(dana, `${whose}/rulebook`);
  if (rulebook.status === "review") await dana.post(`${whose}/rulebook/accept`);
}

const ROUND_SENTENCE = "Each round has three phases in order: Sail, Fish and Storm.";
const STORM_SENTENCE = "When the storm card is drawn every boat at sea returns to port.";

const harborRules = () =>
  rulebookPdf("Lantern Harbor Rules", [
    [heading("Rounds"), text(`${ROUND_SENTENCE} After the Storm phase a new round begins with Sail. ${words(20)}`)],
    [heading("Fishing"), text(`Sail a boat to an open berth and take one fish token. ${words(20)}`)],
    [heading("Storms"), text(`${STORM_SENTENCE} ${words(20)}`)],
  ]);

const FLOWCHART = {
  title: "A round of Lantern Harbor",
  phases: [
    { name: "Sail", steps: [{ label: "Move a boat to a berth" }] },
    { name: "Fish", steps: [{ label: "Take one fish token" }] },
    { name: "Storm", steps: [{ label: "Storm card drawn?", decision: true, if_yes_go_to: "Boats return to port" }, { label: "Pass the lantern" }, { label: "Boats return to port" }] },
  ],
  repeats: "Sail",
  ends_when: "",
};

/** FLOWCHART as phones receive it. */
const FLOWCHART_STORED = {
  title: "A round of Lantern Harbor",
  phases: [
    { name: "Sail", steps: [{ label: "Move a boat to a berth", decision: false, ifYesGoTo: "" }] },
    { name: "Fish", steps: [{ label: "Take one fish token", decision: false, ifYesGoTo: "" }] },
    {
      name: "Storm",
      steps: [
        { label: "Storm card drawn?", decision: true, ifYesGoTo: "Boats return to port" },
        { label: "Pass the lantern", decision: false, ifYesGoTo: "" },
        { label: "Boats return to port", decision: false, ifYesGoTo: "" },
      ],
    },
  ],
  repeats: "Sail",
  endsWhen: "",
};

const GRID = {
  title: "Berths and the sea",
  columns: ["Place", "Fish", "Storm"],
  rows: [
    ["Berth", "1 token", "safe"],
    ["Sea", "none", "back to port"],
  ],
};

/** Whether a call to the chat model is the Sketch's second call (not an answer). */
const isSketchCall = (body: any) => !body.format.required.includes("quote");

/** The number the model was given a Rule under, in an answer's prompt. */
function numberOf(body: any, label: string): number {
  const prompt: string = body.messages[0].content;
  const found = [...prompt.matchAll(/^\[(\d+)\] (.+)$/gm)].find((m) => m[2] === label);
  if (!found) throw new Error(`${label} was not supplied`);
  return Number(found[1]);
}

type Scripted = { answer?: string; cite?: string; answerable?: boolean; visual?: { kind: string; brief: string } };

/**
 * The stand-in model answers each Question with the next of `answers` (the last
 * repeats) and fills each Sketch with `sketch` (a value, or raw text).
 */
function scripted(answers: Scripted[], sketch: unknown = FLOWCHART) {
  let n = 0;
  models.answerWith((body: any) => {
    if (isSketchCall(body)) return sketch;
    const a = answers[Math.min(n++, answers.length - 1)];
    return {
      quote: "",
      answer: a.answer ?? "Sail, then Fish, then Storm.",
      cited: a.cite ? [numberOf(body, a.cite)] : [],
      answerable: a.answerable ?? true,
      ask_back: "",
      suggestion: "",
      visual: a.visual ?? { kind: "none", brief: "" },
    };
  });
}

const chats = () => models.calls.filter((c) => c.path === "/api/chat");
const sketchCalls = () => chats().filter((c) => isSketchCall(c.body));

/** Ask from a phone; resolves to every `question` push on its stream, until the stream ends. */
async function askAll(phone: Phone, question: string, thread?: number) {
  const path = thread === undefined ? `/api/games/${gameId}/questions` : `/api/threads/${thread}/questions`;
  const feed = await phone.listen(path, "POST", { question });
  return (await feed.rest()).filter((e) => e.event === "question").map((e) => e.data.question);
}

const ask = async (phone: Phone, question: string, thread?: number) => (await askAll(phone, question, thread)).at(-1);

/** The Question once its Sketch is drawn or failed. */
async function finishedSketch(id: number) {
  for (let i = 0; i < 200; i++) {
    const { question } = (await dana.get(`/api/questions/${id}`)).body;
    if (question.sketch?.status === "drawn" || question.sketch?.status === "failed") return question;
    await new Promise((r) => setTimeout(r, 5));
  }
  throw new Error("the Sketch never finished");
}

describe("the answer chooses a Sketch", () => {
  it("an answer whose visual is a flowchart is followed by a second call filling the flowchart schema, and the Sketch arrives after the answer", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Rounds", visual: { kind: "flowchart", brief: "The three phases of a round, looping back to Sail" } }]);

    const pushes = await askAll(dana, "What happens in a round?");

    const answered = pushes.findIndex((q) => q.status === "answered");
    expect(pushes[answered]).toMatchObject({ answer: { answer: "Sail, then Fish, then Storm." }, sketch: { kind: "flowchart", content: null } });
    expect(pushes.at(-1)).toMatchObject({
      status: "answered",
      sketch: { kind: "flowchart", brief: "The three phases of a round, looping back to Sail", status: "drawn", problem: null, content: FLOWCHART_STORED },
    });
    const [call] = sketchCalls();
    expect(call.body.format.required).toEqual(["title", "phases", "repeats"]);
    expect(call.body.format.properties.phases.items.properties.steps.items.required).toEqual(["label", "decision", "if_yes_go_to"]); // the model says of every step whether it branches
    const prompt = call.body.messages.map((m: any) => m.content).join("\n");
    expect(prompt).toContain("The three phases of a round, looping back to Sail");
    expect(prompt).toContain("What happens in a round?");
    expect(prompt).toContain(ROUND_SENTENCE);
    expect(prompt).not.toContain(STORM_SENTENCE); // only the cited Rules
    expect(chats().indexOf(call)).toBe(1); // after the answer
  });

  it('an answer whose visual is "none" draws nothing: no second call', async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Fishing" }]);

    const question = await ask(dana, "How many fish tokens per berth?");

    expect(question).toMatchObject({ status: "answered", sketch: null });
    expect(chats()).toHaveLength(1);
  });

  it("an answer whose visual is a grid gets a grid Sketch", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Fishing", visual: { kind: "grid", brief: "Berth versus sea" } }], GRID);

    const question = await ask(dana, "How do berths and the sea compare?");

    expect(question.sketch).toEqual({ kind: "grid", brief: "Berth versus sea", status: "drawn", problem: null, content: GRID });
    expect(sketchCalls()[0].body.format.required).toEqual(["title", "columns", "rows"]);
  });

  it("the Sketch is stored on the Question and pushed to every phone as part of its Thread", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Rounds", visual: { kind: "flowchart", brief: "A round" } }]);
    const watching = await app.phone().listen();

    const { threadId, id } = await ask(dana, "What happens in a round?");

    let thread = (await watching.next("thread")).thread;
    const statuses = [];
    while (thread.questions[0].sketch?.status !== "drawn") {
      statuses.push(thread.questions[0].sketch?.status ?? null);
      thread = (await watching.next("thread")).thread;
    }
    expect(thread.id).toBe(threadId);
    expect(statuses).toContain("drawing");
    expect(thread.questions[0].sketch.content).toEqual(FLOWCHART_STORED);
    expect((await app.phone().get(`/api/questions/${id}`)).body.question.sketch).toMatchObject({ status: "drawn", content: FLOWCHART_STORED });
    expect((await app.phone().get(`/api/threads/${threadId}`)).body.thread.questions[0].sketch.status).toBe("drawn");
    await watching.close();
  });
});

describe("a Member asks for a Sketch", () => {
  it('a follow-up "can you draw that?" gets a Sketch of the earlier exchange', async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([
      { cite: "Rounds" },
      { answer: "Here is a round as a flowchart.", cite: "Rounds", visual: { kind: "flowchart", brief: "The phases of a round" } },
    ]);
    const { threadId } = await ask(dana, "What happens in a round?");

    const followUp = await ask(dana, "Can you draw that?", threadId);

    expect(followUp).toMatchObject({ threadId, sketch: { kind: "flowchart", status: "drawn", content: FLOWCHART_STORED } });
    const prompt = sketchCalls()[0].body.messages.at(-1).content;
    expect(prompt).toContain("Earlier Question: What happens in a round?");
    expect(prompt).toContain("Question: Can you draw that?");
  });

  it('"Can you draw the start of a turn?" asks for a picture, not about drawing cards: the model is told so, and a Sketch is drawn even if it chose none', async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Rounds", answer: "Each round is Sail, Fish, then Storm." }]);

    const question = await ask(dana, "Can you draw the start of a turn?");

    expect(question).toMatchObject({
      status: "answered",
      answer: { answer: "Each round is Sail, Fish, then Storm." },
      sketch: { kind: "flowchart", brief: "Can you draw the start of a turn?", status: "drawn", content: FLOWCHART_STORED },
    });
    const told = chats()[0].body.messages.at(-1).content;
    expect(told).toMatch(/^Can you draw the start of a turn\?\n/);
    expect(told).toMatch(/picture/);
  });

  it("a picture asked for in other words gets a Sketch, of the kind the model chose when it chose one", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    const asks = [
      "Could you show me how a round goes?",
      "can you please sketch the storm phase",
      "Can you diagram the order of play?",
      "Can you picture a round for me?",
      "Draw me the turn order",
    ];
    for (const text of asks) {
      scripted([{ cite: "Rounds" }]);
      expect((await ask(dana, text)).sketch, text).toMatchObject({ kind: "flowchart", status: "drawn" });
    }
    scripted([{ cite: "Storms" }], SCENE);
    expect((await ask(dana, "Can you show me the storm deck and where it goes?")).sketch).toMatchObject({ kind: "scene", status: "drawn" });
    scripted([{ cite: "Fishing", visual: { kind: "grid", brief: "Berths compared" } }], GRID);
    expect((await ask(dana, "Can you show the berths?")).sketch).toMatchObject({ kind: "grid", brief: "Berths compared", status: "drawn" });
  });

  it("a rules question about drawing or showing cards is not a request for a picture", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    const asks = [
      "Can you draw two cards on your turn?",
      "Can you draw a card from the discard pile?",
      "Can you draw more than five cards?",
      "Can you show your hand to other players?",
      "Can you draw again after the storm?",
      "How many cards do I draw?",
    ];
    for (const text of asks) {
      scripted([{ cite: "Rounds" }]);
      const question = await ask(dana, text);
      expect(question.sketch, text).toBeNull();
      expect(models.calls.filter((c) => c.path === "/api/chat").at(-1)!.body.messages.at(-1).content, text).toBe(text);
    }
    expect(sketchCalls()).toHaveLength(0);
  });

  it("a Member can ask for a Sketch of an answer that has none, and every phone sees it drawn", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Rounds" }]);
    const { id, threadId } = await ask(dana, "What happens in a round?");
    const watching = await app.phone().listen();

    const { status, body } = await dana.post(`/api/questions/${id}/sketch`, { kind: "flowchart" });

    expect(status).toBe(202);
    expect(body.question.sketch).toMatchObject({ kind: "flowchart", brief: "What happens in a round?", status: "waiting" });
    let thread = (await watching.next("thread")).thread;
    while (thread.questions[0].sketch?.status !== "drawn") thread = (await watching.next("thread")).thread;
    expect(thread).toMatchObject({ id: threadId, questions: [{ answer: { answer: "Sail, then Fish, then Storm." }, sketch: { content: FLOWCHART_STORED } }] });
    const [call] = sketchCalls();
    expect(call.body.messages.at(-1).content).toContain("What to draw: What happens in a round?");
    expect(call.body.messages[0].content).toContain(ROUND_SENTENCE);
    await watching.close();
  });

  it("every phone sees a Sketch someone asked for waiting its turn before it is drawn", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Rounds" }]);
    const { id } = await ask(dana, "What happens in a round?");
    const watching = await app.phone().listen();

    await dana.post(`/api/questions/${id}/sketch`, { kind: "flowchart" });

    const statuses: string[] = [];
    while (statuses.at(-1) !== "drawn") statuses.push((await watching.next("thread")).thread.questions[0].sketch.status);
    expect(statuses).toEqual(["waiting", "drawing", "drawn"]);
    await watching.close();
  });

  it("a Member's own brief is tidied; asking for another kind than the answer chose draws the Question, not the answer's brief", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Rounds", visual: { kind: "flowchart", brief: "The phases of a round" } }], GRID);
    const { id } = await ask(dana, "What happens in a round?");
    await finishedSketch(id);

    const own = (await dana.post(`/api/questions/${id}/sketch`, { kind: "grid", brief: "  Berths   and the sea " })).body.question;
    await finishedSketch(id);
    const plain = (await dana.post(`/api/questions/${id}/sketch`, { kind: "grid" })).body.question;
    await finishedSketch(id);

    expect(own.sketch.brief).toBe("Berths and the sea");
    expect(plain.sketch.brief).toBe("What happens in a round?");
  });

  it("a Sketch of an answer citing an Expansion's Rule is drawn from that Rule, with the answer", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    const krakenId = (await dana.post(`/api/games/${gameId}/expansions`, { name: "Kraken" })).body.expansion.id;
    await acceptedRulebook(
      `/api/expansions/${krakenId}`,
      rulebookPdf("Kraken Rules", [[heading("The Kraken"), text(`The kraken sinks one boat at sea each storm. ${words(20)}`)]]),
    );
    scripted([{ answer: "The kraken sinks a boat.", cite: "The Kraken (Kraken expansion)", visual: { kind: "flowchart", brief: "A kraken storm" } }]);

    const feed = await dana.listen(`/api/games/${gameId}/questions`, "POST", { question: "What does the kraken do?", expansions: [krakenId] });
    const asked = (await feed.rest()).filter((e) => e.event === "question").at(-1)!.data.question;

    expect(asked.sketch.status).toBe("drawn");
    const [system, user] = sketchCalls()[0].body.messages.map((m: any) => m.content);
    expect(system).toContain("Lantern Harbor with the Kraken expansion");
    expect(system).toContain("The Kraken (Kraken expansion)\nThe kraken sinks one boat at sea each storm.");
    expect(user).toContain("Answer: The kraken sinks a boat.");
  });

  it("asking for a Sketch needs a Member, an answered Question and a kind the app draws", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Rounds" }]);
    const { id } = await ask(dana, "What happens in a round?");

    expect((await app.phone().post(`/api/questions/${id}/sketch`, { kind: "flowchart" })).status).toBe(401);
    expect((await dana.post(`/api/questions/999/sketch`, { kind: "flowchart" })).status).toBe(404);
    expect((await dana.post(`/api/questions/${id}/sketch`, {})).status).toBe(400); // the answer chose none
    expect((await dana.post(`/api/questions/${id}/sketch`, { kind: "mermaid" })).status).toBe(400);
    expect(sketchCalls()).toHaveLength(0);
  });

  it("a Sketch already being drawn can't be asked for again", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Rounds" }], GRID);
    const { id } = await ask(dana, "What happens in a round?");
    const model = models.hold();

    expect((await dana.post(`/api/questions/${id}/sketch`, { kind: "grid" })).status).toBe(202);
    expect((await dana.post(`/api/questions/${id}/sketch`, { kind: "flowchart" })).status).toBe(409);
    model.release();
    expect((await finishedSketch(id)).sketch).toMatchObject({ kind: "grid", status: "drawn" });
  });
});

describe("when a Sketch can't be drawn", () => {
  it("a decline gets no Sketch, even when the model chose a kind, and none can be asked for", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ answer: "Ask the table.", answerable: false, visual: { kind: "flowchart", brief: "A round" } }]);

    const declined = await ask(dana, "Can boats fly?");

    expect(declined).toMatchObject({ status: "answered", answer: { answerable: false }, sketch: null });
    expect((await dana.post(`/api/questions/${declined.id}/sketch`, { kind: "flowchart" })).status).toBe(409);
    expect(sketchCalls()).toHaveLength(0);
  });

  it("an answer that cites no Rule gets no Sketch, and none can be asked for", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ visual: { kind: "flowchart", brief: "A round" } }]);

    const uncited = await ask(dana, "What happens in a round?");

    expect(uncited).toMatchObject({ status: "answered", answer: { cited: [] }, sketch: null });
    expect((await dana.post(`/api/questions/${uncited.id}/sketch`, { kind: "flowchart" })).status).toBe(409);
    expect(sketchCalls()).toHaveLength(0);
  });

  it("a Sketch the model can't fill fails, the answer stays, and it can be asked for again", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Rounds", visual: { kind: "flowchart", brief: "A round" } }], { title: "Nothing", phases: [], repeats: "" });

    const question = await ask(dana, "What happens in a round?");

    expect(question).toMatchObject({ status: "answered", answer: { answer: "Sail, then Fish, then Storm." } });
    expect(question.sketch).toMatchObject({ kind: "flowchart", status: "failed", problem: expect.stringMatching(/nothing to draw/), content: null });

    scripted([{ cite: "Rounds" }], FLOWCHART);
    expect((await dana.post(`/api/questions/${question.id}/sketch`, {})).status).toBe(202);
    expect((await finishedSketch(question.id)).sketch).toMatchObject({ kind: "flowchart", brief: "A round", status: "drawn", content: FLOWCHART_STORED });
  });

  it("a Sketch cut off by the model's length limit fails saying the Sketch was cut off, and the answer stays", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Rounds", visual: { kind: "flowchart", brief: "A round" } }], '{"title": "A round", "phases": [');
    models.doneReason((body: any) => (isSketchCall(body) ? "length" : "stop"));

    const cut = await ask(dana, "What happens in a round?");

    expect(cut).toMatchObject({ status: "answered", answer: { answer: "Sail, then Fish, then Storm." } });
    expect(cut.sketch).toMatchObject({ status: "failed", problem: "The Sketch was cut off before it was finished." });
  });

  it("a Sketch the model wrote unreadably, or with Ollama down, fails with a reason naming the Sketch", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Rounds", visual: { kind: "flowchart", brief: "A round" } }], '{"title": "A round", "phases": [');

    const unreadable = await ask(dana, "What happens in a round?");
    models.failWith(500);
    await dana.post(`/api/questions/${unreadable.id}/sketch`, {});
    const down = await finishedSketch(unreadable.id);

    expect(unreadable.sketch).toMatchObject({ status: "failed", problem: "The model's Sketch was not readable." });
    expect(down.sketch).toMatchObject({ status: "failed", problem: "Ollama could not draw the Sketch with gemma4:12b: broken." });
  });

  it("a Sketch left unfinished by a restart reads as failed", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Rounds" }]);
    const { id } = await ask(dana, "What happens in a round?");
    models.hold();
    await dana.post(`/api/questions/${id}/sketch`, { kind: "flowchart" });
    while (sketchCalls().length === 0) await new Promise((r) => setTimeout(r, 5)); // the model is drawing it

    app.restart();

    const { question } = (await dana.get(`/api/questions/${id}`)).body;
    expect(question.sketch).toMatchObject({ status: "failed", problem: expect.stringMatching(/ask for it again/) });
  });
});

const SETUP_SENTENCE = "Place the harbor board in the middle of the table and the storm deck beside it.";
const CARD_SENTENCE = "Each boat card shows its launch cost in the top left corner and its hold at the bottom right.";

const harborSetup = () =>
  rulebookPdf("Lantern Harbor Rules", [
    [heading("Setup"), text(`${SETUP_SENTENCE} Each player takes a dock mat and two boats. ${words(20)}`)],
    [heading("Boat cards"), text(`${CARD_SENTENCE} ${words(20)}`)],
    [heading("Storms"), text(`${STORM_SENTENCE} ${words(20)}`)],
  ]);

/** A scene as the model fills it, and as phones receive it. */
const SCENE = {
  plan: "Board in the middle, storm deck beside it; each player's dock mat with two boats",
  title: "Setting up Lantern Harbor",
  rows: [
    { label: "Middle of the table", objects: [{ type: "board", label: "Harbor board" }, { type: "pile", label: "Storm deck", color: "red" }] },
    { label: "Each player", objects: [{ type: "player_mat", label: "Dock mat" }, { type: "figure", label: "Boat", count: 2 }] },
  ],
  side: { position: "right", label: "Supply", objects: [{ type: "token", label: "Fish", count: 6 }] },
  arrows: [{ from: "Boat", to: "Harbor board", label: "sails to" }],
};
const SCENE_STORED = {
  ...SCENE,
  rows: [
    {
      label: "Middle of the table",
      objects: [
        { type: "board", label: "Harbor board", color: null, count: 1 },
        { type: "pile", label: "Storm deck", color: "red", count: 1 },
      ],
    },
    {
      label: "Each player",
      objects: [
        { type: "player_mat", label: "Dock mat", color: null, count: 1 },
        { type: "figure", label: "Boat", color: null, count: 2 },
      ],
    },
  ],
  side: { position: "right", label: "Supply", objects: [{ type: "token", label: "Fish", color: null, count: 6 }] },
};

const ANATOMY = {
  title: "Parts of a boat card",
  object: "boat card",
  parts: [
    { label: "Launch cost", region: "top-left", note: "Fish paid to launch it" },
    { label: "Hold", region: "bottom-right", note: "How many fish it carries" },
  ],
};

describe("scene and anatomy Sketches", () => {
  const KINDS = [
    { kind: "scene", fill: SCENE, stored: SCENE_STORED, cite: "Setup", sentence: SETUP_SENTENCE, brief: "Where the board, deck and docks go", required: ["plan", "title", "rows"], shows: ["Harbor board", "Dock mat"] },
    { kind: "anatomy", fill: ANATOMY, stored: ANATOMY, cite: "Boat cards", sentence: CARD_SENTENCE, brief: "The parts of a boat card", required: ["title", "object", "parts"], shows: ["Launch cost\nFish paid to launch it", "Hold\nHow many fish it carries"] },
  ] as const;

  for (const { kind, fill, stored, cite, sentence, brief, required, shows } of KINDS) {
    const a = kind === "anatomy" ? "an" : "a";
    it(`an answer whose visual is ${a} ${kind} is followed by ${a} ${kind} Sketch, filled from the cited Rules, stored, pushed to every phone and drawn after the answer`, async () => {
      await acceptedRulebook(`/api/games/${gameId}`, harborSetup());
      scripted([{ answer: "See the Rule.", cite, visual: { kind, brief } }], fill);
      const watching = await app.phone().listen();

      const pushes = await askAll(dana, "How does it look?");

      const answered = pushes.findIndex((q) => q.status === "answered");
      expect(pushes[answered]).toMatchObject({ answer: { answer: "See the Rule." }, sketch: { kind, content: null } });
      expect(pushes.at(-1)).toMatchObject({ status: "answered", sketch: { kind, brief, status: "drawn", problem: null, content: stored } });
      const [call] = sketchCalls();
      expect(chats().indexOf(call)).toBe(1);
      expect(call.body.format.required).toEqual(required);
      expect(call.body.messages[0].content).toContain(sentence);
      expect(call.body.messages[0].content).not.toContain(STORM_SENTENCE); // only the cited Rules
      expect(call.body.messages.at(-1).content).toContain(`What to draw: ${brief}`);

      let thread = (await watching.next("thread")).thread;
      while (thread.questions[0].sketch?.status !== "drawn") thread = (await watching.next("thread")).thread;
      const content = thread.questions[0].sketch.content;
      expect(content).toEqual(stored);
      const drawing = layoutSketch(kind, content);
      for (const label of shows) expect(drawing.boxes.some((b) => b.label === label)).toBe(true);
      expect(drawing.warnings).toEqual([]);
      await watching.close();
    });

    it(`a Member can ask for ${a} ${kind} Sketch of any answer`, async () => {
      await acceptedRulebook(`/api/games/${gameId}`, harborSetup());
      scripted([{ cite }], fill);
      const { id } = await ask(dana, "How does it look?");

      expect((await dana.post(`/api/questions/${id}/sketch`, { kind })).status).toBe(202);

      expect((await finishedSketch(id)).sketch).toMatchObject({ kind, status: "drawn", content: stored });
    });
  }

  it("every kind's schema caps each list and each text, so a model repeating itself stops well inside its length limit", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborSetup());
    scripted([{ cite: "Setup" }], SCENE);
    const { id } = await ask(dana, "How does it look?");
    const fills = { flowchart: FLOWCHART, grid: GRID, scene: SCENE, anatomy: ANATOMY };

    for (const [kind, fill] of Object.entries(fills)) {
      scripted([{ cite: "Setup" }], fill);
      await dana.post(`/api/questions/${id}/sketch`, { kind });
      await finishedSketch(id);
    }

    const unbounded: string[] = [];
    const walk = (schema: any, path: string) => {
      if (schema.type === "array") {
        if (!(schema.maxItems > 0)) unbounded.push(path);
        walk(schema.items, `${path}[]`);
      } else if (schema.type === "object") {
        for (const [key, value] of Object.entries(schema.properties)) walk(value, `${path}.${key}`);
      } else if (schema.type === "string" && !schema.enum && !(schema.maxLength > 0)) {
        unbounded.push(path);
      }
    };
    const calls = sketchCalls();
    expect(calls).toHaveLength(4);
    for (const call of calls) walk(call.body.format, call.body.format.required.join("+"));
    expect(unbounded).toEqual([]);
  });

  it("a scene in which the model repeats the same object keeps it once (a count draws copies)", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborSetup());
    const discard = { type: "pile", label: "Discard pile" };
    scripted([{ cite: "Setup", visual: { kind: "scene", brief: "The piles" } }], {
      plan: "",
      title: "Piles",
      rows: [{ label: "Player", objects: [{ type: "pile", label: "Draw pile" }, discard, discard, { ...discard, label: "discard  pile" }, discard] }],
    });

    const { sketch } = await ask(dana, "Where do the piles go?");

    expect(sketch.content.rows).toEqual([
      {
        label: "Player",
        objects: [
          { type: "pile", label: "Draw pile", color: null, count: 1 },
          { type: "pile", label: "Discard pile", color: null, count: 1 },
        ],
      },
    ]);
  });

  it("a scene's objects are tidied as they are stored: an unknown type is a note, a bad count is one copy, unnamed objects and empty rows are left out", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborSetup());
    scripted([{ cite: "Setup", visual: { kind: "scene", brief: "The table" } }], {
      plan: "",
      title: "The table",
      rows: [
        { label: "Middle", objects: [{ type: "lighthouse", label: "Lighthouse" }, { type: "token", label: "Fish", count: 0 }, { type: "card", label: " " }] },
        { label: "Nothing here", objects: [] },
      ],
    });

    const { sketch } = await ask(dana, "How does the table look?");

    expect(sketch.content).toEqual({
      plan: "",
      title: "The table",
      rows: [
        {
          label: "Middle",
          objects: [
            { type: "note", label: "Lighthouse", color: null, count: 1 },
            { type: "token", label: "Fish", color: null, count: 1 },
          ],
        },
      ],
      side: null,
      arrows: [],
    });
  });

  it("a grid's cells are tidied as they are stored: spacing evened, non-text cells blank, wholly blank rows left out", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Storms", visual: { kind: "grid", brief: "Boats in a storm" } }], {
      title: " Boats ",
      columns: ["Place", "  Storm   result "],
      rows: [["Sea", 3], ["", ""], ["Berth", "safe"]],
    });

    const { sketch } = await ask(dana, "What happens to boats in a storm?");

    expect(sketch).toMatchObject({ status: "drawn", content: { title: "Boats", columns: ["Place", "Storm result"], rows: [["Sea", ""], ["Berth", "safe"]] } });
  });

  it("a flowchart's fill is tidied as it is stored: spacing evened, unnamed steps and empty phases left out", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Rounds", visual: { kind: "flowchart", brief: "A round" } }], {
      title: "A  round",
      phases: [
        { name: " Sail ", steps: [{ label: "Move   a boat" }, { label: "  " }, { label: 7 }] },
        { name: "Rest", steps: [] },
        { name: "Fish", steps: [{ label: "Take a fish", decision: false, if_yes_go_to: "Sail" }] },
      ],
      repeats: "Sail",
      ends_when: "",
    });

    const { sketch } = await ask(dana, "What happens in a round?");

    expect(sketch.content).toEqual({
      title: "A round",
      phases: [
        { name: "Sail", steps: [{ label: "Move a boat", decision: false, ifYesGoTo: "" }] },
        { name: "Fish", steps: [{ label: "Take a fish", decision: false, ifYesGoTo: "" }] },
      ],
      repeats: "Sail",
      endsWhen: "",
    });
  });

  it("a flowchart's decisions are stored only where both branches go somewhere else; the others are stored as plain steps", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Storms", visual: { kind: "flowchart", brief: "A storm" } }], {
      title: "A storm",
      phases: [
        {
          name: "Storm",
          steps: [
            { label: "Discard pile becomes draw pile", decision: true, if_yes_go_to: "Boats return to port" },
            { label: "Storm card drawn?", decision: true, if_yes_go_to: "boats return to PORT" },
            { label: "Boats stay out?", decision: true, if_yes_go_to: "Pass the lantern" },
            { label: "Pass the lantern" },
            { label: "Boats return to port" },
          ],
        },
      ],
      repeats: "",
      ends_when: "",
    });

    const { sketch } = await ask(dana, "What happens in a storm?");

    expect(sketch.content.phases[0].steps).toEqual([
      { label: "Discard pile becomes draw pile", decision: false, ifYesGoTo: "" }, // no question
      { label: "Storm card drawn?", decision: true, ifYesGoTo: "Boats return to port" },
      { label: "Boats stay out?", decision: false, ifYesGoTo: "" }, // yes and no go to the same step
      { label: "Pass the lantern", decision: false, ifYesGoTo: "" },
      { label: "Boats return to port", decision: false, ifYesGoTo: "" },
    ]);
    expect(layoutSketch("flowchart", sketch.content).warnings).toEqual([]);
  });

  it("a flowchart decision whose 'yes' names a step the model never listed gets that step as its 'yes' branch, and 'no' skips it", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Storms", visual: { kind: "flowchart", brief: "A storm" } }], {
      title: "A storm",
      phases: [
        { name: "Storm", steps: [{ label: "Draw the storm card", decision: false, if_yes_go_to: "" }, { label: "Boat at sea?", decision: true, if_yes_go_to: "Return it to port" }] },
        { name: "Next", steps: [{ label: "Pass the lantern", decision: false, if_yes_go_to: "" }] },
      ],
      repeats: "",
      ends_when: "",
    });

    const { sketch } = await ask(dana, "What happens in a storm?");

    expect(sketch.content.phases).toEqual([
      {
        name: "Storm",
        steps: [
          { label: "Draw the storm card", decision: false, ifYesGoTo: "" },
          { label: "Boat at sea?", decision: true, ifYesGoTo: "Return it to port", ifNoGoTo: "Pass the lantern" },
          { label: "Return it to port", decision: false, ifYesGoTo: "" },
        ],
      },
      { name: "Next", steps: [{ label: "Pass the lantern", decision: false, ifYesGoTo: "" }] },
    ]);
  });

  it("a scene keeps a side column on the left when asked, and leaves out arrows missing an end", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Storms", visual: { kind: "scene", brief: "The table" } }], {
      plan: "",
      title: "The table",
      rows: [{ label: "Sea", objects: [{ type: "figure", label: "Boat" }] }],
      side: { position: "left", label: "Supply", objects: [{ type: "pile", label: "Fish" }] },
      arrows: [{ from: "Boat", to: "Fish", label: "sails to" }, { from: "Boat", to: " ", label: "nowhere" }],
    });

    const { sketch } = await ask(dana, "How does the table look?");

    expect(sketch.content.side).toEqual({ position: "left", label: "Supply", objects: [{ type: "pile", label: "Fish", color: null, count: 1 }] });
    expect(sketch.content.arrows).toEqual([{ from: "Boat", to: "Fish", label: "sails to" }]);
  });

  it("a grid with no rows fails with nothing to draw", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Storms", visual: { kind: "grid", brief: "Boats in a storm" } }], { title: "Boats", columns: ["Place"], rows: [["", ""]] });

    const { sketch, answer } = await ask(dana, "What happens to boats in a storm?");

    expect(sketch).toMatchObject({ status: "failed", content: null });
    expect(answer.answer).toBe("Sail, then Fish, then Storm.");
  });

  it("a scene with no objects or an anatomy with no parts fails with nothing to draw, and the answer stays", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborSetup());
    scripted([{ cite: "Setup", visual: { kind: "scene", brief: "The table" } }], { plan: "", title: "Empty", rows: [{ label: "Middle", objects: [] }] });
    const scene = await ask(dana, "How does the table look?");
    scripted([{ cite: "Boat cards", visual: { kind: "anatomy", brief: "A boat card" } }], { title: "Empty", object: "boat card", parts: [] });
    const anatomy = await ask(dana, "What is on a boat card?");

    for (const q of [scene, anatomy]) {
      expect(q).toMatchObject({ status: "answered", answer: { answer: "Sail, then Fish, then Storm." } });
      expect(q.sketch).toMatchObject({ status: "failed", problem: expect.stringMatching(/nothing to draw/), content: null });
    }
  });
});

describe("the model queue", () => {
  it("a Question asked while an answer is being written is answered before that answer's Sketch is drawn", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Rounds", visual: { kind: "flowchart", brief: "A round" } }, { cite: "Fishing" }]);
    const model = models.hold();
    const first = await dana.listen(`/api/games/${gameId}/questions`, "POST", { question: "What happens in a round?" });
    while ((await first.next("question")).question.partial === null);
    const second = await dana.listen(`/api/games/${gameId}/questions`, "POST", { question: "How many fish per berth?" });

    model.release(); // the first answer
    model.release(); // the second answer
    model.release(); // the Sketch
    await Promise.all([first.rest(), second.rest()]);

    const order = chats().map((c) => (isSketchCall(c.body) ? "sketch" : c.body.messages.at(-1).content));
    expect(order).toEqual(["What happens in a round?", "How many fish per berth?", "sketch"]);
  });

  it("while a Sketch is drawn, every phone sees it in the model queue", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    scripted([{ cite: "Rounds", visual: { kind: "flowchart", brief: "A round" } }]);
    const watching = await app.phone().listen();

    await ask(dana, "What happens in a round?");

    let queue = (await watching.next("queue")).queue;
    while (queue.running?.work !== "sketch") queue = (await watching.next("queue")).queue;
    expect(queue.running).toMatchObject({ work: "sketch", gameId, game: "Lantern Harbor", member: "Dana", text: "What happens in a round?" });
    await watching.close();
  });
});
