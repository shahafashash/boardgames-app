import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { heading, listItem, rulebookPdf, text, words } from "./docling";
import { createTestApp, type Phone, type TestApp } from "./harness";
import { startModels, type ModelStub } from "./models";

// "May be out of date": when a re-import (a replaced document) or new errata
// changes or removes a Rule an answer cites, the answer and its Thread are
// marked, with a "re-ask" that asks the Question again in the Thread. Nothing
// is deleted. Fixtures are a made-up "Lantern Harbor", never real Rulebook text.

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
  app = createTestApp({ ollama: models.url, reranker: { url: models.url }, now: "2026-12-10T20:00:00" });
  dana = app.phone();
  await dana.post("/api/me", { name: "Dana" });
  gameId = (await dana.post("/api/games", { name: "Lantern Harbor", minPlayers: 2, maxPlayers: 5 })).body.game.id;
});
afterEach(() => app.close());

const rulebookPath = () => `/api/games/${gameId}/rulebook`;

async function imported() {
  for (let i = 0; i < 200; i++) {
    const { body } = await dana.get(rulebookPath());
    if (body.rulebook?.status !== "importing") return body.rulebook;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error("import never finished");
}

/** Upload (or add, replace) documents and wait for the import; accept the outline if it is in review. */
async function importing(upload: Promise<{ status: number }>) {
  expect((await upload).status).toBe(202);
  const rulebook = await imported();
  if (rulebook.status === "review") return (await dana.post(`${rulebookPath()}/accept`)).body.rulebook;
  return rulebook;
}

const STORM_SENTENCE = "When the storm card is drawn every boat at sea returns to port.";
const FISH_SENTENCE = "Sail a boat to an open berth and take one fish token.";

const harborRules = (storms = STORM_SENTENCE) =>
  rulebookPdf("Lantern Harbor Rules", [
    [heading("Setup"), text(`Each player takes three boats and a lantern. ${words(20)}`)],
    [heading("Fishing"), text(`${FISH_SENTENCE} ${words(20)}`)],
    ...(storms ? [[heading("Storms"), text(`${storms} ${words(20)}`)]] : []),
  ]);

/** The number the model was given a Rule under. */
function numberOf(body: any, label: string): number {
  const prompt: string = body.messages[0].content;
  const found = [...prompt.matchAll(/^\[(\d+)\] (.+)$/gm)].find((m) => m[2] === label);
  if (!found) throw new Error(`${label} was not supplied`);
  return Number(found[1]);
}

/** The stand-in model answers each Question with the next of these answers (the last one repeats). */
function answering(...answers: { answer: string; quote?: string; cite?: string }[]) {
  let n = 0;
  models.answerWith((body: any) => {
    const a = answers[Math.min(n++, answers.length - 1)];
    return {
      quote: a.quote ?? "",
      answer: a.answer,
      cited: a.cite ? [numberOf(body, a.cite)] : [],
      answerable: true,
      ask_back: "",
      suggestion: "",
      visual: { kind: "none", brief: "" },
    };
  });
}

/** Ask from a phone; resolves to the finished Question. `thread` makes it a follow-up in that Thread. */
async function ask(phone: Phone, question: string, { thread }: { thread?: number } = {}) {
  const path = thread === undefined ? `/api/games/${gameId}/questions` : `/api/threads/${thread}/questions`;
  const feed = await phone.listen(path, "POST", { question });
  return (await feed.rest()).filter((e) => e.event === "question").at(-1)!.data.question;
}

const STORMS_ANSWER = { quote: STORM_SENTENCE, answer: "Yes: every boat at sea goes back to port.", cite: "Storms" };

describe("marking answers out of date", () => {
  it("replacing a document so that a cited Rule's text changes marks the answer and its Thread, keeping the answer", async () => {
    const rulebook = await importing(dana.upload(rulebookPath(), "documents", [harborRules()]));
    answering(STORMS_ANSWER);
    const asked = await ask(dana, "Do my boats at sea go back to port in a storm?");
    const storms = asked.answer.cited[0];

    app.setTime("2026-12-10T20:30:00");
    const newPrinting = harborRules("When the storm card is drawn every boat at sea sinks.");
    await importing(dana.upload(`/api/rulebook-documents/${rulebook.documents[0].id}`, "documents", [newPrinting], "PUT"));

    const { thread } = (await app.phone().get(`/api/threads/${asked.threadId}`)).body;
    expect(thread.outOfDate).toBe(true);
    expect(thread.questions[0]).toMatchObject({
      answer: { answer: "Yes: every boat at sea goes back to port.", cited: [{ id: storms.id, label: "Storms" }] },
      outOfDate: {
        rules: [{ id: storms.id, label: "Storms", citation: storms.citation, change: "changed", at: new Date("2026-12-10T20:30:00").toISOString() }],
        reasked: null,
      },
    });
  });

  it("one marked answer marks its whole Thread, even when the Thread's other answers still hold", async () => {
    const rulebook = await importing(dana.upload(rulebookPath(), "documents", [harborRules()]));
    answering(STORMS_ANSWER, { quote: FISH_SENTENCE, answer: "One fish token.", cite: "Fishing" });
    const asked = await ask(dana, "Do my boats at sea go back to port in a storm?");
    await ask(dana, "And how many fish do I take?", { thread: asked.threadId });

    app.setTime("2026-12-10T20:30:00");
    const newPrinting = harborRules("When the storm card is drawn every boat at sea sinks.");
    await importing(dana.upload(`/api/rulebook-documents/${rulebook.documents[0].id}`, "documents", [newPrinting], "PUT"));

    const { thread } = (await dana.get(`/api/threads/${asked.threadId}`)).body;
    expect(thread.questions.map((q: any) => q.outOfDate !== null)).toEqual([true, false]);
    expect(thread.outOfDate).toBe(true);
  });

  it("new errata correcting a cited Rule marks the answer", async () => {
    await importing(dana.upload(rulebookPath(), "documents", [harborRules()]));
    answering(STORMS_ANSWER);
    const asked = await ask(dana, "Do my boats at sea go back to port in a storm?");

    app.setTime("2026-12-10T20:30:00");
    const errata = rulebookPdf("Lantern Harbor Errata", [[heading("Errata"), listItem("Storms (p. 3): Boats at sea sink instead.")]]);
    await importing(dana.upload(`${rulebookPath()}/documents`, "documents", [errata]));

    const { thread } = (await dana.get(`/api/threads/${asked.threadId}`)).body;
    expect(thread.outOfDate).toBe(true);
    expect(thread.questions[0].outOfDate.rules).toEqual([expect.objectContaining({ label: "Storms", change: "changed" })]);
  });

  it("a re-import that removes a cited Rule marks the answer, and the answer still shows the Rule as it cited it", async () => {
    const rulebook = await importing(dana.upload(rulebookPath(), "documents", [harborRules()]));
    answering(STORMS_ANSWER);
    const asked = await ask(dana, "Do my boats at sea go back to port in a storm?");

    app.setTime("2026-12-10T20:30:00");
    await importing(dana.upload(`/api/rulebook-documents/${rulebook.documents[0].id}`, "documents", [harborRules("")], "PUT"));

    const { question } = (await dana.get(`/api/questions/${asked.id}`)).body;
    expect(question.answer.cited).toEqual(asked.answer.cited);
    expect(question.outOfDate.rules).toEqual([expect.objectContaining({ id: asked.answer.cited[0].id, label: "Storms", change: "removed" })]);
  });

  it("changes to Rules the answer doesn't cite, or made before it was asked, leave it unmarked", async () => {
    const rulebook = await importing(dana.upload(rulebookPath(), "documents", [harborRules()]));
    app.setTime("2026-12-10T20:10:00");
    const replaced = await importing(
      dana.upload(`/api/rulebook-documents/${rulebook.documents[0].id}`, "documents", [harborRules("When the storm card is drawn every boat at sea sinks.")], "PUT"),
    );
    app.setTime("2026-12-10T20:20:00");
    answering({ ...STORMS_ANSWER, quote: "", answer: "They sink." });
    const asked = await ask(dana, "Do my boats at sea go back to port in a storm?");

    app.setTime("2026-12-10T20:30:00");
    const otherFishing = rulebookPdf("Lantern Harbor Rules", [
      [heading("Setup"), text(`Each player takes three boats and a lantern. ${words(20)}`)],
      [heading("Fishing"), text(`Sail a boat to any berth and take two fish tokens. ${words(20)}`)],
      [heading("Storms"), text(`When the storm card is drawn every boat at sea sinks. ${words(20)}`)],
    ]);
    await importing(dana.upload(`/api/rulebook-documents/${replaced.documents[0].id}`, "documents", [otherFishing], "PUT"));

    const { thread } = (await dana.get(`/api/threads/${asked.threadId}`)).body;
    expect(thread.outOfDate).toBe(false);
    expect(thread.questions[0].outOfDate).toBeNull();
  });
});

describe("sharing the mark", () => {
  it("every phone sees the marked Thread as soon as the re-import changes a Rule it cites", async () => {
    const rulebook = await importing(dana.upload(rulebookPath(), "documents", [harborRules()]));
    answering(STORMS_ANSWER);
    const asked = await ask(dana, "Do my boats at sea go back to port in a storm?");
    const watching = await app.phone().listen();

    app.setTime("2026-12-10T20:30:00");
    const newPrinting = harborRules("When the storm card is drawn every boat at sea sinks.");
    await dana.upload(`/api/rulebook-documents/${rulebook.documents[0].id}`, "documents", [newPrinting], "PUT");

    const { thread } = await watching.next("thread");
    expect(thread).toMatchObject({ id: asked.threadId, outOfDate: true, questions: [{ id: asked.id, outOfDate: { rules: [{ label: "Storms" }] } }] });
    await watching.close();
  });
});

describe("re-asking", () => {
  /** An answer citing Storms, then a new printing that changes Storms. */
  async function outOfDateAnswer() {
    const rulebook = await importing(dana.upload(rulebookPath(), "documents", [harborRules()]));
    answering(STORMS_ANSWER, { quote: "When the storm card is drawn every boat at sea sinks.", answer: "No: they sink.", cite: "Storms" });
    const asked = await ask(dana, "Do my boats at sea go back to port in a storm?");
    app.setTime("2026-12-10T20:30:00");
    const newPrinting = harborRules("When the storm card is drawn every boat at sea sinks.");
    await importing(dana.upload(`/api/rulebook-documents/${rulebook.documents[0].id}`, "documents", [newPrinting], "PUT"));
    app.setTime("2026-12-10T20:35:00");
    return asked;
  }

  async function reask(phone: Phone, questionId: number) {
    const feed = await phone.listen(`/api/questions/${questionId}/reask`, "POST");
    return (await feed.rest()).filter((e) => e.event === "question").at(-1)!.data.question;
  }

  it("re-asking asks the same Question again as a follow-up in its Thread; the old answer stays, marked", async () => {
    const asked = await outOfDateAnswer();
    const eli = app.phone();
    await eli.post("/api/me", { name: "Eli" });

    const again = await reask(eli, asked.id);

    expect(again).toMatchObject({
      threadId: asked.threadId,
      member: { name: "Eli" },
      question: "Do my boats at sea go back to port in a storm?",
      status: "answered",
      answer: { answer: "No: they sink." },
      outOfDate: null,
    });
    const { thread } = (await dana.get(`/api/threads/${asked.threadId}`)).body;
    expect(thread.outOfDate).toBe(false);
    expect(thread.questions.map((q: any) => [q.id, q.answer.answer, q.outOfDate?.reasked ?? null])).toEqual([
      [asked.id, "Yes: every boat at sea goes back to port.", again.id],
      [again.id, "No: they sink.", null],
    ]);
    expect(thread.questions[0].outOfDate.rules).toEqual([expect.objectContaining({ label: "Storms", change: "changed" })]);
  });

  it("the old answer is carried to the model marked out of date, so the model answers from the changed Rules", async () => {
    const asked = await outOfDateAnswer();
    models.calls.length = 0;

    await reask(dana, asked.id);

    const messages = models.calls.find((c) => c.path === "/api/chat")!.body.messages;
    expect(messages.slice(1).map((m: any) => m.role)).toEqual(["user", "assistant", "user"]);
    expect(messages[2].content).toContain("Yes: every boat at sea goes back to port.");
    expect(messages[2].content).toContain("Out of date: a Rule this answer cited has changed since. Answer from the Rules above.");
    expect(messages[3].content).toBe("Do my boats at sea go back to port in a storm?");
  });

  it("re-asking keeps the Question's Expansions in play, leaving out any removed since", async () => {
    await importing(dana.upload(rulebookPath(), "documents", [harborRules()]));
    const kraken = (await dana.post(`/api/games/${gameId}/expansions`, { name: "Kraken" })).body.expansion.id;
    const lighthouse = (await dana.post(`/api/games/${gameId}/expansions`, { name: "Lighthouse" })).body.expansion.id;
    const feed = await dana.listen(`/api/games/${gameId}/questions`, "POST", { question: "Storm with the kraken?", expansions: [kraken, lighthouse] });
    const asked = (await feed.rest()).at(-1)!.data.question;
    await ask(dana, "And without them?", { thread: asked.threadId }); // a later Question with other Expansions
    await dana.delete(`/api/expansions/${lighthouse}`);

    const again = await reask(dana, asked.id);

    expect(again.expansions).toEqual([{ id: kraken, name: "Kraken" }]);
  });

  it("only a Member who picked their name tonight can re-ask, and only a Question that exists", async () => {
    const asked = await outOfDateAnswer();

    expect((await app.phone().post(`/api/questions/${asked.id}/reask`)).status).toBe(401);
    expect((await dana.post(`/api/questions/999/reask`)).status).toBe(404);
  });
});
