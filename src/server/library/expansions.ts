// The Expansions of the Library's Games. Each belongs to one base Game and goes when it goes.
import type { DatabaseSync } from "node:sqlite";
import type { Expansion, ExpansionDetails } from "../../shared/expansions.ts";
import { nameKey } from "../../shared/members.ts";
import type { Migration } from "../db.ts";

export const expansionMigrations: Migration[] = [
  {
    id: "library-expansions",
    sql: `
      CREATE TABLE expansions (
        id INTEGER PRIMARY KEY AUTOINCREMENT, game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
        version INTEGER NOT NULL DEFAULT 1, changed_by TEXT NOT NULL, name TEXT NOT NULL,
        min_players INTEGER, max_players INTEGER, best_with INTEGER, min_minutes INTEGER, max_minutes INTEGER,
        weight REAL, modes TEXT NOT NULL
      );
    `,
  },
];

type Row = Record<string, string | number | null>;

const expansion = (row: Row): Expansion => ({
  id: Number(row.id),
  version: Number(row.version),
  name: String(row.name),
  minPlayers: row.min_players as number | null,
  maxPlayers: row.max_players as number | null,
  bestWith: row.best_with as number | null,
  time: row.min_minutes === null ? null : { min: Number(row.min_minutes), max: Number(row.max_minutes) },
  modes: JSON.parse(String(row.modes)),
});

const columns = (d: ExpansionDetails) =>
  [d.name, d.minPlayers, d.maxPlayers, d.bestWith, d.time?.min ?? null, d.time?.max ?? null, JSON.stringify(d.modes)] as const;

export function openExpansions(db: DatabaseSync) {
  /** A Game's Expansions, A to Z. */
  const of = (gameId: number) =>
    db
      .prepare("SELECT * FROM expansions WHERE game_id = ?")
      .all(gameId)
      .map((row) => expansion(row as Row))
      .sort((a, b) => a.name.localeCompare(b.name, "en"));

  const row = (id: number) => db.prepare("SELECT * FROM expansions WHERE id = ?").get(id) as Row | undefined;
  const named = (gameId: number, name: string) => of(gameId).find((one) => nameKey(one.name) === nameKey(name));

  return {
    of,

    has: (gameId: number, id: number) => db.prepare("SELECT 1 FROM expansions WHERE id = ? AND game_id = ?").get(id, gameId) !== undefined,

    /** Adds an Expansion to a Game; or, when the Game has one of the name, offers that one. */
    add(gameId: number, details: ExpansionDetails, by: string): { added: Expansion } | { exists: Expansion } | { gone: true } {
      if (!db.prepare("SELECT 1 FROM games WHERE id = ?").get(gameId)) return { gone: true };
      const exists = named(gameId, details.name);
      if (exists) return { exists };
      const { lastInsertRowid } = db
        .prepare(
          "INSERT INTO expansions (name, min_players, max_players, best_with, min_minutes, max_minutes, modes, changed_by, game_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(...columns(details), by, gameId);
      return { added: { id: Number(lastInsertRowid), version: 1, ...details } };
    },

    /** Changes an Expansion a Member saw at `version`, as a Game is changed. */
    edit(
      id: number,
      version: number,
      details: ExpansionDetails,
      by: string,
    ): { edited: Expansion } | { gone: true } | { changed: Expansion; by: string } | { exists: Expansion } {
      const now = row(id);
      if (!now) return { gone: true };
      if (Number(now.version) !== version) return { changed: expansion(now), by: String(now.changed_by) };
      const exists = named(Number(now.game_id), details.name);
      if (exists && exists.id !== id) return { exists };
      db.prepare(
        "UPDATE expansions SET name = ?, min_players = ?, max_players = ?, best_with = ?, min_minutes = ?, max_minutes = ?, modes = ?, changed_by = ?, version = version + 1 WHERE id = ?",
      ).run(...columns(details), by, id);
      return { edited: { id, version: version + 1, ...details } };
    },

    /** Removes an Expansion for everyone; false when it was already gone. */
    remove: (id: number) => db.prepare("DELETE FROM expansions WHERE id = ?").run(id).changes > 0,
  };
}
