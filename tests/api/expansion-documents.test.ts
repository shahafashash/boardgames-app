// A document marked as an Expansion's is searched only while that Expansion is in play.
import { describe, expect, test } from "vitest";
import { askAndHear, askingTable } from "./chat.ts";
import { listen } from "./live.ts";
import { documents, heading, item, read, rulebook, type Phone } from "./rulebook.ts";

const otters = [heading("4. The Otters"), item("4.1 Otter dams. An otter dam stops a dig in its burrow.")];

const send = (who: Phone, query: string, lines = otters) =>
  who("POST", `/api/rulebooks?${query}`, rulebook(lines), { "content-type": "application/pdf" });

const addExpansion = async (who: Phone, gameId: number, name = "Riverfolk") => (await who("POST", "/api/expansions", { gameId, name })).body.expansion.id as number;

/** The Law, and a Riverfolk document marked as that Expansion's. */
async function riverTable() {
  const made = await askingTable();
  const river = await addExpansion(made.maya, made.game);
  await send(made.maya, `game=${made.game}&name=River.pdf&expansion=${river}`);
  await read(made.maya, made.game);
  return { ...made, river };
}

const books = (question: { found: { book: { name: string } }[] }) => [...new Set(question.found.map((rule) => rule.book.name))].sort();
const dams = "Do otter dams stop a dig?";

describe("a document of an Expansion", () => {
  test("is searched only while the Expansion is in play", async () => {
    const { maya, game, river, ollama } = await riverTable();
    expect((await documents(maya, game)).map((d: { expansionId: number | null }) => d.expansionId)).toEqual([null, river]);

    expect(books(await askAndHear(maya, game, dams, { expansions: [] }))).toEqual(["Law of Root"]);
    expect(ollama.chats.at(-1)!.messages.at(-1)!.content).not.toContain("otter dam stops");

    expect(books(await askAndHear(maya, game, dams, { expansions: [river], fresh: true }))).toEqual(["Law of Root", "River"]);
  });

  test("follows the table: put on it or taken off, the next Question is searched accordingly", async () => {
    const { maya, game, river } = await riverTable();
    const chat = { fresh: true };

    await maya("POST", "/api/now-playing", { gameId: game, expansions: [river] });
    expect(books(await askAndHear(maya, game, dams, chat))).toEqual(["Law of Root", "River"]);

    await maya("POST", "/api/now-playing/expansions", { gameId: game, expansions: [] });
    expect(books(await askAndHear(maya, game, dams, chat))).toEqual(["Law of Root"]);
  });

  test("can be marked later, and given back to the Game", async () => {
    const { maya, game } = await askingTable();
    const river = await addExpansion(maya, game);
    await send(maya, `game=${game}&name=River.pdf`);
    const [, document] = await read(maya, game);
    const found = async () => books(await askAndHear(maya, game, dams, { expansions: [], fresh: true }));
    expect(await found()).toEqual(["Law of Root", "River"]);

    expect((await maya("POST", "/api/rulebooks/expansion", { id: document.id, expansionId: river })).status).toBe(200);
    expect(await found()).toEqual(["Law of Root"]);

    expect((await maya("POST", "/api/rulebooks/expansion", { id: document.id, expansionId: null })).status).toBe(200);
    expect(await found()).toEqual(["Law of Root", "River"]);
  });

  test("is only ever marked as an Expansion of its own Game", async () => {
    const { maya, game, river } = await riverTable();
    const other = (await maya("POST", "/api/games", { name: "Wingspan", minPlayers: 1, maxPlayers: 5 })).body.game.id;
    const birds = await addExpansion(maya, other, "Oceania");
    const [law] = await documents(maya, game);
    const mark = (body: object) => maya("POST", "/api/rulebooks/expansion", body);

    for (const expansionId of [birds, 99])
      expect(await mark({ id: law.id, expansionId })).toMatchObject({ status: 404, body: { problem: "expansion-gone" } });
    expect(await mark({ id: 99, expansionId: river })).toMatchObject({ status: 404, body: { problem: "document-gone" } });
    for (const expansionId of [undefined, "1", 1.5]) expect((await mark({ id: law.id, expansionId })).status).toBe(400);
    expect(await send(maya, `game=${game}&name=Sea.pdf&expansion=${birds}`)).toMatchObject({ status: 404, body: { problem: "expansion-gone" } });
    expect((await documents(maya, game)).map((d: { expansionId: number | null }) => d.expansionId)).toEqual([null, river]);
  });

  test("stays the Expansion's when replaced, unless said otherwise", async () => {
    const { maya, game, river } = await riverTable();
    const whose = async () => (await read(maya, game)).at(-1);

    await send(maya, `game=${game}&name=River2.pdf&replaces=${(await whose()).id}`);
    expect(await whose()).toMatchObject({ name: "River2", expansionId: river });

    await send(maya, `game=${game}&name=River3.pdf&replaces=${(await whose()).id}&expansion=0`);
    expect(await whose()).toMatchObject({ name: "River3", expansionId: null });
  });

  test("is the Game's own again, still there, once its Expansion is removed", async () => {
    const { maya, game, river } = await riverTable();

    expect((await maya("POST", "/api/expansions/remove", { id: river })).status).toBe(200);

    expect(await documents(maya, game)).toMatchObject([{ expansionId: null }, { name: "River", expansionId: null, state: "ready" }]);
    expect(books(await askAndHear(maya, game, dams, { expansions: [] }))).toEqual(["Law of Root", "River"]);
  });

  test("corrects nothing while its Expansion is not in play", async () => {
    const { maya, game, ollama } = await askingTable();
    const river = await addExpansion(maya, game);
    await send(maya, `game=${game}&name=Errata.pdf&kind=errata&expansion=${river}`, [item("2.1 Acorns. An acorn pays for two shovels.")]);
    await read(maya, game);
    const acorns = (expansions: number[]) => askAndHear(maya, game, "What does an acorn pay for?", { expansions, fresh: true });

    const without = await acorns([]);
    expect(books(without)).toEqual(["Law of Root"]);
    expect(without.found.flatMap((rule) => rule.correctedBy)).toEqual([]);
    expect(ollama.chats.at(-1)!.messages.at(-1)!.content).not.toContain("two shovels");

    expect((await acorns([river])).found.flatMap((rule) => rule.correctedBy)).toMatchObject([{ book: "Errata" }]);
  });

  test("alone, leaves nothing to ask while its Expansion is not in play", async () => {
    const { maya, game } = await askingTable({ lines: [] });
    const river = await addExpansion(maya, game);
    await send(maya, `game=${game}&name=River.pdf&expansion=${river}`);
    await read(maya, game);

    expect(await maya("POST", "/api/questions", { gameId: game, text: dams })).toMatchObject({ status: 409, body: { problem: "no-rulebook" } });
    expect((await askAndHear(maya, game, dams, { expansions: [river] })).state).toBe("answered");
  });

  test("alone, is no Rulebook on the table until its Expansion is in play", async () => {
    const { maya, game } = await askingTable({ lines: [] });
    const river = await addExpansion(maya, game);
    await send(maya, `game=${game}&name=River.pdf&expansion=${river}`);
    await read(maya, game);
    const theirs = await listen(maya, "now-playing");

    await maya("POST", "/api/now-playing", { gameId: game, expansions: [] });
    await theirs.state("now-playing", (state) => expect(state).toMatchObject({ hasRulebook: false }));

    await maya("POST", "/api/now-playing/expansions", { gameId: game, expansions: [river] });
    await theirs.state("now-playing", (state) => expect(state).toMatchObject({ hasRulebook: true }));
  });
});
