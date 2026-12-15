import { tidyName } from "../../shared/members.ts";
import { GAME_NAME_MAX, MODES, type GameDetails } from "../../shared/library.ts";

const count = (value: unknown, most: number): value is number => Number.isInteger(value) && (value as number) >= 1 && (value as number) <= most;

const PLAYERS_MAX = 999;
const MINUTES_MAX = 100_000;

/** The details a phone sent, tidied; null when they don't make sense. Anything left out is "not set". */
export function readDetails(body: Record<string, unknown>): GameDetails | null {
  const { name, minPlayers, maxPlayers, bestWith = null, time = null, weight = null, modes = [] } = body;
  if (typeof name !== "string" || !tidyName(name) || tidyName(name).length > GAME_NAME_MAX) return null;
  if (!count(minPlayers, PLAYERS_MAX) || !count(maxPlayers, PLAYERS_MAX) || minPlayers > maxPlayers) return null;
  if (bestWith !== null && !count(bestWith, PLAYERS_MAX)) return null;
  if (weight !== null && !(typeof weight === "number" && weight >= 1 && weight <= 5)) return null;
  let minutes: GameDetails["time"] = null;
  if (time !== null) {
    const { min, max } = time as Record<string, unknown>;
    if (!count(min, MINUTES_MAX) || !count(max, MINUTES_MAX) || min > max) return null;
    minutes = { min, max };
  }
  if (!Array.isArray(modes) || !modes.every((mode) => (MODES as readonly unknown[]).includes(mode))) return null;
  return { name: tidyName(name), minPlayers, maxPlayers, bestWith, time: minutes, weight, modes: MODES.filter((mode) => modes.includes(mode)) };
}
