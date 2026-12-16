import { readdir } from "node:fs/promises";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import { app, clock, freshDataDir, phone } from "./phone.ts";
import { attach, documents, fakeDocling, heading, item, para, pdf, read, readingTable, rulebook, table, numbered, type Phone } from "./rulebook.ts";

const books = async (who: Phone, game: number) => (await who("GET", `/api/rules?game=${game}`)).body.books;
const gate = async () => join(await freshDataDir(), "go");

describe("attaching a Rulebook", () => {
  test("a numbered Rulebook is read and its Rules open at once", async () => {
    const { maya, game } = await readingTable();

    const sent = await attach(maya, game, rulebook(numbered));
    expect(sent.status).toBe(201);
    expect(sent.body.document).toMatchObject({ gameId: game, name: "Law of Root", fileName: "Law of Root.pdf", kind: "rulebook" });

    expect(await read(maya, game)).toMatchObject([{ state: "ready", stage: null, secondsLeft: null, pages: 3, rules: 1, problem: null }]);
    expect((await books(maya, game))[0]).toMatchObject({ name: "Law of Root", pages: 3, rules: 1 });
  });

  test("reading shows its stage and the time left to every phone", async () => {
    const time = clock();
    const go = await gate();
    const { server, maya, game } = await readingTable({ now: time.now });
    const dan = phone(server.url);
    await dan("POST", "/api/members", { name: "Dan", pin: "1234" });

    await attach(maya, game, rulebook(numbered, { pages: 30, hold: go }));
    await vi.waitFor(async () => expect((await documents(dan, game))[0]).toMatchObject({ state: "reading", stage: "pages", pages: 30, secondsLeft: 130, progress: 0 }));
    time.advance({ seconds: 70 });
    expect((await documents(dan, game))[0]).toMatchObject({ secondsLeft: 60, progress: expect.closeTo(70 / 130) });
    // Overrun: still a moment to go, never none.
    time.advance({ minutes: 10 });
    expect((await documents(dan, game))[0].secondsLeft).toBe(5);

    writeFileSync(go, "");
    await read(dan, game);
  });

  test("how long this laptop took last time sets the next estimate", async () => {
    const time = clock();
    const [first, second] = [await gate(), await gate()];
    const { maya, game } = await readingTable({ now: time.now });

    await attach(maya, game, rulebook(numbered, { pages: 10, hold: first }));
    await vi.waitFor(async () => expect((await documents(maya, game))[0].pages).toBe(10));
    time.advance({ seconds: 110 });
    writeFileSync(first, "");
    await read(maya, game);

    await attach(maya, game, rulebook(numbered, { pages: 20, hold: second }), "Errata.pdf");
    await vi.waitFor(async () => expect((await documents(maya, game))[1]).toMatchObject({ pages: 20, secondsLeft: 210 }));
    writeFileSync(second, "");
    await read(maya, game);
  });

  test("documents are read one at a time, in the order they came", async () => {
    const go = await gate();
    const { maya, game } = await readingTable();
    await attach(maya, game, rulebook(numbered, { hold: go }), "first.pdf");
    await attach(maya, game, rulebook(numbered), "second.pdf");

    await vi.waitFor(async () => expect((await documents(maya, game)).map((d: { state: string }) => d.state)).toEqual(["reading", "waiting"]));
    writeFileSync(go, "");
    expect(await read(maya, game)).toMatchObject([{ state: "ready" }, { state: "ready" }]);
  });

  test("a reading the app was stopped in is done when it starts again", async () => {
    const go = await gate();
    const dataDir = await freshDataDir();
    const first = await readingTable({ dataDir });
    await attach(first.maya, first.game, rulebook(numbered, { hold: go }));
    await vi.waitFor(async () => expect((await documents(first.maya, first.game))[0].pages).toBe(3), 10_000);
    await first.server.close();

    writeFileSync(go, "");
    const again = await app({ dataDir, docling: fakeDocling });
    const maya = phone(again.url);
    const [{ id }] = (await maya("GET", "/api/members")).body.members;
    await maya("POST", "/api/sign-ins", { memberId: id, pin: "4711" });
    expect(await read(maya, first.game)).toMatchObject([{ state: "ready", rules: 1 }]);
  });

  test.each([
    ["locked", "locked"],
    ["damaged", "damaged"],
  ])("a %s PDF says so, and the next one is still read", async (error, problem) => {
    const { maya, game } = await readingTable();
    await attach(maya, game, pdf({ error }), "bad.pdf");
    await attach(maya, game, rulebook(numbered), "good.pdf");

    expect(await read(maya, game)).toMatchObject([{ state: "failed", problem, rules: 0 }, { state: "ready" }]);
    expect((await books(maya, game)).map((b: { name: string }) => b.name)).toEqual(["good"]);
  });

  test("a laptop never set up to read says so", async () => {
    const { maya, game } = await readingTable({ docling: ["/nowhere/python"] });
    await attach(maya, game, rulebook(numbered));
    expect(await read(maya, game)).toMatchObject([{ state: "failed", problem: "no-reader" }]);
  });

  test("a reading that breaks down leaves the end of its complaints in the laptop's log", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    // Chatter from a library on stdout, then far more complaint than is worth keeping.
    const breaking = `process.stdout.write('loading models\\nnull\\n{"pages":7}\\n'); process.stderr.write("x".repeat(3000) + "the end"); process.exitCode = 1;`;
    const { maya, game } = await readingTable({ docling: [process.execPath, "-e", breaking] });
    await attach(maya, game, rulebook(numbered));

    expect(await read(maya, game)).toMatchObject([{ state: "failed", problem: "damaged", pages: 7 }]);
    expect(log.mock.calls).toEqual([["x".repeat(1993) + "the end"]]);
    log.mockRestore();
  });

  test("a reading that breaks down without a word logs nothing", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { maya, game } = await readingTable({ docling: [process.execPath, "-e", "process.exitCode = 1;"] });
    await attach(maya, game, rulebook(numbered));

    expect(await read(maya, game)).toMatchObject([{ state: "failed", problem: "damaged" }]);
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });

  test("a Rulebook with no words has no Rules", async () => {
    const { maya, game } = await readingTable();
    await attach(maya, game, rulebook([]));
    expect(await read(maya, game)).toMatchObject([{ state: "failed", problem: "no-rules" }]);
  });

  test("sending a failed document again takes its place", async () => {
    const { maya, game } = await readingTable();
    await attach(maya, game, pdf({ error: "damaged" }));
    await read(maya, game);
    await attach(maya, game, rulebook(numbered));
    expect(await read(maya, game)).toMatchObject([{ state: "ready" }]);
  });

  test("only a PDF is taken", async () => {
    const { maya, game } = await readingTable();
    expect(await attach(maya, game, "a photo")).toMatchObject({ status: 415, body: { problem: "not-a-pdf" } });
    expect((await maya("POST", `/api/rulebooks?game=${game}&name=a.pdf`, rulebook(numbered))).status).toBe(415);
    expect((await maya("POST", `/api/rulebooks?game=${game}`, rulebook(numbered), { "content-type": "application/pdf" })).status).toBe(400);
    expect(await documents(maya, game)).toEqual([]);
  });

  test("a PDF over the limit is refused", async () => {
    const { maya, game } = await readingTable({ pdfMaxBytes: 100 });
    expect(await attach(maya, game, pdf({ document: "x".repeat(200) }))).toMatchObject({ status: 413, body: { problem: "too-big" } });
    expect(await documents(maya, game)).toEqual([]);
  });

  test("a PDF for a Game that isn't there is refused", async () => {
    const { maya } = await readingTable();
    expect(await attach(maya, 99, rulebook(numbered))).toMatchObject({ status: 404, body: { problem: "game-gone" } });
  });

  test("it needs a sign-in", async () => {
    const { server, game } = await readingTable();
    const stranger = phone(server.url);
    expect((await attach(stranger, game, rulebook(numbered))).status).toBe(401);
    expect((await stranger("GET", `/api/rules?game=${game}`)).status).toBe(401);
  });

  test("a file name's folders and underscores don't name the document", async () => {
    const { maya, game } = await readingTable();
    const sent = await attach(maya, game, rulebook(numbered), "C:\\books/The_Law.PDF");
    expect(sent.body.document).toMatchObject({ name: "The Law", fileName: "The_Law.PDF" });
    await read(maya, game);
  });
});

describe("removing a Game", () => {
  test("takes its Rulebook, its Rules and their files with it", async () => {
    const dataDir = await freshDataDir();
    const { maya, game } = await readingTable({ dataDir });
    await attach(maya, game, rulebook(numbered));
    await read(maya, game);
    const rule = (await books(maya, game))[0].outline[0].children[0].rule;

    expect((await maya("POST", "/api/games/remove", { id: game })).status).toBe(200);

    expect(await documents(maya, game)).toEqual([]);
    expect((await maya("GET", `/api/rules/rule?id=${rule}`)).status).toBe(404);
    // Where the data is kept is the Host's business: nothing of a removed Game stays on the laptop.
    expect(await readdir(join(dataDir, "documents"))).toEqual([]);
  });

  test("stops its reading and goes on to the next", async () => {
    const go = await gate();
    const { maya, game } = await readingTable();
    const other = (await maya("POST", "/api/games", { name: "Wingspan", minPlayers: 1, maxPlayers: 5 })).body.game.id;
    await attach(maya, game, rulebook(numbered, { hold: go }));
    await attach(maya, other, rulebook(numbered));
    await vi.waitFor(async () => expect((await documents(maya, game))[0].state).toBe("reading"));

    await maya("POST", "/api/games/remove", { id: game });

    expect(await read(maya, other)).toMatchObject([{ state: "ready" }]);
  });
});
