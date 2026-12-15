import Link from "next/link";
import type { Game } from "@/shared/library";
import { Crest } from "./crest";
import { statsLine } from "./games";

/** The name is taken: here is the Game that has it, instead of a second one. */
export function AlreadyThere({ game }: { game: Game }) {
  return (
    <div role="status" className="mt-2 rounded-md border border-gold bg-gold/10 p-3">
      <p className="font-serif text-[17px] leading-snug">{game.name} is already in the Library.</p>
      <Link href={`/library/${game.id}`} replace className="mt-2 flex min-h-14 items-center gap-3 rounded-md border border-line bg-bg-2 px-3 py-2">
        <Crest game={game} size={30} />
        <span className="min-w-0 flex-1">
          <span className="block font-sc text-[17px] font-bold">Open {game.name}</span>
          <span className="block font-sans text-[13px] text-muted">{statsLine(game)}</span>
        </span>
      </Link>
    </div>
  );
}
