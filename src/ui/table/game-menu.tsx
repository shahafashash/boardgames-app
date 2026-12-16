"use client";
// A Game's ⋯ menu in the Library: a sheet on a phone, a menu beside the row on a laptop.
import { useState } from "react";
import Link from "next/link";
import { BookOpen, MoreHorizontal, Swords } from "lucide-react";
import type { Game } from "@/shared/library";
import { playersText, timeText } from "../library/games";
import { useLaptop } from "../live";
import { Sheet } from "../sheet";
import { NominateEntry } from "../pick/nominate";
import { useNowPlaying } from "./now-playing";
import { ChangeExpansions, PutOnTable } from "./table-sheets";

/** Beside the name of the Game on the table. */
export function OnTableMark({ gameId }: { gameId: number }) {
  const table = useNowPlaying();
  return table?.game.id === gameId ? <Swords size={15} className="ml-1.5 inline shrink-0 text-gold" aria-label="On the table" /> : null;
}

const item = "flex w-full items-center gap-3 px-4 py-3 text-left font-sc text-[17px] hover:bg-bg aria-disabled:opacity-60";

export function GameMenu({ game, beside }: { game: Game; beside?: boolean }) {
  const table = useNowPlaying();
  const { lost } = useLaptop();
  const [open, setOpen] = useState<"menu" | "put" | "expansions">();
  const close = () => setOpen(undefined);
  const here = table?.game.id === game.id ? table : null;

  const entry = (label: string, sub: string, next: "put" | "expansions") => (
    <button type="button" aria-disabled={lost || undefined} onClick={() => !lost && setOpen(next)} className={`${item} items-start`}>
      <Swords size={20} className="mt-0.5 shrink-0 text-gold" aria-hidden />
      <span>
        <span className="block font-bold text-gold">{label}</span>
        <span className="block font-sans text-[13px] text-muted">{sub}</span>
      </span>
    </button>
  );
  const entries = (
    <>
      {!here
        ? entry("Put on the table", table ? `Replaces ${table.game.name} for everyone` : "For everyone at the table", "put")
        : here.game.expansions.length > 0 && entry("Change Expansions in play", "It is on the table", "expansions")}
      <NominateEntry game={game} className={item} onDone={close} />
      <Link href={`/library/${game.id}`} className={`${item} border-t border-line first:border-t-0`}>
        <BookOpen size={19} className="shrink-0 text-muted" aria-hidden /> Open {game.name}
      </Link>
    </>
  );

  return (
    // A click in here is not a click on the row around it.
    <div className="relative shrink-0" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.key === "Escape" && close()}>
      <button type="button" aria-label={`More for ${game.name}`} aria-haspopup="dialog" aria-expanded={open === "menu"} onClick={() => setOpen(open === "menu" ? undefined : "menu")} className="grid h-11 w-11 place-items-center rounded-full text-muted aria-expanded:text-gold">
        <MoreHorizontal size={20} aria-hidden />
      </button>
      {open === "menu" &&
        (beside ? (
          <>
            <div className="fixed inset-0 z-30" onClick={close} aria-hidden />
            <div role="dialog" aria-label={game.name} className="absolute top-full right-0 z-40 w-[290px] overflow-hidden rounded-lg border border-line bg-bg-2 shadow-[0_18px_50px_rgba(0,0,0,.45)]">
              {entries}
            </div>
          </>
        ) : (
          <Sheet
            title={game.name}
            sub={[`${playersText(game)} players`, timeText(game)].filter(Boolean).join(" · ")}
            onClose={close}
            footer={
              <button type="button" onClick={close} className="h-12 w-full rounded-md border border-line font-sc text-[17px] font-bold">
                Cancel
              </button>
            }
          >
            <div className="-mx-5 border-y border-line">{entries}</div>
          </Sheet>
        ))}
      {open === "put" && table !== undefined && <PutOnTable game={game} table={table} onClose={close} />}
      {open === "expansions" && here && <ChangeExpansions table={here} onClose={close} />}
    </div>
  );
}
