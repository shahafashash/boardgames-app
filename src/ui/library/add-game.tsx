"use client";
// Adding a Game, in the step flow: find it in the list, its details, then its Expansions. The Rulebook
// is the flow that follows once it is added. Without a list, this one starts at the details.
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Game, ListedGame } from "@/shared/library";
import { call, CANT_REACH } from "../api";
import { Flow, StepHeading } from "../flow";
import { notTaken, sendDraft } from "../rules/documents";
import { FileRow, PickPdf } from "../rules/pick-pdf";
import { DetailsFields } from "./details-fields";
import { draftFromList, emptyDraft, readDraft } from "./draft";
import { AlreadyThere } from "./exists";
import { ExpansionPicker, useExpansionPick } from "./expansion-picker";
import { FindInList, useGameList } from "./game-list";
import { sameName, sendGame, useGames } from "./games";

const steps = ["Find it", "Details", "Expansions"];
/** A Game that starts from its Rulebook, which is read while the rest is typed. */
const fromRulebook = ["Rulebook", "Details", "Expansions", "Reading"];

export function AddGame() {
  const router = useRouter();
  const { games } = useGames();
  const [typed, setTyped] = useState("");
  const answer = useGameList(typed);
  const [at, setAt] = useState<0 | 1 | 2>(0);
  const pick = useExpansionPick();
  const [picked, setPicked] = useState<ListedGame>();
  /** The list row the details came from; undefined when they are typed. */
  const [from, setFrom] = useState<ListedGame>();
  const [draft, setDraft] = useState(emptyDraft);
  const [problem, setProblem] = useState<string>();
  const [taken, setTaken] = useState<Game>();
  const [busy, setBusy] = useState(false);
  /** Set while starting from the Rulebook: its PDF, and the laptop's name for it once sent. */
  const [rulebook, setRulebook] = useState<{ file?: File; sent?: string }>();

  /** The laptop stops reading a PDF nobody will add a Game for. */
  function giveUp() {
    if (rulebook?.sent) void call("POST", "/api/rulebooks/discard", { draft: rulebook.sent }).catch(() => {});
  }
  const close = () => {
    giveUp();
    router.replace("/library");
  };

  // Nothing for the first moment, until the laptop says whether there is a list.
  if (!answer) return null;
  const listed = answer.total !== null;
  const finding = listed && at === 0;
  const onExpansions = at === 2;

  function toRulebook() {
    setFrom(undefined);
    setPicked(undefined);
    if (!draft.name || from) setDraft({ ...emptyDraft, name: typed.trim() });
    pick.reset();
    setTaken(undefined);
    setProblem(undefined);
    setRulebook({});
  }

  async function sendRulebook() {
    if (rulebook!.sent) return setAt(1);
    const { file } = rulebook!;
    if (!file) return setProblem("Choose a PDF first.");
    setBusy(true);
    setProblem(undefined);
    try {
      const answer = await sendDraft(file);
      if (answer.draft) {
        setRulebook({ file, sent: answer.draft });
        setAt(1);
      } else if (answer.status !== 401) setProblem(notTaken(file, answer.problem));
    } catch {
      setProblem(CANT_REACH);
    }
    setBusy(false);
  }

  /** Gives the new Game the PDF sent ahead; if the laptop lost it, it is chosen again. */
  async function claim(gameId: number) {
    const answer = await call<{ document?: { id: number } }>("POST", "/api/rulebooks/claim", { draft: rulebook!.sent, gameId }).catch(() => null);
    const read = answer?.body.document ? `&read=${answer.body.document.id}` : "";
    router.replace(`/library/${gameId}/rulebook?new=1${read}`);
  }

  function toDetails(game: ListedGame | undefined) {
    // Coming back to the same choice keeps what was changed. Another row has other Expansions.
    if (game?.id !== from?.id) pick.reset();
    if (game) {
      if (game.id !== from?.id) setDraft(draftFromList(game));
    } else if (from) setDraft({ ...emptyDraft, name: typed.trim() });
    else if (!draft.name) setDraft({ ...draft, name: typed.trim() });
    setFrom(game);
    setProblem(undefined);
    setTaken(undefined);
    setAt(1);
  }

  function next() {
    if (picked) return toDetails(picked);
    if (!answer!.games.length) return toDetails(undefined);
    setProblem("Tap your Game in the list, or type its details.");
  }

  const library = Array.isArray(games) ? games : [];
  const existing = sameName(library, draft.name) ?? taken;

  function toExpansions() {
    if (existing) return setProblem(undefined);
    const read = readDraft(draft);
    if ("wrong" in read) return setProblem(read.wrong);
    setProblem(undefined);
    setAt(2);
  }

  async function add(expansions: string[]) {
    const read = readDraft(draft);
    if (busy || "wrong" in read) return;
    setBusy(true);
    setProblem(undefined);
    try {
      const { status, body } = await sendGame("/api/games", { ...read.details, listId: from?.id, expansions });
      // Its Rulebook comes next, or later from its page.
      if (status === 201 && rulebook?.sent) return claim(body.game!.id);
      if (status === 201) return router.replace(`/library/${body.game!.id}/rulebook?new=1`);
      // A 401 has raised the sign-in sheet, which says why; what was typed stays.
      if (status === 401) setProblem(undefined);
      else if (body.problem === "game-exists") {
        setTaken(body.game);
        setAt(1);
      }
      else setProblem("The laptop didn't take that. Check the details and try again.");
    } catch {
      setProblem(CANT_REACH);
    }
    setBusy(false);
  }

  if (rulebook && at === 0)
    return (
      <Flow
        key="rulebook"
        title="Add a Game"
        steps={fromRulebook}
        at={0}
        closeLabel="Close without adding"
        onClose={close}
        onBack={() => (giveUp(), setRulebook(undefined), setProblem(undefined))}
        next={busy ? "Sending…" : "Next"}
        onNext={sendRulebook}
        busy={busy}
        problem={problem}
      >
        <StepHeading sub={draft.name ? `“${draft.name}” isn't in the list, so start from its Rulebook.` : "It isn't in the list, so start from its Rulebook."}>Give it the Rulebook</StepHeading>
        {rulebook.file ? (
          <FileRow file={rulebook.file} onTakeOut={() => (giveUp(), setRulebook({}))} />
        ) : (
          <PickPdf label="Choose the Rulebook PDF" onPick={([file]) => (setRulebook({ file }), setProblem(undefined))} />
        )}
        <p className="mt-3 font-sans text-[14px] leading-snug text-muted">The app reads it while you type the details on the next screen. Only the name and player count are required.</p>
      </Flow>
    );

  return (
    <Flow
      title="Add a Game"
      steps={rulebook ? fromRulebook : listed ? steps : steps.slice(1)}
      at={listed ? at : onExpansions ? 1 : 0}
      closeLabel="Close without adding"
      onClose={close}
      onBack={onExpansions ? () => (setProblem(undefined), setAt(1)) : listed && at === 1 ? () => (setProblem(undefined), setAt(0)) : undefined}
      skip={onExpansions ? { label: "None", onSkip: () => add([]) } : undefined}
      next={onExpansions ? "Add a Game" : !finding || picked || answer.games.length ? "Next" : "Type its details"}
      onNext={onExpansions ? () => add(pick.chosen()) : finding ? next : toExpansions}
      busy={busy}
      problem={problem}
    >
      {onExpansions ? (
        <>
          <StepHeading sub="Tick the ones the group has. You can add more later.">Which Expansions?</StepHeading>
          <ExpansionPicker pick={pick} names={from?.expansions ?? []} />
        </>
      ) : finding ? (
        <>
          <StepHeading sub="Search the game list. It's on this laptop, so no internet needed.">Which Game?</StepHeading>
          <FindInList
            typed={typed}
            onType={(value) => {
              setTyped(value);
              setPicked(undefined);
              setProblem(undefined);
            }}
            answer={answer}
            picked={picked}
            onPick={(game) => {
              setPicked(game);
              setProblem(undefined);
            }}
            onRulebook={toRulebook}
            onTypeDetails={() => {
              setPicked(undefined);
              toDetails(undefined);
            }}
          />
        </>
      ) : (
        <>
          {from ? (
            <StepHeading
              sub={
                <>
                  Filled in from the list <span className="rounded-sm bg-gold/15 px-1.5 py-0.5 font-sans text-[11px] not-italic text-gold">from the list</span> · change anything
                </>
              }
            >
              {from.name}
            </StepHeading>
          ) : (
            <StepHeading sub="Only the name and player count are required.">Which Game?</StepHeading>
          )}
          {/* A Game that took the name, or this row of the list, while it was being typed. */}
          <DetailsFields draft={draft} onChange={(next) => (setDraft(next), next.name !== draft.name && setTaken(undefined))} from={from} underName={existing && <AlreadyThere game={existing} />} />
        </>
      )}
    </Flow>
  );
}
