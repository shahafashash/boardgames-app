"use client";
// One Member inside one Pick, from the filters to its winner.
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { OpenPick, PickState } from "@/shared/pick";
import { Sheet } from "../sheet";
import { useSignIn } from "../signed-in";
import { FiltersStep } from "./filters-step";
import { Closed, WheelStep, Winner } from "./result";
import { ShortlistStep } from "./shortlist";
import { usePickSend } from "./state";
import { WayStep } from "./way";

/** Mounted afresh for each Pick (keyed by its id). */
export function PickFlow({ id, state, onClose }: { id: number; state: PickState; onClose: () => void }) {
  const { me } = useSignIn();
  const router = useRouter();
  const open = state.open?.id === id ? state.open : null;
  const ended = state.last?.id === id ? state.last : null;
  /** The Wheel has come to rest on this phone, and its Member has moved on from it. */
  const [stopped, setStopped] = useState(false);
  const [seen, setSeen] = useState(false);

  if (!open && !ended) return null;
  const starter = open?.starter.name ?? ended!.startedBy;
  const frame = {
    about: [`Started by ${starter}`, open && (open.step === "filters" ? `${open.players} playing` : "live on every phone")].filter(Boolean).join(" · "),
    people: open ? people(open) : [],
    onClose,
  };

  if (ended?.outcome === "closed") return <Closed by={starter} frame={frame} onClose={onClose} />;

  const won = ended?.outcome === "won" ? ended : null;
  if (won && seen) {
    return (
      <Winner
        won={won}
        frame={frame}
        onOpen={() => {
          onClose();
          router.push(`/library/${won.winner.id}`);
        }}
      />
    );
  }

  const mine = open?.starter.id === me.member.id;
  const spin = open?.spin ?? won?.spin ?? null;
  const props = { open: open!, mine, frame };
  const closing = mine && !spin ? <CloseThePick id={id} /> : null;
  return (
    <>
      {won || open!.step === "wheel" ? (
        <WheelStep
          id={id}
          open={open}
          spin={spin}
          mine={mine}
          frame={{ ...frame, closing }}
          stopped={stopped}
          onStopped={() => setStopped(true)}
          onSee={won ? () => setSeen(true) : undefined}
        />
      ) : open!.step === "filters" ? (
        <FiltersStep {...props} frame={{ ...frame, closing }} />
      ) : open!.step === "shortlist" ? (
        <ShortlistStep {...props} frame={{ ...frame, closing }} />
      ) : (
        <WayStep {...props} frame={{ ...frame, closing }} />
      )}
    </>
  );
}

/** The starter and those who have nominated. */
function people(open: OpenPick) {
  const all = [open.starter, ...open.shortlist.flatMap((one) => one.by ?? [])];
  return [...new Map(all.map((one) => [one.id, one])).values()];
}

/** The starter's way out: asked first, since it is for everyone. */
function CloseThePick({ id }: { id: number }) {
  const [asking, setAsking] = useState(false);
  const { send, problem, lost } = usePickSend();
  return (
    <div className="mt-8 text-center">
      <button type="button" onClick={() => setAsking(true)} className="min-h-11 px-3 font-sc text-[15px] tracking-wide text-muted underline underline-offset-4">
        Close the Pick without a result
      </button>
      {asking && (
        <Sheet
          title="Close the Pick?"
          sub="Nothing is chosen, and everyone is told."
          onClose={() => setAsking(false)}
          footer={
            <>
              <div role="alert" className="font-sans text-[15px] text-blood not-empty:pb-2.5">
                {problem}
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setAsking(false)} className="h-12 flex-1 rounded-md border border-line font-sc text-[16px]">
                  Cancel
                </button>
                <button type="button" aria-disabled={lost || undefined} onClick={() => send("close", { id })} className="h-12 flex-[2] rounded-md bg-blood font-sc text-[17px] font-bold text-on-seal aria-disabled:opacity-60">
                  Close for everyone
                </button>
              </div>
            </>
          }
        >
          {null}
        </Sheet>
      )}
    </div>
  );
}
