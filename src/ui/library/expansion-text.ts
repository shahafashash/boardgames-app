// How what an Expansion changes is written out.
import { changedBy, combine, type Changed, type Expansion } from "@/shared/expansions";
import type { Game } from "@/shared/library";
import { MODE_LABEL, playersText, rangeText, timeText, weightText } from "./games";

/** "Root: The Homeland Expansion" is "Homeland" on Root's own page. */
export function shortName(name: string, gameName: string) {
  const own = name.toLowerCase().startsWith(`${gameName.toLowerCase()}: `) ? name.slice(gameName.length + 2) : name;
  return own.replace(/^The /, "").replace(/ Expansion$/, "") || name;
}

/** "(2–6 with Homeland)", for one detail, over every Expansion that changes it; "" when none does. */
export function note(game: Game, detail: Changed) {
  const parts = game.expansions
    .filter((expansion) => changedBy(game, expansion).includes(detail))
    .map((expansion) => {
      const played = combine(game, [expansion]);
      const value = {
        players: () => playersText(played),
        bestWith: () => String(played.bestWith),
        time: () => timeText(played)!,
        weight: () => weightText(played)!,
        modes: () => `also ${played.modes.filter((mode) => !game.modes.includes(mode)).map((mode) => MODE_LABEL[mode]).join(", ")}`,
      }[detail]();
      return `${value} with ${shortName(expansion.name, game.name)}`;
    });
  return parts.length ? ` (${parts.join(", ")})` : "";
}

/** What an Expansion says it changes, as one line; "" when it says nothing. */
export function saysLine(expansion: Expansion) {
  const { minPlayers, maxPlayers, bestWith, time, weight, modes } = expansion;
  return [
    minPlayers !== null && maxPlayers !== null ? `${rangeText(minPlayers, maxPlayers)} players` : maxPlayers !== null ? `up to ${maxPlayers} players` : minPlayers !== null ? `from ${minPlayers} players` : null,
    bestWith !== null ? `best ${bestWith}` : null,
    time ? `${rangeText(time.min, time.max)} min` : null,
    weight !== null ? `weight ${weight.toFixed(2)}` : null,
    modes.length ? `adds ${modes.map((mode) => MODE_LABEL[mode]).join(", ")}` : null,
  ]
    .filter((part) => part !== null)
    .join(" · ");
}
