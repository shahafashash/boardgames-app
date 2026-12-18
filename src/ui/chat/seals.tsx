// The mark beside an answer's headline: wax for a Verdict, broken where nothing is ruled.
import { Clock } from "lucide-react";
import type { AnswerKind } from "@/shared/chats";

export function Seal() {
  return (
    <div className="grid h-[62px] w-[62px] shrink-0 -rotate-6 place-items-center rounded-full bg-seal font-serif text-[28px] font-bold text-on-seal shadow-[0_3px_8px_rgba(0,0,0,.35),inset_0_0_0_4px_rgba(255,255,255,.14)]" aria-hidden>
      §
    </div>
  );
}

export function BrokenSeal({ ch }: { ch: string }) {
  return (
    <div className="relative grid h-[62px] w-[62px] shrink-0 rotate-6 place-items-center" aria-hidden>
      <svg viewBox="0 0 100 100" className="absolute inset-0">
        <path
          d="M50 4c6 0 8 5 14 6s11-2 15 2 1 10 4 15 8 7 8 13-5 8-6 14 2 11-2 15-10 1-15 4-7 8-13 8-8-5-14-6-11 2-15-2-1-10-4-15-8-7-8-13 5-8 6-14-2-11 2-15 10-1 15-4 7-8 13-8Z"
          fill={ch === "?" ? "#b5893a" : "#7d7264"}
        />
        {ch !== "?" && <path d="M38 8l10 30-8 18 12 40" stroke="var(--page)" strokeWidth="4" fill="none" />}
      </svg>
      <span className="relative font-serif text-[28px] font-bold text-[#fbf0dc]">{ch}</span>
    </div>
  );
}

export const KindSeal = ({ kind }: { kind: AnswerKind }) => (kind === "verdict" || kind === "caption" ? <Seal /> : <BrokenSeal ch={kind === "ask-back" ? "?" : "—"} />);

/** Where the Verdict will go, while it isn't known. */
export const EmptySeal = () => (
  <div className="grid h-[62px] w-[62px] shrink-0 place-items-center rounded-full border-2 border-dashed border-page-muted/50" aria-hidden>
    <Clock size={22} className="animate-pulse text-page-muted" />
  </div>
);
