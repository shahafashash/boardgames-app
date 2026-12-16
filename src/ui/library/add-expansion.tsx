"use client";
// Adding an Expansion to a Game in the Library: which one, then what it changes.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Expansion, ExpansionProblem } from "@/shared/expansions";
import type { Game, LibraryProblem } from "@/shared/library";
import { nameKey, type Problem } from "@/shared/members";
import { call, CANT_REACH } from "../api";
import { Flow, StepHeading } from "../flow";
import { useSignIn } from "../signed-in";
import { noChangeDraft, readChanges } from "./expansion-draft";
import { ExpansionFields } from "./expansion-fields";
import { ExpansionPicker, useExpansionPick } from "./expansion-picker";

export function AddExpansion({ game }: { game: Game }) {
  const router = useRouter();
  const { say, me } = useSignIn();
  const [names, setNames] = useState<string[]>([]);
  const [name, setName] = useState<string>();
  const [draft, setDraft] = useState(noChangeDraft);
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const pick = useExpansionPick(true);
  const back = () => router.replace(`/library/${game.id}?tab=about`);
  const owned = game.expansions.map((expansion) => expansion.name);

  useEffect(() => {
    // Without the list's names, one can still be typed.
    call<{ names?: string[] }>("GET", `/api/expansion-names?gameId=${game.id}`).then(
      ({ body }) => setNames(body.names ?? []),
      () => {},
    );
  }, [game.id, me.until]);

  function next() {
    const [chosen] = pick.chosen();
    if (!chosen) return setProblem("Tap an Expansion in the list, or type its name.");
    if (owned.some((other) => nameKey(other) === nameKey(chosen))) return setProblem(`${chosen} is already in the Library.`);
    pick.commit([...names, ...owned]);
    setProblem(undefined);
    setName(chosen);
  }

  async function add() {
    const read = readChanges(draft, name!);
    if ("wrong" in read) return setProblem(read.wrong);
    setBusy(true);
    setProblem(undefined);
    try {
      const { status, body } = await call<{ expansion?: Expansion } & Partial<ExpansionProblem | LibraryProblem | Problem>>("POST", "/api/expansions", { ...read.details, gameId: game.id });
      if (status === 201) {
        say(`${body.expansion!.name} is in the Library`);
        return back();
      }
      if (body.problem === "game-gone") {
        say(`${game.name} is no longer in the Library`);
        return router.replace("/library");
      }
      // A 401 has raised the sign-in sheet, which says why; what was typed stays.
      if (status === 401) setProblem(undefined);
      else if (body.problem === "expansion-exists") setProblem(`${read.details.name} is already in the Library.`);
      else setProblem("The laptop didn't take that. Check the details and try again.");
    } catch {
      setProblem(CANT_REACH);
    }
    setBusy(false);
  }

  return (
    <Flow
      title={`Add an Expansion to ${game.name}`}
      steps={["Which one", "What it changes"]}
      at={name === undefined ? 0 : 1}
      closeLabel="Close without adding"
      onClose={back}
      onBack={name === undefined ? undefined : () => (setProblem(undefined), setName(undefined))}
      next={name === undefined ? "Next" : "Add it"}
      onNext={name === undefined ? next : add}
      busy={busy}
      problem={problem}
    >
      {name === undefined ? (
        <>
          <StepHeading sub="One at a time.">Which Expansion?</StepHeading>
          <ExpansionPicker pick={pick} names={names} owned={owned} onChange={() => setProblem(undefined)} />
        </>
      ) : (
        <>
          <StepHeading sub={name}>What does it change?</StepHeading>
          <ExpansionFields game={game} draft={draft} onChange={setDraft} />
        </>
      )}
    </Flow>
  );
}
