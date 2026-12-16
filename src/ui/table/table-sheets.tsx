"use client";
// The two questions about the table: whether to put a Game on it, and which Expansions are in play.
import { useState } from "react";
import { Check, Swords } from "lucide-react";
import type { Game } from "@/shared/library";
import type { NowPlaying } from "@/shared/now-playing";
import { CANT_REACH } from "../api";
import { Crest } from "../library/crest";
import { shortName } from "../library/expansion-text";
import { useLaptop } from "../live";
import { Sheet } from "../sheet";
import { inPlayText, setTable } from "./now-playing";

/** The ticks, and sending them for everyone. */
function useChange(path: "/api/now-playing" | "/api/now-playing/expansions", game: Game, first: number[], done: () => void) {
  const { lost } = useLaptop();
  const [ticked, setTicked] = useState(first);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  async function send() {
    if (busy || lost) return;
    setBusy(true);
    setProblem(undefined);
    try {
      const { status, body } = await setTable(path, game.id, ticked);
      if (status === 200) return done();
      // A 401 has raised the sign-in sheet, which says why.
      if (status !== 401)
        setProblem(
          body.problem === "game-gone"
            ? "This Game has been removed."
            : body.problem === "not-on-the-table"
              ? `${game.name} is no longer on the table.`
              : "The laptop didn't take that. Try again.",
        );
    } catch {
      setProblem(CANT_REACH);
    }
    setBusy(false);
  }

  const tick = (id: number, on: boolean) => setTicked((now) => (on ? [...now, id] : now.filter((other) => other !== id)));
  return { ticked, tick, send, waiting: busy || lost, problem: lost ? CANT_REACH : problem };
}

function Toggles({ game, change }: { game: Game; change: ReturnType<typeof useChange> }) {
  return (
    <fieldset className="mt-4">
      <legend className="mb-1.5 font-sc text-[13px] tracking-[.14em] text-muted">Expansions in play</legend>
      {game.expansions.length === 0 ? (
        <p className="font-serif text-[16px] italic text-muted">The Library has no Expansions for {game.name}.</p>
      ) : (
        <div className="space-y-2">
          {game.expansions.map((expansion) => (
            <label key={expansion.id} className="flex min-h-12 items-center gap-3 rounded-md border border-line bg-bg px-3 py-1.5">
              <input type="checkbox" checked={change.ticked.includes(expansion.id)} onChange={(event) => change.tick(expansion.id, event.target.checked)} className="h-5 w-5 shrink-0 accent-gold" />
              <span className="min-w-0 break-words font-serif text-[17px]">{shortName(expansion.name, game.name)}</span>
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}

const Problem = ({ text }: { text?: string }) => (
  <div role="alert" className="font-sans text-[15px] text-blood not-empty:pb-2.5">
    {text}
  </div>
);

const primary = "flex h-12 items-center justify-center gap-2 rounded-md bg-gold font-sc text-[17px] font-bold text-gold-ink aria-disabled:opacity-60";

export function PutOnTable({ game, table, onClose }: { game: Game; table: NowPlaying | null; onClose: () => void }) {
  const change = useChange("/api/now-playing", game, [], onClose);
  const replaced = table && table.game.id !== game.id ? [table.game.name, inPlayText(table)].filter(Boolean).join(" · ") : null;
  return (
    <Sheet
      title={`Put ${game.name} on the table?`}
      sub={replaced ? `Replaces ${replaced} for everyone at the table.` : "Everyone at the table will see it."}
      onClose={onClose}
      footer={
        <>
          <Problem text={change.problem} />
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="h-12 flex-1 rounded-md border border-line font-sc text-[16px]">
              Cancel
            </button>
            <button type="button" onClick={change.send} aria-disabled={change.waiting || undefined} className={`${primary} flex-[2]`}>
              <Swords size={18} aria-hidden /> Put it on the table
            </button>
          </div>
        </>
      }
    >
      <div className="flex items-center gap-3 pt-1">
        <Crest game={game} size={44} />
        <div className="min-w-0 break-words font-serif text-[20px] font-bold">{game.name}</div>
      </div>
      <Toggles game={game} change={change} />
    </Sheet>
  );
}

export function ChangeExpansions({ table, onClose }: { table: NowPlaying; onClose: () => void }) {
  const change = useChange("/api/now-playing/expansions", table.game, table.inPlay, onClose);
  return (
    <Sheet
      title={`${table.game.name} is on the table`}
      sub="Change which Expansions are in play. Everyone sees the change."
      onClose={onClose}
      footer={
        <>
          <Problem text={change.problem} />
          <button type="button" onClick={change.send} aria-disabled={change.waiting || undefined} className={`${primary} w-full`}>
            <Check size={18} aria-hidden /> Save for everyone
          </button>
        </>
      }
    >
      <Toggles game={table.game} change={change} />
    </Sheet>
  );
}
