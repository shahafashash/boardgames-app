"use client";
// Attaching a Rulebook, in the step flow: choose its PDFs, then watch them being read. It comes right
// after adding a Game (`?new=1`), and later from About or an empty section.
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { Game } from "@/shared/library";
import type { DocumentKind, RulebookDocument } from "@/shared/rules";
import { Flow, StepHeading } from "../flow";
import { ClosedTome } from "../plates";
import { useSignIn } from "../signed-in";
import { call, CANT_REACH } from "../api";
import { ErrataNote, ExpansionSelect, guessKind, KindSelect, notAPdf, PROBLEM } from "./kinds";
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
  const documents = useDocuments(game.id) ?? [];
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  /** The kinds the Member set; the rest are guessed from the file's name. */
  const [kinds, setKinds] = useState(() => new Map<File, DocumentKind>());
  /** The Expansion a file was marked as; the rest are the base game's. */
  const [whose, setWhose] = useState(() => new Map<File, number | null>());
  /** An Expansion since removed is no longer a choice. */
  const whoseOf = (file: File) => game.expansions.find((one) => one.id === whose.get(file))?.id ?? null;
  /** A file the laptop turned away as no PDF. */
  const [refused, setRefused] = useState<File>();
  const replacing = documents.find((document) => document.id === Number(query.get("replace")));
  const kindOf = (file: File) => kinds.get(file) ?? replacing?.kind ?? guessKind(file.name);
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
        const replaces = Number(query.get("replace")) || undefined;
        const answer = await sendPdf(game.id, file, kindOf(file), { replaces, expansionId: replaces ? undefined : whoseOf(file) });
        if (answer.document) {
          setSent((ids) => [...ids, answer.document!.id]);
          setChosen((files) => files.filter((one) => one !== file));
          continue;
        }
        if (answer.problem === "not-a-pdf") setRefused(file);
        // A 401 has raised the sign-in sheet, which says why.
        else if (answer.status !== 401) setProblem(notTaken(file, answer.problem));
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

  const takeOut = (file: File) => setChosen((files) => files.filter((one) => one !== file));
  const mine = documents.filter((document) => sent.includes(document.id));
  const done = reading && mine.every((document) => document.state !== "waiting" && document.state !== "reading");
  const failed = done ? mine.find((document) => document.state === "failed") : undefined;

  /** Clears a document that couldn't be read away. */
  async function drop(document: RulebookDocument) {
    try {
      const { status } = await call("POST", "/api/rulebooks/remove", { id: document.id });
      if (status !== 200 && status !== 404) return false;
      setSent((ids) => ids.filter((id) => id !== document.id));
      return true;
    } catch {
      setProblem(CANT_REACH);
      return false;
    }
  }

  if (refused)
    return (
      <Unreadable
        flow={{ ...shared, at: 0 }}
        {...notAPdf(refused.name)}
        fileName={refused.name}
        documents={documents}
        game={game.name}
        next="Choose a PDF"
        onNext={() => {
          takeOut(refused);
          setRefused(undefined);
        }}
        onLeaveOut={() => {
          takeOut(refused);
          setRefused(undefined);
          if (chosen.length === 1) close();
        }}
      />
    );

  if (failed)
    return (
      <Unreadable
        flow={{ ...shared, at: 1 }}
        {...PROBLEM[failed.problem!]}
        lock={failed.problem === "locked"}
        fileName={failed.fileName}
        documents={documents}
        game={game.name}
        next="Choose another PDF"
        onNext={async () => {
          // Back to choosing; the others go on being read.
          if (await drop(failed)) setSent([]);
        }}
        onLeaveOut={async () => {
          if ((await drop(failed)) && mine.length === 1) close();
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

  if (replacing)
    return (
      <Flow {...shared} title={`Replace ${replacing.name}`} at={0} next={busy ? "Sending…" : "Read it"} onNext={read}>
        <StepHeading sub="Choose the newer PDF. The old copy stays until this one is read.">Replace {replacing.name}</StepHeading>
        {chosen.map((file) => (
          <FileRow key={`${file.name}/${file.size}`} file={file} onTakeOut={() => takeOut(file)} />
        ))}
        {chosen.length === 0 && (
          <PickPdf
            label="Choose the new PDF"
            onPick={(picked) => {
              setChosen(picked.slice(0, 1));
              setProblem(undefined);
            }}
          />
        )}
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
          <FileRow key={`${file.name}/${file.size}`} file={file} onTakeOut={() => takeOut(file)}>
            <div className="flex flex-wrap gap-2">
              <KindSelect label={`${file.name} is marked`} value={kindOf(file)} onChange={(kind) => setKinds((set) => new Map(set).set(file, kind))} />
              {game.expansions.length > 0 && (
                <ExpansionSelect label={`${file.name} belongs to`} expansions={game.expansions} value={whoseOf(file)} onChange={(id) => setWhose((set) => new Map(set).set(file, id))} />
              )}
            </div>
          </FileRow>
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
      <div className="mt-3">
        <ErrataNote />
      </div>
    </Flow>
  );
}

type UnreadableProps = {
  flow: Pick<React.ComponentProps<typeof Flow>, "title" | "steps" | "at" | "closeLabel" | "onClose" | "problem" | "busy">;
  title: string;
  detail: string;
  lock?: boolean;
  fileName: string;
  documents: RulebookDocument[];
  game: string;
  next: string;
  onNext: () => void;
  onLeaveOut: () => void;
};

/** A file that couldn't be read: which it is, what to do, and what still works. */
function Unreadable({ flow, title, detail, lock, fileName, documents, game, next, onNext, onLeaveOut }: UnreadableProps) {
  const ready = documents.find((document) => document.state === "ready");
  return (
    <Flow {...flow} next={next} onNext={onNext} skip={{ label: "Leave it out", onSkip: onLeaveOut }}>
      <div role="alert" className="flex flex-col items-center text-center">
        <ClosedTome lock={lock} size={126} />
        <h1 className="mt-4 text-balance font-sc text-[28px] font-bold leading-tight">{title}</h1>
        <p className="mt-1 break-all font-sans text-[15px] text-muted">{fileName}</p>
        <p className="mt-3 max-w-md text-pretty font-serif text-[18px] leading-snug">{detail}</p>
      </div>
      {documents.length > 0 && (
        <div className="mt-7 space-y-2">
          <h2 className="font-sc text-[14px] tracking-[.14em] text-muted">{game}&apos;s documents</h2>
          {documents.map((document) => (
            <DocRow key={document.id} document={document} />
          ))}
          {ready && (
            <p className="pt-1 font-sans text-[14px] leading-snug text-muted">
              Leave it out and {game} still answers from {ready.name}. You can add this one later from About.
            </p>
          )}
        </div>
      )}
    </Flow>
  );
}
