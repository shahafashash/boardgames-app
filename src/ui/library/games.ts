"use client";
// The Library as a phone sees it, and how a Game's details are written out.
import { useCallback, useEffect, useState } from "react";
import type { Game, GameDetails, LibraryProblem, Mode } from "@/shared/library";
import { nameKey, type Problem } from "@/shared/members";
import { call } from "../api";
import { useSignIn } from "../signed-in";

/** Every Game, A to Z; undefined while loading. */
export function useGames() {
  const { me } = useSignIn();
  const [games, setGames] = useState<Game[] | "unreachable">();
  const fetchGames = useCallback(() => {
    call<{ games: Game[] }>("GET", "/api/games").then(
      // A 401 raises the sign-in sheet; the screen underneath stays as it was.
      ({ status, body }) => status !== 401 && setGames(status === 200 ? body.games : "unreachable"),
      () => setGames("unreachable"),
    );
  }, []);
  // Again after signing in once more.
  useEffect(fetchGames, [fetchGames, me.until]);
  const load = () => {
    setGames(undefined);
    fetchGames();
  };
  return { games, load };
}

/** What the laptop said to a change: the Game, or why not. */
export type Answer = { game?: Game } & Partial<LibraryProblem | Problem>;

export const sendGame = (path: "/api/games" | "/api/games/edit" | "/api/games/remove", body: object) => call<Answer>("POST", path, body);

export const sameName = (games: Game[], name: string, but?: number) => games.find((game) => game.id !== but && nameKey(game.name) === nameKey(name));

export const MODE_LABEL: Record<Mode, string> = { competitive: "Competitive", coop: "Co-op", solo: "Solo" };

export const rangeText = (min: number, max: number) => (min === max ? `${min}` : `${min}–${max}`);
export const playersText = (game: GameDetails) => rangeText(game.minPlayers, game.maxPlayers);
export const timeText = (game: GameDetails) => (game.time ? `${rangeText(game.time.min, game.time.max)} min` : null);
export const weightText = (game: GameDetails, places = 2) => game.weight?.toFixed(places) ?? null;

export const NOT_SET = "not set";

/** The one line under a name: "2–4 players · 60–90 min · weight 2.9". */
export const statsLine = (game: GameDetails) =>
  [`${playersText(game)} pl`, timeText(game) ?? `time ${NOT_SET}`, weightText(game, 1) ?? `weight ${NOT_SET}`].join(" · ");
