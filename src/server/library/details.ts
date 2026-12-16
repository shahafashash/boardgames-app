import { tidyName } from "../../shared/members.ts";
import { EXPANSION_NAME_MAX, type ExpansionDetails } from "../../shared/expansions.ts";
import { GAME_NAME_MAX, MODES, type GameDetails } from "../../shared/library.ts";

const count = (value: unknown, most: number): value is number => Number.isInteger(value) && (value as number) >= 1 && (value as number) <= most;

const PLAYERS_MAX = 999;
const MINUTES_MAX = 100_000;

const tidied = (value: unknown, most: number) => {
  const name = typeof value === "string" ? tidyName(value) : "";
  return name && name.length <= most ? name : null;
};

/** What a Game and an Expansion both say, tidied; null when it doesn't make sense. Left out is null. */
function readValues(body: Record<string, unknown>) {
  const { minPlayers = null, maxPlayers = null, bestWith = null, time = null, weight = null, modes = [] } = body;
  if (minPlayers !== null && !count(minPlayers, PLAYERS_MAX)) return null;
  if (maxPlayers !== null && !count(maxPlayers, PLAYERS_MAX)) return null;
  if (minPlayers !== null && maxPlayers !== null && minPlayers > maxPlayers) return null;
  if (bestWith !== null && !count(bestWith, PLAYERS_MAX)) return null;
  if (weight !== null && !(typeof weight === "number" && weight >= 1 && weight <= 5)) return null;
  let minutes: GameDetails["time"] = null;
  if (time !== null) {
    const { min, max } = time as Record<string, unknown>;
    if (!count(min, MINUTES_MAX) || !count(max, MINUTES_MAX) || min > max) return null;
    minutes = { min, max };
  }
  if (!Array.isArray(modes) || !modes.every((mode) => (MODES as readonly unknown[]).includes(mode))) return null;
  return { minPlayers, maxPlayers, bestWith, time: minutes, weight, modes: MODES.filter((mode) => modes.includes(mode)) };
}

/** The details a phone sent, tidied; null when they don't make sense. Anything left out is "not set". */
export function readDetails(body: Record<string, unknown>): GameDetails | null {
  const name = tidied(body.name, GAME_NAME_MAX);
  const values = readValues(body);
  if (!name || !values || values.minPlayers === null || values.maxPlayers === null) return null;
  return { name, ...values, minPlayers: values.minPlayers, maxPlayers: values.maxPlayers };
}

/** An Expansion as a phone sent it, tidied; anything left out is "no change". */
export function readExpansion(body: Record<string, unknown>): ExpansionDetails | null {
  const name = tidied(body.name, EXPANSION_NAME_MAX);
  const values = readValues(body);
  return name && values ? { name, ...values } : null;
}

/** The names of the Expansions ticked while adding a Game; null when they aren't names. */
export function readExpansionNames(value: unknown = []): string[] | null {
  if (!Array.isArray(value)) return null;
  const names = value.map((name) => tidied(name, EXPANSION_NAME_MAX));
  return names.every((name) => name !== null) ? names : null;
}
