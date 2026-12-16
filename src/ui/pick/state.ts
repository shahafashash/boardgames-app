"use client";
// The Pick as this phone hears of it, and what a Member does to it.
import { useEffect, useRef, useState } from "react";
import type { EndedPick, PickProblem, PickState, Results } from "@/shared/pick";
import { call, CANT_REACH } from "../api";
import { useLaptop, useLive } from "../live";
import { useSignIn } from "../signed-in";

/** Undefined until the laptop has said. */
export const usePick = () => useLive<PickState>("pick");

const SAID: Record<PickProblem["problem"], string> = {
  "pick-open": "A Pick is already open.",
  "pick-gone": "That Pick has ended.",
  "not-the-starter": "Only the Member who started the Pick can do that.",
  "pick-moved": "The Pick has already moved on.",
  "shortlist-full": "The shortlist holds six Games.",
  "does-not-fit": "That Game doesn't fit this Pick.",
  "not-yours": "Only the Member who nominated it can take it back.",
  "nothing-shortlisted": "Nominate a Game first.",
  "not-a-ballot": "That vote doesn't fit the shortlist. Try again.",
  "already-voted": "Your vote is already locked.",
  "no-votes": "Nobody has locked a vote yet.",
};

/**
 * Sends changes to the open Pick. `send` answers true when the laptop took it; why not stays in
 * `problem` until the next try. Nothing is sent while the laptop is out of reach.
 */
export function usePickSend() {
  const { lost } = useLaptop();
  const [problem, setProblem] = useState<string>();
  async function send(path: string, body: object) {
    if (lost) return false;
    setProblem(undefined);
    try {
      const answer = await call<Partial<PickProblem>>("POST", path ? `/api/pick/${path}` : "/api/pick", body);
      if (answer.status < 300) return true;
      // A 401 has raised the sign-in sheet, which says why.
      if (answer.status !== 401) setProblem((answer.body.problem && SAID[answer.body.problem]) || "The laptop didn't take that. Try again.");
    } catch {
      setProblem(CANT_REACH);
    }
    return false;
  }
  return { send, problem, lost };
}

export const closedLine = (by: string) => `${by} closed the Pick. Nothing was chosen.`;

/** "Root and Spirit Island tie on 9." */
export function tieLine({ rows, tied }: Results) {
  const names = rows.filter((row) => tied.includes(row.id)).map((row) => row.name);
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)} tie on ${rows[0]!.score}.`;
}

/** How the winner won: "won the tie on the Wheel · 9 points". */
export function wonLine({ results }: Extract<EndedPick, { outcome: "won" }>) {
  if (!results) return "won on the Wheel";
  const score = results.rows[0]!.score;
  const unit = results.way === "ranked" ? "point" : "vote";
  return `${results.tied.length ? "won the tie on the Wheel" : "won the Vote"} · ${score} ${unit}${score === 1 ? "" : "s"}`;
}

/** Tells every page when a Pick opens, and when one is closed with nothing chosen. */
export function usePickNews() {
  const state = usePick();
  const { me, say } = useSignIn();
  const before = useRef<number | null>(undefined);
  useEffect(() => {
    if (!state) return;
    const was = before.current;
    before.current = state.open?.id ?? null;
    // What was already so when this page opened is not news.
    if (was === undefined) return;
    if (was !== null && state.last?.id === was && state.last.outcome === "closed") say(closedLine(state.last.startedBy));
    else if (state.open && state.open.id !== was && state.open.starter.id !== me.member.id) say(`${state.open.starter.name} started a Pick`);
  }, [state, me.member.id, say]);
}
