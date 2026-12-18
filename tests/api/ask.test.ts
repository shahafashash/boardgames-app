import { describe, expect, test } from "vitest";
import type { Chat, ChatSummary } from "../../src/shared/chats.ts";
import { answered, ask, askAndHear, askingTable, fakeReranker } from "./chat.ts";
import { listen } from "./live.ts";
import { app, clock, freshDataDir, phone } from "./phone.ts";
import type { Phone } from "./rulebook.ts";

const tie = "Who rules a burrow when moles are tied?";
const ruling = {
  quote: "a tie means nobody rules it",
  verdict: "No one",
  answer: "A tie leaves the burrow without a ruler [1].",
  body: "text",
  cited: [1],
  answerable: true,
  ask_back: "",
  suggestion: "",
  visual: { kind: "none", brief: "" },
};

describe("asking a Question", () => {
  test("a Verdict, the quote as the Rule has it, and the Rules it cites reach the phone", async () => {
    const { maya, game } = await askingTable({ model: { write: () => ruling } });
    const question = await askAndHear(maya, game, tie);
    expect(question.state).toBe("answered");
    expect(question.by.name).toBe("Maya");
    expect(question.found[0]!.title).toBe("Rulers");
    expect(question.found[0]!.areas.length).toBeGreaterThan(0);
    expect(question.answer).toMatchObject({
      kind: "verdict",
      verdict: "No one",
      text: "A tie leaves the burrow without a ruler.",
      quote: { text: "a tie means nobody rules it.", rule: question.found[0]!.id },
      cites: [question.found[0]!.id],
    });
  });
});

const chatOf = async (who: Phone, chatId: number) => {
  const heard = await listen(who, `chat:${chatId}`);
  const chat = await heard.state<Chat>(`chat:${chatId}`);
  heard.stop();
  return chat;
};

/** A moment the test holds, and lets go of. */
function gate() {
  let open = () => {};
  const passed = new Promise<void>((resolve) => (open = resolve));
  return { passed, open };
}

describe("watching an answer come", () => {
  test("the Rules found show before the model writes, then the quote and the answer as they are written", async () => {
    const before = gate();
    const half = gate();
    const written = { ...ruling, quote: "a tie means nobody rules it", answer: "A tie leaves the burrow without a ruler at all, for anyone." };
    const { maya, game, server } = await askingTable({
      model: { write: async () => (await before.passed, written), halfway: () => half.passed },
    });
    const noa = phone(server.url);
    await noa("POST", "/api/members", { name: "Noa", pin: "2222" });

    const asked = await ask(maya, game, tie);
    const topic = `chat:${asked.body.chatId}`;
    // Every Member sees it, not only the one who asked.
    const heard = await listen(noa, topic);
    const waiting = await heard.state<Chat>(topic, (chat) => expect(chat.questions[0]!.found.length).toBeGreaterThan(0));
    expect(waiting.questions[0]).toMatchObject({ state: "waking", answer: null, partial: null, text: tie });

    before.open();
    const midway = await heard.state<Chat>(topic, (chat) => expect(chat.questions[0]!.partial?.text).toMatch(/^A tie leaves/));
    const partial = midway.questions[0]!.partial!;
    expect(written.answer.startsWith(partial.text)).toBe(true);
    expect(partial.text.length).toBeLessThan(written.answer.length);
    expect(partial.quote).toMatchObject({ text: "a tie means nobody rules it." });
    expect(midway.questions[0]).toMatchObject({ state: "writing", answer: null });
    // Nothing that hasn't been checked: no Verdict while it is written.
    expect(JSON.stringify(midway)).not.toContain("No one");

    half.open();
    const done = await heard.state<Chat>(topic, (chat) => expect(chat.questions[0]!.state).toBe("answered"));
    expect(done.questions[0]!.partial).toBeNull();
    expect(done.questions[0]!.answer!.verdict).toBe("No one");
  });

  test("a quote no Rule has is not shown while the answer is written either", async () => {
    const half = gate();
    const { maya, game } = await askingTable({ model: { write: () => ({ ...ruling, quote: "a tie means everybody rules" }), halfway: () => half.passed } });
    const { chatId } = (await ask(maya, game, tie)).body;
    const heard = await listen(maya, `chat:${chatId}`);
    const midway = await heard.state<Chat>(`chat:${chatId}`, (chat) => expect(chat.questions[0]!.partial?.text).toBeTruthy());
    expect(midway.questions[0]!.partial!.quote).toBeNull();
    half.open();
  });

  test("what is escaped in the model's writing reads right while it is being written", async () => {
    const half = gate();
    const written = JSON.stringify({ ...ruling, quote: "a tie means nobody rules it", answer: `Say "tie" at the café,\nthen ${"wait and ".repeat(20)}go.` }).replace("é", "\\u00e9");
    const { maya, game } = await askingTable({ model: { write: () => written, halfway: () => half.passed } });
    const { chatId } = (await ask(maya, game, tie)).body;
    const heard = await listen(maya, `chat:${chatId}`);
    const midway = await heard.state<Chat>(`chat:${chatId}`, (chat) => expect(chat.questions[0]!.partial?.text).toContain("then wait and"));
    expect(midway.questions[0]!.partial!.text).toMatch(/^Say "tie" at the café,\nthen wait and/);
    half.open();
  });

  test("the answer is saved when the phone that asked has gone, with how long it took", async () => {
    const time = clock();
    const { maya, game, server } = await askingTable({ now: time.now, model: { write: () => (time.advance({ seconds: 31 }), ruling) } });
    const { chatId } = (await ask(maya, game, tie)).body;
    const noa = phone(server.url);
    await noa("POST", "/api/members", { name: "Noa", pin: "2222" });
    const question = await answered(noa, chatId);
    expect(question).toMatchObject({ state: "answered", seconds: 31, askedAt: "2026-12-15T19:48:00.000Z" });
  });

  test("a second Question waits for the first: one call to the model at a time", async () => {
    const first = gate();
    let calls = 0;
    const { maya, game, ollama } = await askingTable({ model: { write: async () => (++calls === 1 && (await first.passed), ruling) } });
    const { chatId } = (await ask(maya, game, tie)).body;
    await ask(maya, game, "What pays for a dig?");
    const heard = await listen(maya, `chat:${chatId}`);
    const chat = await heard.state<Chat>(`chat:${chatId}`, (chat) => expect(chat.questions[0]!.state).toBe("waking"));
    expect(chat.questions[1]!.state).toBe("queued");
    expect(ollama.chats).toHaveLength(1);
    first.open();
    await heard.state<Chat>(`chat:${chatId}`, (chat) => expect(chat.questions.map((q) => q.state)).toEqual(["answered", "answered"]));
    expect(ollama.chats).toHaveLength(2);
  });
});

describe("when no answer comes", () => {
  test("a Game's Chats list each one's latest headline, whatever kind of answer it was", async () => {
    let written: object = ruling;
    const { maya, game } = await askingTable({ model: { write: () => written } });
    const headlines = async (say: object) => {
      written = say;
      const { chatId } = (await ask(maya, game, tie, { chatId: undefined })).body;
      await answered(maya, chatId);
      const heard = await listen(maya, `chats:${game}`);
      const chats = await heard.state<ChatSummary[]>(`chats:${game}`);
      heard.stop();
      return chats[0]!.last;
    };
    expect(await headlines({ ...ruling, verdict: "", caption: "The order of a turn" })).toMatchObject({ kind: "caption", headline: "The order of a turn" });
    expect(await headlines({ ...ruling, ask_back: "In a battle?" })).toMatchObject({ kind: "ask-back", headline: "A question back" });
    expect(await headlines({ ...ruling, answerable: false })).toMatchObject({ kind: "not-covered", headline: "Not in the Rulebook" });
    expect(await headlines({ ...ruling, verdict: "Two" })).toMatchObject({ kind: "verdict", headline: "Two" });
  });

  test("a Question keeps the Rules found when the model can't be asked", async () => {
    const { maya, game } = await askingTable({ model: { write: () => "not an answer" } });
    const question = await askAndHear(maya, game, tie);
    expect(question).toMatchObject({ state: "failed", answer: null, partial: null });
    expect(question.found.length).toBeGreaterThan(0);
  });

  test("an answer that breaks off keeps what was written", async () => {
    const { maya, game } = await askingTable({ model: { write: () => ruling, done: false } });
    const question = await askAndHear(maya, game, tie);
    expect(question.state).toBe("stopped");
    expect(question.partial).toMatchObject({ text: "A tie leaves the burrow without a ruler." });
    expect(question.answer).toBeNull();
  });

  test("with the model off, the Question is kept and marked, and the next still has its turn", async () => {
    const { maya, game, ollama } = await askingTable();
    await ollama.close();
    const question = await askAndHear(maya, game, tie);
    expect(question).toMatchObject({ state: "failed", text: tie, found: [] });
  });

  test("a Question the app was closed on is not left waiting", async () => {
    const half = gate();
    const dataDir = await freshDataDir();
    const first = await askingTable({ dataDir, model: { write: () => ruling, halfway: () => half.passed } });
    const { chatId } = (await ask(first.maya, first.game, tie)).body;
    await ask(first.maya, first.game, "What pays for a dig?");
    const heard = await listen(first.maya, `chat:${chatId}`);
    await heard.state<Chat>(`chat:${chatId}`, (chat) => expect(chat.questions[0]!.partial).toBeTruthy());
    heard.stop();
    await first.server.close();
    half.open();

    const again = await app({ dataDir, reranker: fakeReranker });
    const maya = phone(again.url);
    await maya("POST", "/api/sign-ins", { memberId: 1, pin: "4711" });
    const chat = await chatOf(maya, chatId);
    expect(chat.questions.map((q) => q.state)).toEqual(["failed", "failed"]);
  });
});

describe("Chats", () => {
  test("Ask carries on with the Game's Chat from tonight, past midnight, and starts one on another night", async () => {
    // The clock reads local time when it says which night it is.
    const time = clock(new Date(2026, 11, 15, 21, 0).toISOString());
    const { maya, game } = await askingTable({ now: time.now });
    const first = (await ask(maya, game, tie)).body.chatId;
    time.advance({ hours: 5 });
    expect((await ask(maya, game, "What pays for a dig?")).body.chatId).toBe(first);
    await answered(maya, first);
    expect((await chatOf(maya, first)).tonight).toBe(true);

    time.advance({ hours: 19 });
    await maya("POST", "/api/sign-ins", { memberId: 1, pin: "4711" });
    expect((await chatOf(maya, first)).tonight).toBe(false);
    const second = (await ask(maya, game, tie)).body.chatId;
    expect(second).not.toBe(first);
    await answered(maya, second);

    const heard = await listen(maya, `chats:${game}`);
    const chats = await heard.state<ChatSummary[]>(`chats:${game}`);
    expect(chats).toMatchObject([
      { id: second, tonight: true, questions: 1, last: { by: "Maya", text: tie, kind: "verdict", headline: "Yes" } },
      { id: first, tonight: false, questions: 2, last: { text: "What pays for a dig?" } },
    ]);

    // An older Chat takes a Question asked in it.
    expect((await ask(maya, game, tie, { chatId: first })).body.chatId).toBe(first);
    expect((await ask(maya, game, tie, { chatId: 999 })).status).toBe(404);
  });

  test("a Question records the Expansions in play on the table, or those the phone says", async () => {
    const { maya, game } = await askingTable();
    const add = (name: string) => maya("POST", "/api/expansions", { gameId: game, name }).then((made) => made.body.expansion.id as number);
    const [river, deep] = [await add("Riverfolk"), await add("Underworld")];
    expect((await askAndHear(maya, game, tie)).expansions).toEqual([]);
    await maya("POST", "/api/now-playing", { gameId: game, expansions: [river] });
    expect((await askAndHear(maya, game, tie)).expansions).toEqual([{ id: river, name: "Riverfolk" }]);
    expect((await askAndHear(maya, game, tie, { expansions: [deep, 999] })).expansions).toEqual([{ id: deep, name: "Underworld" }]);
    expect((await askAndHear(maya, game, tie, { expansions: [] })).expansions).toEqual([]);
  });

  test("removing a Game removes its Chats", async () => {
    const { maya, game } = await askingTable();
    const { chatId } = (await ask(maya, game, tie)).body;
    await answered(maya, chatId);
    await maya("POST", "/api/games/remove", { id: game });
    expect(await chatOf(maya, chatId)).toBeNull();
  });

  test("what is asked must be a Question about a Game with a Rulebook to read", async () => {
    const { maya, game, server } = await askingTable({ lines: [] });
    expect(await ask(maya, game, tie)).toMatchObject({ status: 409, body: { problem: "no-rulebook" } });
    expect(await ask(maya, 999, tie)).toMatchObject({ status: 404, body: { problem: "game-gone" } });
    for (const [body, status] of [
      [{ gameId: game, text: "   " }, 400],
      [{ gameId: game }, 400],
      [{ gameId: "1", text: tie }, 400],
      [{ gameId: game, text: tie, chatId: "1" }, 400],
      [{ gameId: game, text: tie, expansions: "1" }, 400],
      [{ gameId: game, text: tie, expansions: ["1"] }, 400],
      [{ gameId: game, text: "a".repeat(301) }, 413],
    ] as const) {
      expect((await maya("POST", "/api/questions", body)).status, JSON.stringify(body)).toBe(status);
    }
    expect((await phone(server.url)("POST", "/api/questions", { gameId: game, text: tie })).status).toBe(401);
  });

  test("the words of a Question are kept tidy", async () => {
    const { maya, game } = await askingTable();
    expect((await askAndHear(maya, game, `  Who rules\n a burrow?  `)).text).toBe("Who rules a burrow?");
    expect((await ask(maya, game, "a".repeat(300))).status).toBe(201);
  });
});

describe("Cited at this table tonight", () => {
  const cited = async (who: Phone, game: number) => (await who("GET", `/api/rules/cited?game=${game}`)).body.rules;

  test("lists the Rules tonight's answers rest on, the most cited first", async () => {
    const time = clock(new Date(2026, 11, 15, 21, 0).toISOString());
    let written = { ...ruling, quote: "", cited: [1, 2] };
    const { maya, game } = await askingTable({ now: time.now, model: { write: () => written } });
    const first = await askAndHear(maya, game, tie);
    written = { ...ruling, quote: "", cited: [1] };
    const second = await askAndHear(maya, game, "Who rules a burrow when moles are tied again?");
    // What is only near a Question the Rulebook doesn't answer isn't cited.
    written = { ...ruling, quote: "", answerable: false, cited: [3] };
    await askAndHear(maya, game, "Can I take back a dig?");

    const [a, b] = first.found;
    expect(await cited(maya, game)).toEqual([
      { rule: { id: a!.id, number: a!.number, title: a!.title }, times: 2, question: second.text },
      { rule: { id: b!.id, number: b!.number, title: b!.title }, times: 1, question: first.text },
    ]);
    expect(await cited(maya, 999)).toEqual([]);

    time.advance({ hours: 24 });
    await maya("POST", "/api/sign-ins", { memberId: 1, pin: "4711" });
    expect(await cited(maya, game)).toEqual([]);
  });
});
