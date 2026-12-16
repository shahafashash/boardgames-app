"use client";
// Step 5 of a Vote: a secret ballot, locked once. Phones hear only how many have locked.
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Eye, Lock } from "lucide-react";
import { ballotSize, type OpenPick } from "@/shared/pick";
import { Crest } from "../library/crest";
import { statsLine } from "../library/games";
import { useSignIn } from "../signed-in";
import { Heading, MainButton, PickFrame, type FrameProps } from "./frame";
import { usePickSend } from "./state";

const PLACES = ["1st", "2nd", "3rd"];

/** This phone's own locked ballot. The laptop tells no phone what is on one, so it is kept here. */
function ownBallot(key: string): number[] {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "[]");
  } catch {
    return [];
  }
}

export function VoteStep({ open, mine, frame }: { open: OpenPick; mine: boolean; frame: Omit<FrameProps, "at" | "children"> }) {
  const { me } = useSignIn();
  const { send, problem, lost } = usePickSend();
  const key = `pick-ballot:${open.id}:${me.member.id}`;
  const [chosen, setChosen] = useState<number[]>(() => ownBallot(key));
  const [busy, setBusy] = useState(false);

  const ranked = open.way === "ranked";
  const games = open.shortlist.map((one) => one.game);
  const size = ballotSize(open.way!, games.length);
  const locked = open.vote.mine;
  const full = chosen.length === size;
  const starter = open.starter.name;

  const tap = (id: number) =>
    setChosen((now) => (!ranked ? [id] : now.includes(id) ? now.filter((one) => one !== id) : now.length < size ? [...now, id] : now));

  async function lock() {
    setBusy(true);
    // Kept before it is sent: the news of the lock may arrive before the answer does.
    try {
      localStorage.setItem(key, JSON.stringify(chosen));
    } catch {
      // A phone that keeps nothing just doesn't show the ballot again after a reload.
    }
    if (!(await send("vote", { id: open.id, picks: chosen }))) setBusy(false);
  }

  const show = () => send("results", { id: open.id });
  const count = open.vote.locked;

  const main = !locked ? (
    <MainButton disabled={!full || busy || lost} onClick={lock}>
      <Lock size={18} aria-hidden /> Lock my vote
    </MainButton>
  ) : mine ? (
    <ShowResults disabled={!count || lost} onClick={show} />
  ) : (
    <p className="flex min-h-14 items-center justify-center gap-2 rounded-md border border-line px-3 text-center font-sc text-[17px] text-muted">
      <Lock size={17} className="shrink-0" aria-hidden /> Locked · waiting for {starter}
    </p>
  );

  const left = size - chosen.length;
  const hint = locked
    ? mine
      ? "Only you see this button. Nobody sees a ballot until then."
      : `${starter} shows the results when ready.`
    : full
      ? "Once locked, it can't change."
      : ranked
        ? `Tap ${left}${chosen.length ? " more" : ""}, in order.`
        : "Choose one Game.";

  return (
    <PickFrame
      {...frame}
      at={4}
      problem={problem}
      sub={<LockedCount locked={count} of={Math.max(open.players, count)} />}
      main={
        <>
          {main}
          {/* The starter may show what is locked without voting. */}
          {mine && !locked && count > 0 && (
            <button type="button" aria-disabled={lost || undefined} onClick={show} className="mt-1 min-h-11 w-full font-sc text-[15px] tracking-wide text-muted underline underline-offset-4">
              Show results to everyone
            </button>
          )}
        </>
      }
      hint={hint}
    >
      {locked ? (
        <Heading sub={`Your ballot is sealed. Nobody sees it until ${mine ? "you show" : `${starter} shows`} the results.`}>Vote locked</Heading>
      ) : ranked ? (
        <Heading sub={size === 3 ? "Tap your favourite first, then your 2nd and 3rd. Tap again to take one out." : "Tap your favourite first and rank them all. Tap again to take one out."}>
          {size === 3 ? "Your top 3" : "Rank them"}
        </Heading>
      ) : (
        <Heading sub="One vote each. Most votes wins.">Your vote</Heading>
      )}

      {locked ? (
        <ol aria-label="Your ballot" className="space-y-2">
          {chosen.map((id, i) => (
            <li key={id} className="flex min-h-16 items-center gap-3 rounded-lg border border-line px-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-gold font-sc text-[20px] font-bold text-gold">
                {ranked ? i + 1 : <Check size={20} aria-hidden />}
              </span>
              <span className="flex-1 font-serif text-[18px] font-bold">{games.find((game) => game.id === id)?.name}</span>
              <Lock size={16} className="shrink-0 text-muted" aria-hidden />
            </li>
          ))}
        </ol>
      ) : ranked ? (
        <ul aria-label="Your ballot" className="space-y-2">
          {games.map((game) => {
            const at = chosen.indexOf(game.id);
            return (
              <li key={game.id}>
                <button
                  type="button"
                  aria-label={at < 0 ? game.name : `${game.name}, your ${PLACES[at]} choice`}
                  aria-pressed={at >= 0}
                  onClick={() => tap(game.id)}
                  className={`flex min-h-[76px] w-full items-center gap-3 rounded-lg border-2 px-3 py-2 text-left ${at >= 0 ? "border-gold bg-gold/10" : "border-line"}`}
                >
                  <span className="grid h-12 w-12 shrink-0 place-items-center">
                    <AnimatePresence mode="wait">
                      {at >= 0 ? (
                        <motion.span key="place" initial={{ scale: 0.4, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0.4, opacity: 0 }} className="grid h-12 w-12 place-items-center rounded-full bg-gold font-sc text-[24px] font-bold text-gold-ink">
                          {at + 1}
                        </motion.span>
                      ) : (
                        <motion.span key="crest" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                          <Crest game={game} size={38} />
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-serif text-[19px] font-bold leading-tight">{game.name}</span>
                    <span className="block font-sans text-[14px] text-muted">{statsLine(game)}</span>
                  </span>
                  {at >= 0 && <span className="shrink-0 font-sc text-[15px] text-gold">{3 - at === 1 ? "1 pt" : `${3 - at} pts`}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <div role="radiogroup" aria-label="Your vote" className="grid grid-cols-2 gap-3">
          {games.map((game) => {
            const on = chosen.includes(game.id);
            return (
              <button
                key={game.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => tap(game.id)}
                className={`flex min-h-[150px] flex-col items-center justify-center gap-2 rounded-lg border-2 p-3 ${on ? "border-gold bg-gold/10" : "border-line"}`}
              >
                <Crest game={game} size={52} />
                <span className="text-balance text-center font-serif text-[18px] font-bold leading-tight">{game.name}</span>
                {on && <Check size={18} className="text-gold" aria-hidden />}
              </button>
            );
          })}
        </div>
      )}
    </PickFrame>
  );
}

export function ShowResults(props: { disabled: boolean; onClick: () => void }) {
  return (
    <MainButton {...props}>
      <Eye size={20} aria-hidden /> Show results to everyone
    </MainButton>
  );
}

function LockedCount({ locked, of }: { locked: number; of: number }) {
  return (
    <div className="flex items-center justify-center gap-2.5">
      {of <= 8 && (
        <div className="flex gap-1" aria-hidden>
          {Array.from({ length: of }, (_, i) => (
            <span key={i} className={`h-2.5 w-6 rounded-full ${i < locked ? "bg-seal" : "bg-line"}`} />
          ))}
        </div>
      )}
      <p role="status" aria-atomic="true" className="font-sans text-[14px] text-muted">
        {locked} of {of} have locked their vote
      </p>
    </div>
  );
}
