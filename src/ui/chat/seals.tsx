// The mark beside an answer's headline: wax for a Verdict, broken where nothing is ruled.
import { BookOpen, Clock, Columns3, LayoutTemplate, Map as MapIcon, Workflow } from "lucide-react";
import type { AnswerKind, SketchKind } from "@/shared/chats";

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

/** What a Caption shows, in words and as a picture. */
export const SHOWN: Record<SketchKind, { name: string; icon: typeof Workflow }> = {
  flowchart: { name: "A flowchart", icon: Workflow },
  scene: { name: "A table scene", icon: MapIcon },
  anatomy: { name: "The parts of a component", icon: LayoutTemplate },
  grid: { name: "A comparison", icon: Columns3 },
  none: { name: "A term explained", icon: BookOpen },
};

/** A Caption's mark: an open ink frame holding what is shown, never a seal, because nothing is ruled. */
function CaptionMark({ shown }: { shown: SketchKind }) {
  const Icon = SHOWN[shown].icon;
  return (
    <div className="grid h-[62px] w-[62px] shrink-0 place-items-center rounded-full border-2 border-page-ink/70 text-page-ink" aria-hidden>
      <div className="grid h-[50px] w-[50px] place-items-center rounded-full border border-dashed border-page-ink/50">
        <Icon size={24} strokeWidth={1.7} />
      </div>
    </div>
  );
}

export const KindSeal = ({ kind, shown = "none" }: { kind: AnswerKind; shown?: SketchKind }) =>
  kind === "verdict" ? <Seal /> : kind === "caption" ? <CaptionMark shown={shown} /> : <BrokenSeal ch={kind === "ask-back" ? "?" : "—"} />;

/** The same marks small, for rows: a folded answer, a list of Chats. */
export function MiniSeal({ kind, shown = "none" }: { kind: AnswerKind | null; shown?: SketchKind }) {
  if (!kind) return null;
  if (kind === "caption") {
    const Icon = SHOWN[shown].icon;
    return (
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-[1.5px] border-ink text-ink" aria-hidden>
        <Icon size={14} strokeWidth={1.7} />
      </span>
    );
  }
  const look = kind === "verdict" ? "bg-seal text-on-seal" : kind === "ask-back" ? "bg-gold text-gold-ink" : "bg-[#6b6155] text-[#fbe5cf]";
  return (
    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full font-serif text-[15px] font-bold ${look}`} aria-hidden>
      {kind === "verdict" ? "§" : kind === "ask-back" ? "?" : "—"}
    </span>
  );
}

/** Where the Verdict will go, while it isn't known. */
export const EmptySeal = () => (
  <div className="grid h-[62px] w-[62px] shrink-0 place-items-center rounded-full border-2 border-dashed border-page-muted/50" aria-hidden>
    <Clock size={22} className="animate-pulse text-page-muted" />
  </div>
);
