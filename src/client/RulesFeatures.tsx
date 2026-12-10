"use client";

// Rule search and Questions need an accepted Rulebook (the Game's for the
// rules features, an Expansion's for it to be "in play"). These say so
// plainly, with the way to attach one, instead of failing after a submit.

import Link from "next/link";
import type { Game } from "./api";

/** Shown in place of search or the Question box while the Game has no accepted Rulebook. */
export function NeedsRulebook({ game, what }: { game: Game; what: string }) {
  return (
    <p role="status">
      {what} needs {game.name}&apos;s Rulebook, attached and its outline accepted.{" "}
      <Link href={`/library/${game.id}/rulebook`}>Attach or review the Rulebook</Link>
    </p>
  );
}

/** Tick the Expansions in play: only those with an accepted Rulebook; the others are named, with where to attach one. */
export function ExpansionsInPlay({ game, inPlay, toggle }: { game: Game; inPlay: number[]; toggle: (expansionId: number) => void }) {
  const ready = game.expansions.filter((e) => e.rulesFeatures);
  const waiting = game.expansions.filter((e) => !e.rulesFeatures);
  if (game.expansions.length === 0) return null;
  return (
    <fieldset>
      <legend>Expansions in play</legend>
      {ready.map((e) => (
        <label key={e.id}>
          <input type="checkbox" checked={inPlay.includes(e.id)} onChange={() => toggle(e.id)} /> {e.name}
        </label>
      ))}
      {waiting.length > 0 && (
        <p>
          <small>
            Need an accepted Rulebook to be in play:{" "}
            {waiting.map((e, i) => (
              <span key={e.id}>
                {i > 0 && ", "}
                <Link href={`/library/${game.id}/expansions/${e.id}/rulebook`}>{e.name}</Link>
              </span>
            ))}
          </small>
        </p>
      )}
    </fieldset>
  );
}
