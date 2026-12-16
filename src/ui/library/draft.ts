// A Game's details while they are being typed.
import { MODES, type Game, type GameDetails, type ListedGame, type Mode } from "@/shared/library";

export type Draft = { name: string; minPlayers: string; maxPlayers: string; bestWith: string; time: string; weight: string; modes: Mode[] };

export const emptyDraft: Draft = { name: "", minPlayers: "", maxPlayers: "", bestWith: "", time: "", weight: "", modes: [] };

export const draftOf = (game: GameDetails): Draft => ({
  name: game.name,
  minPlayers: String(game.minPlayers),
  maxPlayers: String(game.maxPlayers),
  bestWith: game.bestWith === null ? "" : String(game.bestWith),
  time: !game.time ? "" : game.time.min === game.time.max ? String(game.time.min) : `${game.time.min}–${game.time.max}`,
  weight: game.weight === null ? "" : String(game.weight),
  modes: game.modes,
});

const filled = (value: number | null) => (value === null ? "" : String(value));

/** The list's details, ready to change. What it doesn't say is left blank. */
export const draftFromList = (game: ListedGame): Draft => ({
  ...draftOf({ ...game, minPlayers: game.minPlayers ?? 0, maxPlayers: game.maxPlayers ?? 0 }),
  minPlayers: filled(game.minPlayers),
  maxPlayers: filled(game.maxPlayers),
});

export const players = (text: string) => (/^\s*\d{1,3}\s*$/.test(text) && Number(text) >= 1 ? Number(text) : null);

/** The time and weight typed, each null when left blank, or what to fix. */
export function readTimeAndWeight(draft: { time: string; weight: string }): { time: GameDetails["time"]; weight: number | null } | { wrong: string } {
  let time: GameDetails["time"] = null;
  if (draft.time.trim()) {
    const found = draft.time.match(/^\s*(\d{1,5})\s*(?:[-–—]\s*(\d{1,5})\s*)?$/);
    const min = Number(found?.[1]);
    const max = Number(found?.[2] ?? found?.[1]);
    if (!found || min < 1 || min > max) return { wrong: "Type the time in minutes, like 45 or 30–60." };
    time = { min, max };
  }

  const typed = draft.weight.trim().replace(",", ".");
  const weight = typed ? Number(typed) : null;
  if (weight !== null && !(weight >= 1 && weight <= 5)) return { wrong: "Weight goes from 1 to 5." };
  return { time, weight };
}

/** The details typed, or what to fix. The laptop checks them again. */
export function readDraft(draft: Draft): { details: GameDetails } | { wrong: string } {
  const name = draft.name.trim();
  if (!name) return { wrong: "Type the Game's name." };
  const minPlayers = players(draft.minPlayers);
  const maxPlayers = players(draft.maxPlayers);
  if (minPlayers === null || maxPlayers === null) return { wrong: "Type the fewest and most players." };
  if (minPlayers > maxPlayers) return { wrong: "The fewest players can't be more than the most." };

  const bestWith = draft.bestWith.trim() ? players(draft.bestWith) : null;
  if (draft.bestWith.trim() && bestWith === null) return { wrong: "Best with is a number of players." };

  const read = readTimeAndWeight(draft);
  if ("wrong" in read) return read;
  const { time, weight } = read;

  return { details: { name, minPlayers, maxPlayers, bestWith, time, weight, modes: MODES.filter((mode) => draft.modes.includes(mode)) } };
}
