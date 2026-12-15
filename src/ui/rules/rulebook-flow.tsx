"use client";
// Attaching a Rulebook, in the step flow: choose its PDFs, then watch them being read. It comes right
// after adding a Game (`?new=1`), and later from About or an empty section.
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { FileText, Plus, X } from "lucide-react";
import type { Game } from "@/shared/library";
import { CANT_REACH } from "../api";
import { Flow, StepHeading } from "../flow";
import { useSignIn } from "../signed-in";
import { sendPdf, useDocuments } from "./documents";
import { DocRow, Reading } from "./reading";

/** "Check" is the outline check, which a Rulebook with every clause numbered skips. */
const steps = ["Documents", "Reading", "Check"];

export function RulebookFlow({ game }: { game: Game }) {
  const router = useRouter();
  const { say } = useSignIn();
  const isNew = useSearchParams().get("new") === "1";
  const [chosen, setChosen] = useState<File[]>([]);
  const [sent, setSent] = useState<number[]>([]);
  const documents = useDocuments(game.id, sent.length) ?? [];
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const reading = sent.length > 0 && chosen.length === 0 && !busy;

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
        if (answer.status !== 401)
          setProblem(
            answer.problem === "not-a-pdf"
              ? `${file.name} isn't a PDF. Take it out and choose the PDF.`
              : answer.problem === "too-big"
                ? `${file.name} is too big for the laptop to take.`
                : answer.problem === "game-gone"
                  ? "This Game has been removed."
                  : "The laptop didn't take that. Try again.",
          );
      } catch {
        setProblem(CANT_REACH);
      }
      break;
    }
    setBusy(false);
  }

  const shared = { title: `Add a Rulebook to ${game.name}`, steps, closeLabel: isNew ? "Close without a Rulebook" : "Close", onClose: close, problem, busy };

  if (reading)
    return (
      <Flow {...shared} at={1} next="Done" onNext={close}>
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
          <div key={`${file.name}/${file.size}`} className="flex items-center gap-3 rounded-md border border-line bg-bg-2 py-1.5 pr-1 pl-3">
            <FileText size={22} className="shrink-0 text-gold" aria-hidden />
            <span className="min-w-0 flex-1 break-words font-serif text-[17px] font-bold leading-snug">{file.name}</span>
            <button type="button" aria-label={`Take out ${file.name}`} onClick={() => setChosen(chosen.filter((one) => one !== file))} className="grid h-11 w-11 shrink-0 place-items-center text-muted">
              <X size={18} aria-hidden />
            </button>
          </div>
        ))}
      </div>
      <label className="mt-3 flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-md border-2 border-dashed border-gold/60 font-sc text-[16px] text-gold focus-within:border-gold">
        <input
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="sr-only"
          onChange={(event) => {
            const picked = [...(event.target.files ?? [])];
            setChosen((files) => [...files, ...picked]);
            setProblem(undefined);
            event.target.value = "";
          }}
        />
        <Plus size={18} aria-hidden /> {documents.length + chosen.length > 0 ? "Add another PDF" : "Choose the Rulebook PDF"}
      </label>
    </Flow>
  );
}
