// What phones and the laptop both need to know about the Library.

/** In the order they are always shown. */
export const MODES = ["competitive", "coop", "solo"] as const;
export type Mode = (typeof MODES)[number];

export const GAME_NAME_MAX = 120;

/** What a Member says about a Game. A null detail, or no Modes, is "not set". */
export type GameDetails = {
  name: string;
  minPlayers: number;
  maxPlayers: number;
  bestWith: number | null;
  /** Minutes; the two are equal when the Game has one time. */
  time: { min: number; max: number } | null;
  /** From 1 to 5. */
  weight: number | null;
  modes: Mode[];
};

/** A Game in the Library. `version` goes up with each change, so nobody overwrites another's. */
export type Game = GameDetails & { id: number; version: number };

export type LibraryProblem =
  | { problem: "game-exists"; game: Game }
  | { problem: "game-changed"; by: string; game: Game }
  | { problem: "game-gone" };
