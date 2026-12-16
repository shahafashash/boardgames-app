"use client";
// Which Games have a Rulebook, as a phone sees it.
import { useEffect, useState } from "react";
import { call } from "../api";
import { useSignIn } from "../signed-in";

/** Their ids; undefined while loading, and none while the laptop can't be reached. */
export function useRulebookGames() {
  const { me } = useSignIn();
  const [ids, setIds] = useState<ReadonlySet<number>>();
  useEffect(() => {
    call<{ games: number[] }>("GET", "/api/rulebooks/games").then(
      ({ status, body }) => status !== 401 && setIds(new Set(status === 200 ? body.games : [])),
      () => setIds(new Set()),
    );
  }, [me.until]);
  return ids;
}
