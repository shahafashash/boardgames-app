"use client";
// Step 3: anyone nominates, and every phone sees it come in.
import { AnimatePresence, motion } from "motion/react";
import { Sparkles } from "lucide-react";
import { SHORTLIST_MAX, type Nomination, type OpenPick } from "@/shared/pick";
import { Avatar } from "../kit";
import { Crest } from "../library/crest";
import { needsLine, unsureLine } from "../library/filter-text";
import { statsLine } from "../library/games";
import { useSignIn } from "../signed-in";
import { Heading, MainButton, PickFrame, type FrameProps } from "./frame";
import { usePickSend } from "./state";

export function ShortlistStep({ open, mine, frame }: { open: OpenPick; mine: boolean; frame: Omit<FrameProps, "at" | "children"> }) {
  const { me } = useSignIn();
  const { send, problem, lost } = usePickSend();
  const nominated = new Map(open.shortlist.map((one) => [one.game.id, one]));
  // A nomination stays listed even if its Game no longer fits.
  const listed = [...open.fitting, ...open.shortlist.filter((one) => !open.fitting.some((fitting) => fitting.game.id === one.game.id))].sort((a, b) =>
    a.game.name.localeCompare(b.game.name, "en"),
  );
  const count = open.shortlist.length;

  const canTakeBack = (one: Nomination) => (one.by ? one.by.id === me.member.id : mine);

  function tap(gameId: number) {
    const one = nominated.get(gameId);
    if (!one) void send("nominate", { id: open.id, gameId });
    else if (canTakeBack(one)) void send("withdraw", { id: open.id, gameId });
  }

  return (
    <PickFrame
      {...frame}
      at={2}
      problem={problem}
      sub={
        <p role="status" className="text-center font-sans text-[14px] text-muted">
          {count} of {SHORTLIST_MAX} nominated
        </p>
      }
      main={
        mine && (
          <MainButton disabled={lost || !count} onClick={() => send("next", { id: open.id, from: "shortlist" })}>
            Next · choose the way
          </MainButton>
        )
      }
      hint={mine ? undefined : `${open.starter.name} moves on when the list is ready.`}
    >
      <Heading sub="Tap to nominate. Everyone's nominations show here as they come in.">Nominate Games</Heading>
      <ul aria-label="Games to nominate" className="space-y-2">
        {listed.map((found) => {
          const one = nominated.get(found.game.id);
          const note = [needsLine(found.game, found), unsureLine(found)].filter(Boolean).join(" · ");
          return (
            <li key={found.game.id}>
              <button
                type="button"
                aria-pressed={!!one}
                aria-disabled={(one ? !canTakeBack(one) : count >= SHORTLIST_MAX) || lost || undefined}
                onClick={() => tap(found.game.id)}
                className={`flex min-h-[72px] w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors ${one ? "border-gold bg-gold/10" : "border-line"}`}
              >
                <Crest game={found.game} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block font-serif text-[19px] font-bold leading-tight">{found.game.name}</span>
                  <span className="block font-sans text-[14px] text-muted">{statsLine(found.game)}</span>
                  {note && <span className="block font-sans text-[13px] text-gold">{note}</span>}
                </span>
                <AnimatePresence>
                  {one && (
                    <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} className="flex shrink-0 items-center gap-1.5">
                      {one.by ? <Avatar {...one.by} size={26} /> : <Sparkles size={18} className="text-gold" aria-hidden />}
                      <span className="font-sans text-[13px] text-muted">{!one.by ? "Suggested" : one.by.id === me.member.id ? "You" : one.by.name}</span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </li>
          );
        })}
      </ul>
      {count === 0 && (
        <button
          type="button"
          aria-disabled={lost || undefined}
          onClick={() => send("suggest", { id: open.id })}
          className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-md border border-dashed border-line px-3 font-sc text-[16px] text-muted"
        >
          <Sparkles size={17} aria-hidden /> Nobody nominating? Let the app suggest
        </button>
      )}
    </PickFrame>
  );
}
