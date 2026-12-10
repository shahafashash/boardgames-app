import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { heading, listItem, rulebookPdf, text, words } from "./docling";
import { createTestApp, type Phone, type TestApp } from "./harness";
import { startModels, type ModelStub } from "./models";

// Asking a Question: the Rules are searched, Gemma 4 12B (a stub HTTP server
// speaking Ollama's /api/chat) answers from them in the schema-forced shape,
// the app checks the answer and streams it to the asking phone. Fixtures are
// a made-up "Lantern Harbor", never real Rulebook text.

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
  return (await dana.get(`${whose}/rules`)).body.rules;
}

const STORM_SENTENCE = "When the storm card is drawn every boat at sea returns to port.";

const harborRules = () =>
  rulebookPdf("Lantern Harbor Rules", [
    [heading("Setup"), text(`Each player takes three boats and a lantern. ${words(20)}`)],
    [heading("Fishing"), text(`Sail a boat to an open berth and take one fish token. ${words(20)}`)],
    [heading("Storms"), text(`${STORM_SENTENCE} ${words(20)}`)],
  ]);

/** The Rules the model was given, in the numbered order of its prompt: [n, label]. */
function numberedRules(body: any): [number, string][] {
  const prompt: string = body.messages.map((m: any) => m.content).join("\n");
  return [...prompt.matchAll(/^\[(\d+)\] (.+)$/gm)].map((m) => [Number(m[1]), m[2]]);
}

/** The number the model was given a Rule under. */
function numberOf(body: any, label: string): number {
  const found = numberedRules(body).find(([, l]) => l === label);
  if (!found) throw new Error(`${label} was not supplied`);
  return found[0];
}

/** Ask a Question from a phone; resolves to the finished Question once the answer is complete. */
async function ask(phone: Phone, question: string, expansions: number[] = []) {
  const feed = await phone.listen(`/api/games/${gameId}/questions`, "POST", { question, expansions });
  const events = await feed.rest();
  return { events, question: events.filter((e) => e.event === "question").at(-1)!.data.question };
}

describe("asking a Question", () => {
  it("a Member asks a Question and gets the quote and answer, then each cited Rule with its page images", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    models.answerWith((body: any) => ({
      quote: STORM_SENTENCE,
      answer: "Yes: every boat at sea goes back to port.",
      cited: [numberOf(body, "Storms")],
      answerable: true,
      ask_back: "",
      suggestion: "",
      visual: { kind: "none", brief: "" },
    }));

    const { question } = await ask(dana, "Do my boats at sea go back to port when the storm card comes up?");

    expect(question).toMatchObject({
      gameId,
      member: { name: "Dana" },
      question: "Do my boats at sea go back to port when the storm card comes up?",
      status: "answered",
      answer: {
        quote: STORM_SENTENCE,
        answer: "Yes: every boat at sea goes back to port.",
        answerable: true,
        askBack: "",
        suggestion: "",
        cited: [
          {
            label: "Storms",
            citation: "Storms, p. 3",
            pages: [{ page: 3, image: expect.stringMatching(/^\/api\/rulebook-documents\/\d+\/pages\/3$/) }],
          },
        ],
      },
    });
  });
});

describe("what the model is given", () => {
  it("the model sees the numbered Rules only, and must answer in the schema-forced shape, quote first", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());

    await ask(dana, "What happens to boats at sea in a storm?");

    const [call] = models.calls.filter((c) => c.path === "/api/chat");
    expect(call.body).toMatchObject({
      model: "gemma4:12b",
      stream: true,
      think: false,
      options: { temperature: 0.2, num_ctx: 8192 },
    });
    expect(numberedRules(call.body).map(([, label]) => label).sort()).toEqual(["Fishing", "Setup", "Storms"]);
    expect(call.body.messages.at(-1)).toEqual({ role: "user", content: "What happens to boats at sea in a storm?" });
    expect(Object.keys(call.body.format.properties)).toEqual(["quote", "answer", "cited", "answerable", "ask_back", "suggestion", "visual"]);
    expect(call.body.format.properties.cited.items).toEqual({ type: "integer", minimum: 1, maximum: 3 });
    expect(call.body.format.properties.visual.properties.kind.enum).toEqual(["none", "flowchart", "scene", "anatomy", "grid"]);
  });

  it("only the Rules of the Game and the Expansions in play are given to the model", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    const krakenId = (await dana.post(`/api/games/${gameId}/expansions`, { name: "Kraken" })).body.expansion.id;
    await acceptedRulebook(
      `/api/expansions/${krakenId}`,
      rulebookPdf("Kraken Rules", [[heading("The Kraken"), text(`The kraken sinks one boat at sea each storm. ${words(20)}`)]]),
    );

    await ask(dana, "Does the kraken sink a boat in a storm?");
    const { question } = await ask(dana, "Does the kraken sink a boat in a storm?", [krakenId]);

    const [alone, withKraken] = models.calls.filter((c) => c.path === "/api/chat").map((c) => numberedRules(c.body).map(([, l]) => l));
    expect(alone.some((label) => label.startsWith("The Kraken"))).toBe(false);
    expect(withKraken).toContain("The Kraken (Kraken expansion)");
    const withKrakenPrompt = models.calls.filter((c) => c.path === "/api/chat")[1].body.messages[0].content;
    expect(withKrakenPrompt).toContain("Lantern Harbor with the Kraken expansion");
    expect(question.expansions).toEqual([{ id: krakenId, name: "Kraken" }]);
  });

  it("a corrected Rule is given with its errata, and an answer citing it shows them", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    await dana.upload(`/api/games/${gameId}/rulebook/documents`, "documents", [
      rulebookPdf("Lantern Harbor Errata", [[heading("Errata"), listItem("Storms (p. 3): Boats in port also lose one fish token.")]]),
    ]);
    await imported(dana, `/api/games/${gameId}/rulebook`);
    await dana.post(`/api/games/${gameId}/rulebook/accept`);
    models.answerWith((body: any) => ({
      quote: "Boats in port also lose one fish token.",
      answer: "Yes, each boat in port loses one fish token.",
      cited: [numberOf(body, "Storms")],
      answerable: true,
      ask_back: "",
      suggestion: "",
      visual: { kind: "none", brief: "" },
    }));

    const { question } = await ask(dana, "Do boats in port lose fish in a storm?");

    const prompt = models.calls.find((c) => c.path === "/api/chat")!.body.messages[0].content;
    expect(prompt).toContain("Errata (wins over the text above): Storms (p. 3): Boats in port also lose one fish token.");
    expect(question.answer.quoteFound).toBe(true);
    expect(question.answer.cited[0]).toMatchObject({
      label: "Storms",
      errata: [{ text: "Storms (p. 3): Boats in port also lose one fish token." }],
    });
  });
});

describe("checking the answer", () => {
  it("a citation to a Rule not supplied is rejected", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    models.answerWith((body: any) => ({
      quote: STORM_SENTENCE,
      answer: "They go back to port.",
      cited: [numberOf(body, "Storms"), 9, 0, numberOf(body, "Storms")],
      answerable: true,
      ask_back: "",
      suggestion: "",
      visual: { kind: "none", brief: "" },
    }));

    const { question } = await ask(dana, "What happens to boats at sea in a storm?");

    expect(question.answer.cited.map((r: any) => r.label)).toEqual(["Storms"]);
    expect(question.answer.rejectedCitations).toEqual([9, 0]);
  });

  it("whether the quote really occurs in the supplied Rules is recorded (case, spacing and punctuation aside)", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    const answering = (quote: string) =>
      models.answerWith((body: any) => ({
        quote,
        answer: "They go back to port.",
        cited: [numberOf(body, "Storms")],
        answerable: true,
        ask_back: "",
        suggestion: "",
        visual: { kind: "none", brief: "" },
      }));

    answering("when the storm card is drawn,  every boat at sea returns to port");
    const spacing = (await ask(dana, "Storm: boats at sea?")).question;
    answering("When the storm card is drawn … returns to port.");
    const skipping = (await ask(dana, "Storm: boats at sea?")).question;
    answering("When the storm card is drawn every boat sinks.");
    const invented = (await ask(dana, "Storm: boats at sea?")).question;

    expect(spacing.answer.quoteFound).toBe(true);
    expect(skipping.answer.quoteFound).toBe(true);
    expect(invented.answer.quoteFound).toBe(false);
    expect(invented.answer.cited.map((r: any) => r.label)).toEqual(["Storms"]);
  });

  it.each([
    ["sentences joined from different Rules", "Sail a boat to an open berth and take one fish token. When the storm card is drawn every boat at sea returns to port.", true],
    ["a quote cut short with …", "When the storm card is drawn…", true],
    ["a true sentence followed by an invented one", `${STORM_SENTENCE} Then every boat sinks.`, false],
    ["the Rule's words out of order", "port to returns sea at boat every drawn is card storm the when", false],
    ["a word cut from a longer one", "ail a boat to an open berth", false],
    ["no words at all", "…", false],
  ])("a quote of %s is recorded as found: %s", async (_, quote, found) => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    models.answerWith((body: any) => ({
      quote,
      answer: "They go back to port.",
      cited: [numberOf(body, "Storms")],
      answerable: true,
      ask_back: "",
      suggestion: "",
      visual: { kind: "none", brief: "" },
    }));

    const { question } = await ask(dana, "Storm: boats at sea?");

    expect(question.answer.quoteFound).toBe(found);
  });

  it("the answer keeps which Sketch would help, for drawing it later", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    const sketch = { title: "A storm", phases: [{ name: "Storm", steps: [{ label: "Draw the storm card" }] }], repeats: "" };
    models.answerWith((body: any) => body.format.required.includes("quote") ? ({
      quote: STORM_SENTENCE,
      answer: "Draw the storm card, then move every boat at sea to port.",
      cited: [numberOf(body, "Storms")],
      answerable: true,
      ask_back: "",
      suggestion: "",
      visual: { kind: "flowchart", brief: "Storm card drawn, then boats at sea return to port." },
    }) : sketch);

    const { question } = await ask(dana, "Walk me through a storm.");

    expect(question.answer.visual).toEqual({ kind: "flowchart", brief: "Storm card drawn, then boats at sea return to port." });
    expect((await dana.get(`/api/questions/${question.id}`)).body.question.answer.visual.kind).toBe("flowchart");
  });
});

const DECLINE_CITING_NOTHING = {
  quote: "",
  answer: "Agree as a table.",
  cited: [],
  answerable: false,
  ask_back: "",
  suggestion: "Agree as a table on a ruling.",
  visual: { kind: "none", brief: "" },
};

describe("declining", () => {
  it("not answerable: the answer says the rulebook doesn't cover it and points to the closest Rules, with a Not-from-the-Rulebook suggestion", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    models.answerWith((body: any) => ({
      quote: "",
      answer: "The rulebook doesn't cover this. Setup covers what each player starts with.",
      cited: [numberOf(body, "Setup")],
      answerable: false,
      ask_back: "",
      suggestion: "Most groups play about 45 minutes; this may be wrong.",
      visual: { kind: "none", brief: "" },
    }));

    const { question } = await ask(dana, "How long does a game take?");

    expect(question.answer).toMatchObject({
      quote: "",
      quoteFound: null,
      answerable: false,
      answer: "The rulebook doesn't cover this. Setup covers what each player starts with.",
      suggestion: "Most groups play about 45 minutes; this may be wrong.",
      cited: [{ label: "Setup" }],
    });
  });

  it("a decline that cites nothing still says so first and points to the best-matching Rules", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    models.answerWith(DECLINE_CITING_NOTHING);

    const { question } = await ask(dana, "Can I take back a storm card after drawing it?");

    expect(question.answer.answer).toBe("The rulebook doesn't cover this. Agree as a table.");
    expect(question.answer.cited[0].label).toBe("Storms");
  });

  it("a decline that cites nothing points to the 3 best-matching Rules, not every Rule supplied", async () => {
    await acceptedRulebook(
      `/api/games/${gameId}`,
      rulebookPdf("Lantern Harbor Rules", [
        [heading("Setup"), text(`Each player takes three boats and a lantern. ${words(20)}`)],
        [heading("Fishing"), text(`Sail a boat to an open berth and take one fish token. ${words(20)}`)],
        [heading("Storms"), text(`${STORM_SENTENCE} ${words(20)}`)],
        [heading("Markets"), text(`Sell fish tokens at the market for coins. ${words(20)}`)],
        [heading("Lanterns"), text(`Light your lantern to guide a boat home at night. ${words(20)}`)],
      ]),
    );
    models.answerWith(DECLINE_CITING_NOTHING);

    const { question } = await ask(dana, "Can I take back a storm card after drawing it?");

    expect(question.rules).toHaveLength(5);
    expect(question.answer.cited.map((r: any) => r.id)).toEqual(question.rules.slice(0, 3).map((r: any) => r.id));
  });

  it("with no Rules to answer from, the Question is declined without asking the model", async () => {
    await dana.upload(`/api/games/${gameId}/rulebook`, "documents", [
      rulebookPdf("Lantern Harbor Rules", [[heading("Storms"), text(`${STORM_SENTENCE} ${words(20)}`)]]),
    ]);
    const [storms] = (await imported(dana, `/api/games/${gameId}/rulebook`)).rules;
    await dana.delete(`/api/rules/${storms.id}`);
    await dana.post(`/api/games/${gameId}/rulebook/accept`);

    const { question } = await ask(dana, "What happens in a storm?");

    expect(question.status).toBe("answered");
    expect(question.answer).toMatchObject({ answerable: false, answer: "The rulebook doesn't cover this.", cited: [], quoteFound: null });
    expect(models.calls.filter((c) => c.path === "/api/chat")).toHaveLength(0);
  });

  it("when the reason behind a Question is unclear, the answer asks one question back", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    models.answerWith({
      quote: "",
      answer: "The rulebook doesn't cover this.",
      cited: [],
      answerable: false,
      ask_back: "Do you mean a boat at sea or one in port?",
      suggestion: "",
      visual: { kind: "none", brief: "" },
    });

    const { question } = await ask(dana, "Does my boat get it?");

    expect(question.answer.askBack).toBe("Do you mean a boat at sea or one in port?");
  });
});

const stormAnswer = (body: any) => ({
  quote: STORM_SENTENCE,
  answer: "Yes: every boat at sea goes back to port.",
  cited: [numberOf(body, "Storms")],
  answerable: true,
  ask_back: "",
  suggestion: "",
  visual: { kind: "none", brief: "" },
});

describe("streaming and queueing", () => {
  it("the answer streams to the asking phone: the quote, then the answer word by word, before it is complete", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    models.answerWith(stormAnswer);

    const { events } = await ask(dana, "Do boats at sea go back to port in a storm?");

    const seen = events.map((e) => e.data.question);
    expect(seen.map((q) => q.status).filter((s, i, all) => s !== all[i - 1])).toEqual(["waiting", "searching", "answering", "answered"]);
    const partials = seen.filter((q) => q.partial).map((q) => q.partial);
    expect(partials.length).toBeGreaterThan(3);
    expect(partials.some((p) => p.quote && p.quote.length < STORM_SENTENCE.length)).toBe(true);
    expect(partials.some((p) => p.answer && p.answer.length < "Yes: every boat at sea goes back to port.".length)).toBe(true);
    expect(partials.at(-1)).toEqual({ quote: STORM_SENTENCE, answer: "Yes: every boat at sea goes back to port." });
    expect(seen.at(-1)).toMatchObject({ partial: null, answer: { answer: "Yes: every boat at sea goes back to port." } });
  });

  it("one Question is answered at a time; the next one waits, and every phone sees it waiting", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    models.answerWith(stormAnswer);
    const model = models.hold();
    const eli = app.phone();
    await eli.post("/api/me", { name: "Eli" });
    const watching = await app.phone().listen();
    expect(await watching.next("queue")).toEqual({ queue: { running: null, waiting: [] } });

    const first = await dana.listen(`/api/games/${gameId}/questions`, "POST", { question: "Storm: boats at sea?" });
    const second = await eli.listen(`/api/games/${gameId}/questions`, "POST", { question: "Fishing: how many fish?" });
    // The first Question's answer has started streaming (the model holds the rest).
    while ((await first.next("question")).question.partial === null);
    const waiting = (await second.next("question")).question;

    expect(waiting).toMatchObject({ status: "waiting", waitingBehind: 1, member: { name: "Eli" } });
    let queue = (await watching.next("queue")).queue;
    while (queue.running === null || queue.waiting.length === 0) queue = (await watching.next("queue")).queue;
    expect(queue).toMatchObject({
      running: { member: "Dana", text: "Storm: boats at sea?", game: "Lantern Harbor" },
      waiting: [{ member: "Eli", text: "Fishing: how many fish?" }],
    });
    expect(models.calls.filter((c) => c.path === "/api/chat")).toHaveLength(1);

    model.release();
    expect((await first.rest()).at(-1)!.data.question.status).toBe("answered");
    model.release();
    const done = (await second.rest()).map((e) => e.data.question);
    expect(done.at(-1).status).toBe("answered");
    expect(models.calls.filter((c) => c.path === "/api/chat")).toHaveLength(2);
    await watching.close();
  });

  it("a Question can be read again once answered, by any phone", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    models.answerWith(stormAnswer);
    const { question } = await ask(dana, "Storm: boats at sea?");

    const again = await app.phone().get(`/api/questions/${question.id}`);

    expect(again.status).toBe(200);
    expect(again.body.question).toEqual(question);
    expect((await dana.get(`/api/questions/999`)).status).toBe(404);
  });
});

describe("when a Question can't be answered", () => {
  it("only a Member who picked their name tonight can ask", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());

    const stranger = await app.phone().post(`/api/games/${gameId}/questions`, { question: "Storm?" });

    expect(stranger.status).toBe(401);
  });

  it("a Game needs an accepted Rulebook, a Question needs words, and only the Game's own Expansions can be in play", async () => {
    expect((await dana.post(`/api/games/${gameId}/questions`, { question: "Storm?" })).status).toBe(404);
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    const otherId = (await dana.post("/api/games", { name: "Mill Town", minPlayers: 2, maxPlayers: 4 })).body.game.id;

    expect((await dana.post(`/api/games/${gameId}/questions`, { question: "  " })).status).toBe(400);
    expect((await dana.post(`/api/games/${gameId}/questions`, { question: "Storm?", expansions: [otherId] })).status).toBe(400);
    expect((await dana.post(`/api/games/999/questions`, { question: "Storm?" })).status).toBe(404);
    expect(models.calls.filter((c) => c.path === "/api/chat")).toHaveLength(0);
  });

  it("a Question is text of at most 1000 characters, and Expansions in play are a list", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    const ask = (body: unknown) => dana.post(`/api/games/${gameId}/questions`, body);

    expect((await ask({ question: 42 })).status).toBe(400);
    expect((await ask({ question: "x".repeat(1001) })).status).toBe(400);
    expect((await ask({ question: "Storm?", expansions: "Kraken" })).status).toBe(400);
    expect(models.calls.filter((c) => c.path === "/api/chat")).toHaveLength(0);
    expect((await ask({ question: "x".repeat(1000) })).status).toBe(200);
  });

  it("a Question is kept with its spacing tidied", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());

    const { question } = await ask(dana, "  What happens   to boats\n at sea?  ");

    expect(question.question).toBe("What happens to boats at sea?");
  });

  it("when Ollama isn't running, the Question fails with a reason the Host can act on", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    models.failWith(500);

    const { question } = await ask(dana, "Storm: boats at sea?");

    expect(question).toMatchObject({ status: "failed", answer: null, problem: expect.stringContaining("Ollama") });
  });

  it("an answer cut off before it was finished fails rather than showing half an answer", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    models.answerWith('{"quote": "When the storm card is drawn", "answer": "Yes, every bo');
    models.doneReason("length");

    const { question } = await ask(dana, "Storm: boats at sea?");

    expect(question).toMatchObject({ status: "failed", answer: null, problem: expect.stringContaining("cut off") });
  });

  it("a Question the app stopped answering (a restart) reads as failed, so it can be asked again", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    models.answerWith(stormAnswer);
    const model = models.hold();
    const feed = await dana.listen(`/api/games/${gameId}/questions`, "POST", { question: "Storm: boats at sea?" });
    let question = (await feed.next("question")).question;
    while (question.partial === null) question = (await feed.next("question")).question;

    app.restart();
    model.release();

    const after = (await dana.get(`/api/questions/${question.id}`)).body.question;
    expect(after).toMatchObject({ status: "failed", problem: expect.stringContaining("ask it again") });
  });
});
