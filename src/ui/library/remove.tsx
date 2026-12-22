"use client";
// Removing from the Library: apart from everything else, and only after saying what goes with it.
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { call, CANT_REACH } from "../api";
import { Sheet } from "../sheet";
import { useSignIn } from "../signed-in";

type Props = {
  /** The Game's or Expansion's name. */
  name: string;
  path: "/api/games/remove" | "/api/expansions/remove";
  id: number;
  goesWith: string[];
  /** What was tied to it and is kept. */
  stays?: string;
  onRemoved: () => void;
};

export function RemoveFromLibrary({ name, path, id, goesWith, stays, onRemoved }: Props) {
  const { say } = useSignIn();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  function cancel() {
    setAsking(false);
    setProblem(undefined);
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    try {
      const { status, body } = await call<{ problem?: string }>("POST", path, { id });
      // Gone already is as good as removed.
      if (status === 200 || body.problem === "game-gone" || body.problem === "expansion-gone") {
        say(`${name} is no longer in the Library`);
        return onRemoved();
      }
      // A 401 has raised the sign-in sheet, which says why.
      if (body.problem === "game-in-pick") setProblem(`${name} is shortlisted in the open Pick. Remove it once the Pick ends.`);
      else if (status !== 401) setProblem("The laptop didn't remove it. Try again.");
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
          title={`Remove ${name}?`}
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
          {goesWith.length > 0 && (
            <>
              <p className="font-sans text-[15px] text-muted">This goes with it:</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 font-sans text-[15px] leading-snug">
                {goesWith.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </>
          )}
          {stays && <p className="mt-3 break-words font-sans text-[15px] leading-snug">{stays}</p>}
        </Sheet>
      )}
    </div>
  );
}
