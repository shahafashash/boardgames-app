// What the group has already settled: suggested while typing, flagged when wrong, marked when the
// Rulebook changes under it, and never served unasked.
import { describe, expect, test } from "vitest";
import type { AskedBefore, Chat, ChatSummary } from "../../src/shared/chats.ts";
import { ask, askAndHear, askingTable, law, type ModelOptions } from "./chat.ts";
import { listen } from "./live.ts";
import { clock, phone } from "./phone.ts";
import { attach, documents, read, rulebook } from "./rulebook.ts";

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
const narrow = { best: 1, linked: 0, general: 0 };
const tie = "Who rules a burrow when moles are tied?";

type Table = Awaited<ReturnType<typeof askingTable>>;
const table = async (options: { model?: ModelOptions } & Parameters<typeof askingTable>[0] = {}) =>
  askingTable({ limits: narrow, ...options, model: { write: () => said, ...options.model } });

async function asked(made: Pick<Table, "maya" | "game">, q: string, more: Record<string, string | number> = {}): Promise<AskedBefore[]> {
  const query = new URLSearchParams({ game: String(made.game), q, ...Object.fromEntries(Object.entries(more).map(([k, v]) => [k, String(v)])) });
  const { status, body } = await made.maya("GET", `/api/questions/asked-before?${query}`);
  expect(status).toBe(200);
  return body.asked;
}

const questions = async (made: Table, q: string, more: Record<string, string | number> = {}) => (await asked(made, q, more)).map((one) => one.question);

const chat = async (made: Table, id: number) => {
  const heard = await listen(made.maya, `chat:${id}`);
  const state = await heard.state<Chat>(`chat:${id}`, () => {});
  heard.stop();
  return state;
};

describe("asked before", () => {
  test("the same Question typed again is offered the earlier answer, with who asked and when, and the model is not asked", async () => {
    const time = clock();
    const made = await table({ now: time.now });
    const first = await askAndHear(made.maya, made.game, tie);
    const chats = made.ollama.chats.length;
    expect(await asked(made, "who rules a burrow, when moles are TIED")).toEqual([
      {
        chatId: expect.any(Number),
        questionId: first.id,
        by: "Maya",
        askedAt: time.now().toISOString(),
        question: tie,
        kind: "verdict",
        headline: "No one",
        sketch: "none",
        text: said.answer,
        cite: expect.objectContaining({ number: "2.3", page: expect.any(Number) }),
        same: true,
        followed: false,
      },
    ]);
    expect(made.ollama.chats).toHaveLength(chats);
    // Nothing is served unasked: asking it again is answered afresh.
    await askAndHear(made.maya, made.game, tie);
    expect(made.ollama.chats).toHaveLength(chats + 1);
  });

  test("alike is enough to be offered, very alike is called the same, and less than alike is not offered", async () => {
    const made = await table();
    const words = "kappa lambda sigma theta omega delta gamma";
    await askAndHear(made.maya, made.game, `${words} tie`);
    const same = async (q: string) => (await asked(made, q)).map((one) => one.same);
    // The same words in another order.
    expect(await same(`tie ${words}`)).toEqual([true]);
    // Seven of eight words shared.
    expect(await same(`${words} vortex`)).toEqual([false]);
    // Five of eight.
    expect(await same("kappa lambda sigma theta omega vortex quartz nimbus")).toEqual([]);
  });

  test("at most three are offered, the closest first and then the latest, each Question once", async () => {
    const time = clock();
    const made = await table({ now: time.now });
    const words = "kappa lambda sigma theta omega delta gamma";
    for (const last of ["vortex", "quartz", "tie", "nimbus", "tie"]) {
      await askAndHear(made.maya, made.game, `${words} ${last}`);
      time.advance({ minutes: 1 });
    }
    const offered = await asked(made, `${words} tie`);
    expect(offered.map((one) => one.question)).toEqual([`${words} tie`, `${words} nimbus`, `${words} quartz`]);
    // The later of the two that are the same.
    expect(offered[0]!.askedAt).toBe(new Date(time.now().getTime() - 60_000).toISOString());
  });

  test("closer comes before later, and of two asked at one moment the later comes first", async () => {
    const made = await table({ now: clock().now });
    const words = "kappa lambda sigma theta omega delta gamma";
    const exact = await askAndHear(made.maya, made.game, `${words} tie`);
    const one = await askAndHear(made.maya, made.game, `${words} vortex`);
    const two = await askAndHear(made.maya, made.game, `${words} quartz`);
    expect((await asked(made, `${words} tie`)).map((found) => found.questionId)).toEqual([exact.id, two.id, one.id]);
  });

  test("follow-ups with the same words are each offered when what they followed differs, though it is not offered itself", async () => {
    const made = await table();
    const words = "kappa lambda sigma theta omega delta gamma";
    const parents = [await askAndHear(made.maya, made.game, `${words} tie`), await askAndHear(made.maya, made.game, `${words} moles tie`)];
    const follows = [];
    for (const parent of parents) follows.push(await askAndHear(made.maya, made.game, "and tied moles then, anyway?", { follows: parent.id }));
    const now = await askAndHear(made.maya, made.game, `${words} burrow tie`);
    const offered = () => asked(made, "and tied moles then, anyway?", { follows: now.id });
    expect((await offered()).map((found) => found.questionId).sort()).toEqual(follows.map((one) => one.id).sort());
    for (const parent of parents) await made.maya("POST", "/api/questions/flag", { questionId: parent.id, flagged: true });
    expect(await offered()).toHaveLength(2);
  });

  test("eight letters are enough to look, and spare spaces don't count", async () => {
    const made = await table();
    await askAndHear(made.maya, made.game, "mole tie");
    expect(await questions(made, "  mole   tie  ")).toEqual(["mole tie"]);
    expect(await questions(made, "  mole tie")).toEqual(["mole tie"]);
    await askAndHear(made.maya, made.game, "mole ti");
    expect(await questions(made, "  mole    ti  ")).toEqual([]);
  });

  test("a few letters, another Game and a Game that isn't there are offered nothing", async () => {
    const made = await table();
    await askAndHear(made.maya, made.game, "moles tie");
    expect(await questions(made, "moles tie")).toEqual(["moles tie"]);
    await askAndHear(made.maya, made.game, "a tied");
    expect(await questions(made, "a tied")).toEqual([]);
    const other = await made.maya("POST", "/api/games", { name: "Wingspan", minPlayers: 1, maxPlayers: 5 });
    expect(await asked({ maya: made.maya, game: other.body.game.id }, "moles tie")).toEqual([]);
    expect(await asked({ maya: made.maya, game: 999 }, "moles tie")).toEqual([]);
    expect((await made.maya("GET", `/api/questions/asked-before?game=${made.game}`)).body).toEqual({ asked: [] });
  });

  test("a suggestion never comes from a flagged answer or from other Expansions in play", async () => {
    const made = await table();
    const river = (await made.maya("POST", "/api/expansions", { gameId: made.game, name: "Riverfolk" })).body.expansion.id as number;
    const deep = (await made.maya("POST", "/api/expansions", { gameId: made.game, name: "Underworld" })).body.expansion.id as number;
    const base = await askAndHear(made.maya, made.game, tie);
    await askAndHear(made.maya, made.game, `${tie} please`, { expansions: [river, deep] });

    expect(await questions(made, tie)).toEqual([tie]);
    expect(await questions(made, tie, { expansions: "" })).toEqual([tie]);
    // In any order.
    expect(await questions(made, tie, { expansions: `${deep},${river}` })).toEqual([`${tie} please`]);
    expect(await questions(made, tie, { expansions: river })).toEqual([]);
    // Left unsaid, they are those in play on the table.
    await made.maya("POST", "/api/now-playing", { gameId: made.game, expansions: [river, deep] });
    expect(await questions(made, tie)).toEqual([`${tie} please`]);

    await made.maya("POST", "/api/questions/flag", { questionId: base.id, flagged: true });
    expect(await questions(made, tie, { expansions: "" })).toEqual([]);
    await made.maya("POST", "/api/questions/flag", { questionId: base.id, flagged: false });
    expect(await questions(made, tie, { expansions: "" })).toEqual([tie]);
  });

  test("a question back and a Question that got no answer are not offered", async () => {
    let write = (): object | string => ({ ...said, coverage: "full", verdict: "", ask_back: "Is it your own burrow?" });
    const made = await table({ model: { write: () => write() } });
    await askAndHear(made.maya, made.game, tie);
    write = () => "not an answer";
    await askAndHear(made.maya, made.game, `${tie} really`);
    expect(await questions(made, tie)).toEqual([]);
  });

  test("a follow-up is matched only together with the Question it followed", async () => {
    const made = await table();
    const first = await askAndHear(made.maya, made.game, tie);
    const follow = await askAndHear(made.maya, made.game, "and tied moles then, anyway?", { follows: first.id });
    expect(follow).toMatchObject({ followed: true });
    // Typed on its own it is not offered; after the same Question it is.
    expect(await questions(made, "and tied moles then, anyway?")).toEqual([]);
    expect(await questions(made, "and tied moles then, anyway?", { follows: first.id })).toEqual(["and tied moles then, anyway?"]);
    // After another Question it is not.
    const other = await askAndHear(made.maya, made.game, "How often may I dig?");
    expect(await questions(made, "and tied moles then, anyway?", { follows: other.id })).toEqual([]);
    // A Question of its own is still offered while another is being followed.
    expect(await questions(made, "How often may I dig?", { follows: first.id })).toEqual(["How often may I dig?"]);
  });

  test("a Question asked after an answer about other Rules was not following it, and is offered on its own", async () => {
    const made = await table();
    const first = await askAndHear(made.maya, made.game, tie);
    const other = await askAndHear(made.maya, made.game, "How often may I dig?", { follows: first.id });
    expect(other).toMatchObject({ follows: first.id, followed: false });
    expect(await questions(made, "How often may I dig?")).toEqual(["How often may I dig?"]);
  });

  test("without the embedding model only the same words are matched", async () => {
    const models = ["gemma4:12b", "qwen3-embedding:0.6b"];
    const made = await table({ model: { models } });
    await askAndHear(made.maya, made.game, tie);
    // The earlier Question is embedded already; what is typed next can't be.
    await asked(made, "something about tied moles");
    models.pop();
    expect(await questions(made, "who rules  a burrow, when moles are tied")).toEqual([tie]);
    expect(await questions(made, "who rules a burrow when moles aretied")).toEqual([]);
    expect(await questions(made, "tied moles: who rules a burrow when are?")).toEqual([]);
  });

  test("the earlier Questions are embedded once", async () => {
    const made = await table();
    await askAndHear(made.maya, made.game, tie);
    await asked(made, "something about tied moles");
    await asked(made, "something else about moles");
    const sent = made.ollama.embedded.flat().filter((text) => text.includes("asks the same thing") && text.endsWith(tie));
    expect(sent).toHaveLength(1);
  });
});

describe("flagging an answer as wrong", () => {
  test("any Member flags and unflags it, and every phone sees who did", async () => {
    const made = await table();
    const first = await askAndHear(made.maya, made.game, tie);
    expect(first).toMatchObject({ flagged: null, followed: false });
    const dan = phone(made.server.url);
    await dan("POST", "/api/members", { name: "Dan", pin: "1234" });
    const { chatId } = (await ask(made.maya, made.game, "How often may I dig?")).body;
    const heard = await listen(made.maya, `chat:${chatId}`);
    expect((await dan("POST", "/api/questions/flag", { questionId: first.id, flagged: true })).status).toBe(200);
    await heard.state<Chat>(`chat:${chatId}`, (one) => expect(one.questions[0]).toMatchObject({ flagged: { by: "Dan" }, answer: { verdict: "No one" } }));
    await made.maya("POST", "/api/questions/flag", { questionId: first.id, flagged: false });
    await heard.state<Chat>(`chat:${chatId}`, (one) => expect(one.questions[0]!.flagged).toBeNull());
    heard.stop();
  });

  test("the list of Chats says when the latest answer is flagged", async () => {
    const made = await table();
    const first = await askAndHear(made.maya, made.game, tie);
    const last = async () => {
      const heard = await listen(made.maya, "all-chats");
      const [one] = await heard.state<ChatSummary[]>("all-chats", () => {});
      heard.stop();
      return one!.last;
    };
    expect(await last()).toMatchObject({ flagged: false, outdated: false });
    await made.maya("POST", "/api/questions/flag", { questionId: first.id, flagged: true });
    expect(await last()).toMatchObject({ flagged: true });
  });

  test("there has to be an answer to flag, and a signed-in Member to flag it", async () => {
    const made = await table({ model: { write: () => "not an answer" } });
    const failed = await askAndHear(made.maya, made.game, tie);
    expect(await made.maya("POST", "/api/questions/flag", { questionId: failed.id, flagged: true })).toMatchObject({ status: 404, body: { problem: "chat-gone" } });
    expect((await made.maya("POST", "/api/questions/flag", { questionId: "1", flagged: true })).status).toBe(400);
    expect((await made.maya("POST", "/api/questions/flag", { questionId: failed.id })).status).toBe(400);
    expect((await phone(made.server.url)("POST", "/api/questions/flag", { questionId: failed.id, flagged: true })).status).toBe(401);
    // A Chat whose latest Question has no answer is listed all the same.
    const heard = await listen(made.maya, "all-chats");
    await heard.state<ChatSummary[]>("all-chats", ([one]) => expect(one!.last).toMatchObject({ flagged: false, outdated: false }));
    heard.stop();
  });
});

describe("when the Rulebook changes", () => {
  const changed = law.map((line) => (line.text.startsWith("2.3") ? { ...line, text: "2.3 Rulers. Whoever has the most moles in a burrow rules it; on a tie the oldest does." } : line));

  async function replace(made: Table, lines: typeof law) {
    const [old] = await documents(made.maya, made.game);
    await attach(made.maya, made.game, rulebook(lines), "Other.pdf");
    const all = await read(made.maya, made.game);
    await made.maya("POST", "/api/rulebooks/remove", { id: old.id });
    return all;
  }

  test("an answer citing a changed Rule may be out of date: it stays, and is no longer offered", async () => {
    const time = clock();
    const made = await table({ now: time.now });
    const first = await askAndHear(made.maya, made.game, tie);
    const dig = await askAndHear(made.maya, made.game, "How often may I dig?");
    expect(first.outdated).toBe(false);
    const { chatId } = (await ask(made.maya, made.game, "What does an acorn pay for?")).body;
    time.advance({ minutes: 5 });

    const [old] = await documents(made.maya, made.game);
    const query = `game=${made.game}&name=Law.pdf&replaces=${old.id}`;
    await made.maya("POST", `/api/rulebooks?${query}`, rulebook(changed), { "content-type": "application/pdf" });
    await read(made.maya, made.game);

    const after = await chat(made, chatId);
    expect(after.questions.find((one) => one.id === first.id)).toMatchObject({ outdated: true, answer: { verdict: "No one" } });
    expect(after.questions.find((one) => one.id === dig.id)).toMatchObject({ outdated: false });
    expect(await questions(made, tie)).toEqual([]);
    const listed = await listen(made.maya, "all-chats");
    await listed.state<ChatSummary[]>("all-chats", ([one]) => expect(one!.last.outdated).toBe(false));
    listed.stop();
    expect(await questions(made, "How often may I dig?")).toEqual(["How often may I dig?"]);
    // Asked again after the change, the answer is current.
    time.advance({ minutes: 5 });
    expect(await askAndHear(made.maya, made.game, tie)).toMatchObject({ outdated: false });
  });

  test("one changed Rule among those cited is enough, and the list of Chats says so", async () => {
    const time = clock();
    const made = await table({ now: time.now, limits: { best: 3, linked: 0, general: 0 }, model: { write: () => ({ ...said, cited: [1, 2] }) } });
    const first = await askAndHear(made.maya, made.game, tie);
    expect(first.answer!.cites).toHaveLength(2);
    time.advance({ minutes: 5 });
    const [old] = await documents(made.maya, made.game);
    await made.maya("POST", `/api/rulebooks?game=${made.game}&name=Law.pdf&replaces=${old.id}`, rulebook(changed), { "content-type": "application/pdf" });
    await read(made.maya, made.game);
    expect((await chat(made, 1)).questions[0]).toMatchObject({ outdated: true });
    const listed = await listen(made.maya, "all-chats");
    await listed.state<ChatSummary[]>("all-chats", ([one]) => expect(one!.last.outdated).toBe(true));
    listed.stop();
  });

  test("an answer citing a removed Rule may be out of date too", async () => {
    const time = clock();
    const made = await table({ now: time.now });
    const first = await askAndHear(made.maya, made.game, tie);
    time.advance({ minutes: 5 });
    await replace(made, law.filter((line) => !line.text.startsWith("2.3")));
    const after = await chat(made, (await ask(made.maya, made.game, "How often may I dig?")).body.chatId);
    expect(after.questions.find((one) => one.id === first.id)).toMatchObject({ outdated: true });
    const heard = await listen(made.maya, `chats:${made.game}`);
    await heard.state<ChatSummary[]>(`chats:${made.game}`, ([one]) => expect(one!.last.outdated).toBe(false));
    heard.stop();
  });
});

describe("the flagged answers, for the test set", () => {
  test("the Host's laptop downloads them as the test set is laid out, with no Rulebook text", async () => {
    const quote = "Whoever has the most moles in a burrow rules it";
    const made = await table({ model: { write: () => ({ ...said, quote, answer: "Nobody|no one\nrules it." }) } });
    const flagged = async () => (await made.maya("GET", "/api/questions/flagged")) as { status: number; text: string; type: string };
    expect((await flagged()).text).toBe("# Flagged answers\n\nNo answer is flagged.\n");

    const first = await askAndHear(made.maya, made.game, tie);
    const follow = await askAndHear(made.maya, made.game, "and tied moles then, anyway?", { follows: first.id });
    await askAndHear(made.maya, made.game, "How often may I dig?");
    await made.maya("POST", "/api/questions/flag", { questionId: follow.id, flagged: true });
    const got = await flagged();
    expect(got).toMatchObject({ status: 200, type: "text/markdown; charset=utf-8" });
    expect(got.text).toBe(
      [
        "# Flagged answers",
        "",
        "Fill in Expected answer and Cite, then copy the rows into the Question test set.",
        "",
        "## Root",
        "",
        "| ID | Style | Thread | Question | Expected answer | Cite | Valid | Host Note |",
        "|---|---|---|---|---|---|---|---|",
        `| F01 | table |  | ${tie} |  |  |  | Not flagged: a flagged Question followed it. Answered "No one: Nobody\\|no one rules it." citing 2.3. |`,
        `| F02 | table | ↳ F01 | and tied moles then, anyway? |  |  |  | Flagged by Maya. Answered "No one: Nobody\\|no one rules it." citing 2.3. |`,
        "",
      ].join("\n"),
    );
    expect(got.text).not.toContain(quote);
  });

  test("only the laptop may have them", async () => {
    const made = await table({ laptopAddresses: () => ["10.0.0.1"] });
    expect(await made.maya("GET", "/api/questions/flagged")).toMatchObject({ status: 403, body: { problem: "not-the-laptop" } });
  });
});
