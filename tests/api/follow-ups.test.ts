// Follow-ups: a Question that carries on from an answer, new Chats, and every Chat in one list.
import { describe, expect, test } from "vitest";
import type { ChatSummary } from "../../src/shared/chats.ts";
import { answered, ask, askAndHear, askingTable } from "./chat.ts";
import { listen } from "./live.ts";
import { clock } from "./phone.ts";

const tie = "Who rules a burrow when moles are tied?";
const said = {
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

/** One Rule found for each Question, so that two of them share Rules or don't. */
const narrow = { best: 1, linked: 0, general: 0 };
const prompt = (ollama: { chats: { messages: { content: string }[] }[] }) => ollama.chats.at(-1)!.messages.at(-1)!.content;

describe("following up", () => {
  test("a Question that follows an answer is given it, with the Question before, and is searched for along with it", async () => {
    const { maya, game, ollama } = await askingTable({ model: { write: () => said }, limits: narrow });
    const first = await askAndHear(maya, game, tie);
    const follow = await askAndHear(maya, game, "and a tie then, anyway?", { follows: first.id });
    expect(follow.follows).toBe(first.id);
    expect(prompt(ollama)).toContain(`Earlier Question: ${tie}\nEarlier answer: No one. A tie leaves it without a ruler.\n\nFollow-up Question: and a tie then, anyway?`);
    // Found by both Questions' words.
    expect(follow.found.map((rule) => rule.title)).toEqual(["Rulers"]);
  });

  test("without the link it is a Question of its own, though it is asked in the same Chat", async () => {
    const { maya, game, ollama } = await askingTable({ model: { write: () => said }, limits: narrow });
    const first = await askAndHear(maya, game, tie);
    const own = await askAndHear(maya, game, "and a tie then, anyway?");
    expect(own.follows).toBeNull();
    expect(prompt(ollama)).toContain("Question: and a tie then, anyway?");
    expect(prompt(ollama)).not.toContain("Earlier");
    expect(first.follows).toBeNull();
  });

  test("the model is given the last three exchanges of the thread, and no more", async () => {
    const { maya, game, ollama } = await askingTable({ model: { write: () => said }, limits: narrow });
    let before = await askAndHear(maya, game, tie);
    for (const text of ["tie anyway", "tie really", "tie surely", "tie truly"]) before = await askAndHear(maya, game, text, { follows: before.id });
    const asked = prompt(ollama);
    expect(asked).not.toContain(`Earlier Question: ${tie}`);
    expect(asked.match(/Earlier Question: .*/g)).toEqual(["Earlier Question: tie anyway", "Earlier Question: tie really", "Earlier Question: tie surely"]);
  });

  test("a follow-up about other Rules than the answer's goes without the history", async () => {
    const { maya, game, ollama } = await askingTable({ model: { write: () => said }, limits: narrow });
    const first = await askAndHear(maya, game, tie);
    const other = await askAndHear(maya, game, "How often may I dig?", { follows: first.id });
    expect(other.found.map((rule) => rule.title)).toEqual(["Digging"]);
    expect(prompt(ollama)).toContain("Question: How often may I dig?");
    expect(prompt(ollama)).not.toContain("Earlier");
    // The link is kept, for the page to show.
    expect(other.follows).toBe(first.id);
  });

  test("only an answer in the same Chat can be followed", async () => {
    const { maya, game } = await askingTable({ model: { write: () => said } });
    const first = await askAndHear(maya, game, tie);
    const elsewhere = await askAndHear(maya, game, tie, { fresh: true });
    const gone = await askAndHear(maya, game, tie, { follows: 9999 });
    expect(gone.follows).toBeNull();
    const chat = (await ask(maya, game, tie, { fresh: true })).body.chatId;
    await answered(maya, chat);
    const across = await ask(maya, game, tie, { chatId: chat, follows: first.id });
    expect((await answered(maya, across.body.chatId)).follows).toBeNull();
    expect(elsewhere.follows).toBeNull();
  });

  test("an answer that never came can't be followed", async () => {
    const { maya, game } = await askingTable({ model: { write: () => "not an answer" } });
    const failed = await askAndHear(maya, game, tie);
    expect(failed.state).toBe("failed");
    expect((await askAndHear(maya, game, tie, { follows: failed.id })).follows).toBeNull();
  });

  test("it is a number or nothing, and `fresh` a yes or no", async () => {
    const { maya, game } = await askingTable({ model: { write: () => said } });
    expect((await ask(maya, game, tie, { follows: "1" })).status).toBe(400);
    expect((await ask(maya, game, tie, { fresh: "yes" })).status).toBe(400);
    expect((await ask(maya, game, tie, { fresh: false })).status).toBe(201);
  });

  test("the reply to a question back is a follow-up too, with no search of its own", async () => {
    const { maya, game, ollama } = await askingTable({ model: { write: () => ({ ...said, ask_back: "In a battle?", answer: "It depends." }) }, limits: narrow });
    const back = await askAndHear(maya, game, tie);
    expect(back.answer!.kind).toBe("ask-back");
    const searched = ollama.embedded.length;
    await askAndHear(maya, game, "yes", { follows: back.id });
    expect(prompt(ollama)).toContain(`Earlier Question: ${tie}\nYour question back: In a battle?\n\nThe Member's reply: yes`);
    // One search, for both: the reply alone has nothing to find.
    expect(ollama.embedded.length - searched).toBeLessThanOrEqual(1);
  });
});

describe("another Chat", () => {
  test("`fresh` starts a Chat though tonight's is there, and it is saved with its first Question", async () => {
    const { maya, game } = await askingTable({ model: { write: () => said } });
    const heard = await listen(maya, `chats:${game}`);
    expect(await heard.state<ChatSummary[]>(`chats:${game}`)).toEqual([]);
    const first = (await ask(maya, game, tie)).body;
    await answered(maya, first.chatId);
    const second = await ask(maya, game, tie, { fresh: true });
    await answered(maya, second.body.chatId);
    expect(second.body.chatId).not.toBe(first.chatId);
    const chats = await heard.state<ChatSummary[]>(`chats:${game}`, (list) => expect(list).toHaveLength(2));
    expect(chats.map((chat) => chat.questions)).toEqual([1, 1]);
    // Asked without it, the next goes to the latest.
    expect((await ask(maya, game, tie)).body.chatId).toBe(second.body.chatId);
  });

  test("a Question asked in an older Chat joins it and brings it to the front", async () => {
    const time = clock(new Date(2026, 11, 15, 21, 0).toISOString());
    const { maya, game } = await askingTable({ now: time.now, model: { write: () => said } });
    const old = (await ask(maya, game, tie)).body.chatId;
    await answered(maya, old);
    time.advance({ hours: 24 });
    await maya("POST", "/api/sign-ins", { memberId: 1, pin: "4711" });
    const newer = (await ask(maya, game, tie)).body.chatId;
    await answered(maya, newer);
    expect(newer).not.toBe(old);
    time.advance({ minutes: 1 });
    const again = await ask(maya, game, "What pays for a dig?", { chatId: old });
    expect(again.body.chatId).toBe(old);
    await answered(maya, old);
    const heard = await listen(maya, `chats:${game}`);
    const chats = await heard.state<ChatSummary[]>(`chats:${game}`, (list) => expect(list[0]!.id).toBe(old));
    expect(chats.map((chat) => [chat.id, chat.questions])).toEqual([[old, 2], [newer, 1]]);
    // Both are from tonight now, as the newer one was asked on this night.
    expect(chats[0]!.tonight).toBe(true);
  });
});

describe("every Chat", () => {
  test("lists each Game's Chats, the latest first, with the words to search them by", async () => {
    const time = clock(new Date(2026, 11, 15, 21, 0).toISOString());
    const { maya, game } = await askingTable({ now: time.now, model: { write: () => said } });
    const first = await askAndHear(maya, game, tie);
    time.advance({ minutes: 5 });
    await askAndHear(maya, game, "What pays for a dig?", { follows: first.id });
    const heard = await listen(maya, "all-chats");
    const all = await heard.state<ChatSummary[]>("all-chats");
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ gameId: game, questions: 2, tonight: true, last: { text: "What pays for a dig?", headline: "No one", kind: "verdict", sketch: "none" } });
    expect(all[0]!.about).toEqual([tie, "No one", "What pays for a dig?", "No one"]);
  });
});
