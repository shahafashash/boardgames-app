// "Start from the Rulebook": a PDF is read while its Game is still being typed in.
import { writeFileSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import { app, freshDataDir, phone } from "./phone.ts";
import { attach, documents, numbered, pdf, read, readingTable, rulebook, type Phone } from "./rulebook.ts";

const send = (who: Phone, file: string, name = "Twisted Cryptids.pdf") =>
  who("POST", `/api/rulebooks/draft?name=${encodeURIComponent(name)}`, file, { "content-type": "application/pdf" });
const claim = (who: Phone, draft: string, gameId: number) => who("POST", "/api/rulebooks/claim", { draft, gameId });
const gate = async () => join(await freshDataDir(), "go");

async function started(options = {}) {
  const dataDir = await freshDataDir();
  const table = await readingTable({ dataDir, ...options });
  const files = () => readdir(join(dataDir, "documents")).then((names) => names.sort());
  return { ...table, files };
}

describe("starting from the Rulebook", () => {
  test("it is read before the Game is added, and the Game gets it read", async () => {
    const { maya, game, files } = await started();

    const sent = await send(maya, rulebook(numbered));
    expect(sent.status).toBe(201);
    expect(await documents(maya, game)).toEqual([]);
    // Another Game's reading behind it shows that the draft's has ended.
    const other = (await maya("POST", "/api/games", { name: "Wingspan", minPlayers: 1, maxPlayers: 5 })).body.game.id;
    await attach(maya, other, rulebook(numbered), "after.pdf");
    await read(maya, other);
    await maya("POST", "/api/games/remove", { id: other });

    const claimed = await claim(maya, sent.body.draft, game);
    expect(claimed.status).toBe(201);
    expect(claimed.body.document).toMatchObject({ gameId: game, name: "Twisted Cryptids", fileName: "Twisted Cryptids.pdf", state: "ready", rules: 1, pages: 3 });
    expect(await files()).toEqual(["json", "pages", "pdf"].map((kind) => `${claimed.body.document.id}.${kind}`));
    expect((await maya("GET", `/api/rules/page?document=${claimed.body.document.id}&page=1`)).status).toBe(200);
  });

  test("a Game added while it is being read shows the reading", async () => {
    const go = await gate();
    const { maya, game, files } = await started();
    const sent = await send(maya, rulebook(numbered, { pages: 7, hold: go }));
    await vi.waitFor(async () => expect(await files()).toHaveLength(1), 10_000);

    const claimed = await claim(maya, sent.body.draft, game);
    expect(claimed.body.document).toMatchObject({ state: "reading", stage: "pages" });
    await vi.waitFor(async () => expect((await documents(maya, game))[0].pages).toBe(7), 10_000);
    writeFileSync(go, "");
    expect(await read(maya, game)).toMatchObject([{ state: "ready", rules: 1 }]);
    expect(await files()).toEqual(["json", "pages", "pdf"].map((kind) => `${claimed.body.document.id}.${kind}`));
    expect((await maya("GET", `/api/rules/page?document=${claimed.body.document.id}&page=1`)).status).toBe(200);
  });

  test("one still waiting for its turn waits as the Game's document", async () => {
    const go = await gate();
    const { maya, game } = await started();
    await attach(maya, game, rulebook(numbered, { hold: go }), "first.pdf");
    const sent = await send(maya, rulebook(numbered));

    expect((await claim(maya, sent.body.draft, game)).body.document.state).toBe("waiting");
    writeFileSync(go, "");
    expect(await read(maya, game)).toMatchObject([{ state: "ready" }, { state: "ready", name: "Twisted Cryptids" }]);
  });

  test("a PDF that can't be read says so once the Game has it", async () => {
    const { maya, game, files } = await started();
    const sent = await send(maya, pdf({ error: "locked" }));
    // Another reading behind it shows that the draft's has ended.
    await attach(maya, game, rulebook(numbered), "after.pdf");
    await read(maya, game);
    expect((await claim(maya, sent.body.draft, game)).body.document).toMatchObject({ state: "failed", problem: "locked" });
    expect((await files()).filter((name) => name.startsWith("draft-"))).toEqual([]);
  });

  test("a draft given up is stopped and gone, and the next reading goes ahead", async () => {
    const go = await gate();
    const { maya, game, files } = await started();
    const sent = await send(maya, rulebook(numbered, { hold: go }));
    // The page images show the converter has read the PDF and is at work.
    await vi.waitFor(async () => expect(await files()).toContain(`draft-${sent.body.draft}.pages`), 10_000);

    expect((await maya("POST", "/api/rulebooks/discard", { draft: sent.body.draft })).status).toBe(200);
    await attach(maya, game, rulebook(numbered), "next.pdf");
    expect(await read(maya, game)).toMatchObject([{ state: "ready", name: "next" }]);
    expect(await claim(maya, sent.body.draft, game)).toMatchObject({ status: 404, body: { problem: "draft-gone" } });
    expect((await files()).filter((name) => name.startsWith("draft-"))).toEqual([]);
  });

  test("giving up one still waiting leaves the reading that is going on", async () => {
    const go = await gate();
    const { maya, game } = await started();
    await attach(maya, game, rulebook(numbered, { hold: go }), "first.pdf");
    const sent = await send(maya, rulebook(numbered));
    await maya("POST", "/api/rulebooks/discard", { draft: sent.body.draft });
    writeFileSync(go, "");
    expect(await read(maya, game)).toMatchObject([{ state: "ready", name: "first" }]);
  });

  test("what a run left of a draft is cleared at the next start", async () => {
    const dataDir = await freshDataDir();
    const first = await readingTable({ dataDir });
    const go = await gate();
    await send(first.maya, rulebook(numbered, { hold: go }));
    await first.server.close();

    await app({ dataDir });
    expect(await readdir(join(dataDir, "documents"))).toEqual([]);
  });

  test("it is given to one Game only", async () => {
    const { maya, game } = await started();
    const go = await gate();
    const sent = await send(maya, rulebook(numbered, { hold: go }));
    await claim(maya, sent.body.draft, game);
    expect(await claim(maya, sent.body.draft, game)).toMatchObject({ status: 404, body: { problem: "draft-gone" } });
    // Giving up after the Game has it takes nothing away.
    await maya("POST", "/api/rulebooks/discard", { draft: sent.body.draft });
    writeFileSync(go, "");
    expect(await read(maya, game)).toMatchObject([{ state: "ready" }]);
  });

  test("it needs a Game that is there, a PDF and a sign-in", async () => {
    const { server, maya, game } = await started();
    const sent = await send(maya, rulebook(numbered));
    expect(await claim(maya, sent.body.draft, 99)).toMatchObject({ status: 404, body: { problem: "game-gone" } });
    expect(await send(maya, "a photo")).toMatchObject({ status: 415, body: { problem: "not-a-pdf" } });
    const stranger = phone(server.url);
    expect((await send(stranger, rulebook(numbered))).status).toBe(401);
    expect((await claim(stranger, sent.body.draft, game)).status).toBe(401);
    expect((await stranger("POST", "/api/rulebooks/discard", { draft: sent.body.draft })).status).toBe(401);
    expect((await claim(maya, sent.body.draft, game)).status).toBe(201);
  });
});
