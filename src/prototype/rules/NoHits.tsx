"use client";
// PROTOTYPE — what every option shows when no Rule has all the words (#81). Throwaway.
// Never a dead end: the closest Rules (any one of the words), a Question asked before that matches, and
// "Ask it as a Question", which starts a Chat with the words already typed.
import { Feather, ChevronRight } from "lucide-react";
import { type Rule, type BookKey, search, queryWords } from "./model";
import { f, Mark, Hl } from "./parts";

const stop = new Set(["the", "a", "an", "of", "off", "on", "in", "to", "do", "we", "i", "my", "is", "it", "can", "what", "how", "if", "and", "or", "you"]);
/* Earlier Chat Questions with no Rule behind them (rows RU6, RU1). */
const asked = [
  { q: "a die rolled off the table, do we reroll?", head: "Not in the Rulebook", by: "Shahaf", when: "Tonight" },
  { q: "can I undo my move, nobody rolled yet", head: "Not in the Rulebook", by: "Dan", when: "Last month" },
];

export function NoHits({ q, keys, onOpen, tone = "dark" }: { q: string; keys: BookKey[]; onOpen: (r: Rule) => void; tone?: "dark" | "page" }) {
  const ws = queryWords(q).filter((w) => !stop.has(w) && w.length > 2);
  const near = new Map<string, Rule>();
  for (const w of ws) for (const h of search(w, keys).slice(0, 2)) near.set(h.rule.key, h.rule);
  const before = asked.filter((a) => ws.filter((w) => a.q.toLowerCase().includes(w.replace(/(ed|s)$/, ""))).length >= 2);
  const muted = tone === "page" ? "text-[var(--page-muted)]" : "text-[var(--muted)]";
  return (
    <div role="status">
      <p className={`${f.serif} text-[19px] leading-snug`}>No Rule has all of <i>&ldquo;{q}&rdquo;</i>.</p>
      <p className={`mt-1 ${f.sans} text-[14px] ${muted}`}>Search matches words in the Rules. A question in your own words is better asked.</p>
      <button className={`mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-md bg-[var(--blood)] px-4 ${f.sc} text-[17px] font-bold text-[#fbe5cf] sm:w-auto`}>
        <Feather size={17} /> Ask it as a Question
      </button>
      {before.length > 0 && (
        <div className="mt-5">
          <div className={`${f.sc} text-[13px] tracking-[.14em] ${muted}`}>Asked before</div>
          {before.map((a) => (
            <a key={a.q} className="mt-1.5 block border-y border-[var(--line)] py-2.5">
              <span className={`rounded-sm bg-[var(--seal)] px-2 py-0.5 ${f.sc} text-[13px] font-bold text-[#f8e3cc]`}>{a.head}</span>
              <span className={`ml-2 ${f.sans} text-[13px] ${muted}`}>{a.by} · {a.when}</span>
              <span className={`mt-1 block ${f.serif} text-[17px]`}>{a.q}</span>
            </a>
          ))}
        </div>
      )}
      {near.size > 0 && (
        <div className="mt-5">
          <div className={`${f.sc} text-[13px] tracking-[.14em] ${muted}`}>Rules with some of the words</div>
          <ul className="mt-1 divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {[...near.values()].slice(0, 4).map((r) => (
              <li key={r.key}>
                <button onClick={() => onOpen(r)} className="flex min-h-12 w-full items-center gap-3 py-2 text-left">
                  <span className="w-[64px] shrink-0"><Mark r={r} /></span>
                  <span className={`min-w-0 flex-1 ${f.serif} text-[17px]`}><Hl text={r.title} q={ws.join(" ")} /></span>
                  <ChevronRight size={16} className={muted} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
