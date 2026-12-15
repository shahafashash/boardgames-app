// The Library: the Games the group has, held in common.
import type { DatabaseSync } from "node:sqlite";
import type { Game, GameDetails, ListAnswer } from "../../shared/library.ts";
import { nameKey } from "../../shared/members.ts";
import type { Migration } from "../db.ts";
import type { openGameList } from "./list/index.ts";

export const libraryMigrations: Migration[] = [
  {
    id: "library-1",
    // AUTOINCREMENT: a removed Game's id is never another Game's.
    sql: `
      CREATE TABLE games (
        id INTEGER PRIMARY KEY AUTOINCREMENT, version INTEGER NOT NULL DEFAULT 1, changed_by TEXT NOT NULL,
        name TEXT NOT NULL, min_players INTEGER NOT NULL, max_players INTEGER NOT NULL,
        best_with INTEGER, min_minutes INTEGER, max_minutes INTEGER, weight REAL, modes TEXT NOT NULL
      );
    `,
  },
  // The row of the offline list a Game came from, so it is known there under any name.
  { id: "library-2", sql: "ALTER TABLE games ADD COLUMN list_id INTEGER" },
];

type Row = Record<string, string | number | null>;

const game = (row: Row): Game => ({
  id: Number(row.id),
  version: Number(row.version),
  name: String(row.name),
  minPlayers: Number(row.min_players),
  maxPlayers: Number(row.max_players),
  bestWith: row.best_with as number | null,
  time: row.min_minutes === null ? null : { min: Number(row.min_minutes), max: Number(row.max_minutes) },
  weight: row.weight as number | null,
  modes: JSON.parse(String(row.modes)),
});

const columns = (d: GameDetails) =>
  [d.name, d.minPlayers, d.maxPlayers, d.bestWith, d.time?.min ?? null, d.time?.max ?? null, d.weight, JSON.stringify(d.modes)] as const;

export function openLibrary(db: DatabaseSync, gameList: ReturnType<typeof openGameList>) {
  /** Every Game, A to Z. */
  const list = () =>
    db
      .prepare("SELECT * FROM games")
      .all()
      .map((row) => game(row as Row))
      .sort((a, b) => a.name.localeCompare(b.name, "en"));

  const find = (id: number) => list().find((one) => one.id === id);
  const named = (name: string) => list().find((one) => nameKey(one.name) === nameKey(name));

  /** The Game that is this row of the list: added from it, or typed by hand under the same name. */
  const fromList = (listId: number, name: string) => {
    const row = db.prepare("SELECT id FROM games WHERE list_id = ?").get(listId);
    if (row) return find(Number(row.id));
    const same = named(name);
    return same && db.prepare("SELECT list_id FROM games WHERE id = ?").get(same.id)!.list_id === null ? same : undefined;
  };

  return {
    list,

    /** Searches the offline list, marking the Games already in the Library. */
    searchList(typed: string): ListAnswer {
      const found = gameList.search(typed);
      if (!found) return { total: null, games: [] };
      return { total: found.total, games: found.games.map((one) => ({ ...one, inLibrary: fromList(one.id, one.name)?.id ?? null })) };
    },

    /** Adds a Game; or, when one has the name already, offers that one instead. */
    add(details: GameDetails, by: string, listId: number | null = null): { added: Game } | { exists: Game } {
      const exists = (listId !== null && fromList(listId, details.name)) || named(details.name);
      if (exists) return { exists };
      const { lastInsertRowid } = db
        .prepare(
          "INSERT INTO games (name, min_players, max_players, best_with, min_minutes, max_minutes, weight, modes, changed_by, list_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(...columns(details), by, listId);
      return { added: { id: Number(lastInsertRowid), version: 1, ...details } };
    },

    /**
     * Changes a Game a Member saw at `version`. Nothing changes when it is gone, when someone
     * else changed it first (and who), or when another Game has the new name.
     */
    edit(id: number, version: number, details: GameDetails, by: string): { edited: Game } | { gone: true } | { changed: Game; by: string } | { exists: Game } {
      const now = find(id);
      if (!now) return { gone: true };
      if (now.version !== version) {
        const { changed_by } = db.prepare("SELECT changed_by FROM games WHERE id = ?").get(id) as Row;
        return { changed: now, by: String(changed_by) };
      }
      const exists = named(details.name);
      if (exists && exists.id !== id) return { exists };
      db.prepare(
        "UPDATE games SET name = ?, min_players = ?, max_players = ?, best_with = ?, min_minutes = ?, max_minutes = ?, weight = ?, modes = ?, changed_by = ?, version = version + 1 WHERE id = ?",
      ).run(...columns(details), by, id);
      return { edited: { id, version: version + 1, ...details } };
    },

    /** Removes a Game for everyone; false when it was already gone. */
    remove: (id: number) => db.prepare("DELETE FROM games WHERE id = ?").run(id).changes > 0,
  };
}
