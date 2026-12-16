"use client";
// Step 1, before there is a Pick: how many are playing.
import { useState } from "react";
import { motion } from "motion/react";
import { Minus, Plus } from "lucide-react";
import { ANY, fit } from "@/shared/find";
import { PLAYERS_MAX } from "@/shared/pick";
import { useGames } from "../library/games";
import { useSignIn } from "../signed-in";
import { Heading, MainButton, PickFrame } from "./frame";
import { usePickSend } from "./state";

const round = "grid h-16 w-16 place-items-center rounded-full border border-line disabled:opacity-40";

export function Players({ onClose }: { onClose: () => void }) {
  const { me } = useSignIn();
  const { games } = useGames();
  const { send, problem, lost } = usePickSend();
  const [n, setN] = useState(4);
  const [busy, setBusy] = useState(false);

  async function start() {
    setBusy(true);
    // The tab moves on to the open Pick as soon as the laptop says there is one.
    if (!(await send("", { players: n }))) setBusy(false);
  }

  return (
    <PickFrame
      at={0}
      about={`${me.member.name} is starting one`}
      onClose={onClose}
      problem={problem}
      main={
        <MainButton disabled={busy || lost} onClick={start}>
          Next
        </MainButton>
      }
    >
      <Heading sub="That sets the player count for the Games shown.">How many are playing?</Heading>
      <div className="flex items-center justify-center gap-6 py-6">
        <button type="button" aria-label="Fewer players" disabled={n === 1} onClick={() => setN(n - 1)} className={round}>
          <Minus size={26} aria-hidden />
        </button>
        <motion.output key={n} initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="w-24 text-center font-sc text-[88px] font-bold leading-none text-gold">
          {n}
        </motion.output>
        <button type="button" aria-label="More players" disabled={n === PLAYERS_MAX} onClick={() => setN(n + 1)} className={round}>
          <Plus size={26} aria-hidden />
        </button>
      </div>
      {Array.isArray(games) && (
        <p className="text-center font-serif text-[17px] italic text-muted">
          {games.filter((game) => fit(game, { ...ANY, players: n })).length} of {games.length} Games play {n}
        </p>
      )}
      <p className="mt-8 font-sans text-[14px] leading-snug text-muted">Starting a Pick tells every phone. Anyone signed in can nominate and vote; there is one Pick open at a time.</p>
    </PickFrame>
  );
}
