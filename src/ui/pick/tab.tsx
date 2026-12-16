"use client";
// The Pick tab: start a Pick or join the open one, and tonight's last.
import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Dices, Plus } from "lucide-react";
import type { EndedPick, OpenPick } from "@/shared/pick";
import { Avatar, BigButton, bigButton, Empty, PageTitle } from "../kit";
import { Crest } from "../library/crest";
import { useGames } from "../library/games";
import { useLaptop } from "../live";
import { EmptyShelf } from "../plates";
import { useSignIn } from "../signed-in";
import { clockTime } from "../time";
import { PickFlow } from "./flow";
import { Players } from "./players";
import { usePick } from "./state";

const STEP_AT = { filters: "2 of 6: Filters", shortlist: "3 of 6: Shortlist", way: "4 of 6: Way", vote: "5 of 6: Vote", results: "6 of 6: Result", wheel: "5 of 6: Vote" };
const WAY_NAME = { wheel: "The Wheel", ranked: "Ranked Vote", unranked: "Vote" };

export function PickTab() {
  const state = usePick();
  const { lost } = useLaptop();
  /** The full screen over the tab: choosing how many play, or inside a Pick. */
  const [inside, setInside] = useState<"players" | number | null>(null);
  if (!state) return <PageTitle>Pick</PageTitle>;
  const { open, last, games } = state;
  const close = () => setInside(null);
  // Starting one, or losing the race to: either way it is the open one that is entered.
  if (inside === "players" && open) setInside(open.id);

  return (
    <>
      <PageTitle>Pick</PageTitle>
      {!open && games < 2 ? (
        <Empty
          plate={<EmptyShelf />}
          title="Nothing to pick from"
          action={
            <Link href="/library/add" className={bigButton}>
              <Plus size={20} aria-hidden /> Add a Game
            </Link>
          }
        >
          A Pick chooses between Games in the Library. Add two or more and start one here.
        </Empty>
      ) : (
        <div className="mx-auto max-w-xl lg:pt-6">
          {open ? <Join open={open} onJoin={() => setInside(open.id)} /> : <Start lost={lost} onStart={() => setInside("players")} />}
          {last && !open && <Last last={last} />}
          {/* A phone that wasn't in the Pick when they were shown can still read them. */}
          {last?.outcome === "won" && last.results && !open && (
            <button type="button" onClick={() => setInside(last.id)} className="mt-1 min-h-11 px-1 font-sc text-[15px] tracking-wide text-gold underline underline-offset-4">
              See the results
            </button>
          )}
          <p className="mt-6 font-serif text-[15px] italic text-muted">
            {open ? "One Pick is open at a time. When it ends, this tab offers to start a new one." : "Already know? Put a Game on the table from its ⋯ menu in the Library."}
          </p>
        </div>
      )}
      {inside === "players" && !open && <Players onClose={close} />}
      {typeof inside === "number" && <PickFlow key={inside} id={inside} state={state} onClose={close} />}
    </>
  );
}

function Start({ lost, onStart }: { lost: boolean; onStart: () => void }) {
  const { games } = useGames();
  return (
    <div className="grain rounded-xl border border-line bg-bg-2 p-5 text-center">
      <div className="mx-auto flex min-h-[52px] w-fit -space-x-3">{Array.isArray(games) && games.slice(0, 3).map((game) => <Crest key={game.id} game={game} size={44} />)}</div>
      <h2 className="mt-4 font-sc text-[28px] font-bold leading-tight tracking-wide">What shall we play?</h2>
      <p className="mx-auto mt-1.5 max-w-sm font-serif text-[17px] leading-snug text-muted">Say how many are playing, nominate a few Games, then spin the Wheel or vote. It opens on everyone&apos;s phone.</p>
      <BigButton aria-disabled={lost || undefined} onClick={() => !lost && onStart()} className="mt-5 aria-disabled:opacity-60">
        <Dices size={20} aria-hidden /> Start a Pick
      </BigButton>
    </div>
  );
}

function Join({ open, onJoin }: { open: OpenPick; onJoin: () => void }) {
  const { me } = useSignIn();
  const mine = open.starter.id === me.member.id;
  const facts = [`${open.players} playing`, `step ${STEP_AT[open.results ? "results" : open.step]}`, open.shortlist.length ? `${open.shortlist.length} nominated` : null];
  return (
    <div className="rounded-xl border-2 border-gold bg-bg-2 p-4">
      <div className="flex items-center gap-3">
        <Avatar {...open.starter} size={44} />
        <div className="min-w-0 flex-1">
          <h2 className="font-serif text-[20px] font-bold leading-tight">{mine ? "Your Pick is open" : `${open.starter.name} started a Pick`}</h2>
          <p className="font-sans text-[14px] text-muted">{facts.filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        {open.shortlist.map(({ game }) => (
          <Crest key={game.id} game={game} size={34} />
        ))}
      </div>
      <BigButton onClick={onJoin} className="mt-4">
        {mine ? "Back to the Pick" : "Join the Pick"}
      </BigButton>
    </div>
  );
}

function Last({ last }: { last: EndedPick }) {
  const by = `started by ${last.startedBy} at ${clockTime(last.startedAt)}`;
  const row = "mt-2 flex items-center gap-3 rounded-lg border border-line p-3.5";
  const words = (title: string, sub: string) => (
    <span className="min-w-0 flex-1">
      <span className="block font-serif text-[19px] font-bold leading-tight">{title}</span>
      <span className="block font-sans text-[14px] text-muted">{sub}</span>
    </span>
  );
  return (
    <section aria-label="Tonight's last Pick">
      <h2 className="mt-7 font-sc text-[17px] tracking-wide text-gold">Tonight&apos;s last Pick</h2>
      {last.outcome === "won" ? (
        <Link href={`/library/${last.winner.id}`} className={row}>
          <Crest game={last.winner} size={40} />
          {words(`${last.winner.name} won`, `${WAY_NAME[last.way]} · ${by}`)}
          <ChevronRight size={20} className="text-muted" aria-hidden />
        </Link>
      ) : (
        <div className={row}>{words("Closed with nothing chosen", `S${by.slice(1)}`)}</div>
      )}
    </section>
  );
}
