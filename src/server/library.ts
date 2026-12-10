import "server-only";
import { ApiError } from "./http";
import { removeLeftoverRulebookFiles, rulebooksGoingWith } from "./rulebooks";
import { runtime } from "./runtime";
import { threadsGoingWith } from "./threads";
import {
  MODES,
  combine,
  display,
  displayChanges,
  displayWithNotes,
  type Changes,
  type Display,
  type Mode,
  type Played,
} from "./combinations";

export { MODES, type Mode };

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

/**
 * How each detail reads on a phone, with "not set" for missing ones and a
 * note for each Expansion that changes it ("2–4 (2–6 with Homeland)").
 */
export type GameDisplay = Display;

/** An Expansion under a base Game: only what it changes (`null` = no change), plus the Modes it adds. */
export type Expansion = Changes & { id: number; gameId: number; display: Display };

/** A Game in the Library, as phones see it, with its Expansions. */
export type Game = GameDetails & { id: number; display: GameDisplay; expansions: Expansion[] };

type ExpansionRow = {
  id: number;
  game_id: number;
  name: string;
  min_players: number | null;
  max_players: number | null;
  best_players: number | null;
  play_time: number | null;
  complexity: number | null;
  modes: string | null;
};

const SELECT_EXPANSIONS = `
  SELECT e.*, (SELECT group_concat(mode) FROM expansion_mode WHERE expansion_id = e.id) AS modes
  FROM expansion e`;

const modesOf = (stored: string | null) => MODES.filter((m) => (stored ?? "").split(",").includes(m));

function toExpansion(row: ExpansionRow): Expansion {
  const changes: Changes = {
    name: row.name,
    minPlayers: row.min_players,
    maxPlayers: row.max_players,
    bestPlayers: row.best_players,
    playTime: row.play_time,
    complexity: row.complexity,
    modes: modesOf(row.modes),
  };
  return { id: row.id, gameId: row.game_id, ...changes, display: displayChanges(changes) };
}

function expansionsOf(gameId: number): Expansion[] {
  const rows = runtime()
    .storage.prepare(`${SELECT_EXPANSIONS} WHERE e.game_id = ? ORDER BY e.name COLLATE NOCASE`)
    .all(gameId) as ExpansionRow[];
  return rows.map(toExpansion);
}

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
  const modes = modesOf(row.modes);
  const details: GameDetails = {
    name: row.name,
    minPlayers: row.min_players,
    maxPlayers: row.max_players,
    bestPlayers: row.best_players,
    playTime: row.play_time,
    complexity: row.complexity,
    modes,
  };
  const expansions = expansionsOf(row.id);
  return { id: row.id, ...details, display: displayWithNotes(details, expansions), expansions };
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

function cleanName(name: unknown, what = "A Game"): string {
  const trimmed = typeof name === "string" ? name.trim().replace(/\s+/g, " ") : "";
  if (!trimmed) throw new ApiError(400, `${what} needs a name`);
  if (trimmed.length > 100) throw new ApiError(400, "Names are at most 100 characters");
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
  const { id: _, display: __, expansions: ___, ...current } = requireGame(id);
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
 * sees first. Rulebooks (#26) and Threads fill in their lists as they
 * arrive; storage removes them all by cascading from `game`.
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
  const game = requireGame(id);
  const expansions = game.expansions.map(({ id, name }) => ({ id, name }));
  return { game, goesWith: { expansions, rulebooks: rulebooksGoingWith(id), threads: threadsGoingWith(id) } };
}

/** Remove a Game and everything its Removal lists. Any Member may. */
export function removeGame(id: number): void {
  requireGame(id);
  runtime().storage.prepare("DELETE FROM game WHERE id = ?").run(id);
  removeLeftoverRulebookFiles();
}

// ---- Expansions ----

export function findExpansion(id: number): Expansion | undefined {
  const row = runtime().storage.prepare(`${SELECT_EXPANSIONS} WHERE e.id = ?`).get(id) as ExpansionRow | undefined;
  return row && toExpansion(row);
}

export function requireExpansion(id: number): Expansion {
  const expansion = findExpansion(id);
  if (!expansion) throw new ApiError(404, "No such Expansion in the Library");
  return expansion;
}

function refuseDuplicateExpansion(game: Game, name: string, exceptId?: number) {
  const existing = game.expansions.find((e) => e.name.toLowerCase() === name.toLowerCase() && e.id !== exceptId);
  if (existing) throw new ApiError(409, `${existing.name} is already an Expansion of ${game.name}`, { expansion: existing });
}

/**
 * Check what a phone typed for an Expansion. Values are the result when
 * played with the base Game; a player count needs both ends, and a best count
 * must lie within the players it plays with the base.
 */
function cleanChanges(input: Record<string, unknown>, base: Game): Changes {
  const name = cleanName(input.name, "An Expansion");
  const hasMin = input.minPlayers != null;
  if (hasMin !== (input.maxPlayers != null)) {
    throw new ApiError(400, "An Expansion's player count needs both its minimum and maximum");
  }
  const minPlayers = hasMin ? wholeNumber(input.minPlayers, "The minimum player count", 1, 99) : null;
  const maxPlayers = hasMin ? wholeNumber(input.maxPlayers, "The maximum player count", 1, 99) : null;
  if (minPlayers !== null && maxPlayers !== null && maxPlayers < minPlayers) {
    throw new ApiError(400, "The maximum player count is below the minimum");
  }
  return {
    name,
    minPlayers,
    maxPlayers,
    bestPlayers: optionalNumber(
      input.bestPlayers,
      "The best player count",
      Math.min(base.minPlayers, minPlayers ?? base.minPlayers),
      Math.max(base.maxPlayers, maxPlayers ?? base.maxPlayers),
    ),
    playTime: optionalNumber(input.playTime, "Play time in minutes", 1, 24 * 60),
    complexity: optionalNumber(input.complexity, "Complexity", 1, 5),
    modes: cleanModes(input.modes),
  };
}

function saveExpansionModes(expansionId: number, modes: Mode[]) {
  const storage = runtime().storage;
  storage.prepare("DELETE FROM expansion_mode WHERE expansion_id = ?").run(expansionId);
  const insert = storage.prepare("INSERT INTO expansion_mode (expansion_id, mode) VALUES (?, ?)");
  for (const mode of modes) insert.run(expansionId, mode);
}

/**
 * Add an Expansion under a base Game already in the Library, recording only
 * what it changes and the Modes it adds. Any Member may.
 */
export function addExpansion(gameId: number, input: Record<string, unknown>): Expansion {
  const game = requireGame(gameId);
  const c = cleanChanges(input, game);
  refuseDuplicateExpansion(game, c.name);
  const id = inTransaction(() => {
    const { lastInsertRowid } = runtime()
      .storage.prepare(
        `INSERT INTO expansion (game_id, name, min_players, max_players, best_players, play_time, complexity)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(gameId, c.name, c.minPlayers, c.maxPlayers, c.bestPlayers, c.playTime, c.complexity);
    saveExpansionModes(Number(lastInsertRowid), c.modes);
    return Number(lastInsertRowid);
  });
  return requireExpansion(id);
}

/** Change an Expansion: only the details given change; `null` clears one back to "no change". */
export function editExpansion(id: number, changes: Record<string, unknown>): Expansion {
  const { id: _, gameId, display: __, ...current } = requireExpansion(id);
  const game = requireGame(gameId);
  const c = cleanChanges({ ...current, ...changes }, game);
  refuseDuplicateExpansion(game, c.name, id);
  inTransaction(() => {
    runtime()
      .storage.prepare(
        `UPDATE expansion SET name = ?, min_players = ?, max_players = ?, best_players = ?, play_time = ?, complexity = ?
         WHERE id = ?`,
      )
      .run(c.name, c.minPlayers, c.maxPlayers, c.bestPlayers, c.playTime, c.complexity, id);
    saveExpansionModes(id, c.modes);
  });
  return requireExpansion(id);
}

/** Remove an Expansion from its base Game. Any Member may. */
export function removeExpansion(id: number): void {
  requireExpansion(id);
  runtime().storage.prepare("DELETE FROM expansion WHERE id = ?").run(id);
  removeLeftoverRulebookFiles();
}

/** A base Game as played with some of its Expansions in play, combined by the fixed rules. */
export type PlayedWith = {
  game: { id: number; name: string };
  expansions: { id: number; name: string }[];
  played: Played & { display: Display };
};

export function playedWith(gameId: number, expansionIds: number[]): PlayedWith {
  const game = requireGame(gameId);
  const inPlay = game.expansions.filter((e) => expansionIds.includes(e.id));
  if (inPlay.length !== new Set(expansionIds).size) {
    throw new ApiError(400, `Only ${game.name}'s own Expansions can be in play with it`);
  }
  const played = combine(game, inPlay);
  return {
    game: { id: game.id, name: game.name },
    expansions: inPlay.map(({ id, name }) => ({ id, name })),
    played: { ...played, display: display(played) },
  };
}
