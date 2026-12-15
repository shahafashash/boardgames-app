"use client";
// Edit details: the Details step on its own.
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Game } from "@/shared/library";
import { CANT_REACH } from "../api";
import { Flow, StepHeading } from "../flow";
import { useSignIn } from "../signed-in";
import { DetailsFields } from "./details-fields";
import { draftOf, readDraft } from "./draft";
import { AlreadyThere } from "./exists";
import { sameName, sendGame } from "./games";

export function EditGame({ game, games }: { game: Game; games: Game[] }) {
  const router = useRouter();
  const { say } = useSignIn();
  const [seen, setSeen] = useState(game);
  const [draft, setDraft] = useState(() => draftOf(game));
  const [problem, setProblem] = useState<string>();
  const [taken, setTaken] = useState<Game>();
  const [busy, setBusy] = useState(false);
  const back = () => router.replace(`/library/${game.id}?tab=about`);

  const others = taken ? [...games, taken] : games;
  const existing = sameName(others, draft.name, game.id);

  async function save() {
    if (existing) return setProblem(undefined);
    const read = readDraft(draft);
    if ("wrong" in read) return setProblem(read.wrong);
    setBusy(true);
    setProblem(undefined);
    try {
      const { status, body } = await sendGame("/api/games/edit", { ...read.details, id: seen.id, version: seen.version });
      if (status === 200) return back();
      // A 401 has raised the sign-in sheet, which says why; what was typed stays.
      if (status === 401) setProblem(undefined);
      else if (body.problem === "game-changed") {
        setSeen(body.game!);
        setDraft(draftOf(body.game!));
        setProblem(`${body.by} just changed this too. Here's the newest version.`);
      } else if (body.problem === "game-exists") setTaken(body.game);
      else if (body.problem === "game-gone") {
        say(`${seen.name} is no longer in the Library`);
        return router.replace("/library");
      } else setProblem("The laptop didn't take that. Check the details and try again.");
    } catch {
      setProblem(CANT_REACH);
    }
    setBusy(false);
  }

  return (
    <Flow title="Edit details" steps={["Details"]} at={0} closeLabel="Close without saving" onClose={back} next="Save" onNext={save} busy={busy} problem={problem}>
      <StepHeading sub="Everyone sees the change.">{seen.name}</StepHeading>
      <DetailsFields draft={draft} onChange={setDraft} underName={existing && <AlreadyThere game={existing} />} />
    </Flow>
  );
}
