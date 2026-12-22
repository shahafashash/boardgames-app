// Now Playing: the Game on the table, the same on every phone. The live topic "now-playing".
import type { Game } from "./library.ts";

export type NowPlaying = {
  game: Game;
  /** The ids of its Expansions in play. */
  inPlay: number[];
  /** When the Game was put on the table, as an ISO time. */
  since: string;
  /** False when it has no Rulebook for what is in play, or only ones that couldn't be read. */
  hasRulebook: boolean;
};

export type NowPlayingProblem = { problem: "game-gone" } | { problem: "not-on-the-table" };
