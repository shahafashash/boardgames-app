"use client";
import { GAME_NAME_MAX, MODES, type ListedGame } from "@/shared/library";
import type { Draft } from "./draft";
import { MODE_LABEL } from "./games";

const input = "h-12 w-full rounded-md border-2 border-line bg-bg-2 px-3.5 font-serif text-[19px] outline-none placeholder:text-muted focus:border-gold";

function Field({ label, hint, children, after }: { label: string; hint: React.ReactNode; children: React.ReactNode; after?: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 font-sc text-[15px] font-bold tracking-wide text-gold">{label}</div>
      {children}
      {hint && <div className="mt-1 font-sans text-[13px] leading-snug text-muted">{hint}</div>}
      {after}
    </div>
  );
}

type Props = {
  draft: Draft;
  onChange: (draft: Draft) => void;
  /** The list's row, when the details were filled in from it. */
  from?: ListedGame;
  underName?: React.ReactNode;
};

export function DetailsFields({ draft, onChange, from, underName }: Props) {
  const text = (key: Exclude<keyof Draft, "modes">, label: string, more: React.ComponentProps<"input"> = {}) => (
    <input {...more} aria-label={label} value={draft[key]} onChange={(event) => onChange({ ...draft, [key]: event.target.value })} autoComplete="off" className={input} />
  );
  return (
    <div className="space-y-5">
      <Field label="Name" hint={from ? null : "Required"} after={underName}>
        {text("name", "Name", { maxLength: GAME_NAME_MAX })}
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Players, fewest" hint={from?.minPlayers ? null : "Required"}>
          {text("minPlayers", "Fewest players", { inputMode: "numeric", placeholder: "–" })}
        </Field>
        <Field label="Players, most" hint={from?.maxPlayers ? null : "Required"}>
          {text("maxPlayers", "Most players", { inputMode: "numeric", placeholder: "–" })}
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Best with" hint={from?.bestWith ? <>Most &ldquo;Best&rdquo; votes in the list&apos;s poll</> : "Optional"}>
          {text("bestWith", "Best with", { inputMode: "numeric", placeholder: "–" })}
        </Field>
        <Field label="Weight" hint={from?.weight ? "Out of 5" : "Optional, out of 5"}>
          {text("weight", "Weight", { inputMode: "decimal", placeholder: "–" })}
        </Field>
      </div>
      <Field label="Time, minutes" hint={from?.time ? null : "Optional"}>
        {text("time", "Time in minutes", { placeholder: "e.g. 30–60" })}
      </Field>
      <Field label="Modes" hint={from ? "The list marks co-op and solo games; tick Competitive yourself." : "Optional"}>
        <div className="flex flex-wrap gap-2">
          {MODES.map((mode) => {
            const on = draft.modes.includes(mode);
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={on}
                onClick={() => onChange({ ...draft, modes: on ? draft.modes.filter((other) => other !== mode) : [...draft.modes, mode] })}
                className="h-11 rounded-full border border-line px-4 font-sc text-[15px] tracking-wide aria-pressed:border-gold aria-pressed:bg-gold aria-pressed:text-gold-ink"
              >
                {MODE_LABEL[mode]}
              </button>
            );
          })}
        </div>
      </Field>
    </div>
  );
}
