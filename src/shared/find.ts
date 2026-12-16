// Narrowing the Library: the fixed rules for which Games fit. The Library filters with them on
// the phone, and a Pick (#98) offers Games by the same ones.
import { combine, type Expansion } from "./expansions.ts";
import type { Game, GameDetails, Mode } from "./library.ts";

/** The longest a Game may take, in minutes. */
export const TIME_LIMITS = [30, 60, 120] as const;
export type TimeLimit = (typeof TIME_LIMITS)[number];

export const WEIGHT_BANDS = ["light", "medium", "heavy"] as const;
export type WeightBand = (typeof WEIGHT_BANDS)[number];

/** What a Game is asked to be. Null, or no Modes, asks nothing. */
export type DetailFilters = {
  players: number | null;
  time: TimeLimit | null;
  weight: WeightBand | null;
  /** Any one of them will do. */
  modes: Mode[];
};

export const ANY: DetailFilters = { players: null, time: null, weight: null, modes: [] };

/** A detail that was asked about, but that nobody has filled in. */
export type Unsure = "time" | "weight" | "modes";

export type Fit = {
  /** The Expansions needed for it, A to Z; none when the Game fits alone. */
  needs: Expansion[];
  unsure: Unsure[];
};

const bandOf = (weight: number): WeightBand => (weight < 2 ? "light" : weight < 3 ? "medium" : "heavy");

/**
 * One Expansion at most is needed for the players, one for a Mode and one for the weight;
 * time only ever gets longer with more of them.
 */
const MOST_NEEDED = 3;

/** How one way of playing answers what is asked; null when it doesn't. */
function judge(game: GameDetails, played: GameDetails, wanted: DetailFilters): Unsure[] | null {
  const { players, time, weight, modes } = wanted;
  const unsure: Unsure[] = [];
  if (players !== null && (players < played.minPlayers || players > played.maxPlayers)) return null;
  if (time !== null) {
    if (!played.time) unsure.push("time");
    else if (played.time.max > time) return null;
  }
  if (weight !== null) {
    if (played.weight === null) unsure.push("weight");
    else if (bandOf(played.weight) !== weight) return null;
  }
  if (modes.length && !modes.some((mode) => played.modes.includes(mode))) {
    // With no Modes of its own, nobody can say the Game isn't played that way.
    if (game.modes.length) return null;
    unsure.push("modes");
  }
  return unsure;
}

function* choose<T>(from: T[], size: number): Generator<T[]> {
  if (size === 0) return void (yield []);
  for (let i = 0; i <= from.length - size; i++) for (const rest of choose(from.slice(i + 1), size - 1)) yield [from[i]!, ...rest];
}

/**
 * Whether the Game fits alone or with any combination of its Expansions, and if so the fewest it
 * needs; among as few, the combination that leaves the least unknown.
 */
export function fit(game: Game, wanted: DetailFilters): Fit | null {
  for (let size = 0; size <= MOST_NEEDED; size++) {
    let best: Fit | null = null;
    for (const needs of choose(game.expansions, size)) {
      const unsure = judge(game, combine(game, needs), wanted);
      if (unsure && (!best || unsure.length < best.unsure.length)) best = { needs, unsure };
    }
    if (best) return best;
  }
  return null;
}

/** Everything the Library can be narrowed by. */
export type Wanted = DetailFilters & {
  /** Part of a name. */
  name: string;
  /** Only Games with a Rulebook. */
  rulebook: boolean;
};

export const NOTHING: Wanted = { ...ANY, name: "", rulebook: false };

/** In the order they are shown. */
export type Filter = keyof Wanted;
const FILTERS: Filter[] = ["name", "players", "time", "weight", "modes", "rulebook"];

const on: Record<Filter, (wanted: Wanted) => boolean> = {
  name: (wanted) => wanted.name.trim() !== "",
  players: (wanted) => wanted.players !== null,
  time: (wanted) => wanted.time !== null,
  weight: (wanted) => wanted.weight !== null,
  modes: (wanted) => wanted.modes.length > 0,
  rulebook: (wanted) => wanted.rulebook,
};

export const active = (wanted: Wanted) => FILTERS.filter((filter) => on[filter](wanted));

export type Found = Fit & { game: Game };

/** The Games that fit, in the order given. `rulebooks` are the ids of the Games that have one. */
export function find(games: Game[], wanted: Wanted, rulebooks: ReadonlySet<number>): Found[] {
  const name = wanted.name.trim().toLowerCase();
  return games.flatMap((game) => {
    if (!game.name.toLowerCase().includes(name) || (wanted.rulebook && !rulebooks.has(game.id))) return [];
    const fits = fit(game, wanted);
    return fits ? [{ game, ...fits }] : [];
  });
}

/** For each filter that is on, the Games there would be without it; only where there are some. */
export function loosen(games: Game[], wanted: Wanted, rulebooks: ReadonlySet<number>): { filter: Filter; games: Game[] }[] {
  return active(wanted)
    .map((filter) => ({ filter, games: find(games, { ...wanted, [filter]: NOTHING[filter] }, rulebooks).map((one) => one.game) }))
    .filter((option) => option.games.length > 0);
}
