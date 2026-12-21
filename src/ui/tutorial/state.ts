"use client";
// The Tutorial being played, as this phone hears of it, and what a Member does to it.
import { useCallback, useState, useSyncExternalStore } from "react";
import type { PlayingNow, PlayProblem, PlayState } from "@/shared/play";
import { call, CANT_REACH } from "../api";
import { useLaptop, useLive } from "../live";
import { useSignIn } from "../signed-in";

/** Undefined until the laptop has said. */
export const usePlayingNow = () => useLive<PlayingNow | null>("play");
export const usePlay = (gameId: number) => useLive<PlayState>(`play:${gameId}`);

const SAID: Record<PlayProblem["problem"], string> = {
  "tutorial-open": "A Tutorial is already being played.",
  "tutorial-gone": "That round has ended.",
  "not-the-leader": "Only the leader can do that.",
  "tutorial-moved": "The table has already moved on.",
  "no-round": "This Tutorial has no first round to play.",
  "no-such-step": "That step isn't in the Tutorial any more.",
};

/**
 * Sends a change to the round. `send` answers true when the laptop took it; why not stays in
 * `problem` until the next try. Nothing is sent while the laptop is out of reach.
 */
export function usePlaySend() {
  const { lost } = useLaptop();
  const [problem, setProblem] = useState<string>();
  const send = useCallback(
    async (path: string, body: object) => {
      if (lost) return false;
      setProblem(undefined);
      try {
        const answer = await call<Partial<PlayProblem>>(
          "POST",
          `/api/tutorial/${path}`,
          body,
        );
        if (answer.status < 300) return true;
        // A 401 has raised the sign-in sheet, which says why.
        if (answer.status !== 401)
          setProblem(
            (answer.body.problem && SAID[answer.body.problem]) ||
              "The laptop didn't take that. Try again.",
          );
      } catch {
        setProblem(CANT_REACH);
      }
      return false;
    },
    [lost],
  );
  return { send, problem, lost };
}

// The round this phone has stepped out of: kept for the tab, so that a reload doesn't pull it back in.
const KEY = "gamenight:left-tutorial";
const listeners = new Set<() => void>();
const read = () => {
  try {
    return Number(sessionStorage.getItem(KEY)) || null;
  } catch {
    return null;
  }
};
export function leaveRound(id: number | null) {
  try {
    if (id === null) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, String(id));
  } catch {}
  listeners.forEach((listener) => listener());
}
/** The id of the round this phone left, if any. */
export const useLeft = () =>
  useSyncExternalStore(
    (listener) => (
      listeners.add(listener),
      () => void listeners.delete(listener)
    ),
    read,
    () => null,
  );

/** The flags on a Game's steps as this Member sees them, and a way to raise or take back their own. */
export function useFlagging(
  gameId: number,
  flags: PlayState["flags"] | undefined,
) {
  const { send } = usePlaySend();
  const { me } = useSignIn();
  return {
    of(lesson: number, step: number) {
      const flag = flags?.find(
        (one) => one.lesson === lesson && one.step === step,
      );
      return {
        mine: flag?.mine ?? false,
        others: flag ? flag.by.filter((name) => name !== me.member.name) : [],
      };
    },
    toggle: (lesson: number, step: number) =>
      send("flag", {
        gameId,
        lesson,
        step,
        on: !flags?.find((one) => one.lesson === lesson && one.step === step)
          ?.mine,
      }),
  };
}
