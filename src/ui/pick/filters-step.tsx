"use client";
// Step 2: time and Modes, all optional. The starter chooses; the others watch.
import { useState } from "react";
import { NOTHING } from "@/shared/find";
import type { LeftOut, OpenPick, PickFilters, Why } from "@/shared/pick";
import { games } from "../library/filter-text";
import { Choices } from "../library/filters";
import { MODE_LABEL } from "../library/games";
import { Heading, MainButton, PickFrame, type FrameProps } from "./frame";
import { usePickSend } from "./state";

/** "Gloomhaven (too long)". */
function leftOutText({ name, why }: LeftOut, open: OpenPick) {
  const said: Record<Why, string> = {
    players: `not for ${open.players}`,
    time: "too long",
    modes: `not ${open.modes.map((mode) => MODE_LABEL[mode].toLowerCase()).join(" or ")}`,
    together: "not all at once",
  };
  return `${name} (${why.map((one) => said[one]).join(", ")})`;
}

export function FiltersStep({ open, mine, frame }: { open: OpenPick; mine: boolean; frame: Omit<FrameProps, "at" | "children"> }) {
  const { send, problem, lost } = usePickSend();
  // The starter's own taps show at once; nobody else changes these.
  const [draft, setDraft] = useState<PickFilters>({ time: open.time, modes: open.modes });
  const shown = mine ? draft : open;
  const wanted = { ...NOTHING, time: shown.time, modes: shown.modes };

  function change(changes: object) {
    const next = { time: draft.time, modes: draft.modes, ...changes };
    setDraft(next);
    void send("filters", { id: open.id, ...next });
  }

  return (
    <PickFrame
      {...frame}
      at={1}
      problem={problem}
      main={
        mine && (
          <MainButton disabled={lost || !open.fitting.length} onClick={() => send("next", { id: open.id, from: "filters" })}>
            Show {games(open.fitting.length)}
          </MainButton>
        )
      }
      hint={mine ? "Only you, who started the Pick, see this button." : `${open.starter.name} is choosing.`}
    >
      <Heading sub="All optional. Expansions count: a Game fits if any of its Expansions makes it fit.">Anything else?</Heading>
      <fieldset disabled={!mine || lost} className="space-y-6">
        {(["time", "modes"] as const).map((filter) => (
          <div key={filter} role="group" aria-label={{ time: "Time", modes: "Modes" }[filter]}>
            <div className="mb-2 font-sc text-[15px] tracking-wide text-gold">{{ time: "Time", modes: "Modes" }[filter]}</div>
            <Choices filter={filter} wanted={wanted} change={change} />
          </div>
        ))}
      </fieldset>
      {open.leftOut.length > 0 && <p className="mt-6 font-serif text-[16px] italic text-muted">Left out: {open.leftOut.map((one) => leftOutText(one, open)).join(", ")}.</p>}
    </PickFrame>
  );
}
