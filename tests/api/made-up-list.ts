// A small made-up game list, written the way the BoardGameGeek dump is: CSV, with Python literals in the list columns.
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { buildGameList } from "../../src/server/library/list/build.ts";

export type MadeUp = {
  id: number;
  name: string;
  year?: number;
  players?: [number, number];
  /** Best votes per player count, as the dump's poll has them. */
  best?: Record<string, number>;
  time?: [number, number];
  weight?: number;
  mechanics?: string[];
  expansions?: string[];
  ratings?: number;
};

const quoted = (text: string) => (text.includes("'") ? `"${text}"` : `'${text}'`);
const list = (items?: string[]) => (items?.length ? `[${items.map(quoted).join(", ")}]` : "");

function poll(best?: Record<string, number>) {
  if (!best) return "";
  const counts = Object.entries(best).map(
    ([players, votes]) =>
      `{'@numplayers': '${players}', 'result': [{'@value': 'Best', '@numvotes': '${votes}'}, {'@value': 'Recommended', '@numvotes': '500'}]}`,
  );
  return `[${counts.join(", ")}]`;
}

const cell = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;

export const COLUMNS = ["id", "description", "yearpublished", "minplayers", "maxplayers", "suggested_num_players", "playingtime", "minplaytime", "maxplaytime", "boardgamemechanic", "boardgameexpansion", "usersrated", "averageweight", "name"];

export function madeUpCsv(games: MadeUp[]) {
  const rows = games.map((g) =>
    [g.id, `Line one of "${g.name}",\nline two`, g.year ?? 0, g.players?.[0] ?? 0, g.players?.[1] ?? 0, poll(g.best), 0, g.time?.[0] ?? 0, g.time?.[1] ?? 0, list(g.mechanics), list(g.expansions), g.ratings ?? 0, g.weight ?? 0, g.name].map(cell).join(","),
  );
  return [COLUMNS.join(","), ...rows, ""].join("\r\n");
}

/** Runs the setup step on a made-up dump, into a data folder. */
export async function setUpList(dataDir: string, games: MadeUp[]) {
  const csv = join(dataDir, "dump.csv");
  await writeFile(csv, madeUpCsv(games));
  return buildGameList(csv, dataDir);
}

export const lanterns: MadeUp = {
  id: 101,
  name: "Lantern Vale",
  year: 2019,
  players: [1, 4],
  best: { "1": 3, "2": 90, "3": 40, "4": 5, "4+": 200 },
  time: [30, 90],
  weight: 2.9415,
  mechanics: ["Cooperative Game", "Dice Rolling", "Solo / Solitaire Game"],
  expansions: ["Lantern Vale: The Long Night", "Lantern Vale: Ferryman's Toll"],
  ratings: 900,
};
