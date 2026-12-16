// The order of the laptop's table, by whichever column was tapped.
import type { Found } from "@/shared/find";
import { MODE_LABEL } from "./games";

export type Column = "name" | "players" | "time" | "weight" | "modes" | "rules";
export type Order = { by: Column; down: boolean };

/** What a column sorts a Game by; null is "not set", which goes last either way. */
function key({ game }: Found, by: Column, rulebooks: ReadonlySet<number>): (string | number)[] | null {
  if (by === "players") return [game.minPlayers, game.maxPlayers];
  if (by === "time") return game.time && [game.time.min, game.time.max];
  if (by === "weight") return game.weight === null ? null : [game.weight];
  if (by === "modes") return game.modes.length ? [game.modes.map((mode) => MODE_LABEL[mode]).join(", ")] : null;
  // Those with a Rulebook come first.
  if (by === "rules") return [rulebooks.has(game.id) ? 0 : 1];
  return [game.name];
}

function compare(a: (string | number)[], b: (string | number)[]) {
  for (const [i, value] of a.entries()) {
    const other = b[i]!;
    const step = typeof value === "number" ? value - (other as number) : value.localeCompare(other as string, "en");
    if (step) return step;
  }
  return 0;
}

/** `found` comes A to Z, which stays the order among equals. */
export function sorted(found: Found[], { by, down }: Order, rulebooks: ReadonlySet<number>) {
  return found.toSorted((a, b) => {
    const [first, second] = [key(a, by, rulebooks), key(b, by, rulebooks)];
    if (!first || !second) return Number(!first) - Number(!second);
    return compare(first, second) * (down ? -1 : 1);
  });
}
