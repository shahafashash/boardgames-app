"use client";
// The Game on the table, as this phone hears of it, and changing it.
import { useEffect, useRef, useState } from "react";
import type { NowPlaying, NowPlayingProblem } from "@/shared/now-playing";
import { call } from "../api";
import { shortName } from "../library/expansion-text";
import { useLive } from "../live";

/** Null when nothing is on the table; undefined until the laptop has said. */
export const useNowPlaying = () => useLive<NowPlaying | null>("now-playing");

export const setTable = (path: "/api/now-playing" | "/api/now-playing/expansions", gameId: number, expansions: number[]) =>
  call<Partial<NowPlayingProblem>>("POST", path, { gameId, expansions });

/** "Riverfolk · Underworld", for the Expansions in play; "" when there are none. */
export const inPlayText = ({ game, inPlay }: NowPlaying) =>
  game.expansions
    .filter((expansion) => inPlay.includes(expansion.id))
    .map((expansion) => shortName(expansion.name, game.name))
    .join(" · ");

/** True for a while after the table changes under this page. */
export function useJustPut(table: NowPlaying | null | undefined) {
  const [fresh, setFresh] = useState(false);
  const before = useRef<string | null>(undefined);
  const key = table === undefined ? undefined : (table?.since ?? null);
  useEffect(() => {
    if (key === undefined) return;
    if (before.current !== undefined && before.current !== key) setFresh(true);
    before.current = key;
    const settle = setTimeout(() => setFresh(false), 60_000);
    return () => clearTimeout(settle);
  }, [key]);
  return fresh;
}
