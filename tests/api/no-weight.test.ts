// A data folder from before weight was removed (#116).
import { expect, it } from "vitest";
import { appMigrations } from "../../src/server/app.ts";
import { openDatabase } from "../../src/server/db.ts";
import { listen } from "./live.ts";
import { app, freshDataDir, phone } from "./phone.ts";

const root = { name: "Root", minPlayers: 2, maxPlayers: 4, bestWith: 3, time: { min: 60, max: 90 }, modes: ["competitive"] };
const riverfolk = { name: "Riverfolk", minPlayers: null, maxPlayers: 6, bestWith: 5, time: { min: 75, max: 120 }, modes: ["solo"] };

it("opens a data folder that has weights, and keeps everything else", async () => {
  const dataDir = await freshDataDir();
  const old = openDatabase(dataDir, appMigrations.filter(({ id }) => !id.endsWith("no-weight")));
  old.exec(`
    INSERT INTO games (id, version, changed_by, name, min_players, max_players, best_with, min_minutes, max_minutes, weight, modes, list_id)
      VALUES (7, 3, 'Maya', 'Root', 2, 4, 3, 60, 90, 3.8, '["competitive"]', 101);
    INSERT INTO expansions (id, game_id, version, changed_by, name, min_players, max_players, best_with, min_minutes, max_minutes, weight, modes)
      VALUES (9, 7, 2, 'Dan', 'Riverfolk', NULL, 6, 5, 75, 120, 4.1, '["solo"]');
  `);
  old.close();

  const { url } = await app({ dataDir });
  const maya = phone(url);
  await maya("POST", "/api/members", { name: "Maya", pin: "4711" });

  expect((await maya("GET", "/api/games")).body.games).toStrictEqual([{ id: 7, version: 3, ...root, expansions: [{ id: 9, version: 2, ...riverfolk }] }]);
});

it("drops the weights a stored Pick holds, and keeps the rest of it", async () => {
  const dataDir = await freshDataDir();
  const old = openDatabase(dataDir, appMigrations.filter(({ id }) => !id.endsWith("no-weight")));
  const at = Date.now();
  const starter = { id: 1, name: "Maya" };
  const open = { id: 2, starter, startedAt: at, players: 3, time: 60, weight: "heavy", modes: ["solo"], step: "filters", way: null, nominations: [], spin: null, ballots: [], results: null };
  const played = { name: "Root", minPlayers: 2, maxPlayers: 4, bestWith: null, time: null, weight: 3.8, modes: [] };
  const last = { id: 1, outcome: "won", startedBy: "Maya", startedAt: new Date(at).toISOString(), endedAt: new Date(at).toISOString(), played };
  old.prepare("INSERT INTO pick (id, state) VALUES (1, ?)").run(JSON.stringify({ count: 2, open, last }));
  old.close();

  const { url } = await app({ dataDir });
  const maya = phone(url);
  await maya("POST", "/api/members", { name: "Maya", pin: "4711" });
  const told = await (await listen(maya, "pick")).state("pick");

  expect(told.open).toMatchObject({ id: 2, players: 3, time: 60, modes: ["solo"], step: "filters" });
  expect(told.open).not.toHaveProperty("weight");
  const { weight: _, ...kept } = played;
  expect(told.last).toStrictEqual({ ...last, played: kept });
});
