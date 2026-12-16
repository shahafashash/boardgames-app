"use client";
// Never an unexplained empty list: which filters leave nothing, and what loosening one brings back.
import { X } from "lucide-react";
import { active, NOTHING, type Filter, type Wanted } from "@/shared/find";
import type { Game } from "@/shared/library";
import { ANY_LABEL, games, nothingLine } from "./filter-text";

type Props = {
  wanted: Wanted;
  /** Whether any Game at all is called what was typed. */
  nameFound: boolean;
  options: { filter: Filter; games: Game[] }[];
  change: (changes: Partial<Wanted>) => void;
};

export function NoMatch({ wanted, nameFound, options, change }: Props) {
  const on = active(wanted);
  const clear = on.some((filter) => filter !== "name") && (
    <button type="button" onClick={() => change(NOTHING)} className="mt-3 min-h-11 px-3 font-sans text-[15px] text-gold underline underline-offset-2">
      Clear all filters
    </button>
  );
  if (!nameFound)
    return (
      <div className="mt-6 text-center">
        <p className="font-serif text-[18px] text-muted">No Game called “{wanted.name.trim()}” in the Library.</p>
        {clear}
      </div>
    );

  return (
    <div className="mx-auto max-w-md pt-8 text-center">
      <h2 className="font-sc text-[27px] font-bold leading-tight">{["No Game fits", "No Game fits both"][on.length - 1] ?? "No Game fits all of these"}</h2>
      <p className="mt-2 text-pretty font-serif text-[18px] leading-snug text-muted">
        {nothingLine(wanted)} {options.length ? "Loosen one:" : "Loosening one isn't enough."}
      </p>
      <ul className="mt-5 space-y-2 text-left">
        {options.map((option) => (
          <li key={option.filter}>
            <button
              type="button"
              onClick={() => change({ [option.filter]: NOTHING[option.filter] })}
              className="flex min-h-16 w-full items-center gap-3 rounded-lg border border-line bg-bg-2 px-4 py-2.5 text-left hover:border-gold"
            >
              <X size={18} className="shrink-0 text-gold" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block font-sc text-[18px] font-bold">{ANY_LABEL[option.filter]}</span>
                <span className="line-clamp-2 font-sans text-[14px] text-muted">{option.games.map((game) => game.name).join(", ")}</span>
              </span>
              <span className="shrink-0 font-sc text-[15px] text-gold">{games(option.games.length)}</span>
            </button>
          </li>
        ))}
      </ul>
      {clear}
    </div>
  );
}
