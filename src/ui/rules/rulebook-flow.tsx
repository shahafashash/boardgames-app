"use client";
// Attaching a Rulebook, in the step flow: choose its PDFs, then watch them being read. It comes right
// after adding a Game (`?new=1`), and later from About or an empty section.
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { Game } from "@/shared/library";
import { CANT_REACH } from "../api";
import { Flow, StepHeading } from "../flow";
import { useSignIn } from "../signed-in";
import { OutlineCheckStep } from "./outline-check";
import { notTaken, sendPdf, useDocuments } from "./documents";
import { FileRow, PickPdf } from "./pick-pdf";
import { DocRow, Reading } from "./reading";

/** "Check" is the outline check, which a Rulebook with every clause numbered skips. */
const steps = ["Documents", "Reading", "Check"];

export function RulebookFlow({ game }: { game: Game }) {
  const router = useRouter();
  const { say } = useSignIn();
  const query = useSearchParams();
  const isNew = query.get("new") === "1";
  const [chosen, setChosen] = useState<File[]>([]);
  // A Game that started from its Rulebook arrives with it sent.
  const [sent, setSent] = useState<number[]>(() => (query.get("read") ? [Number(query.get("read"))] : []));
  const documents = useDocuments(game.id, sent.length) ?? [];
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const reading = sent.length > 0 && chosen.length === 0 && !busy;
  /** The document whose outline is being checked. */
  const checking = Number(query.get("check")) || undefined;
  const check = (id: number) => router.replace(`/library/${game.id}/rulebook?check=${id}`);
  const toCheck = documents.find((document) => sent.includes(document.id) && document.state === "check");

  function close() {
    if (isNew) say(`${game.name} is in the Library`);
    router.replace(sent.length > 0 || !isNew ? `/library/${game.id}?tab=rules` : "/library");
  }

  async function read() {
    if (chosen.length === 0) return setProblem("Choose a PDF first.");
    setBusy(true);
    setProblem(undefined);
    for (const file of chosen) {
      try {
        const answer = await sendPdf(game.id, file);
        if (answer.document) {
          setSent((ids) => [...ids, answer.document!.id]);
          setChosen((files) => files.filter((one) => one !== file));
          continue;
        }
        // A 401 has raised the sign-in sheet, which says why.
        if (answer.status !== 401) setProblem(notTaken(file, answer.problem));
      } catch {
        setProblem(CANT_REACH);
      }
      break;
    }
    setBusy(false);
  }

  const shared = { title: `Add a Rulebook to ${game.name}`, steps, closeLabel: isNew ? "Close without a Rulebook" : "Close", onClose: close, problem, busy };

  if (checking)
    return (
      <OutlineCheckStep
        key={checking}
        title={shared.title}
        documentId={checking}
        steps={steps}
        onClose={() => router.replace(`/library/${game.id}?tab=rules`)}
        onDone={() => {
          // Another of these may be waiting; otherwise the Rules are open.
          const next = documents.find((document) => document.id !== checking && document.state === "check");
          if (next) return check(next.id);
          router.replace(`/library/${game.id}?tab=rules`);
        }}
      />
    );

  if (reading)
    return (
      <Flow {...shared} at={1} next={toCheck ? "Check the outline" : "Done"} onNext={toCheck ? () => check(toCheck.id) : close}>
        <StepHeading sub="Turning the pages into Rules you can browse.">Reading the Rulebook</StepHeading>
        <div className="space-y-3">
          {documents
            .filter((document) => sent.includes(document.id))
            .map((document) => (
              <Reading key={document.id} document={document} />
            ))}
        </div>
      </Flow>
    );

  return (
    <Flow {...shared} at={0} next={busy ? "Sending…" : "Read them"} onNext={read} skip={isNew ? { label: "Not now", onSkip: close } : undefined}>
      <StepHeading sub={isNew ? `${game.name} is in the Library. Give it the Rulebook now, or later from its page.` : "One Game can have several: a rulebook, a learn-to-play booklet, errata."}>
        {game.name}&apos;s documents
      </StepHeading>
      <div className="space-y-2">
        {documents.map((document) => (
          <DocRow key={document.id} document={document} />
        ))}
        {chosen.map((file) => (
          <FileRow key={`${file.name}/${file.size}`} file={file} onTakeOut={() => setChosen(chosen.filter((one) => one !== file))} />
        ))}
      </div>
      <PickPdf
        multiple
        label={documents.length + chosen.length > 0 ? "Add another PDF" : "Choose the Rulebook PDF"}
        onPick={(picked) => {
          setChosen((files) => [...files, ...picked]);
          setProblem(undefined);
        }}
      />
    </Flow>
  );
}
