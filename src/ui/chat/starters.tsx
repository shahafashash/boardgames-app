// Questions to start with on a Game nobody has asked about. Any Rulebook can answer these.
import { Feather } from "lucide-react";

const starters = ["How do we set up the game?", "What can I do on my turn?", "How does the game end, and who wins?"];

export function Starters({ onPick, tone }: { onPick: (text: string) => void; tone: "page" | "screen" }) {
  return (
    <ul aria-label="Questions to start with" className="mt-4 space-y-2">
      {starters.map((starter) => (
        <li key={starter}>
          <button
            type="button"
            onClick={() => onPick(starter)}
            className={`flex min-h-14 w-full items-center gap-3 rounded-lg border px-4 py-2.5 text-left font-serif text-[18px] italic leading-snug ${tone === "page" ? "border-page-muted/40" : "border-line bg-bg-2"}`}
          >
            <Feather size={17} aria-hidden className={`shrink-0 ${tone === "page" ? "text-[#8a5d0f]" : "text-gold"}`} />
            <span className="flex-1">{starter}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
