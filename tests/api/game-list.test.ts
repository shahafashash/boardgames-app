import { execFile } from "node:child_process";
import { readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { buildGameList } from "../../src/server/library/list/build.ts";
import { COLUMNS, lanterns, madeUpCsv, setUpList, type MadeUp } from "./made-up-list.ts";
import { app, freshDataDir, phone } from "./phone.ts";

async function withList(games: MadeUp[]) {
  const dataDir = await freshDataDir();
  await setUpList(dataDir, games);
  const { url } = await app({ dataDir });
  const maya = phone(url);
  await maya("POST", "/api/members", { name: "Maya", pin: "4711" });
  const search = async (q: string) => (await maya("GET", `/api/game-list?q=${encodeURIComponent(q)}`)).body;
  return { url, dataDir, maya, search };
}

describe("searching the game list", () => {
  it("shows a Game's name, year, players, time, best with, Modes and Expansion names", async () => {
    const { search } = await withList([lanterns]);

    expect(await search("lant")).toEqual({
      total: 1,
      games: [
        {
          id: 101,
          name: "Lantern Vale",
          year: 2019,
          minPlayers: 1,
          maxPlayers: 4,
          bestWith: 2,
          time: { min: 30, max: 90 },
          modes: ["coop", "solo"],
          expansions: ["Lantern Vale: The Long Night", "Lantern Vale: Ferryman's Toll"],
          inLibrary: null,
        },
      ],
    });
  });
});

describe("weight, which the group doesn't use", () => {
  const stored = (dataDir: string) => {
    const db = new DatabaseSync(join(dataDir, "game-list.db"));
    const columns = db.prepare("PRAGMA table_info(games)").all().map((column) => column.name);
    return { db, columns };
  };

  it("is not stored in the list", async () => {
    const { dataDir } = await withList([lanterns]);

    const { db, columns } = stored(dataDir);
    db.close();
    expect(columns).toContain("max_minutes");
    expect(columns).not.toContain("weight");
  });

  it("is not told from a list that was set up with it", async () => {
    const { dataDir, search } = await withList([lanterns]);
    const { db } = stored(dataDir);
    db.exec("ALTER TABLE games ADD COLUMN weight REAL; UPDATE games SET weight = 2.94");
    db.close();

    const [found] = (await search("lant")).games;

    expect(found.name).toBe("Lantern Vale");
    expect(found).not.toHaveProperty("weight");
  });
});

const names = (answer: { games: { name: string }[] }) => answer.games.map((game) => game.name);
const only = async (game: Partial<MadeUp>) => (await (await withList([{ id: 1, name: "Quill", ...game }])).search("quill")).games[0];

describe("what the list says about a Game", () => {
  it("leaves out what nobody has filled in", async () => {
    expect(await only({})).toEqual({
      id: 1,
      name: "Quill",
      year: null,
      minPlayers: null,
      maxPlayers: null,
      bestWith: null,
      time: null,
      modes: [],
      expansions: [],
      inLibrary: null,
    });
  });

  it.each([
    ["the count with the most Best votes, not the first", { "2": 5, "3": 9, "4": 2 }, 3],
    ["the fewest players when two counts tie", { "4": 7, "2": 7, "5": 7 }, 2],
    ["nothing when no count has a Best vote", { "2": 0, "3": 0 }, null],
    ["never “more than 4”, which isn't a count", { "2": 1, "4+": 50 }, 2],
  ])("Best with is %s", async (_, best, expected) => {
    expect((await only({ best })).bestWith).toBe(expected);
  });

  it.each([
    ["one time when only one is known", [0, 45], { min: 45, max: 45 }],
    ["one time when only the shortest is known", [20, 0], { min: 20, max: 20 }],
    ["the two in order when they are swapped", [90, 60], { min: 60, max: 90 }],
  ])("has %s", async (_, time, expected) => {
    expect((await only({ time: time as [number, number] })).time).toEqual(expected);
  });

  it("drops a most that is fewer than the fewest", async () => {
    expect(await only({ players: [4, 2] })).toMatchObject({ minPlayers: 4, maxPlayers: null });
  });

  it("keeps Expansion names with apostrophes, quotes, commas and odd characters", async () => {
    const expansions = ["Quill: The Scribe's Box", `Quill: "Ink" & Paper, Vol. 2`, "Quill [Promo] {x}"];

    expect((await only({ expansions })).expansions).toEqual(expansions);
  });

  it("reads Python's escapes", async () => {
    const dataDir = await freshDataDir();
    const csv = madeUpCsv([{ id: 1, name: "Quill", expansions: ["PLACE"] }]).replace("'PLACE'", String.raw`'A\xa0B \u2013 \U0001f3b2 it\'s\\n', None, 'C\nD'`);
    await writeFile(join(dataDir, "dump.csv"), csv);
    await buildGameList(join(dataDir, "dump.csv"), dataDir);
    const { url } = await app({ dataDir });
    const maya = phone(url);
    await maya("POST", "/api/members", { name: "Maya", pin: "4711" });

    const [game] = (await maya("GET", "/api/game-list?q=quill")).body.games;

    expect(game.expansions).toEqual(["A\u00a0B \u2013 \u{1f3b2} it's\\n", "C\nD"]);
  });
});

describe("finding a Game in the list", () => {
  const games: MadeUp[] = [
    { id: 1, name: "The Old Mill", ratings: 50 },
    { id: 2, name: "Mill", ratings: 1 },
    { id: 3, name: "Millstone", ratings: 10 },
    { id: 4, name: "Watermill Wars", ratings: 900 },
    { id: 5, name: "Château Ember: Rust & Ruin", ratings: 3 },
    { id: 6, name: "King's Gambit", ratings: 3 },
  ];

  it("puts the same name first, then names starting with it, then the best known", async () => {
    const { search } = await withList(games);

    expect(names(await search("mill"))).toEqual(["Mill", "Millstone", "Watermill Wars", "The Old Mill"]);
  });

  it("minds neither case, accents nor punctuation, and takes the words in any order", async () => {
    const { search } = await withList(games);

    expect(names(await search("RUIN chateau"))).toEqual(["Château Ember: Rust & Ruin"]);
    expect(names(await search(" kings  gambit "))).toEqual(["King's Gambit"]);
    expect(names(await search("mill wars"))).toEqual(["Watermill Wars"]);
    expect(names(await search("mill ember"))).toEqual([]);
  });

  it("waits for two letters, and says how many Games the list has", async () => {
    const { search, maya } = await withList(games);

    expect(await search("m")).toEqual({ total: 6, games: [] });
    expect(await search("%_")).toEqual({ total: 6, games: [] });
    expect((await maya("GET", "/api/game-list")).body).toEqual({ total: 6, games: [] });
    expect(names(await search("mi"))).toHaveLength(4);
  });

  it("shows at most 20", async () => {
    const { search } = await withList(Array.from({ length: 25 }, (_, i) => ({ id: i + 1, name: `Tower ${i + 1}` })));

    expect((await search("tower")).games).toHaveLength(20);
  });

  it("is only for Members signed in", async () => {
    const { url } = await withList(games);

    expect((await phone(url)("GET", "/api/game-list?q=mill")).status).toBe(401);
  });
});

describe("Games already in the Library", () => {
  const twins: MadeUp[] = [lanterns, { id: 102, name: "Lantern Vale", year: 1990 }, { id: 103, name: "Lantern Keep" }];
  const details = { name: "Lantern Vale", minPlayers: 1, maxPlayers: 4 };
  const marks = (answer: { games: { id: number; inLibrary: number | null }[] }) => Object.fromEntries(answer.games.map((g) => [g.id, g.inLibrary]));

  it("marks the Game added from the list, and not another of the same name", async () => {
    const { maya, search } = await withList(twins);
    const { game } = (await maya("POST", "/api/games", { ...details, listId: 101 })).body;

    expect(marks(await search("lantern"))).toEqual({ 101: game.id, 102: null, 103: null });
  });

  it("still marks it after a Member renames it, and won't add it twice", async () => {
    const { maya, search } = await withList(twins);
    const { game } = (await maya("POST", "/api/games", { ...details, listId: 101 })).body;
    const renamed = (await maya("POST", "/api/games/edit", { ...details, name: "Lanterns", id: game.id, version: 1 })).body.game;

    expect(marks(await search("lantern vale"))).toEqual({ 101: game.id, 102: null });
    expect(await maya("POST", "/api/games", { ...details, listId: 101 })).toMatchObject({ status: 409, body: { problem: "game-exists", game: renamed } });
  });

  it("marks every row with the name of a Game typed by hand", async () => {
    const { maya, search } = await withList(twins);
    const { game } = (await maya("POST", "/api/games", { ...details, name: " lantern VALE " })).body;

    expect(marks(await search("lantern"))).toEqual({ 101: game.id, 102: game.id, 103: null });
  });

  it.each([["101"], [-1], [1.5], [0]])("adds by hand when the list row given is %j", async (listId) => {
    const { maya, search } = await withList(twins);

    expect((await maya("POST", "/api/games", { ...details, listId })).status).toBe(201);
    expect((await search("lantern vale")).games.every((g: { inLibrary: number | null }) => g.inLibrary !== null)).toBe(true);
  });
});

describe("setting up the list", () => {
  it("says there is no list when setup hasn't run, and Games are still added by hand", async () => {
    const { url } = await app();
    const maya = phone(url);
    await maya("POST", "/api/members", { name: "Maya", pin: "4711" });

    expect((await maya("GET", "/api/game-list?q=lantern")).body).toEqual({ total: null, games: [] });
    expect((await maya("POST", "/api/games", { name: "Quill", minPlayers: 2, maxPlayers: 4 })).status).toBe(201);
  });

  it("says there is no list when the file is damaged", async () => {
    const dataDir = await freshDataDir();
    await writeFile(join(dataDir, "game-list.db"), "not a database");
    const { url } = await app({ dataDir });
    const maya = phone(url);
    await maya("POST", "/api/members", { name: "Maya", pin: "4711" });

    expect((await maya("GET", "/api/game-list?q=lantern")).body).toEqual({ total: null, games: [] });
  });

  it("replaces the list while the app runs, without touching the Library", async () => {
    const { dataDir, maya, search } = await withList([lanterns]);
    await maya("POST", "/api/games", { name: "Quill", minPlayers: 2, maxPlayers: 4 });
    const before = (await maya("GET", "/api/games")).body;

    expect(await setUpList(dataDir, [{ id: 7, name: "Newcomer" }, { id: 8, name: "Latecomer" }])).toBe(2);

    expect(names(await search("comer"))).toEqual(["Latecomer", "Newcomer"]);
    expect((await maya("GET", "/api/games")).body).toEqual(before);
  });

  it("skips rows with no number or no name, and a number seen before", async () => {
    const dataDir = await freshDataDir();

    expect(await setUpList(dataDir, [{ id: 1, name: "One" }, { id: 0, name: "Nameless number" }, { id: 2, name: "  " }, { id: 1, name: "Again" }])).toBe(1);
  });

  it.each([
    ["isn't the dump", "a,b\n1,2\n", `no "id" column`],
    ["has no Games", `${COLUMNS.join(",")}\n`, "no Games"],
  ])("keeps the old list when the file %s", async (_, text, why) => {
    const { dataDir, search } = await withList([lanterns]);
    await writeFile(join(dataDir, "other.csv"), text);

    await expect(buildGameList(join(dataDir, "other.csv"), dataDir)).rejects.toThrow(why);

    expect((await search("lantern")).total).toBe(1);
    expect((await readdir(dataDir)).filter((file) => file.startsWith("game-list"))).toEqual(["game-list.db"]);
  });

  it("reads a dump that starts with a byte-order mark and has bare line ends", async () => {
    const dataDir = await freshDataDir();
    const csv = "\uFEFF" + madeUpCsv([lanterns]).replaceAll("\r\n", "\n").trimEnd();
    await writeFile(join(dataDir, "dump.csv"), csv);

    expect(await buildGameList(join(dataDir, "dump.csv"), dataDir)).toBe(1);
  });

  it("reads a dump far larger than one read of the file, cells split anywhere", async () => {
    const dataDir = await freshDataDir();
    const many = Array.from({ length: 700 }, (_, i) => ({ id: i + 1, name: `Say "${"x".repeat((i * 7) % 90)}" ${i + 1}`, expansions: [`It's ${i}`] }));

    expect(await setUpList(dataDir, many)).toBe(700);

    const { url } = await app({ dataDir });
    const maya = phone(url);
    await maya("POST", "/api/members", { name: "Maya", pin: "4711" });
    const { games } = (await maya("GET", "/api/game-list?q=699")).body;
    expect(games).toMatchObject([{ name: many[698]!.name, expansions: ["It's 698"] }]);
  });

  it("runs as a command on a dump already downloaded", async () => {
    const dataDir = await freshDataDir();
    await writeFile(join(dataDir, "dump.csv"), madeUpCsv([lanterns]));
    const run = (file: string) => promisify(execFile)(process.execPath, ["src/server/library/list/setup.ts", file], { env: { ...process.env, GAMENIGHT_DATA_DIR: dataDir } });

    expect((await run(join(dataDir, "dump.csv"))).stdout).toContain("The game list has 1 Games.");
    await expect(run(join(dataDir, "nothing.csv"))).rejects.toMatchObject({ code: 1, stderr: expect.stringContaining("wasn't made") });
  });
});
