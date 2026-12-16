// Several documents on one Game: their kinds, the links between their Rules, pages that couldn't be
// read, and adding, replacing and removing them later.
import { readdir } from "node:fs/promises";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import { freshDataDir } from "./phone.ts";
import { doclingJson, documents, heading, item, para, pdf, read, readingTable, rulebook, table, type Phone } from "./rulebook.ts";

type Options = { kind?: string; name?: string; replaces?: number };

async function send(who: Phone, game: number, file: string, { kind, name = "Law.pdf", replaces }: Options = {}) {
  const query = new URLSearchParams({ game: String(game), name });
  if (kind) query.set("kind", kind);
  if (replaces !== undefined) query.set("replaces", String(replaces));
  return who("POST", `/api/rulebooks?${query}`, file, { "content-type": "application/pdf" });
}

const books = async (who: Phone, game: number) => (await who("GET", `/api/rules?game=${game}`)).body.books;
const rule = async (who: Phone, id: number) => (await who("GET", `/api/rules/rule?id=${id}`)).body;
const changes = async (who: Phone, game: number) => (await who("GET", `/api/rulebooks/changes?game=${game}`)).body.changes;

type Node = { number: string | null; title: string; rule: number | null; children: Node[] };
const flat = (nodes: Node[]): Node[] => nodes.flatMap((node) => [node, ...flat(node.children)]);

/** The id of the Rule a document calls this, by number or title. */
async function ruleId(who: Phone, game: number, called: string, book = "Law") {
  const found = (await books(who, game)).find((one: { name: string }) => one.name === book);
  return flat(found.outline).find((node) => node.rule !== null && (node.number === called || node.title === called))!.rule!;
}

/** A small Law with a general part and a faction, all clauses numbered. */
const lawBook = ({ limit = "once" } = {}) => [
  heading("1. Key Actions"),
  heading("1.1 Making Things"),
  item(`1.1.1 Craft. A player may craft ${limit} each turn.`),
  item("I Cost. Pay the cost first."),
  item("II Order. Then take the card."),
  item("1.1.2 Move. A warrior moves along a path, as in 1.1.1.II, and see page 2."),
  heading("2. Marquise"),
  heading("2.1 Faction Rules and Abilities"),
  item("2.1.1 Keep. Only the Marquise may build there, ignoring 1.1.1 entirely."),
  item("2.1.2 Craft. The Marquise crafts with workshops."),
];

async function withLaw(options: Parameters<typeof readingTable>[0] = {}) {
  const at = await readingTable(options);
  await send(at.maya, at.game, rulebook(lawBook()));
  await read(at.maya, at.game);
  return at;
}

const errata = (says = "A player may craft twice each turn.") => rulebook([heading("Corrections"), item(`1.1.1 Craft. ${says}`)]);

describe("kinds of document", () => {
  test("each document is marked, and the Rulebook comes before the others", async () => {
    const { maya, game } = await readingTable();
    await send(maya, game, rulebook(lawBook()), { kind: "learn-to-play", name: "Learn.pdf" });
    await send(maya, game, errata(), { kind: "errata", name: "Errata.pdf" });
    await send(maya, game, rulebook(lawBook()));

    expect((await read(maya, game)).map((d: { kind: string }) => d.kind)).toEqual(["learn-to-play", "errata", "rulebook"]);
    expect((await books(maya, game)).map((b: { name: string }) => b.name)).toEqual(["Law", "Learn", "Errata"]);
  });

  test("a kind nobody knows is refused", async () => {
    const { maya, game } = await readingTable();
    expect((await send(maya, game, errata(), { kind: "novel" })).status).toBe(400);
    expect(await documents(maya, game)).toEqual([]);
  });

  test("errata is cut a note at a time, with no outline to check", async () => {
    const { maya, game } = await readingTable();
    await send(maya, game, rulebook([heading("Cards"), para("p. 3, Ambush: It may be played twice."), para("It never draws."), item("Sappers: They cancel an ambush.")]), {
      kind: "errata",
      name: "Errata.pdf",
    });
    expect(await read(maya, game)).toMatchObject([{ state: "ready", rules: 2 }]);
    const id = await ruleId(maya, game, "p. 3, Ambush", "Errata");
    expect((await rule(maya, id)).rule).toMatchObject({ text: "It may be played twice.\nIt never draws.", path: [{ title: "Cards" }] });
  });

  test("a document marked wrongly can be marked again, keeping its Rules", async () => {
    const { maya, game } = await withLaw();
    const craft = await ruleId(maya, game, "1.1.1");
    await send(maya, game, errata(), { name: "Errata.pdf" });
    const [, second] = await read(maya, game);
    expect((await rule(maya, craft)).links.correctedBy).toEqual([]);

    expect((await maya("POST", "/api/rulebooks/kind", { id: second.id, kind: "errata" })).status).toBe(200);
    expect((await documents(maya, game))[1]).toMatchObject({ kind: "errata", state: "ready" });
    expect((await rule(maya, craft)).links.correctedBy).toHaveLength(1);
    expect((await maya("POST", "/api/rulebooks/kind", { id: second.id, kind: "novel" })).status).toBe(400);
    expect((await maya("POST", "/api/rulebooks/kind", { id: 99, kind: "errata" })).status).toBe(404);
  });
});

describe("links between Rules", () => {
  test("errata is linked to the Rule it corrects, shown on both", async () => {
    const { maya, game } = await withLaw();
    await send(maya, game, errata(), { kind: "errata", name: "Errata.pdf" });
    await read(maya, game);
    const craft = await ruleId(maya, game, "1.1.1");
    const note = await ruleId(maya, game, "1.1.1 Craft", "Errata");

    expect((await rule(maya, craft)).links.correctedBy).toEqual([{ id: note, number: null, title: "1.1.1 Craft", book: "Errata", text: "A player may craft twice each turn." }]);
    expect((await rule(maya, note)).links.corrects).toEqual([{ id: craft, number: "1.1.1", title: "Craft", book: "Law" }]);
  });

  test("errata that names a Rule by its heading alone finds it", async () => {
    const { maya, game } = await readingTable();
    const shop = [heading("Merchant"), para("Buy one card for three gold when you stand here.")];
    await send(maya, game, rulebook([...shop]));
    await read(maya, game);
    const checked = (await documents(maya, game))[0];
    if (checked.state === "check") await maya("POST", "/api/rulebooks/outline", { id: checked.id });
    await send(maya, game, rulebook([heading("Merchant"), para("The price is now two gold.")]), { kind: "errata", name: "Errata.pdf" });
    await read(maya, game);

    const merchant = await ruleId(maya, game, "Merchant");
    expect((await rule(maya, merchant)).links.correctedBy).toMatchObject([{ text: "The price is now two gold." }]);
  });

  test("a faction's Rules are linked to the general Rules they change", async () => {
    const { maya, game } = await withLaw();
    const [craft, keep, own] = [await ruleId(maya, game, "1.1.1"), await ruleId(maya, game, "2.1.1"), await ruleId(maya, game, "2.1.2")];

    expect((await rule(maya, keep)).links.changes).toEqual([{ id: craft, number: "1.1.1", title: "Craft", book: "Law" }]);
    // The same name is enough.
    expect((await rule(maya, own)).links.changes).toMatchObject([{ id: craft }]);
    expect((await rule(maya, craft)).links.changedBy.map((r: { id: number }) => r.id)).toEqual([keep, own]);
    expect((await rule(maya, await ruleId(maya, game, "1.1.2"))).links.changes).toEqual([]);
  });

  test("printed references are links, and one to a sub-clause says which", async () => {
    const { maya, game } = await withLaw();
    const [craft, move] = [await ruleId(maya, game, "1.1.1"), await ruleId(maya, game, "1.1.2")];

    expect((await rule(maya, move)).links.refs).toEqual([
      { text: "1.1.1.II", rule: craft, sub: 1 },
      { text: "page 2", rule: craft, sub: null },
    ]);
    expect((await rule(maya, craft)).links.refs).toEqual([]);
  });

  test("a reference to a section, or to a heading by name, finds its first Rule", async () => {
    const { maya, game } = await readingTable();
    await send(maya, game, rulebook([...lawBook(), heading("3. Endings"), heading("3.1 Winning"), item("3.1.1 Win. First to thirty, as in section 2, or see 9.9 and 7.7.7.")]));
    await read(maya, game);
    const [win, keep] = [await ruleId(maya, game, "3.1.1"), await ruleId(maya, game, "2.1.1")];
    expect((await rule(maya, win)).links.refs).toEqual([{ text: "section 2", rule: keep, sub: null }]);

    await send(maya, game, rulebook([heading("Elites"), para("An elite fights harder than the others do."), heading("Map"), para("Elite rooms are marked; see Elites before entering.")]), { name: "Spire.pdf" });
    const spire = (await read(maya, game))[1];
    await maya("POST", "/api/rulebooks/outline", { id: spire.id });
    const [elites, map] = [await ruleId(maya, game, "Elites", "Spire"), await ruleId(maya, game, "Map", "Spire")];
    expect((await rule(maya, map)).links.refs).toEqual([{ text: "see Elites", rule: elites, sub: null }]);
  });
});

describe("pages that couldn't be read", () => {
  test("they are named, and blank ones aren't", async () => {
    const { maya, game } = await readingTable();
    await send(maya, game, pdf({ pages: 5, document: doclingJson(lawBook()), unread: [3, 4] } as never));
    expect(await read(maya, game)).toMatchObject([{ state: "ready", unread: [3, 4] }]);
  });

  test("a Rulebook read whole names none", async () => {
    const { maya, game } = await withLaw();
    expect((await documents(maya, game))[0].unread).toEqual([]);
  });
});

describe("changing a Game's documents later", () => {
  test("a replacement keeps the old one readable until it is read, then says which Rules changed or went", async () => {
    const dataDir = await freshDataDir();
    const go = join(await freshDataDir(), "go");
    const { maya, game } = await withLaw({ dataDir });
    const [old] = await documents(maya, game);
    const [craft, move, keep] = [await ruleId(maya, game, "1.1.1"), await ruleId(maya, game, "1.1.2"), await ruleId(maya, game, "2.1.2")];

    const newer = lawBook({ limit: "twice" }).filter((line) => !line.text.startsWith("2.1.2"));
    const sent = await send(maya, game, rulebook(newer, { hold: go }), { name: "Law v2.pdf", replaces: old.id });
    expect(sent.body.document).toMatchObject({ replaces: old.id, kind: "rulebook" });
    expect((await books(maya, game)).map((b: { name: string }) => b.name)).toEqual(["Law"]);
    expect(await changes(maya, game)).toEqual([]);

    writeFileSync(go, "");
    expect(await read(maya, game)).toMatchObject([{ name: "Law v2", state: "ready", replaces: null }]);
    // A Rule that is still there keeps its id, so what cites it still finds it.
    expect(await ruleId(maya, game, "1.1.2", "Law v2")).toBe(move);
    expect(await ruleId(maya, game, "1.1.1", "Law v2")).toBe(craft);
    expect((await maya("GET", `/api/rules/rule?id=${keep}`)).status).toBe(404);
    expect(await changes(maya, game)).toMatchObject([
      { rule: craft, number: "1.1.1", title: "Craft", change: "changed", document: "Law" },
      { rule: keep, number: "2.1.2", title: "Craft", change: "gone" },
    ]);
    // Nothing of the old copy stays on the laptop.
    expect((await readdir(join(dataDir, "documents"))).every((name) => !name.startsWith(`${old.id}.`))).toBe(true);
  });

  test("a replacement that can't be read leaves the old one as it was", async () => {
    const { maya, game } = await withLaw();
    const [old] = await documents(maya, game);
    await send(maya, game, pdf({ error: "locked" }), { name: "Locked.pdf", replaces: old.id });
    expect(await read(maya, game)).toMatchObject([{ name: "Law", state: "ready" }, { name: "Locked", state: "failed", problem: "locked" }]);
    expect(await changes(maya, game)).toEqual([]);
  });

  test("replacing a document that failed takes its place at once", async () => {
    const { maya, game } = await readingTable();
    const bad = (await send(maya, game, pdf({ error: "damaged" }), { name: "Bad.pdf" })).body.document;
    await read(maya, game);
    await send(maya, game, rulebook(lawBook()), { replaces: bad.id });
    expect(await read(maya, game)).toMatchObject([{ name: "Law" }]);
  });

  test("replacing a document that isn't there is refused", async () => {
    const { maya, game } = await readingTable();
    expect(await send(maya, game, errata(), { replaces: 42 })).toMatchObject({ status: 404, body: { problem: "document-gone" } });
    expect(await documents(maya, game)).toEqual([]);
  });

  test("removing a document takes its Rules and records them gone; removing errata changes what it corrected", async () => {
    const { maya, game } = await withLaw();
    await send(maya, game, errata(), { kind: "errata", name: "Errata.pdf" });
    const [first, second] = await read(maya, game);
    const [craft, note] = [await ruleId(maya, game, "1.1.1"), await ruleId(maya, game, "1.1.1 Craft", "Errata")];
    // Errata arriving changes what the Rule it corrects says.
    expect(await changes(maya, game)).toMatchObject([{ rule: craft, change: "changed" }]);

    expect((await maya("POST", "/api/rulebooks/remove", { id: second.id })).status).toBe(200);
    expect((await changes(maya, game)).slice(1)).toMatchObject([
      { rule: craft, change: "changed" },
      { rule: note, change: "gone", document: "Errata" },
    ]);
    expect((await maya("POST", "/api/rulebooks/remove", { id: first.id })).status).toBe(200);
    expect(await documents(maya, game)).toEqual([]);
    expect((await maya("POST", "/api/rulebooks/remove", { id: first.id })).status).toBe(404);
  });

  test("removing the document being read stops it and goes on to the next", async () => {
    const go = join(await freshDataDir(), "go");
    const { maya, game } = await readingTable();
    await send(maya, game, rulebook(lawBook(), { hold: go }), { name: "Slow.pdf" });
    await send(maya, game, rulebook(lawBook()));
    await vi.waitFor(async () => expect((await documents(maya, game))[0].state).toBe("reading"));

    await maya("POST", "/api/rulebooks/remove", { id: (await documents(maya, game))[0].id });
    expect(await read(maya, game)).toMatchObject([{ name: "Law", state: "ready" }]);
  });
});

test("a table in errata stays with its note", async () => {
  const { maya, game } = await readingTable();
  await send(maya, game, rulebook([item("Prices: These replace the ones printed."), table([["Card", "3"]]), heading("Empty")]), { kind: "errata", name: "Errata.pdf" });
  await read(maya, game);
  expect((await rule(maya, await ruleId(maya, game, "Prices", "Errata"))).rule.text).toBe("These replace the ones printed.\nCard | 3");
});
