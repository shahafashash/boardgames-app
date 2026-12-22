"use client";
// An Expansion's Edit details, with removing it at the bottom.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EXPANSION_NAME_MAX, type Expansion, type ExpansionProblem } from "@/shared/expansions";
import type { Game } from "@/shared/library";
import type { Problem } from "@/shared/members";
import { call, CANT_REACH } from "../api";
import { Flow, StepHeading } from "../flow";
import { bigButton, Empty } from "../kit";
import { EmptyShelf } from "../plates";
import { useSignIn } from "../signed-in";
import { useDocuments } from "../rules/documents";
import { BackHeader } from "./back-header";
import { draftOfChanges, readChanges } from "./expansion-draft";
import { ExpansionFields } from "./expansion-fields";
import { saysLine } from "./expansion-text";
import { RemoveFromLibrary } from "./remove";

export function EditExpansion({ game, id }: { game: Game; id: string }) {
  const expansion = game.expansions.find((one) => String(one.id) === id);
  if (expansion) return <Edit game={game} expansion={expansion} />;
  return (
    <>
      <BackHeader title="Library" />
      <Empty
        plate={<EmptyShelf />}
        title="Not in the Library"
        action={
          <Link href={`/library/${game.id}?tab=about`} className={bigButton}>
            Back to {game.name}
          </Link>
        }
      >
        This Expansion has been removed.
      </Empty>
    </>
  );
}

function Edit({ game, expansion }: { game: Game; expansion: Expansion }) {
  const router = useRouter();
  const { say } = useSignIn();
  const [seen, setSeen] = useState(expansion);
  const [name, setName] = useState(expansion.name);
  const [draft, setDraft] = useState(() => draftOfChanges(expansion));
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const back = () => router.replace(`/library/${game.id}?tab=about`);

  async function save() {
    const read = readChanges(draft, name);
    if ("wrong" in read) return setProblem(read.wrong);
    setBusy(true);
    setProblem(undefined);
    try {
      const { status, body } = await call<Partial<ExpansionProblem | Problem>>("POST", "/api/expansions/edit", { ...read.details, id: seen.id, version: seen.version });
      if (status === 200) return back();
      // A 401 has raised the sign-in sheet, which says why; what was typed stays.
      if (status === 401) setProblem(undefined);
      else if (body.problem === "expansion-changed") {
        const newest = (body as Extract<ExpansionProblem, { problem: "expansion-changed" }>);
        setSeen(newest.expansion);
        setName(newest.expansion.name);
        setDraft(draftOfChanges(newest.expansion));
        setProblem(`${newest.by} just changed this too. Here's the newest version.`);
      } else if (body.problem === "expansion-exists") setProblem(`${read.details.name} is already in the Library.`);
      else if (body.problem === "expansion-gone") {
        say(`${seen.name} is no longer in the Library`);
        return back();
      } else setProblem("The laptop didn't take that. Check the details and try again.");
    } catch {
      setProblem(CANT_REACH);
    }
    setBusy(false);
  }

  const says = saysLine(seen);
  const documents = (useDocuments(game.id) ?? []).filter((document) => document.expansionId === seen.id).map((document) => document.name);
  const stays = documents.length
    ? `${documents.length === 1 ? "This document stays" : "These documents stay"}, as ${game.name}'s own: ${documents.join(", ")}`
    : undefined;
  return (
    <Flow title="Edit details" steps={["Details"]} at={0} closeLabel="Close without saving" onClose={back} next="Save" onNext={save} busy={busy} problem={problem}>
      <StepHeading sub={`An Expansion of ${game.name}. Everyone sees the change.`}>{seen.name}</StepHeading>
      <div className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block font-sc text-[15px] font-bold tracking-wide text-gold">Name</span>
          <input
            aria-label="Name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={EXPANSION_NAME_MAX}
            autoComplete="off"
            className="h-12 w-full rounded-md border-2 border-line bg-bg-2 px-3.5 font-serif text-[19px] outline-none focus:border-gold"
          />
        </label>
        {/* Keyed by version: the newest one someone else saved starts with its own rows open. */}
        <ExpansionFields key={seen.version} game={game} draft={draft} onChange={setDraft} />
        <div className="pt-6">
          <RemoveFromLibrary name={seen.name} path="/api/expansions/remove" id={seen.id} goesWith={says ? [`What it changes: ${says}`] : []} stays={stays} onRemoved={back} />
        </div>
      </div>
    </Flow>
  );
}
