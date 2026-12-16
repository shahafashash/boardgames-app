// What an Expansion changes while it is being typed. A blank is "no change".
import type { ExpansionChanges, ExpansionDetails } from "@/shared/expansions";
import { MODES, type Mode } from "@/shared/library";
import { players, readTimeAndWeight } from "./draft";
import { rangeText } from "./games";

export type ExpansionDraft = { minPlayers: string; maxPlayers: string; bestWith: string; time: string; weight: string; modes: Mode[] };

export const noChangeDraft: ExpansionDraft = { minPlayers: "", maxPlayers: "", bestWith: "", time: "", weight: "", modes: [] };

const filled = (value: number | null) => (value === null ? "" : String(value));

export const draftOfChanges = (changes: ExpansionChanges): ExpansionDraft => ({
  minPlayers: filled(changes.minPlayers),
  maxPlayers: filled(changes.maxPlayers),
  bestWith: filled(changes.bestWith),
  time: changes.time ? rangeText(changes.time.min, changes.time.max) : "",
  weight: filled(changes.weight),
  modes: changes.modes,
});

/** The changes typed, or what to fix. The laptop checks them again. */
export function readChanges(draft: ExpansionDraft, name: string): { details: ExpansionDetails } | { wrong: string } {
  if (!name.trim()) return { wrong: "Type the Expansion's name." };
  const count = (text: string) => (text.trim() ? players(text) : null);
  const [minPlayers, maxPlayers, bestWith] = [count(draft.minPlayers), count(draft.maxPlayers), count(draft.bestWith)];
  if ((draft.minPlayers.trim() && minPlayers === null) || (draft.maxPlayers.trim() && maxPlayers === null)) return { wrong: "Players are a number, like 6." };
  if (minPlayers !== null && maxPlayers !== null && minPlayers > maxPlayers) return { wrong: "The fewest players can't be more than the most." };
  if (draft.bestWith.trim() && bestWith === null) return { wrong: "Best with is a number of players." };
  const read = readTimeAndWeight(draft);
  if ("wrong" in read) return read;
  return { details: { name: name.trim(), minPlayers, maxPlayers, bestWith, ...read, modes: MODES.filter((mode) => draft.modes.includes(mode)) } };
}
