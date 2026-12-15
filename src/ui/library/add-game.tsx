"use client";
// Adding a Game, in the step flow. Today it is one step; finding it in the list, Expansions and the
// Rulebook become further steps around it, sharing the draft.
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Game } from "@/shared/library";
import { CANT_REACH } from "../api";
import { Flow, StepHeading } from "../flow";
import { useSignIn } from "../signed-in";
import { DetailsFields } from "./details-fields";
import { emptyDraft, readDraft } from "./draft";
import { AlreadyThere } from "./exists";
import { sameName, sendGame, useGames } from "./games";

const steps = ["Details"];

export function AddGame() {
  const router = useRouter();
  const { say } = useSignIn();
  const { games } = useGames();
  const [draft, setDraft] = useState(emptyDraft);
  const [problem, setProblem] = useState<string>();
  const [taken, setTaken] = useState<Game>();
  const [busy, setBusy] = useState(false);

  const existing = sameName(Array.isArray(games) ? games : [], draft.name) ?? (taken && sameName([taken], draft.name));

  async function add() {
    if (existing) return setProblem(undefined);
    const read = readDraft(draft);
    if ("wrong" in read) return setProblem(read.wrong);
    setBusy(true);
    setProblem(undefined);
    try {
      const { status, body } = await sendGame("/api/games", read.details);
      if (status === 201) {
        say(`${body.game!.name} is in the Library`);
        return router.replace("/library");
      }
      // A 401 has raised the sign-in sheet, which says why; what was typed stays.
      if (status === 401) setProblem(undefined);
      else if (body.problem === "game-exists") setTaken(body.game);
      else setProblem("The laptop didn't take that. Check the details and try again.");
    } catch {
      setProblem(CANT_REACH);
    }
    setBusy(false);
  }

  return (
    <Flow title="Add a Game" steps={steps} at={0} closeLabel="Close without adding" onClose={() => router.replace("/library")} next="Add a Game" onNext={add} busy={busy} problem={problem}>
      <StepHeading sub="Only the name and player count are required.">Which Game?</StepHeading>
      <DetailsFields draft={draft} onChange={setDraft} underName={existing && <AlreadyThere game={existing} />} />
    </Flow>
  );
}
