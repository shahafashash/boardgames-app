// The setup step: the downloaded BoardGameGeek dump becomes a small list with only the details used.
import { createReadStream } from "node:fs";
import { mkdir, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { csvRows } from "./csv.ts";
import { searchKey, listFile } from "./index.ts";
import { readPython } from "./python.ts";

const COLUMNS = ["id", "name", "yearpublished", "minplayers", "maxplayers", "suggested_num_players", "playingtime", "minplaytime", "maxplaytime", "averageweight", "boardgamemechanic", "boardgameexpansion", "usersrated"] as const;
type Row = Record<(typeof COLUMNS)[number], string>;

/** The dump writes 0, or nothing, for what nobody knows. */
const above0 = (text: string) => (Number(text) > 0 ? Number(text) : null);

const names = (text: string): string[] => {
  const read = readPython(text);
  return Array.isArray(read) ? read.filter((one) => typeof one === "string") : [];
};

/** The player count with the most Best votes; the fewest of those when they tie. "4+" isn't a count. */
function bestWith(poll: string) {
  const read = readPython(poll);
  let best: number | null = null;
  let most = 0;
  for (const count of Array.isArray(read) ? read : []) {
    const players = above0(count?.["@numplayers"]);
    const result = [count?.result].flat().find((one) => one?.["@value"] === "Best");
    const votes = Number(result?.["@numvotes"]);
    if (players !== null && (votes > most || (votes === most && best !== null && players < best))) {
      best = players;
      most = votes;
    }
  }
  return best;
}

function details(row: Row) {
  const min = above0(row.minplayers);
  const max = above0(row.maxplayers);
  const times = [above0(row.minplaytime), above0(row.maxplaytime)].filter((time) => time !== null);
  if (!times.length && above0(row.playingtime) !== null) times.push(Number(row.playingtime));
  const weight = Number(row.averageweight);
  const mechanics = names(row.boardgamemechanic);
  return [
    Number(row.id),
    row.name.trim(),
    searchKey(row.name),
    Number(row.yearpublished) || null,
    min,
    max !== null && min !== null && max < min ? null : max,
    bestWith(row.suggested_num_players),
    times.length ? Math.min(...times) : null,
    times.length ? Math.max(...times) : null,
    weight >= 1 && weight <= 5 ? Math.round(weight * 100) / 100 : null,
    mechanics.includes("Cooperative Game") ? 1 : 0,
    mechanics.includes("Solo / Solitaire Game") ? 1 : 0,
    JSON.stringify(names(row.boardgameexpansion)),
    Number(row.usersrated) || 0,
  ];
}

/**
 * Makes the list in the data folder from the dump's CSV, replacing any list there; the Library is
 * not touched. Says how many Games it holds. A file that isn't the dump leaves the old list alone.
 */
export async function buildGameList(csvPath: string, dataDir: string) {
  await mkdir(dataDir, { recursive: true });
  const target = join(dataDir, listFile);
  const half = `${target}.new`;
  await rm(half, { force: true });
  const db = new DatabaseSync(half);
  let games = 0;
  try {
    db.exec(`BEGIN; CREATE TABLE games (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, key TEXT NOT NULL, year INTEGER, min_players INTEGER, max_players INTEGER,
      best_with INTEGER, min_minutes INTEGER, max_minutes INTEGER, weight REAL, coop INTEGER NOT NULL, solo INTEGER NOT NULL,
      expansions TEXT NOT NULL, ratings INTEGER NOT NULL
    )`);
    const insert = db.prepare(`INSERT OR IGNORE INTO games VALUES (${"?,".repeat(13)}?)`);
    let header: string[] | undefined;
    for await (const cells of csvRows(createReadStream(csvPath, "utf8"))) {
      if (!header) {
        header = cells.map((name) => name.replace("﻿", ""));
        const missing = COLUMNS.find((column) => !header!.includes(column));
        if (missing) throw new Error(`This isn't the BoardGameGeek dump: it has no "${missing}" column.`);
        continue;
      }
      const row = Object.fromEntries(COLUMNS.map((column) => [column, cells[header!.indexOf(column)] ?? ""])) as Row;
      if (above0(row.id) === null || !row.name.trim()) continue;
      games += Number(insert.run(...details(row)).changes);
    }
    if (!games) throw new Error("This file has no Games in it.");
    db.exec("COMMIT");
  } catch (error) {
    db.close();
    await rm(half, { force: true });
    throw error;
  }
  db.close();
  await rename(half, target);
  return games;
}
