"use client";
// Step 4: the starter chooses how the choice is made. It can't change once started.
import { useState } from "react";
import { Check, Dices } from "lucide-react";
import type { OpenPick, Way } from "@/shared/pick";
import { Heading, MainButton, PickFrame, type FrameProps } from "./frame";
import { usePickSend } from "./state";

const ways: { way: Way; icon: React.ReactNode; title: string; how: string; start: string }[] = [
  { way: "wheel", icon: <Dices size={26} aria-hidden />, title: "The Wheel", how: "One spin. Every Game has the same chance.", start: "Start the Wheel" },
];

export function WayStep({ open, mine, frame }: { open: OpenPick; mine: boolean; frame: Omit<FrameProps, "at" | "children"> }) {
  const { send, problem, lost } = usePickSend();
  const [chosen, setChosen] = useState<Way>("wheel");
  const names = open.shortlist.map((one) => one.game.name);

  return (
    <PickFrame
      {...frame}
      at={3}
      problem={problem}
      main={
        mine && (
          <MainButton disabled={lost} onClick={() => send("way", { id: open.id, way: chosen })}>
            {ways.find((one) => one.way === chosen)!.start}
          </MainButton>
        )
      }
      hint={mine ? "Only you choose. The way can't change once it starts." : `${open.starter.name} is choosing the way.`}
    >
      <Heading sub={`${names.length} ${names.length === 1 ? "Game" : "Games"}: ${names.join(", ")}.`}>How do we choose?</Heading>
      <div role="radiogroup" aria-label="Way to choose" className="space-y-3">
        {ways.map(({ way, icon, title, how }) => {
          const on = mine && chosen === way;
          return (
            <button
              key={way}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={!mine}
              onClick={() => setChosen(way)}
              className={`flex min-h-[84px] w-full items-center gap-4 rounded-lg border-2 px-4 text-left disabled:cursor-default ${on ? "border-gold bg-gold/10" : "border-line"}`}
            >
              <span className={on ? "text-gold" : "text-muted"}>{icon}</span>
              <span className="flex-1">
                <span className="block font-sc text-[21px] font-bold">{title}</span>
                <span className="font-sans text-[15px] text-muted">{how}</span>
              </span>
              <span className={`grid h-6 w-6 place-items-center rounded-full border-2 ${on ? "border-gold bg-gold" : "border-line"}`}>{on && <Check size={14} className="text-gold-ink" aria-hidden />}</span>
            </button>
          );
        })}
      </div>
    </PickFrame>
  );
}
