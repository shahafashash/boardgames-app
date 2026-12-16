"use client";
// What an Expansion changes: every value starts at "no change", and only what is typed is kept.
import { useState } from "react";
import { MODES, type Game } from "@/shared/library";
import type { ExpansionDraft } from "./expansion-draft";
import { MODE_LABEL, NOT_SET, playersText, timeText, weightText } from "./games";

const input = "h-12 w-full min-w-0 rounded-md border-2 border-line bg-bg-2 px-3.5 font-serif text-[19px] outline-none placeholder:text-muted focus:border-gold";
const label = "font-sc text-[15px] font-bold tracking-wide";

type Key = "players" | "time" | "weight" | "bestWith";
type Text = Exclude<keyof ExpansionDraft, "modes">;

const rows: { key: Key; title: string; fields: [Text, string, React.ComponentProps<"input">][]; base: (game: Game) => string }[] = [
  {
    key: "players",
    title: "Players",
    fields: [
      ["minPlayers", "Fewest players", { inputMode: "numeric", placeholder: "fewest" }],
      ["maxPlayers", "Most players", { inputMode: "numeric", placeholder: "most" }],
    ],
    base: playersText,
  },
  { key: "time", title: "Time", fields: [["time", "Time in minutes", { placeholder: "minutes, e.g. 30–60" }]], base: (game) => timeText(game) ?? NOT_SET },
  { key: "weight", title: "Weight", fields: [["weight", "Weight", { inputMode: "decimal", placeholder: "out of 5" }]], base: (game) => weightText(game) ?? NOT_SET },
  { key: "bestWith", title: "Best with", fields: [["bestWith", "Best with", { inputMode: "numeric", placeholder: "players" }]], base: (game) => String(game.bestWith ?? NOT_SET) },
];

export function ExpansionFields({ game, draft, onChange }: { game: Game; draft: ExpansionDraft; onChange: (draft: ExpansionDraft) => void }) {
  const [opened, setOpened] = useState<Key[]>([]);
  return (
    <div className="space-y-4">
      <p className="font-sans text-[14px] leading-snug text-muted">Say only what it changes when it&apos;s in play; leave the rest alone.</p>
      <div>
        <div className={`mb-1.5 text-gold ${label}`}>Adds Modes</div>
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
      </div>
      <div className="grid gap-3">
        {rows.map((row) => {
          const open = opened.includes(row.key) || row.fields.some(([field]) => draft[field] !== "");
          if (!open)
            return (
              <button
                key={row.key}
                type="button"
                onClick={() => setOpened([...opened, row.key])}
                className="flex min-h-12 items-center justify-between gap-3 rounded-md border border-dashed border-line px-3 text-left"
              >
                <span className="font-sc text-[15px] text-muted">{row.title}</span>
                <span className="font-sans text-[13px] text-muted">no change</span>
              </button>
            );
          return (
            <div key={row.key} className="rounded-md border border-gold/60 p-3">
              <div className="flex items-center justify-between gap-3">
                <span className={`text-gold ${label}`}>{row.title}</span>
                <button
                  type="button"
                  onClick={() => {
                    setOpened(opened.filter((key) => key !== row.key));
                    onChange({ ...draft, ...Object.fromEntries(row.fields.map(([field]) => [field, ""])) });
                  }}
                  className="-my-2 -mr-1 min-h-11 px-1 font-sans text-[13px] text-muted underline underline-offset-4"
                >
                  No change
                </button>
              </div>
              <div className="mt-2 flex gap-3">
                {row.fields.map(([field, name, more]) => (
                  <input key={field} {...more} aria-label={name} value={draft[field]} onChange={(event) => onChange({ ...draft, [field]: event.target.value })} autoComplete="off" className={input} />
                ))}
              </div>
              <div className="mt-1 font-sans text-[13px] text-muted">Without it: {row.base(game)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
