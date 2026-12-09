import "server-only";
import { ApiError } from "./http";
import { removeLeftoverRulebookFiles, rulebooksOf } from "./rulebooks";
import { runtime } from "./runtime";

/** The ways a Game can be played, in the order the app lists them. */
export const MODES = ["competitive", "co-op", "solo"] as const;
export type Mode = (typeof MODES)[number];

/**
 * A Game's details. Name and player count are required; the rest is null
 * (or no Modes) while "not set".
 */
export type GameDetails = {
  name: string;
  minPlayers: number;
  maxPlayers: number;
  bestPlayers: number | null;
  playTime: number | null; // minutes
  complexity: number | null; // 1–5
  modes: Mode[];
};

/** How each detail reads on a phone, with "not set" for missing ones. */
export type GameDisplay = Record<"players" | "bestPlayers" | "playTime" | "complexity" | "modes", string>;

/** A Game in the Library, as phones see it. */
export type Game = GameDetails & { id: number; display: GameDisplay };

const NOT_SET = "not set";

type GameRow = {
  id: number;
  name: string;
  min_players: number;
  max_players: number;
  best_players: number | null;
  play_time: number | null;
  complexity: number | null;
  modes: string | null;
};

const SELECT_GAMES = `
  SELECT g.*, (SELECT group_concat(mode) FROM game_mode WHERE game_id = g.id) AS modes
  FROM game g`;

function toGame(row: GameRow): Game {
  const modes = MODES.filter((m) => (row.modes ?? "").split(",").includes(m));
  const details: GameDetails = {
    name: row.name,
    minPlayers: row.min_players,
    maxPlayers: row.max_players,
    bestPlayers: row.best_players,
    playTime: row.play_time,
    complexity: row.complexity,
    modes,
  };
  return { id: row.id, ...details, display: display(details) };
}

function display(game: GameDetails): GameDisplay {
  return {
    players: game.minPlayers === game.maxPlayers ? `${game.minPlayers}` : `${game.minPlayers}–${game.maxPlayers}`,
    bestPlayers: game.bestPlayers === null ? NOT_SET : `${game.bestPlayers}`,
    playTime: game.playTime === null ? NOT_SET : `${game.playTime} min`,
    complexity: game.complexity === null ? NOT_SET : `${game.complexity} / 5`,
    modes: game.modes.length === 0 ? NOT_SET : game.modes.join(", "),
  };
}

export function listGames(): Game[] {
  const rows = runtime().storage.prepare(`${SELECT_GAMES} ORDER BY g.name COLLATE NOCASE`).all() as GameRow[];
  return rows.map(toGame);
}

export function findGame(id: number): Game | undefined {
  const row = runtime().storage.prepare(`${SELECT_GAMES} WHERE g.id = ?`).get(id) as GameRow | undefined;
  return row && toGame(row);
}

export function requireGame(id: number): Game {
  const game = findGame(id);
  if (!game) throw new ApiError(404, "No such Game in the Library");
  return game;
}

/**
 * The Games whose name contains what a Member has typed so far (ignoring
 * case), names that start with it first. Suggesting these as a name is typed
 * is how the Library avoids duplicates.
 */
export function suggestGames(typed: string): Game[] {
  const needle = typed.trim().replace(/\s+/g, " ").toLowerCase();
  if (!needle) return listGames();
  const matches = listGames().filter((g) => g.name.toLowerCase().includes(needle));
  const startsWith = (g: Game) => (g.name.toLowerCase().startsWith(needle) ? 0 : 1);
  return matches.sort((a, b) => startsWith(a) - startsWith(b));
}

function gameNamed(name: string, exceptId?: number): Game | undefined {
  const row = runtime()
    .storage.prepare("SELECT id FROM game WHERE name = ? AND id IS NOT ?")
    .get(name, exceptId ?? null) as { id: number } | undefined;
  return row && findGame(row.id);
}

function refuseDuplicate(name: string, exceptId?: number) {
  const existing = gameNamed(name, exceptId);
  if (existing) throw new ApiError(409, `${existing.name} is already in the Library`, { game: existing });
}

// ---- Checking what a phone typed ----

function cleanName(name: unknown): string {
  const trimmed = typeof name === "string" ? name.trim().replace(/\s+/g, " ") : "";
  if (!trimmed) throw new ApiError(400, "A Game needs a name");
  if (trimmed.length > 100) throw new ApiError(400, "Game names are at most 100 characters");
  return trimmed;
}

function wholeNumber(value: unknown, what: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new ApiError(400, `${what} must be a whole number from ${min} to ${max}`);
  }
  return value;
}

function optionalNumber(value: unknown, what: string, min: number, max: number): number | null {
  return value === undefined || value === null ? null : wholeNumber(value, what, min, max);
}

function cleanModes(value: unknown): Mode[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new ApiError(400, "Modes must be a list");
  for (const mode of value) {
    if (!MODES.includes(mode)) throw new ApiError(400, `Modes are ${MODES.join(", ")}`);
  }
  return MODES.filter((m) => value.includes(m));
}

function cleanDetails(input: Record<string, unknown>): GameDetails {
  const name = cleanName(input.name);
  if (input.minPlayers == null || input.maxPlayers == null) {
    throw new ApiError(400, "A Game needs its player count (min–max)");
  }
  const minPlayers = wholeNumber(input.minPlayers, "The minimum player count", 1, 99);
  const maxPlayers = wholeNumber(input.maxPlayers, "The maximum player count", 1, 99);
  if (maxPlayers < minPlayers) throw new ApiError(400, "The maximum player count is below the minimum");
  return {
    name,
    minPlayers,
    maxPlayers,
    bestPlayers: optionalNumber(input.bestPlayers, "The best player count", minPlayers, maxPlayers),
    playTime: optionalNumber(input.playTime, "Play time in minutes", 1, 24 * 60),
    complexity: optionalNumber(input.complexity, "Complexity", 1, 5),
    modes: cleanModes(input.modes),
  };
}

// ---- Changing the Library ----

function inTransaction<T>(work: () => T): T {
  const storage = runtime().storage;
  storage.exec("BEGIN");
  try {
    const result = work();
    storage.exec("COMMIT");
    return result;
  } catch (error) {
    storage.exec("ROLLBACK");
    throw error;
  }
}

function saveModes(gameId: number, modes: Mode[]) {
  const storage = runtime().storage;
  storage.prepare("DELETE FROM game_mode WHERE game_id = ?").run(gameId);
  const insert = storage.prepare("INSERT INTO game_mode (game_id, mode) VALUES (?, ?)");
  for (const mode of modes) insert.run(gameId, mode);
}

/** Add a Game by hand. Any Member may; a name already in the Library is refused. */
export function addGame(input: Record<string, unknown>): Game {
  const d = cleanDetails(input);
  refuseDuplicate(d.name);
  const id = inTransaction(() => {
    const { lastInsertRowid } = runtime()
      .storage.prepare(
        `INSERT INTO game (name, min_players, max_players, best_players, play_time, complexity)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(d.name, d.minPlayers, d.maxPlayers, d.bestPlayers, d.playTime, d.complexity);
    saveModes(Number(lastInsertRowid), d.modes);
    return Number(lastInsertRowid);
  });
  return requireGame(id);
}

/**
 * Change a Game's details. Only the details given change; `null` clears an
 * optional one back to "not set". Any Member may edit any Game.
 */
export function editGame(id: number, changes: Record<string, unknown>): Game {
  const { id: _, display: __, ...current } = requireGame(id);
  const d = cleanDetails({ ...current, ...changes });
  refuseDuplicate(d.name, id);
  inTransaction(() => {
    runtime()
      .storage.prepare(
        `UPDATE game SET name = ?, min_players = ?, max_players = ?, best_players = ?, play_time = ?, complexity = ?
         WHERE id = ?`,
      )
      .run(d.name, d.minPlayers, d.maxPlayers, d.bestPlayers, d.playTime, d.complexity, id);
    saveModes(id, d.modes);
  });
  return requireGame(id);
}

/**
 * Everything removing a Game takes with it, for the confirmation a Member
 * sees first. Expansions (#23), Rulebooks (#26) and Threads fill in their
 * lists as they arrive; storage removes them by cascading from `game`.
 */
export type Removal = {
  game: Game;
  goesWith: {
    expansions: { id: number; name: string }[];
    rulebooks: { id: number; name: string }[];
    threads: { id: number; question: string }[];
  };
};

export function removalOf(id: number): Removal {
  return { game: requireGame(id), goesWith: { expansions: [], rulebooks: rulebooksOf([id]), threads: [] } };
}

/** Remove a Game and everything its Removal lists. Any Member may. */
export function removeGame(id: number): void {
  requireGame(id);
  runtime().storage.prepare("DELETE FROM game WHERE id = ?").run(id);
  removeLeftoverRulebookFiles();
}
