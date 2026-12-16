// The offline game list: a read-only file made at setup, apart from all saved data about the group.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { ListedGame, Mode } from "../../../shared/library.ts";

export const listFile = "game-list.db";

const MOST = 20;

/** A name, or what was typed, as the search compares them: no accents, case or punctuation. */
export const searchKey = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

type Row = Record<string, string | number | null>;

const listed = (row: Row): Omit<ListedGame, "inLibrary"> => ({
  id: Number(row.id),
  name: String(row.name),
  year: row.year as number | null,
  minPlayers: row.min_players as number | null,
  maxPlayers: row.max_players as number | null,
  bestWith: row.best_with as number | null,
  time: row.min_minutes === null ? null : { min: Number(row.min_minutes), max: Number(row.max_minutes) },
  weight: row.weight as number | null,
  modes: (["coop", "solo"] satisfies Mode[]).filter((mode) => row[mode]),
  expansions: JSON.parse(String(row.expansions)),
});

export function openGameList(dataDir: string) {
  const path = join(dataDir, listFile);
  return {
    /** The Expansion names of one row of the list; none when there is no list or no such row. */
    expansionsOf(id: number): string[] {
      if (!existsSync(path)) return [];
      let db: DatabaseSync | undefined;
      try {
        db = new DatabaseSync(path, { readOnly: true });
        const row = db.prepare("SELECT expansions FROM games WHERE id = ?").get(id);
        return row ? JSON.parse(String(row.expansions)) : [];
      } catch {
        return [];
      } finally {
        db?.close();
      }
    },

    /**
     * The Games whose names hold every word typed, the closest and best known first, and how many
     * Games the list has. Null when there is no list to read. The file is opened each time, so a
     * new one is used at once.
     */
    search(typed: string): { total: number; games: Omit<ListedGame, "inLibrary">[] } | null {
      if (!existsSync(path)) return null;
      let db: DatabaseSync | undefined;
      try {
        db = new DatabaseSync(path, { readOnly: true });
        const total = Number(db.prepare("SELECT count(*) AS total FROM games").get()!.total);
        const key = searchKey(typed);
        if (key.length < 2) return { total, games: [] };
        const words = key.split(" ");
        const rows = db
          .prepare(
            `SELECT * FROM games WHERE ${words.map(() => "key LIKE ?").join(" AND ")}
             ORDER BY CASE WHEN key = ? THEN 0 WHEN key LIKE ? THEN 1 ELSE 2 END, ratings DESC, name LIMIT ${MOST}`,
          )
          .all(...words.map((word) => `%${word}%`), key, `${key}%`);
        return { total, games: rows.map((row) => listed(row as Row)) };
      } catch {
        return null;
      } finally {
        db?.close();
      }
    },
  };
}
