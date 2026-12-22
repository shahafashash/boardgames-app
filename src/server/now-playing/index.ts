// Now Playing: the one Game on the table and its Expansions in play.
import type { DatabaseSync } from "node:sqlite";
import { iso } from "../../shared/iso.ts";
import type { Game } from "../../shared/library.ts";
import type { NowPlaying } from "../../shared/now-playing.ts";
import type { Migration } from "../db.ts";

export const nowPlayingMigrations: Migration[] = [
  {
    id: "now-playing-1",
    // At most one row. It goes with its Game.
    sql: `
      CREATE TABLE now_playing (
        id INTEGER PRIMARY KEY CHECK (id = 1), game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
        expansions TEXT NOT NULL, since INTEGER NOT NULL
      );
    `,
  },
];

type Row = { game_id: number; expansions: string; since: number };

export function openNowPlaying(
  db: DatabaseSync,
  now: () => Date,
  { find, hasRulebook }: { find: (gameId: number) => Game | undefined; hasRulebook: (gameId: number, inPlay: number[]) => boolean },
) {
  const row = () => db.prepare("SELECT game_id, expansions, since FROM now_playing").get() as Row | undefined;
  /** The ids that are still Expansions of the Game, in the order it lists them. */
  const owned = (game: Game, ids: number[]) => game.expansions.map((expansion) => expansion.id).filter((id) => ids.includes(id));

  /** Puts a Game on the table, for a Member or for a Pick's winner; false when it is gone. */
  function put(gameId: number, expansionIds: number[]) {
    const game = find(gameId);
    if (!game) return false;
    // The same Game again has been there since it first was.
    db.prepare(
      `INSERT INTO now_playing (id, game_id, expansions, since) VALUES (1, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET
         since = CASE WHEN game_id = excluded.game_id THEN since ELSE excluded.since END,
         game_id = excluded.game_id, expansions = excluded.expansions`,
    ).run(gameId, JSON.stringify(owned(game, expansionIds)), now().getTime());
    return true;
  }

  return {
    put,

    /** Changes only the Expansions in play; false when that Game isn't the one on the table. */
    change: (gameId: number, expansionIds: number[]) => row()?.game_id === gameId && put(gameId, expansionIds),

    get(): NowPlaying | null {
      const on = row();
      if (!on) return null;
      const game = find(on.game_id)!;
      const inPlay = owned(game, JSON.parse(on.expansions));
      return { game, inPlay, since: iso(on.since), hasRulebook: hasRulebook(game.id, inPlay) };
    },
  };
}
