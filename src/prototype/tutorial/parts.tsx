"use client";
// PROTOTYPE — pieces shared by the three Tutorial options (#83). Throwaway.
// Every lesson, step, "try it", check and the round Sketch in content.ts was written by Gemma 4 12B on the Host's laptop
// from the Slay the Spire Rulebook's Rules (see prototypes/tutorial-gen/ on this branch). Nothing is hand-written except the chrome.
import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Check, X, Flag, Sparkles, ArrowDown, CornerDownLeft, CornerDownRight, BookOpen } from "lucide-react";
import { f, Avatar } from "../navigation/kit";
import { byId } from "../navigation/data";
import { goal, lessons, sketch, rules, build, type Lesson } from "./content";

export { f, Avatar, goal, lessons, sketch, rules, build };
export type { Lesson };
export const sts = byId("slay-the-spire");
export const table = ["Maya", "Noa", "Dan", "Shahaf"];
export const totalSteps = lessons.reduce((n, l) => n + l.steps.length, 0);
export const teachMinutes = Math.round(totalSteps * 0.6 + lessons.length * 1.5);
export const roman = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

/* A citation: page + the Rule's own heading, opens the Rule screen from #81. */
export function Cite({ n, tone = "page" }: { n: number; tone?: "page" | "dark" }) {
  const r = rules[n];
  if (!r) return null;
  return (
    <button className={`inline-flex min-h-8 max-w-full items-center gap-1 rounded-sm px-1.5 ${f.sans} text-[13px] leading-tight ${tone === "page" ? "bg-[var(--page-ink)]/[.07] text-[var(--page-muted)]" : "bg-[var(--bg-2)] text-[var(--muted)] ring-1 ring-[var(--line)]"}`}
      aria-label={`Rule: ${r.title}, page ${r.page}`}>
      <span className={`${f.sc} tracking-wider ${tone === "page" ? "text-[var(--blood)]" : "text-[var(--gold)]"}`}>p.{r.page}</span>
      <span className="truncate">{r.title}</span>
    </button>
  );
}
export const Cites = ({ ns, tone }: { ns: number[]; tone?: "page" | "dark" }) => (
  <span className="flex flex-wrap gap-1.5">{[...new Set(ns)].map((n) => <Cite key={n} n={n} tone={tone} />)}</span>
);

/* Where it came from: made by the model from the Rulebook, with a way to flag a wrong step. */
export function MadeBy({ tone = "dark", className = "" }: { tone?: "dark" | "page"; className?: string }) {
  return (
    <p className={`flex items-start gap-2 ${f.sans} text-[13px] leading-snug ${tone === "dark" ? "text-[var(--muted)]" : "text-[var(--page-muted)]"} ${className}`}>
      <Sparkles size={14} className="mt-0.5 shrink-0" />
      <span>Written by the app from the Rulebook when it was added ({Math.round(build.secs / 60)} min on the Host&apos;s laptop). Every step names the Rule it comes from; flag any step that&apos;s wrong.</span>
    </p>
  );
}
export function FlagButton({ tone = "page" }: { tone?: "page" | "dark" }) {
  const [on, setOn] = useState(false);
  return (
    <button onClick={() => setOn(!on)} aria-pressed={on} className={`inline-flex min-h-9 items-center gap-1.5 px-1 ${f.sans} text-[13px] ${on ? "text-[var(--blood)]" : tone === "page" ? "text-[var(--page-muted)]" : "text-[var(--muted)]"}`}>
      <Flag size={14} fill={on ? "currentColor" : "none"} /> {on ? "Flagged as wrong" : "Flag as wrong"}
    </button>
  );
}

/* A check question: tap a choice, it shows right or wrong with the reason and its Rule. */
export function CheckQ({ l, tone = "page", picked: picked0 = null, big }: { l: Lesson; tone?: "page" | "dark"; picked?: number | null; big?: boolean }) {
  const [picked, setPicked] = useState<number | null>(picked0);
  const c = l.check;
  const ink = tone === "page" ? "var(--page-ink)" : "var(--ink)";
  const line = tone === "page" ? "color-mix(in srgb, var(--page-ink) 22%, transparent)" : "var(--line)";
  return (
    <div>
      <p className={`${f.serif} ${big ? "text-[24px]" : "text-[19px]"} font-bold leading-snug`} style={{ color: ink }}>{c.question}</p>
      <div className="mt-3 space-y-2" role="radiogroup" aria-label="Choices">
        {c.choices.map((ch, i) => {
          const right = i === c.answer, show = picked !== null;
          const state = !show ? "" : right ? "right" : picked === i ? "wrong" : "dim";
          return (
            <motion.button key={i} role="radio" aria-checked={picked === i} whileTap={{ scale: 0.98 }} onClick={() => setPicked(i)} disabled={show}
              className={`flex min-h-14 w-full items-center gap-3 rounded-md border-2 px-3 py-2 text-left ${f.serif} ${big ? "text-[19px]" : "text-[17px]"} leading-snug transition-opacity ${state === "dim" ? "opacity-45" : ""}`}
              style={{ color: ink, borderColor: state === "right" ? "#3f7d4e" : state === "wrong" ? "var(--blood)" : line, background: state === "right" ? "rgba(63,125,78,.13)" : state === "wrong" ? "rgba(178,58,47,.10)" : "transparent" }}>
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${f.sc} text-[14px] font-bold`} style={{ border: `1.5px solid ${state === "right" ? "#3f7d4e" : state === "wrong" ? "var(--blood)" : line}` }}>
                {state === "right" ? <Check size={15} /> : state === "wrong" ? <X size={15} /> : "ABC"[i]}
              </span>
              {ch}
            </motion.button>
          );
        })}
      </div>
      <AnimatePresence>
        {picked !== null && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-3" aria-live="polite">
            <p className={`${f.sc} text-[17px] font-bold tracking-wide`} style={{ color: picked === c.answer ? "#3f7d4e" : "var(--blood)" }}>{picked === c.answer ? "Right" : `Not quite: it's ${"ABC"[c.answer]}`}</p>
            <p className={`mt-0.5 ${f.serif} text-[17px] leading-snug`} style={{ color: ink }}>{c.why}</p>
            <div className="mt-2"><Cites ns={c.cites} tone={tone} /></div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* The round Sketch, drawn from the model's nodes and edges: boxes in order, with jumps and loops named under the box
   they leave from (so it reads on a phone without crossing lines). */
export function RoundSketch({ tone = "page", active, onNode }: { tone?: "page" | "dark"; active?: string; onNode?: (id: string) => void }) {
  const ids = [...sketch.nodes.map((n) => n.id)];
  for (const e of sketch.edges) for (const k of [e.from, e.to]) if (!ids.includes(k)) ids.push(k);
  const node = (id: string) => sketch.nodes.find((n) => n.id === id) ?? { id, label: id.replace(/([a-z])([A-Z])/g, "$1 $2"), cite: 0 };
  const ink = tone === "page" ? "var(--page-ink)" : "var(--ink)", muted = tone === "page" ? "var(--page-muted)" : "var(--muted)";
  return (
    <figure aria-label={sketch.title}>
      <figcaption className={`${f.sc} text-[14px] tracking-[.12em]`} style={{ color: "var(--blood)" }}>{sketch.title.replace(/^.*?[-–:]\s*/, "") || "One round"}</figcaption>
      <ol className="mt-2">
        {ids.map((id, i) => {
          const n = node(id), jumps = sketch.edges.filter((e) => e.from === id && e.to !== ids[i + 1]);
          const straight = i < ids.length - 1 && sketch.edges.some((e) => e.from === id && e.to === ids[i + 1]);
          const on = active === id;
          return (
            <li key={id}>
              <button onClick={() => onNode?.(id)} className={`flex min-h-11 w-full items-center gap-2 rounded-[3px] border-[1.5px] px-3 py-1.5 text-left ${f.sans} text-[15px] leading-tight`}
                style={{ color: ink, borderColor: on ? "var(--gold)" : muted, background: on ? "color-mix(in srgb, var(--gold) 22%, transparent)" : tone === "page" ? "rgba(255,255,255,.28)" : "var(--bg-2)" }}>
                <span className="flex-1">{n.label.replace(/\s*\[\d+\].*$/, "")}</span>
                {n.cite > 0 && rules[n.cite] && <span className={`${f.sc} text-[12px] tracking-wider`} style={{ color: muted }}>p.{rules[n.cite].page}</span>}
              </button>
              {jumps.map((e) => {
                const back = ids.indexOf(e.to) <= i;
                return (
                  <div key={e.to + e.label} className={`ml-3 flex items-center gap-1.5 py-1 ${f.serif} text-[14px] italic`} style={{ color: "var(--blood)" }}>
                    {back ? <CornerDownLeft size={14} /> : <CornerDownRight size={14} />}
                    {e.label ? `${e.label}: ` : ""}{back ? "back to" : "on to"} {node(e.to).label.replace(/\s*\[\d+\].*$/, "")}
                  </div>
                );
              })}
              {straight && <div className="flex h-4 justify-center" style={{ color: muted }}><ArrowDown size={14} /></div>}
              {!straight && i < ids.length - 1 && <div className="h-2" />}
            </li>
          );
        })}
      </ol>
    </figure>
  );
}

export function ParchmentCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-sm px-4 py-4 sm:px-6 shadow-[0_14px_40px_rgba(0,0,0,.45)] grain ${className}`} style={{ background: "var(--page)", color: "var(--page-ink)" }}>{children}</div>;
}

/* While the Tutorial is still being written (after a Rulebook is added). */
export function Building({ done = 3 }: { done?: number }) {
  return (
    <div className="rounded-md border border-[var(--line)] p-4" style={{ background: "var(--bg-2)" }}>
      <div className="flex items-center gap-2"><BookOpen size={18} className="text-[var(--gold)]" /><span className={`${f.sc} text-[19px] font-bold`}>Writing the Tutorial</span></div>
      <p className={`mt-1 ${f.sans} text-[14px] text-[var(--muted)]`}>Started when the Rulebook finished reading. About {Math.max(1, Math.round(((lessons.length + 2 - done) * build.secs) / (lessons.length + 2) / 60))} min left; it pauses while a Question is answered.</p>
      <ol className="mt-3 space-y-1.5">
        {["Planning the lessons", ...lessons.map((l) => l.title), "Drawing the round"].map((t, i) => (
          <li key={t} className={`flex items-center gap-2.5 ${f.serif} text-[16px] ${i <= done ? "" : "text-[var(--muted)]"}`}>
            <span className={`grid h-6 w-6 place-items-center rounded-full ${i < done ? "bg-[var(--gold)] text-[var(--gold-ink)]" : "border border-[var(--line)]"}`}>
              {i < done ? <Check size={14} /> : i === done ? <motion.span className="h-2 w-2 rounded-full bg-[var(--gold)]" animate={{ opacity: [1, 0.2, 1] }} transition={{ repeat: Infinity, duration: 1.2 }} /> : null}
            </span>
            {t}
          </li>
        ))}
      </ol>
    </div>
  );
}
