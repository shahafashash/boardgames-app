"use client";
// About: the stat block, what any Member can change, and at the bottom, apart, removing the Game.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronRight, Pencil, Trash2 } from "lucide-react";
import type { Game } from "@/shared/library";
import { CANT_REACH } from "../api";
import { AddDocumentCard, Documents } from "../rules/about-documents";
import { useDocuments } from "../rules/documents";
import { Sheet } from "../sheet";
import { useSignIn } from "../signed-in";
import { MODE_LABEL, NOT_SET, playersText, sendGame, timeText, weightText } from "./games";

const taperRule = <div className="my-2 h-[3px] bg-linear-to-r from-blood to-transparent" />;

function StatBlock({ game }: { game: Game }) {
  const rows: [string, string][] = [
    ["Players", `${playersText(game)} (best ${game.bestWith ?? NOT_SET})`],
    ["Time", timeText(game) ?? NOT_SET],
    ["Weight", game.weight === null ? NOT_SET : `${weightText(game)} / 5`],
    ["Modes", game.modes.map((mode) => MODE_LABEL[mode]).join(", ") || NOT_SET],
  ];
  return (
    <div className="grain rounded-sm bg-page p-4 text-page-ink shadow-[0_10px_30px_rgba(0,0,0,.35)]">
      <div className="break-words font-sc text-[24px] font-bold leading-none text-[#8f241c]">{game.name}</div>
      {taperRule}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 font-sans text-[15px]">
        {rows.map(([term, value]) => (
          <div key={term}>
            <dt className="inline font-bold text-[#8f241c]">{term} </dt>
            <dd className="inline">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function About({ game }: { game: Game }) {
  const documents = useDocuments(game.id) ?? [];
  return (
    <div className="space-y-6">
      <StatBlock game={game} />
      <Documents documents={documents} />
      <section>
        <h2 className="font-sc text-[19px] tracking-wide text-gold">Change {game.name}</h2>
        <ul className="mt-2 grid gap-2 lg:grid-cols-3">
          <li>
            <Link href={`/library/${game.id}/edit`} className="flex min-h-16 items-center gap-3 rounded-lg border border-line bg-bg-2 px-3.5 py-2.5 hover:border-gold/60">
              <Pencil size={18} className="text-gold" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block font-sc text-[16px] font-bold">Edit details</span>
                <span className="block font-sans text-[13px] text-muted">Players, time, weight, Modes</span>
              </span>
              <ChevronRight size={18} className="text-muted lg:hidden" aria-hidden />
            </Link>
          </li>
          <li>
            <AddDocumentCard gameId={game.id} />
          </li>
        </ul>
        <p className="mt-2 font-sans text-[13px] text-muted">Any Member can change any Game.</p>
      </section>
      <RemoveGame game={game} documents={documents.map((document) => document.name)} />
    </div>
  );
}

function RemoveGame({ game, documents }: { game: Game; documents: string[] }) {
  const router = useRouter();
  const { say } = useSignIn();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  // What goes with it. Expansions, Rulebooks, Chats and Tutorials join this list as the app gains them.
  const goesWith = ["Its details: players, time, weight and Modes"];
  if (documents.length > 0) goesWith.push(`Its Rulebook: ${documents.join(", ")}`);

  function cancel() {
    setAsking(false);
    setProblem(undefined);
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    try {
      const { status, body } = await sendGame("/api/games/remove", { id: game.id });
      // Gone already is as good as removed.
      if (status === 200 || body.problem === "game-gone") {
        say(`${game.name} is no longer in the Library`);
        return router.replace("/library");
      }
      // A 401 has raised the sign-in sheet, which says why.
      if (status !== 401) setProblem("The laptop didn't remove it. Try again.");
    } catch {
      setProblem(CANT_REACH);
    }
    setBusy(false);
  }

  return (
    <div className="border-t border-line pt-8 pb-2">
      <button type="button" onClick={() => setAsking(true)} className="flex h-12 w-full items-center justify-center gap-2 rounded-md border border-blood font-sc text-[17px] font-bold text-blood sm:w-auto sm:px-6">
        <Trash2 size={17} aria-hidden /> Remove from the Library
      </button>
      {asking && (
        <Sheet
          title={`Remove ${game.name}?`}
          sub="It leaves the Library on every phone."
          onClose={cancel}
          footer={
            <>
              <div role="alert" className="font-sans text-[15px] text-blood not-empty:pb-2.5">
                {problem}
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={cancel} className="h-12 flex-1 rounded-md border border-line font-sc text-[16px]">
                  Cancel
                </button>
                <button type="button" onClick={remove} aria-disabled={busy || undefined} className="h-12 flex-[2] rounded-md bg-blood font-sc text-[17px] font-bold text-on-seal aria-disabled:opacity-60">
                  Remove for everyone
                </button>
              </div>
            </>
          }
        >
          <p className="font-sans text-[15px] text-muted">This goes with it:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 font-sans text-[15px] leading-snug">
            {goesWith.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Sheet>
      )}
    </div>
  );
}
