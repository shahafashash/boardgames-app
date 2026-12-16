// Expansions, and the fixed rules for playing a Game with them. Phones and the laptop both use these.
import { MODES, type GameDetails, type Mode } from "./library.ts";

export const EXPANSION_NAME_MAX = 200;

/** What an Expansion changes, each the resulting value when played with the base. Null is "no change". */
export type ExpansionChanges = {
  minPlayers: number | null;
  maxPlayers: number | null;
  bestWith: number | null;
  time: GameDetails["time"];
  weight: number | null;
  /** The Modes it adds. */
  modes: Mode[];
};

export type ExpansionDetails = ExpansionChanges & { name: string };

/** An Expansion of a Game in the Library. `version` goes up with each change. */
export type Expansion = ExpansionDetails & { id: number; version: number };

export type ExpansionProblem =
  | { problem: "expansion-exists"; expansion: Expansion }
  | { problem: "expansion-changed"; by: string; expansion: Expansion }
  | { problem: "expansion-gone" };

const set = <T>(values: (T | null)[]) => values.filter((value) => value !== null);

/**
 * The Game as it plays with these Expansions: lowest fewest to highest most players, all their
 * Modes, the highest time and weight, and best with from the base unless exactly one sets it.
 */
export function combine(base: GameDetails, inPlay: ExpansionChanges[]): GameDetails {
  const all = [base, ...inPlay];
  const times = set(all.map((one) => one.time));
  const weights = set(all.map((one) => one.weight));
  const best = set(inPlay.map((one) => one.bestWith));
  return {
    name: base.name,
    minPlayers: Math.min(...set(all.map((one) => one.minPlayers))),
    maxPlayers: Math.max(...set(all.map((one) => one.maxPlayers))),
    bestWith: best.length === 1 ? best[0]! : base.bestWith,
    time: times.length ? { min: Math.max(...times.map((time) => time.min)), max: Math.max(...times.map((time) => time.max)) } : null,
    weight: weights.length ? Math.max(...weights) : null,
    modes: MODES.filter((mode) => all.some((one) => one.modes.includes(mode))),
  };
}

export type Changed = "players" | "bestWith" | "time" | "weight" | "modes";

/** What differs when the Game is played with this one Expansion. */
export function changedBy(base: GameDetails, expansion: ExpansionChanges): Changed[] {
  const alone = combine(base, []);
  const with_ = combine(base, [expansion]);
  const differs: Record<Changed, boolean> = {
    players: alone.minPlayers !== with_.minPlayers || alone.maxPlayers !== with_.maxPlayers,
    bestWith: alone.bestWith !== with_.bestWith,
    time: alone.time?.min !== with_.time?.min || alone.time?.max !== with_.time?.max,
    weight: alone.weight !== with_.weight,
    modes: alone.modes.length !== with_.modes.length,
  };
  return (Object.keys(differs) as Changed[]).filter((key) => differs[key]);
}
