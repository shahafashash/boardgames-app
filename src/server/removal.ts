import "server-only";
import { deleteExpansion, deleteGame, requireGame, type Game } from "./library";
import { removeLeftoverRulebookFiles, rulebooksGoingWith } from "./rulebooks";
import { threadsGoingWith } from "./threads";

/**
 * Removing a Game or an Expansion from the Library, and the confirmation
 * listing what goes with a Game. It sits above the Library, Rulebooks and
 * Threads so that none of them needs to know about the others' removal.
 */

export type Removal = {
  game: Game;
  goesWith: {
    expansions: { id: number; name: string }[];
    rulebooks: { id: number; name: string }[];
    threads: { id: number; question: string }[];
  };
};

/** What goes when this Game is removed, for the confirmation. */
export function removalOf(id: number): Removal {
  const game = requireGame(id);
  const expansions = game.expansions.map(({ id, name }) => ({ id, name }));
  return { game, goesWith: { expansions, rulebooks: rulebooksGoingWith(id), threads: threadsGoingWith(id) } };
}

/** Remove a Game and everything its Removal lists. Any Member may. */
export function removeGame(id: number): void {
  deleteGame(id);
  removeLeftoverRulebookFiles();
}

/** Remove an Expansion from its base Game, with its Rulebook. Any Member may. */
export function removeExpansion(id: number): void {
  deleteExpansion(id);
  removeLeftoverRulebookFiles();
}
