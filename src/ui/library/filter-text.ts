// How what is asked of the Library, and what a Game needs to answer it, are written out.
import { active, type Filter, type Fit, type TimeLimit, type Wanted, type WeightBand } from "@/shared/find";
import type { Game } from "@/shared/library";
import { shortName } from "./expansion-text";
import { MODE_LABEL } from "./games";

export const TIME_LABEL: Record<TimeLimit, string> = { 30: "Under 30 min", 60: "Under an hour", 120: "Up to 2 h" };
export const WEIGHT_LABEL: Record<WeightBand, string> = { light: "Light", medium: "Medium", heavy: "Heavy" };

/** How loosening a filter is offered. */
export const ANY_LABEL: Record<Filter, string> = {
  name: "Clear the search",
  players: "Any number of players",
  time: "Any time",
  weight: "Any weight",
  modes: "Any Mode",
  rulebook: "With or without a Rulebook",
};

export const games = (n: number) => `${n} ${n === 1 ? "Game" : "Games"}`;
const players = (n: number) => `${n} ${n === 1 ? "player" : "players"}`;

const listed = (words: string[], last = "and") => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} ${last} ${words.at(-1)}`);

const modeWords = (wanted: Wanted) => listed(wanted.modes.map((mode) => MODE_LABEL[mode].toLowerCase()), "or");

/** The line above the list: "3 of 6 fit 5 players". */
export function countLine(wanted: Wanted, shown: number, all: number) {
  const phrase: Record<Filter, () => string> = {
    name: () => "",
    players: () => players(wanted.players!),
    time: () => TIME_LABEL[wanted.time!].toLowerCase(),
    weight: () => `${wanted.weight} weight`,
    modes: () => modeWords(wanted),
    rulebook: () => "with a Rulebook",
  };
  const on = active(wanted);
  const asked = on.map((filter) => phrase[filter]()).filter(Boolean);
  if (asked.length) return `${shown} of ${all} fit ${asked.join(", ")}`;
  return on.length ? `${shown} of ${games(all)}` : `${games(all)}, A to Z`;
}

/** "Nothing in the Library is co-op for 8 players." */
export function nothingLine(wanted: Wanted) {
  const called = wanted.name.trim() ? ` called “${wanted.name.trim()}”` : "";
  const kind = [wanted.weight, modeWords(wanted)].filter(Boolean).join(" ");
  const count = wanted.players === null ? "" : players(wanted.players);
  const time = wanted.time === null ? "" : ` ${TIME_LABEL[wanted.time].toLowerCase()}`;
  let rest = kind ? `is ${kind}${count && ` for ${count}`}${time}` : count ? `plays with ${count}${time}` : time && `plays${time}`;
  if (wanted.rulebook) rest = rest ? `${rest}, with a Rulebook` : "has a Rulebook";
  return `Nothing${called} in the Library ${rest}.`;
}

const UNSURE = { time: "time", weight: "weight", modes: "Modes" };

/** "Needs Riverfolk and Underworld". */
export const needsLine = (game: Game, { needs }: Fit) => (needs.length ? `Needs ${listed(needs.map((one) => shortName(one.name, game.name)))}` : "");

/** "Time and weight not set, so it may fit". */
export function unsureLine({ unsure }: Fit) {
  const line = listed(unsure.map((detail) => UNSURE[detail]));
  return line && `${line[0]!.toUpperCase()}${line.slice(1)} not set, so it may fit`;
}
