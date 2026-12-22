"use client";
// Steps 5 and 6: the spin, the winner, and a Pick closed with nothing chosen.
import { motion } from "motion/react";
import { Dices, Swords } from "lucide-react";
import type { EndedPick, OpenPick, Results, Spin } from "@/shared/pick";
import { Crest } from "../library/crest";
import { shortName } from "../library/expansion-text";
import { MODE_LABEL, playersText, timeText } from "../library/games";
import { Heading, MainButton, PickFrame, type FrameProps } from "./frame";
import { closedLine, tieLine, usePickSend, wonLine } from "./state";
import { Wheel } from "./wheel";

type Frame = Omit<FrameProps, "at" | "children">;
export type Won = Extract<EndedPick, { outcome: "won" }>;

export function WheelStep({
  id,
  open,
  spin,
  results,
  mine,
  frame,
  stopped,
  onStopped,
  onSee,
}: {
  id: number;
  /** Gone once the winner is on the table. */
  open: OpenPick | null;
  spin: Spin | null;
  /** Given when the Wheel settles a tied Vote. */
  results: Results | null;
  mine: boolean;
  frame: Frame;
  stopped: boolean;
  onStopped: () => void;
  /** Only when the laptop has put the winner on the table. */
  onSee?: () => void;
}) {
  const { send, problem, lost } = usePickSend();
  const items = spin?.wheel ?? open!.shortlist.map((one) => ({ id: one.game.id, name: one.game.name }));
  const winner = spin && stopped ? spin.wheel[spin.land]! : null;
  const starter = open?.starter.name;

  return (
    <PickFrame
      {...frame}
      at={results ? 5 : 4}
      fifth={results ? undefined : "Spin"}
      problem={problem}
      main={
        winner ? (
          <MainButton disabled={!onSee} onClick={onSee}>
            <Swords size={19} aria-hidden /> See {winner.name}
          </MainButton>
        ) : (
          (mine || spin) && (
            <MainButton disabled={!!spin || lost} onClick={() => send("spin", { id })}>
              <Dices size={20} aria-hidden /> {spin ? "Spinning…" : "Spin"}
            </MainButton>
          )
        )
      }
      hint={spin ? undefined : mine ? "Every phone sees the same spin." : `${starter} spins. Every phone sees the same spin.`}
    >
      <Heading sub={results ? tieLine(results) : "Every Game has the same chance."}>{results ? "A tie. The Wheel decides." : "The Wheel"}</Heading>
      <div className="py-4">
        <Wheel items={items} land={spin?.land} onDone={onStopped} />
      </div>
      <p role="status" className="min-h-16 text-center font-sc text-[28px] font-bold text-gold">
        {winner && (
          <motion.span initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="inline-block">
            {winner.name}
          </motion.span>
        )}
      </p>
    </PickFrame>
  );
}

export function Winner({ won, frame, onOpen }: { won: Won; frame: Frame; onOpen: () => void }) {
  const { winner, played, needs, replaced } = won;
  const facts = [
    `${playersText(played)} players`,
    timeText(played),
    played.modes.map((mode) => MODE_LABEL[mode].toLowerCase()).join(", "),
    needs.length ? `with ${needs.map((name) => shortName(name, winner.name)).join(" and ")}` : "no Expansions needed",
  ].filter(Boolean);
  return (
    <PickFrame
      {...frame}
      at={5}
      main={
        <MainButton onClick={onOpen}>
          <Swords size={19} aria-hidden /> Open {winner.name}
        </MainButton>
      }
      hint="It's on the table for everyone. The Pick is closed."
    >
      <div className="flex flex-col items-center pt-6 text-center">
        <p className="font-sc text-[15px] tracking-[.2em] text-muted">Tonight we play</p>
        <motion.div initial={{ scale: 0.5, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: "spring", damping: 12, stiffness: 140 }} className="mt-6">
          <Crest game={winner} size={140} />
        </motion.div>
        <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="mt-5 text-balance font-sc text-[42px] font-bold leading-none text-gold">
          {winner.name}
        </motion.h1>
        <p className="mt-2 font-serif text-[18px] italic text-muted">{wonLine(won)}</p>
        <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-gold/15 px-4 py-2 font-sc text-[15px] text-gold">
          <span className="h-2 w-2 shrink-0 rounded-full bg-gold" aria-hidden /> Now on the table{replaced && ` · replaces ${replaced}`}
        </p>
        <p className="mt-4 font-sans text-[14px] text-muted">{facts.join(" · ")}</p>
      </div>
    </PickFrame>
  );
}

export function Closed({ by, frame, onClose }: { by: string; frame: Frame; onClose: () => void }) {
  return (
    <PickFrame {...frame} at={5} main={<MainButton onClick={onClose}>Done</MainButton>}>
      <Heading>The Pick is closed</Heading>
      <p className="font-serif text-[19px]">{closedLine(by)}</p>
    </PickFrame>
  );
}
