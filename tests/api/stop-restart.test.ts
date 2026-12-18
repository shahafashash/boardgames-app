// Several people asking at once, anyone stopping an answer, and a model that stops.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import type { Chat } from "../../src/shared/chats.ts";
import { answered, ask, askAndHear, askingTable, law } from "./chat.ts";
import { listen } from "./live.ts";
import { app, freshDataDir, phone } from "./phone.ts";
import { attach, read, rulebook, type Phone } from "./rulebook.ts";

const tie = "Who rules a burrow when moles are tied?";
const dig = "What pays for a dig?";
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

/** A moment the test holds, and lets go of. */
function gate() {
  let open = () => {};
  const passed = new Promise<void>((resolve) => (open = resolve));
  return { passed, open };
}

async function chatOf(who: Phone, chatId: number, passes: (chat: Chat) => void = () => {}) {
  const heard = await listen(who, `chat:${chatId}`);
  const chat = await heard.state<Chat>(`chat:${chatId}`, passes);
  heard.stop();
  return chat;
}

async function joined(url: string, name: string, pin: string) {
  const who = phone(url);
  await who("POST", "/api/members", { name, pin });
  return who;
}

describe("several people asking at once", () => {
  test("a Question that waits says how many are ahead and whose answer comes first, and a Member can cancel their own", async () => {
    const first = gate();
    const { maya, game, server } = await askingTable({ model: { write: async () => (await first.passed, ruling) } });
    const noa = await joined(server.url, "Noa", "2222");
    const dan = await joined(server.url, "Dan", "3333");

    const one = (await ask(maya, game, tie)).body;
    const two = (await ask(noa, game, dig)).body;
    const three = (await ask(dan, game, "Can badgers dig?")).body;
    const heard = await listen(maya, `chat:${one.chatId}`);
    const chat = await heard.state<Chat>(`chat:${one.chatId}`, (chat) => expect(chat.questions).toHaveLength(3));
    expect(chat.questions.map((q) => q.ahead)).toEqual([null, { count: 1, by: "Maya" }, { count: 2, by: "Noa" }]);

    // Not another Member's.
    expect(await dan("POST", "/api/questions/cancel", { questionId: two.questionId })).toMatchObject({ status: 403, body: { problem: "not-yours" } });
    expect(await noa("POST", "/api/questions/cancel", { questionId: two.questionId })).toMatchObject({ status: 200 });
    const after = await heard.state<Chat>(`chat:${one.chatId}`, (chat) => expect(chat.questions).toHaveLength(2));
    expect(after.questions.map((q) => q.ahead)).toEqual([null, { count: 1, by: "Maya" }]);
    expect(after.questions[1]!.id).toBe(three.questionId);

    // Gone once it is: and one that is being answered is stopped, not cancelled.
    expect(await noa("POST", "/api/questions/cancel", { questionId: two.questionId })).toMatchObject({ status: 404, body: { problem: "question-gone" } });
    expect(await maya("POST", "/api/questions/cancel", { questionId: one.questionId })).toMatchObject({ status: 404 });
    expect(await maya("POST", "/api/questions/cancel", { questionId: "1" })).toMatchObject({ status: 400 });
    first.open();
    await heard.state<Chat>(`chat:${one.chatId}`, (chat) => expect(chat.questions.map((q) => q.state)).toEqual(["answered", "answered"]));
  });

  test("a Chat whose only Question is cancelled is gone with it, and its Game has none listed", async () => {
    const first = gate();
    const { maya, game, server } = await askingTable({ model: { write: async () => (await first.passed, ruling) } });
    const other = (await maya("POST", "/api/games", { name: "Wingspan", minPlayers: 1, maxPlayers: 5 })).body.game.id as number;
    await attach(maya, other, rulebook(law));
    await read(maya, other);
    const noa = await joined(server.url, "Noa", "2222");

    await ask(maya, game, tie);
    const waiting = (await ask(noa, other, dig)).body;
    const chats = await listen(noa, `chats:${other}`, `chat:${waiting.chatId}`);
    await chats.state(`chats:${other}`, (list: unknown[]) => expect(list).toHaveLength(1));

    expect((await noa("POST", "/api/questions/cancel", { questionId: waiting.questionId })).status).toBe(200);
    await chats.state(`chats:${other}`, (list: unknown[]) => expect(list).toEqual([]));
    await chats.state(`chat:${waiting.chatId}`, (chat) => expect(chat).toBeNull());
    first.open();
  });
});

describe("a Game removed while its Question waits", () => {
  test("leaves the model unasked", async () => {
    const first = gate();
    const { maya, game, server, ollama } = await askingTable({ model: { write: async () => (await first.passed, ruling) } });
    const other = (await maya("POST", "/api/games", { name: "Wingspan", minPlayers: 1, maxPlayers: 5 })).body.game.id as number;
    await attach(maya, other, rulebook(law));
    await read(maya, other);
    const noa = await joined(server.url, "Noa", "2222");
    const { chatId } = (await ask(maya, game, tie)).body;
    await ask(noa, other, dig);
    expect((await maya("POST", "/api/games/remove", { id: other })).status).toBe(200);
    first.open();
    await answered(maya, chatId);
    await ask(maya, game, "Can badgers dig?");
    await vi.waitFor(async () => expect((await chatOf(maya, chatId)).questions.map((q) => q.state)).toEqual(["answered", "answered"]));
    expect(ollama.chats).toHaveLength(2);
  });
});

describe("Stop", () => {
  test("ends the answer being written, keeps what was written of it, and the next Question has its turn", async () => {
    const half = gate();
    const { maya, game, server } = await askingTable({ model: { write: () => ruling, halfway: (body) => (body.messages.at(-1)!.content.includes(tie) ? half.passed : undefined) } });
    const noa = await joined(server.url, "Noa", "2222");
    const { chatId, questionId } = (await ask(maya, game, tie)).body;
    await ask(noa, game, dig);
    const heard = await listen(noa, `chat:${chatId}`);
    await heard.state<Chat>(`chat:${chatId}`, (chat) => expect(chat.questions[0]!.partial?.text).toMatch(/^A tie/));

    expect((await noa("POST", "/api/questions/stop", { questionId })).status).toBe(200);
    const chat = await heard.state<Chat>(`chat:${chatId}`, (chat) => expect(chat.questions.map((q) => q.state)).toEqual(["stopped", "answered"]));
    expect(chat.questions[0]).toMatchObject({ answer: null, partial: { text: expect.stringMatching(/^A tie/) } });
    expect(chat.questions[1]!.answer!.verdict).toBe("No one");
    half.open();
  });

  test("before anything is written it still ends as stopped, with nothing kept", async () => {
    const before = gate();
    const { maya, game } = await askingTable({ model: { write: async () => (await before.passed, ruling) } });
    const { chatId, questionId } = (await ask(maya, game, tie)).body;
    const heard = await listen(maya, `chat:${chatId}`);
    await heard.state<Chat>(`chat:${chatId}`, (chat) => expect(chat.questions[0]!.state).toBe("waking"));
    expect((await maya("POST", "/api/questions/stop", { questionId })).status).toBe(200);
    const chat = await heard.state<Chat>(`chat:${chatId}`, (chat) => expect(chat.questions[0]!.state).toBe("stopped"));
    expect(chat.questions[0]).toMatchObject({ partial: null, answer: null });
    expect(chat.questions[0]!.found.length).toBeGreaterThan(0);
    before.open();
  });

  test("is refused for a Question that is waiting, or already ended, or not there, or not a number", async () => {
    const first = gate();
    const { maya, game } = await askingTable({ model: { write: async () => (await first.passed, ruling) } });
    const { chatId, questionId } = (await ask(maya, game, tie)).body;
    const waiting = (await ask(maya, game, dig)).body.questionId;
    const gone = { status: 404, body: { problem: "question-gone" } };
    expect(await maya("POST", "/api/questions/stop", { questionId: waiting })).toMatchObject(gone);
    expect(await maya("POST", "/api/questions/stop", { questionId: 999 })).toMatchObject(gone);
    expect(await maya("POST", "/api/questions/stop", { questionId: "1" })).toMatchObject(gone);
    first.open();
    await answered(maya, chatId);
    await vi.waitFor(async () => expect((await chatOf(maya, chatId)).questions.map((q) => q.state)).toEqual(["answered", "answered"]));
    expect(await maya("POST", "/api/questions/stop", { questionId })).toMatchObject(gone);
    expect(await phone(maya.url)("POST", "/api/questions/stop", { questionId })).toMatchObject({ status: 401 });
  });
});

describe("the first Question of the night", () => {
  test("says the model is waking until it writes; the next Question does not", async () => {
    const before = gate();
    const second = gate();
    let asked = 0;
    let halves = 0;
    const { maya, game } = await askingTable({
      model: { write: async () => (++asked === 1 && (await before.passed), ruling), halfway: () => (++halves === 2 ? second.passed : undefined) },
    });
    const { chatId } = (await ask(maya, game, tie)).body;
    const heard = await listen(maya, `chat:${chatId}`);
    await heard.state<Chat>(`chat:${chatId}`, (chat) => expect(chat.questions[0]).toMatchObject({ state: "waking" }));
    before.open();
    await heard.state<Chat>(`chat:${chatId}`, (chat) => expect(chat.questions[0]!.state).toBe("answered"));

    const next = (await ask(maya, game, dig)).body;
    // Half written: its words reach the phone, and nothing says the model is waking.
    const chat = await heard.state<Chat>(`chat:${next.chatId}`, (chat) => expect(chat.questions[1]!.partial?.text).toMatch(/^A tie/));
    expect(chat.questions[1]!.state).toBe("writing");
    second.open();
    await heard.state<Chat>(`chat:${next.chatId}`, (chat) => expect(chat.questions[1]!.state).toBe("answered"));
  });
});

describe("a model that stops", () => {
  test("is started again and the Question tried once more", async () => {
    const { maya, game, ollama } = await askingTable({ model: { write: () => ruling, crash: (_, asked) => asked === 1 } });
    const question = await askAndHear(maya, game, tie);
    expect(question).toMatchObject({ state: "answered", answer: { verdict: "No one" } });
    expect(ollama.chats).toHaveLength(2);
    // Started again as it was first: kept in memory, at the context size the app asks for.
    expect(ollama.loaded.get("gemma4:12b")).toEqual({ keepAlive: -1, numCtx: 8192 });
  });

  test("the second try says it is waking again, as the model has only just started", async () => {
    const seen: string[] = [];
    const { maya, game } = await askingTable({ model: { write: () => ruling, crash: (_, asked) => asked === 2 } });
    await askAndHear(maya, game, tie);
    const { chatId } = (await ask(maya, game, dig)).body;
    const heard = await listen(maya, `chat:${chatId}`);
    await heard.state<Chat>(`chat:${chatId}`, (chat) => expect(chat.questions[1]!.state).toBe("answered"));
    for (const state of heard.states(`chat:${chatId}`) as Chat[]) seen.push(state.questions[1]?.state ?? "");
    expect(seen).toContain("waking");
  });

  test("is tried once more only: 'No answer came' keeps the Question and the Rules found", async () => {
    const { maya, game, ollama } = await askingTable({ model: { write: () => ruling, crash: () => true } });
    const question = await askAndHear(maya, game, tie);
    expect(question).toMatchObject({ state: "failed", answer: null, partial: null, text: tie });
    expect(question.found.length).toBeGreaterThan(0);
    expect(ollama.chats).toHaveLength(2);
  });

  test("is not tried again when it is only the answer that was no good", async () => {
    const { maya, game, ollama } = await askingTable({ model: { write: () => "not an answer" } });
    expect((await askAndHear(maya, game, tie)).state).toBe("failed");
    expect(ollama.chats).toHaveLength(1);
  });

  test("when the model stops partway, the answer stopped with what was written, and the model is started for the next", async () => {
    // The model goes when half of its answer is sent.
    const gone: (() => void)[] = [];
    const { maya, game, ollama } = await askingTable({ model: { write: () => ruling, done: false, halfway: () => gone[0]!() } });
    gone.push(() => ollama.resident.clear());
    const question = await askAndHear(maya, game, tie);
    expect(question).toMatchObject({ state: "stopped", answer: null, partial: { text: expect.stringMatching(/^A tie/) } });
    // Started again for the next, though this one is not tried again.
    await vi.waitFor(() => expect(ollama.loaded.get("gemma4:12b")).toEqual({ keepAlive: -1, numCtx: 8192 }));
    expect(ollama.chats).toHaveLength(1);
  });

  test("Ollama gone too: a relaunch is asked for first", async () => {
    const asked: string[] = [];
    const { maya, game, ollama } = await askingTable({
      model: { write: () => ruling, crash: (_, n) => n === 1 },
      relaunch: async () => void asked.push("relaunch"),
    });
    expect((await askAndHear(maya, game, tie)).state).toBe("answered");
    expect(asked).toEqual(["relaunch"]);
    expect(ollama.chats).toHaveLength(2);
  });

  test("that cannot be started again gives 'No answer came', and the next Question tries starting it once more", async () => {
    const { maya, game, ollama } = await askingTable({ model: { write: () => ruling, crash: (_, n) => n === 1 } });
    ollama.canLoad(false);
    expect((await askAndHear(maya, game, tie)).state).toBe("failed");
    expect(ollama.chats).toHaveLength(1);

    ollama.canLoad(true);
    expect((await askAndHear(maya, game, dig)).state).toBe("answered");
  });
});

describe("a Question the app was closed on", () => {
  test("is not left waiting, whether it was waking, writing or queued", async () => {
    const before = gate();
    const dataDir = await freshDataDir();
    const first = await askingTable({ dataDir, model: { write: async () => (await before.passed, ruling) } });
    const { chatId } = (await ask(first.maya, first.game, tie)).body;
    await ask(first.maya, first.game, dig);
    const heard = await listen(first.maya, `chat:${chatId}`);
    await heard.state<Chat>(`chat:${chatId}`, (chat) => expect(chat.questions.map((q) => q.state)).toEqual(["waking", "queued"]));
    heard.stop();
    await first.server.close();
    before.open();

    const again = await app({ dataDir });
    const maya = phone(again.url);
    await maya("POST", "/api/sign-ins", { memberId: 1, pin: "4711" });
    expect((await chatOf(maya, chatId)).questions.map((q) => q.state)).toEqual(["failed", "failed"]);
  });
});

describe("reading a Rulebook while Questions are asked", () => {
  test("is held where it is while a Question is answered, and goes on after", async () => {
    const hold = join(await freshDataDir(), "go");
    const first = gate();
    const { maya, game } = await askingTable({ model: { write: async () => (await first.passed, ruling) } });
    const other = (await maya("POST", "/api/games", { name: "Wingspan", minPlayers: 1, maxPlayers: 5 })).body.game.id as number;
    await attach(maya, other, rulebook(law, { hold }));
    const documents = await listen(maya, `documents:${other}`);
    await documents.state(`documents:${other}`, ([document]) => expect(document.state).toBe("reading"));

    const { chatId } = (await ask(maya, game, tie)).body;
    const heard = await listen(maya, `chat:${chatId}`);
    await heard.state<Chat>(`chat:${chatId}`, (chat) => expect(chat.questions[0]!.found.length).toBeGreaterThan(0));
    // The reader is let go of, but it has been held still.
    writeFileSync(hold, "");
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(documents.states(`documents:${other}`).at(-1)).toMatchObject([{ state: "reading" }]);

    first.open();
    await documents.state(`documents:${other}`, ([document]) => expect(document.state).toBe("ready"));
  });

  test("does not start while a Question waits", async () => {
    const hold = join(await freshDataDir(), "go");
    writeFileSync(hold, "");
    const first = gate();
    const { maya, game } = await askingTable({ model: { write: async () => (await first.passed, ruling) } });
    await ask(maya, game, tie);
    const other = (await maya("POST", "/api/games", { name: "Wingspan", minPlayers: 1, maxPlayers: 5 })).body.game.id as number;
    await attach(maya, other, rulebook(law, { hold }));
    const documents = await listen(maya, `documents:${other}`);
    await documents.state(`documents:${other}`, ([document]) => expect(document.state).toBe("waiting"));
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(documents.states(`documents:${other}`).at(-1)).toMatchObject([{ state: "waiting" }]);
    first.open();
    await documents.state(`documents:${other}`, ([document]) => expect(document.state).toBe("ready"));
  });
});
