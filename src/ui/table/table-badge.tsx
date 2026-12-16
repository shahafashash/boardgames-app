"use client";
// Under a Game's name: put it on the table, or see that it is there and change its Expansions.
import { useState } from "react";
import { ChevronDown, Swords } from "lucide-react";
import type { Game } from "@/shared/library";
import { useLaptop } from "../live";
import { inPlayText, useNowPlaying } from "./now-playing";
import { ChangeExpansions, PutOnTable } from "./table-sheets";

const badge = "mt-2 inline-flex items-center gap-1.5 rounded-full px-3 font-sc tracking-wide text-gold aria-disabled:opacity-60";

export function TableBadge({ game }: { game: Game }) {
  const table = useNowPlaying();
  const { lost } = useLaptop();
  const [asking, setAsking] = useState<"put" | "expansions">();
  if (table === undefined) return null;

  const here = table?.game.id === game.id ? table : null;
  const dot = <span className="h-2 w-2 shrink-0 rounded-full bg-gold" aria-hidden />;
  const withText = here && inPlayText(here);
  return (
    <>
      {!here ? (
        <button type="button" aria-disabled={lost || undefined} onClick={() => !lost && setAsking("put")} className={`${badge} h-11 border border-gold px-4 text-[15px]`}>
          <Swords size={16} aria-hidden /> Put on the table
        </button>
      ) : here.game.expansions.length === 0 ? (
        <span className={`${badge} min-h-9 bg-gold/15 text-[13px]`}>{dot} On the table</span>
      ) : (
        <button
          type="button"
          aria-disabled={lost || undefined}
          aria-label={`On the table${withText ? ` with ${withText}` : ""}. Change Expansions in play`}
          onClick={() => !lost && setAsking("expansions")}
          className={`${badge} min-h-11 bg-gold/15 py-1 text-left text-[13px]`}
        >
          {dot} On the table{withText && ` · with ${withText}`} <ChevronDown size={14} className="shrink-0" aria-hidden />
        </button>
      )}
      {asking === "put" && <PutOnTable game={game} table={table} onClose={() => setAsking(undefined)} />}
      {asking === "expansions" && here && <ChangeExpansions table={here} onClose={() => setAsking(undefined)} />}
    </>
  );
}
