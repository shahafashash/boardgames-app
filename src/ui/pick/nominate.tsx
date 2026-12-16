"use client";
// "Nominate for a Pick", in a Game's ⋯ menu while the open Pick is taking nominations.
import { Dices } from "lucide-react";
import type { Game } from "@/shared/library";
import { SHORTLIST_MAX } from "@/shared/pick";
import { useSignIn } from "../signed-in";
import { usePick, usePickSend } from "./state";

export function NominateEntry({ game, className, onDone }: { game: Game; className: string; onDone: () => void }) {
  const open = usePick()?.open;
  const { send, lost } = usePickSend();
  const { say } = useSignIn();
  const offered =
    open?.step === "shortlist" &&
    open.shortlist.length < SHORTLIST_MAX &&
    open.fitting.some((one) => one.game.id === game.id) &&
    !open.shortlist.some((one) => one.game.id === game.id);
  if (!offered) return null;

  return (
    <button
      type="button"
      aria-disabled={lost || undefined}
      onClick={async () => {
        if (!(await send("nominate", { id: open.id, gameId: game.id }))) return;
        say(`${game.name} is nominated`);
        onDone();
      }}
      className={`${className} border-t border-line first:border-t-0`}
    >
      <Dices size={19} className="shrink-0 text-muted" aria-hidden /> Nominate for a Pick
    </button>
  );
}
