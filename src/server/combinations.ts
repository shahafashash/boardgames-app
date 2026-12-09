import "server-only";

// How a base Game plays with Expansions in play: the spec's fixed rules for
// combining them, every combination of a Game's Expansions, and the display
// strings (with per-Expansion notes) phones show. Pure: no storage here.

/** The ways a Game can be played, in the order the app lists them. */
export const MODES = ["competitive", "co-op", "solo"] as const;
export type Mode = (typeof MODES)[number];

/** What a Game supports when played: the base's details, or combined with Expansions. */
export type Played = {
  minPlayers: number;
  maxPlayers: number;
  bestPlayers: number | null;
  playTime: number | null; // minutes
  complexity: number | null; // 1–5
  modes: Mode[];
};

/**
 * What an Expansion changes, as the resulting value when played with its base
 * Game (`null` = no change), plus the Modes it adds.
 */
export type Changes = {
  name: string;
  minPlayers: number | null;
  maxPlayers: number | null;
  bestPlayers: number | null;
  playTime: number | null;
  complexity: number | null;
  modes: Mode[];
};

/** How each detail reads on a phone, with "not set" for missing ones. */
export type Display = Record<"players" | "bestPlayers" | "playTime" | "complexity" | "modes", string>;

export const NOT_SET = "not set";

const highest = (values: (number | null)[]) => {
  const set = values.filter((v): v is number => v !== null);
  return set.length === 0 ? null : Math.max(...set);
};

/**
 * The base Game played with these Expansions in play, by the fixed rules:
 * players from the lowest minimum to the highest maximum; Modes the union;
 * play time and complexity the highest; best count the base's, unless
 * exactly one Expansion in play sets it.
 */
export function combine(base: Played, inPlay: readonly Changes[]): Played {
  const setsBest = inPlay.filter((e) => e.bestPlayers !== null);
  const modes = new Set([...base.modes, ...inPlay.flatMap((e) => e.modes)]);
  return {
    minPlayers: Math.min(base.minPlayers, ...inPlay.map((e) => e.minPlayers ?? base.minPlayers)),
    maxPlayers: Math.max(base.maxPlayers, ...inPlay.map((e) => e.maxPlayers ?? base.maxPlayers)),
    bestPlayers: setsBest.length === 1 ? setsBest[0].bestPlayers : base.bestPlayers,
    playTime: highest([base.playTime, ...inPlay.map((e) => e.playTime)]),
    complexity: highest([base.complexity, ...inPlay.map((e) => e.complexity)]),
    modes: MODES.filter((m) => modes.has(m)),
  };
}

/** One way to play a base Game: the Expansions in play and the result. */
export type Combination<E extends Changes> = { expansions: E[]; played: Played };

/**
 * Every way to play a base Game with its Expansions: the base alone first,
 * then combinations with fewer Expansions before ones with more.
 */
export function combinations<E extends Changes>(base: Played, expansions: readonly E[]): Combination<E>[] {
  const subsets: E[][] = [[]];
  for (const expansion of expansions) {
    for (const subset of [...subsets]) subsets.push([...subset, expansion]);
  }
  return subsets
    .sort((a, b) => a.length - b.length)
    .map((inPlay) => ({ expansions: inPlay, played: combine(base, inPlay) }));
}

/**
 * The first way to play a base Game that fits a filter (base alone, else the
 * fewest Expansions), naming the Expansions it needs; `undefined` if none
 * fits. This is how a Pick matches a Game when "any combination" of its
 * Expansions may fit.
 */
export function fittingCombination<E extends Changes>(
  base: Played,
  expansions: readonly E[],
  fits: (played: Played) => boolean,
): Combination<E> | undefined {
  return combinations(base, expansions).find((c) => fits(c.played));
}

// ---- Display ----

const players = (min: number, max: number) => (min === max ? `${min}` : `${min}–${max}`);

/** How a Game reads on a phone, without notes. */
export function display(played: Played): Display {
  return {
    players: players(played.minPlayers, played.maxPlayers),
    bestPlayers: played.bestPlayers === null ? NOT_SET : `${played.bestPlayers}`,
    playTime: played.playTime === null ? NOT_SET : `${played.playTime} min`,
    complexity: played.complexity === null ? NOT_SET : `${played.complexity} / 5`,
    modes: played.modes.length === 0 ? NOT_SET : played.modes.join(", "),
  };
}

/**
 * A base Game's display, with a note for each detail an Expansion changes,
 * e.g. players "2–4 (2–6 with Homeland)". Each note is the base played with
 * that one Expansion; for Modes it names the Modes added. Expansions that
 * change nothing get no note.
 */
export function displayWithNotes(base: Played, expansions: readonly Changes[]): Display {
  const plain = display(base);
  const notes: Record<keyof Display, string[]> = { players: [], bestPlayers: [], playTime: [], complexity: [], modes: [] };
  for (const expansion of expansions) {
    const played = combine(base, [expansion]);
    const withIt = display(played);
    for (const key of Object.keys(notes) as (keyof Display)[]) {
      if (withIt[key] === plain[key]) continue;
      const value =
        key === "modes" ? `adds ${played.modes.filter((m) => !base.modes.includes(m)).join(", ")}` : withIt[key];
      notes[key].push(`${value} with ${expansion.name}`);
    }
  }
  const noted = { ...plain };
  for (const key of Object.keys(notes) as (keyof Display)[]) {
    if (notes[key].length > 0) noted[key] = `${plain[key]} (${notes[key].join("; ")})`;
  }
  return noted;
}

/** What an Expansion changes, as phones read it: "no change" where it changes nothing. */
export function displayChanges(changes: Changes): Display {
  const NO_CHANGE = "no change";
  return {
    players:
      changes.minPlayers === null || changes.maxPlayers === null ? NO_CHANGE : players(changes.minPlayers, changes.maxPlayers),
    bestPlayers: changes.bestPlayers === null ? NO_CHANGE : `${changes.bestPlayers}`,
    playTime: changes.playTime === null ? NO_CHANGE : `${changes.playTime} min`,
    complexity: changes.complexity === null ? NO_CHANGE : `${changes.complexity} / 5`,
    modes: changes.modes.length === 0 ? NO_CHANGE : `adds ${changes.modes.join(", ")}`,
  };
}
