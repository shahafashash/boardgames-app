import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { heading, rulebookPdf, text, words } from "./docling";
import { createTestApp, type Phone, type TestApp } from "./harness";
import { startModels, type ModelStub } from "./models";

// Threads: every Question opens a Thread or follows up in one. A follow-up
// carries the Thread's last exchanges to the model and is searched together
// with the previous Question. Threads are kept per Game, shared live with
// every phone, and can be continued on a later Game Night. Fixtures are a
// made-up "Lantern Harbor", never real Rulebook text.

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

const STORM_SENTENCE = "When the storm card is drawn every boat at sea returns to port.";

const harborRules = () =>
  rulebookPdf("Lantern Harbor Rules", [
    [heading("Setup"), text(`Each player takes three boats and a lantern. ${words(20)}`)],
    [heading("Fishing"), text(`Sail a boat to an open berth and take one fish token. ${words(20)}`)],
    [heading("Storms"), text(`${STORM_SENTENCE} ${words(20)}`)],
  ]);

/** The number the model was given a Rule under. */
function numberOf(body: any, label: string): number {
  const prompt: string = body.messages[0].content;
  const found = [...prompt.matchAll(/^\[(\d+)\] (.+)$/gm)].find((m) => m[2] === label);
  if (!found) throw new Error(`${label} was not supplied`);
  return Number(found[1]);
}

/** The stand-in model answers each Question with the next of these answers (the last one repeats). */
function answering(...answers: { answer: string; quote?: string; cite?: string; askBack?: string; suggestion?: string }[]) {
  let n = 0;
  models.answerWith((body: any) => {
    const a = answers[Math.min(n++, answers.length - 1)];
    return {
      quote: a.quote ?? "",
      answer: a.answer,
      cited: a.cite ? [numberOf(body, a.cite)] : [],
      answerable: !a.answer.startsWith("The rulebook doesn't cover this."),
      ask_back: a.askBack ?? "",
      suggestion: a.suggestion ?? "",
      visual: { kind: "none", brief: "" },
    };
  });
}

/** Ask from a phone; resolves to the finished Question. `thread` makes it a follow-up in that Thread. */
async function ask(phone: Phone, question: string, { thread, expansions }: { thread?: number; expansions?: number[] } = {}) {
  const path = thread === undefined ? `/api/games/${gameId}/questions` : `/api/threads/${thread}/questions`;
  const feed = await phone.listen(path, "POST", expansions === undefined ? { question } : { question, expansions });
  const events = await feed.rest();
  return events.filter((e) => e.event === "question").at(-1)!.data.question;
}

const chats = () => models.calls.filter((c) => c.path === "/api/chat");
const rerankQueries = () => models.calls.filter((c) => c.path === "/rerank").map((c) => c.body.query);

describe("follow-ups", () => {
  it("a follow-up carries the earlier exchange to the model and is searched together with the previous Question", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    answering({ quote: STORM_SENTENCE, answer: "Yes: every boat at sea goes back to port.", cite: "Storms" }, { answer: "The rulebook doesn't cover this." });

    const first = await ask(dana, "Do my boats at sea go back to port in a storm?");
    models.calls.length = 0;
    const followUp = await ask(dana, "What about boats already in port?", { thread: first.threadId });

    expect(followUp.threadId).toBe(first.threadId);
    const [call] = chats();
    expect(call.body.messages.slice(1)).toEqual([
      { role: "user", content: "Do my boats at sea go back to port in a storm?" },
      { role: "assistant", content: expect.stringContaining("Yes: every boat at sea goes back to port.") },
      { role: "user", content: "What about boats already in port?" },
    ]);
    expect(call.body.messages[2].content).toContain(STORM_SENTENCE);
    expect(call.body.messages[2].content).toContain("Storms");
    expect(rerankQueries()).toEqual(["Do my boats at sea go back to port in a storm? What about boats already in port?"]);
  });

  it("a follow-up carries only the Thread's last 3 exchanges", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    answering({ answer: "Answer one." }, { answer: "Answer two." }, { answer: "Answer three." }, { answer: "Answer four." }, { answer: "Answer five." });

    const { threadId } = await ask(dana, "Question one?");
    for (const q of ["Question two?", "Question three?", "Question four?"]) await ask(dana, q, { thread: threadId });
    models.calls.length = 0;
    await ask(dana, "Question five?", { thread: threadId });

    const turns = chats()[0].body.messages.slice(1).map((m: any) => `${m.role}: ${m.content}`);
    expect(turns).toEqual([
      "user: Question two?",
      expect.stringMatching(/^assistant: .*Answer two\./s),
      "user: Question three?",
      expect.stringMatching(/^assistant: .*Answer three\./s),
      "user: Question four?",
      expect.stringMatching(/^assistant: .*Answer four\./s),
      "user: Question five?",
    ]);
    expect(rerankQueries()).toEqual(["Question four? Question five?"]);
  });

  it("an earlier answer's question back and Not-from-the-Rulebook suggestion are carried too, so a follow-up can reply to it", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    answering({ answer: "The rulebook doesn't cover this.", askBack: "Is your boat at sea or in port?", suggestion: "Agree as a table." });

    const { threadId } = await ask(dana, "Does my boat get it?");
    models.calls.length = 0;
    await ask(dana, "At sea.", { thread: threadId });

    const earlier = chats()[0].body.messages[2];
    expect(earlier.role).toBe("assistant");
    expect(earlier.content).toContain("Is your boat at sea or in port?");
    expect(earlier.content).toContain("Not from the Rulebook: Agree as a table.");
  });

  it("a Question that failed is not carried as an exchange", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    answering({ answer: "Answer one." });
    const { threadId } = await ask(dana, "Question one?");
    models.failWith(500);
    expect((await ask(dana, "Question two?", { thread: threadId })).status).toBe("failed");
    models.failWith(0);
    models.calls.length = 0;

    await ask(dana, "Question three?", { thread: threadId });

    const turns = chats()[0].body.messages.slice(1).map((m: any) => m.content);
    expect(turns).toEqual(["Question one?", expect.stringContaining("Answer one."), "Question three?"]);
  });

  it("a new Question starts a fresh Thread, carrying nothing from earlier Threads", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    answering({ answer: "Answer one." });

    const first = await ask(dana, "Question one?");
    models.calls.length = 0;
    const fresh = await ask(dana, "A different Question?");

    expect(fresh.threadId).not.toBe(first.threadId);
    expect(chats()[0].body.messages.slice(1)).toEqual([{ role: "user", content: "A different Question?" }]);
    expect(rerankQueries()).toEqual(["A different Question?"]);
  });

  it("a follow-up keeps the Expansions in play unless it names others", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    const krakenId = (await dana.post(`/api/games/${gameId}/expansions`, { name: "Kraken" })).body.expansion.id;

    const { threadId } = await ask(dana, "Does the kraken sink boats?", { expansions: [krakenId] });
    const kept = await ask(dana, "Even in port?", { thread: threadId });
    const without = await ask(dana, "And without the Kraken?", { thread: threadId, expansions: [] });

    expect(kept.expansions).toEqual([{ id: krakenId, name: "Kraken" }]);
    expect(without.expansions).toEqual([]);
  });

  it("a follow-up keeps the one Expansion in play when the Game has others", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    const krakenId = (await dana.post(`/api/games/${gameId}/expansions`, { name: "Kraken" })).body.expansion.id;
    await dana.post(`/api/games/${gameId}/expansions`, { name: "Lighthouse" });

    const { threadId } = await ask(dana, "Does the kraken sink boats?", { expansions: [krakenId] });
    const kept = await ask(dana, "Even in port?", { thread: threadId });

    expect(kept.expansions).toEqual([{ id: krakenId, name: "Kraken" }]);
  });

  it("an earlier answer that is not out of date is carried without an out-of-date note", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    answering({ quote: STORM_SENTENCE, answer: "Yes: every boat at sea goes back to port.", cite: "Storms" });
    const { threadId } = await ask(dana, "Storm: boats at sea?");
    models.calls.length = 0;

    await ask(dana, "What about boats in port?", { thread: threadId });

    expect(chats()[0].body.messages[2].role).toBe("assistant");
    expect(chats()[0].body.messages[2].content).not.toMatch(/out of date/i);
  });
});

describe("sharing Threads", () => {
  it("every phone sees a new Thread as soon as it exists, and again as its Question is answered", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    answering({ quote: STORM_SENTENCE, answer: "Yes: every boat at sea goes back to port.", cite: "Storms" });
    const model = models.hold();
    const eli = app.phone();
    await eli.post("/api/me", { name: "Eli" });
    const watching = await eli.listen();

    const asking = await dana.listen(`/api/games/${gameId}/questions`, "POST", { question: "Storm: boats at sea?" });
    const { thread } = await watching.next("thread");

    expect(thread).toMatchObject({
      gameId,
      questions: [{ question: "Storm: boats at sea?", member: { name: "Dana" }, status: "waiting", answer: null }],
    });
    expect(thread.questions[0].threadId).toBe(thread.id);

    model.release();
    await asking.rest();
    let latest = (await watching.next("thread")).thread;
    while (latest.questions[0].status !== "answered") latest = (await watching.next("thread")).thread;
    expect(latest).toMatchObject({ id: thread.id, questions: [{ answer: { answer: "Yes: every boat at sea goes back to port." } }] });
    await watching.close();
  });

  it("every phone sees each step of a Question once: waiting, searching, answering, answered", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    answering({ answer: "Answer one." });
    const watching = await app.phone().listen();

    await ask(dana, "Question one?");

    const statuses: string[] = [];
    while (statuses.at(-1) !== "answered") statuses.push((await watching.next("thread")).thread.questions[0].status);
    expect(statuses).toEqual(["waiting", "searching", "answering", "answered"]);
    await watching.close();
  });

  it("a follow-up is pushed to every phone as part of its Thread", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    answering({ answer: "Answer one." }, { answer: "Answer two." });
    const { threadId } = await ask(dana, "Question one?");
    const watching = await app.phone().listen();

    await ask(dana, "Question two?", { thread: threadId });

    let thread = (await watching.next("thread")).thread;
    while (thread.questions.at(-1).status !== "answered") thread = (await watching.next("thread")).thread;
    expect(thread.id).toBe(threadId);
    expect(thread.questions.map((q: any) => [q.question, q.answer.answer])).toEqual([
      ["Question one?", "Answer one."],
      ["Question two?", "Answer two."],
    ]);
    await watching.close();
  });

  it("a Game's Threads are listed, latest first, with the opening Question as headline and follow-ups beneath", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    const otherId = (await dana.post("/api/games", { name: "Mill Town", minPlayers: 2, maxPlayers: 4 })).body.game.id;
    const storms = await ask(dana, "Storm: boats at sea?");
    app.setTime("2026-12-10T20:05:00");
    const fishing = await ask(dana, "How many fish per berth?");
    app.setTime("2026-12-10T20:10:00");
    await ask(dana, "And boats in port?", { thread: storms.threadId });

    const { status, body } = await app.phone().get(`/api/games/${gameId}/threads`);

    expect(status).toBe(200);
    expect(body.threads.map((t: any) => t.questions.map((q: any) => q.question))).toEqual([
      ["Storm: boats at sea?", "And boats in port?"],
      ["How many fish per berth?"],
    ]);
    expect(body.threads[0]).toMatchObject({
      id: storms.threadId,
      gameId,
      startedAt: new Date("2026-12-10T20:00:00").toISOString(),
      lastAskedAt: new Date("2026-12-10T20:10:00").toISOString(),
    });
    expect(body.threads[1].id).toBe(fishing.threadId);
    expect((await dana.get(`/api/games/${otherId}/threads`)).body.threads).toEqual([]);
    expect((await dana.get(`/api/games/999/threads`)).status).toBe(404);
  });

  it("the Thread started last comes first until another gets a later Question; its last Question's time is its latest activity", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    const storms = await ask(dana, "Storm: boats at sea?");
    app.setTime("2026-12-10T20:05:00");
    const fishing = await ask(dana, "How many fish per berth?");
    const listed = async () => (await app.phone().get(`/api/games/${gameId}/threads`)).body.threads;

    expect((await listed()).map((t: any) => t.id)).toEqual([fishing.threadId, storms.threadId]);

    app.setTime("2026-12-10T20:10:00");
    await ask(dana, "And boats in port?", { thread: storms.threadId });
    app.setTime("2026-12-10T20:15:00");
    await ask(dana, "And boats being built?", { thread: storms.threadId });

    const threads = await listed();
    expect(threads.map((t: any) => t.id)).toEqual([storms.threadId, fishing.threadId]);
    expect(threads[0].lastAskedAt).toBe(new Date("2026-12-10T20:15:00").toISOString());
  });

  it("a Thread can be opened by any phone", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    answering({ answer: "Answer one." });
    const { threadId } = await ask(dana, "Question one?");

    const { status, body } = await app.phone().get(`/api/threads/${threadId}`);

    expect(status).toBe(200);
    expect(body.thread).toMatchObject({ id: threadId, gameId, questions: [{ question: "Question one?", answer: { answer: "Answer one." } }] });
    expect((await dana.get(`/api/threads/999`)).status).toBe(404);
  });

  it("any Member can continue a Thread on a later Game Night", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    answering({ quote: STORM_SENTENCE, answer: "Yes: every boat at sea goes back to port.", cite: "Storms" }, { answer: "The rulebook doesn't cover this." });
    const { threadId } = await ask(dana, "Storm: boats at sea?");

    app.setTime("2026-12-17T19:00:00"); // the next week's Game Night
    const eli = app.phone();
    await eli.post("/api/me", { name: "Eli" });
    models.calls.length = 0;
    const followUp = await ask(eli, "What about boats in port?", { thread: threadId });

    expect(followUp).toMatchObject({ threadId, member: { name: "Eli" }, status: "answered" });
    expect(chats()[0].body.messages[1]).toEqual({ role: "user", content: "Storm: boats at sea?" });
    const { thread } = (await eli.get(`/api/threads/${threadId}`)).body;
    expect(thread.questions.map((q: any) => q.member.name)).toEqual(["Dana", "Eli"]);
  });

  it("only a Member who picked their name tonight can follow up, and only in a Thread that exists", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    const { threadId } = await ask(dana, "Storm: boats at sea?");

    expect((await app.phone().post(`/api/threads/${threadId}/questions`, { question: "And in port?" })).status).toBe(401);
    expect((await dana.post(`/api/threads/999/questions`, { question: "And in port?" })).status).toBe(404);
    expect((await dana.post(`/api/threads/${threadId}/questions`, { question: " " })).status).toBe(400);
  });
});

describe("removing a Game", () => {
  it("the confirmation lists the Game's Threads by their opening Question, and removing the Game removes them", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    const storms = await ask(dana, "Storm: boats at sea?");
    await ask(dana, "And boats in port?", { thread: storms.threadId });
    const fishing = await ask(dana, "How many fish per berth?");

    const removal = (await dana.get(`/api/games/${gameId}/removal`)).body;
    expect(removal.goesWith.threads).toEqual([
      { id: storms.threadId, question: "Storm: boats at sea?" },
      { id: fishing.threadId, question: "How many fish per berth?" },
    ]);

    expect((await dana.delete(`/api/games/${gameId}`)).status).toBe(200);
    expect((await dana.get(`/api/threads/${storms.threadId}`)).status).toBe(404);
    expect((await dana.get(`/api/questions/${storms.id}`)).status).toBe(404);
  });

  it("removing a Game while one of its Questions is being answered lets the next Question be answered", async () => {
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    const removedId = gameId;
    gameId = (await dana.post("/api/games", { name: "Mill Town", minPlayers: 2, maxPlayers: 4 })).body.game.id;
    await acceptedRulebook(`/api/games/${gameId}`, harborRules());
    answering({ answer: "Answer one." });
    const model = models.hold();
    const doomed = await dana.listen(`/api/games/${removedId}/questions`, "POST", { question: "Storm: boats at sea?" });
    while ((await doomed.next("question")).question.partial === null);

    await dana.delete(`/api/games/${removedId}`);
    model.release();
    const next = await ask(dana, "How many fish per berth?");

    expect(next).toMatchObject({ status: "answered", answer: { answer: "Answer one." } });
    await doomed.close();
  });
});
