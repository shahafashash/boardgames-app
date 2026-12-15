"use client";
// PROTOTYPE — pieces shared by the three "add a Game" options (#79). Throwaway.
// Facts used: the list rows in list.ts; Root's 15 Expansion names from the same dump; what the Clockwork Expansion
// changes from Leder Games' page as quoted in research/library-sources.md (#11); import timings and outcomes from
// #14 (Learning to Play 24 pp, 55 s; headings all come out level 1) and #15 (Law of Root 32 pp, 126 s, 541 Rules,
// numbers give the outline, so no review). The import must not run while the model answers (#14: memory).
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Check, FileText, Plus, Search, X, ScrollText, AlertTriangle, ChevronLeft, ChevronRight, CornerDownRight } from "lucide-react";
import { f, Chip, Stepper, Field } from "../navigation/kit";
import { type ListGame } from "./list";
import { ltpRows } from "../rules/outlines";

export { f };

export const rootExpansions = ["The Outsiders Expansion (fan expansion for Root)", "Root: Homeland Hirelings Pack", "Root: Landmarks Pack", "Root: Marauder Hirelings Pack & Hireling Box", "Root: Riverfolk Hirelings Pack", "Root: The Clockwork Expansion", "Root: The Clockwork Expansion 2", "Root: The Exiles and Partisans Deck", "Root: The Homeland Expansion", "Root: The Marauder Expansion", "Root: The Riverfolk Expansion", "Root: The Squires and Disciples Deck", "Root: The Underworld Expansion", "Root: The Vagabond Pack", "Root: Underworld Hirelings Pack"];
export const rootOwned = ["Root: The Riverfolk Expansion", "Root: The Underworld Expansion"];
export const inLibrary = new Set(["Slay the Spire: The Board Game", "Root", "Wingspan", "Codenames", "Blood Rage", "Talisman: Revised 4th Edition"]);

const range = (a: [number, number], unit = "") => (a[0] === a[1] ? `${a[0]}${unit}` : `${a[0]}–${a[1]}${unit}`);
export const listLine = (g: ListGame) => `${g.year} · ${range(g.players)} players · ${range(g.time, " min")} · weight ${g.weight.toFixed(1)}`;

export function SearchBox({ value, onChange, placeholder, big }: { value: string; onChange: (v: string) => void; placeholder: string; big?: boolean }) {
  return (
    <label className={`flex ${big ? "h-14 rounded-xl border-2 border-[var(--gold)]/60" : "h-12 rounded-md border border-[var(--line)]"} items-center gap-2.5 px-3.5 focus-within:border-[var(--gold)]`} style={{ background: "var(--bg-2)" }}>
      <Search size={19} className="shrink-0 text-[var(--gold)]" />
      <input aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} enterKeyHint="search" className={`min-w-0 flex-1 bg-transparent ${f.serif} text-[19px] outline-none placeholder:text-[var(--muted)]`} />
      {value && <button aria-label="Clear" onClick={() => onChange("")} className="-mr-2 grid h-11 w-11 place-items-center text-[var(--muted)]"><X size={18} /></button>}
    </label>
  );
}

/* One row of the bundled list. */
export function ListRow({ g, onPick, picked }: { g: ListGame; onPick?: () => void; picked?: boolean }) {
  const have = inLibrary.has(g.name);
  return (
    <button onClick={onPick} disabled={have} aria-pressed={picked}
      className={`flex min-h-16 w-full items-center gap-3 border-b border-[var(--line)] py-2.5 text-left ${have ? "opacity-60" : ""} ${picked ? "bg-[var(--gold)]/10" : ""}`}>
      <span className="min-w-0 flex-1">
        <span className={`block ${f.serif} text-[18px] font-bold leading-snug`}>{g.name}</span>
        <span className={`block ${f.sans} text-[13px] text-[var(--muted)]`}>{listLine(g)}</span>
      </span>
      {have ? <span className={`shrink-0 ${f.sc} text-[13px] text-[var(--muted)]`}>In the Library</span> : picked ? <Check size={20} className="text-[var(--gold)]" /> : <ChevronRight size={18} className="text-[var(--muted)]" />}
    </button>
  );
}

export function NotListed({ q, onRulebook }: { q: string; onRulebook?: () => void }) {
  return (
    <div className="rounded-lg border border-dashed border-[var(--line)] p-4">
      <p className={`${f.serif} text-[18px] leading-snug`}>No Game called <i>&ldquo;{q}&rdquo;</i> in the list.</p>
      <p className={`mt-1 ${f.sans} text-[14px] text-[var(--muted)]`}>The list is offline and stops at early 2025. Start from the Rulebook instead: give its PDF and type the details.</p>
      <button onClick={onRulebook} className={`mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-md bg-[var(--gold)] ${f.sc} text-[17px] font-bold text-[var(--gold-ink)]`}><ScrollText size={18} /> Start from the Rulebook</button>
    </div>
  );
}

/* A detail that came from the list carries a small mark; anything can be changed. */
export function FromList({ on = true }: { on?: boolean }) {
  return on ? <span className={`ml-2 rounded-sm bg-[var(--gold)]/15 px-1.5 py-0.5 ${f.sans} text-[11px] font-normal tracking-normal text-[var(--gold)]`}>from the list</span> : null;
}

export function DetailsFields({ g, name, tone = "dark" }: { g?: ListGame; name?: string; tone?: "dark" | "page" }) {
  const [modes, setModes] = useState<Set<string>>(new Set([...(g?.coop ? ["Co-op"] : []), ...(g?.solo ? ["Solo"] : [])]));
  const toggle = (m: string) => setModes((s) => { const n = new Set(s); if (n.has(m)) n.delete(m); else n.add(m); return n; });
  const input = "h-12 w-full rounded-md border-2 px-3.5 outline-none focus:border-[var(--gold)]";
  const st = tone === "page" ? { borderColor: "var(--page-muted)", background: "rgba(0,0,0,.03)", color: "var(--page-ink)" } : { borderColor: "var(--line)", background: "var(--bg-2)", color: "var(--ink)" };
  return (
    <div className="space-y-5">
      <Field tone={tone} label="Name"><input aria-label="Name" defaultValue={g?.name ?? name} className={`${input} ${f.serif} text-[19px]`} style={st} /></Field>
      <div className="grid grid-cols-2 gap-4">
        <Field tone={tone} label="Players, fewest" hint={g ? undefined : "Required"}>{g ? <Stepper value={g.players[0]} label="Fewest players" /> : <input aria-label="Fewest players" inputMode="numeric" placeholder="–" className={`${input} ${f.serif} text-[19px]`} style={st} />}</Field>
        <Field tone={tone} label="Players, most" hint={g ? undefined : "Required"}>{g ? <Stepper value={g.players[1]} label="Most players" /> : <input aria-label="Most players" inputMode="numeric" placeholder="–" className={`${input} ${f.serif} text-[19px]`} style={st} />}</Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field tone={tone} label="Best with" hint={g?.best ? <>Most &ldquo;Best&rdquo; votes in the list&apos;s poll</> : "Optional"}><input aria-label="Best with" defaultValue={g?.best ?? ""} inputMode="numeric" placeholder="–" className={`${input} ${f.serif} text-[19px]`} style={st} /></Field>
        <Field tone={tone} label="Weight" hint={g ? "Out of 5" : "Optional, out of 5"}><input aria-label="Weight" defaultValue={g ? g.weight.toFixed(2) : ""} inputMode="decimal" placeholder="–" className={`${input} ${f.serif} text-[19px]`} style={st} /></Field>
      </div>
      <Field tone={tone} label="Time, minutes" hint={g ? undefined : "Optional"}><input aria-label="Time in minutes" defaultValue={g ? range(g.time) : ""} placeholder="e.g. 30–60" className={`${input} ${f.serif} text-[19px]`} style={st} /></Field>
      <Field tone={tone} label="Modes" hint={g ? "The list marks co-op and solo games; tick Competitive yourself." : "Optional"}>
        <div className="flex flex-wrap gap-2">{["Competitive", "Co-op", "Solo"].map((m) => <Chip key={m} on={modes.has(m)} onClick={() => toggle(m)}>{m}</Chip>)}</div>
      </Field>
    </div>
  );
}

/* Expansions: tick the ones the group has from the list's names, or type one in. */
export function ExpansionPicker({ names, owned = [], fresh = [] }: { names: string[]; owned?: string[]; fresh?: string[] }) {
  const [set, setSet] = useState(new Set([...owned, ...fresh]));
  const [typing, setTyping] = useState(false);
  return (
    <div>
      <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
        {names.map((x) => {
          const had = owned.includes(x);
          return (
            <li key={x}>
              <label className="flex min-h-12 items-center gap-3 py-1.5">
                <input type="checkbox" checked={set.has(x)} disabled={had} onChange={() => { const n = new Set(set); if (n.has(x)) n.delete(x); else n.add(x); setSet(n); }} className="h-5 w-5 shrink-0 accent-[var(--gold)]" />
                <span className={`min-w-0 flex-1 ${f.serif} text-[17px] leading-snug`}>{x}</span>
                {had && <span className={`${f.sans} text-[12px] text-[var(--muted)]`}>in the Library</span>}
                {fresh.includes(x) && <span className={`${f.sc} text-[12px] text-[var(--gold)]`}>adding</span>}
              </label>
            </li>
          );
        })}
      </ul>
      {typing ? (
        <input autoFocus aria-label="Expansion name" placeholder="Name of the Expansion" className={`mt-3 h-12 w-full rounded-md border-2 border-[var(--line)] px-3.5 ${f.serif} text-[18px] outline-none focus:border-[var(--gold)]`} style={{ background: "var(--bg-2)" }} />
      ) : (
        <button onClick={() => setTyping(true)} className={`mt-2 flex min-h-11 items-center gap-1.5 ${f.sans} text-[15px] text-[var(--gold)]`}><Plus size={16} /> Not in the list? Type its name</button>
      )}
    </div>
  );
}

/* What an Expansion changes: only the values it changes (#12). Prefilled here from the publisher's page (#11). */
export function ExpansionChanges() {
  const [modes, setModes] = useState(new Set(["Solo", "Co-op"]));
  return (
    <div className="space-y-4">
      <p className={`${f.sans} text-[14px] leading-snug text-[var(--muted)]`}>The list has only the name. Tick what it changes when it&apos;s in play; leave the rest alone.</p>
      <Field label="Adds Modes"><div className="flex flex-wrap gap-2">{["Competitive", "Co-op", "Solo"].map((m) => <Chip key={m} on={modes.has(m)} onClick={() => { const n = new Set(modes); if (n.has(m)) n.delete(m); else n.add(m); setModes(n); }}>{m}</Chip>)}</div></Field>
      <div className="grid grid-cols-2 gap-3">
        {["Players", "Time", "Weight", "Best with"].map((k) => (
          <button key={k} className="flex min-h-12 items-center justify-between rounded-md border border-dashed border-[var(--line)] px-3 text-left">
            <span className={`${f.sc} text-[14px] text-[var(--muted)]`}>{k}</span><span className={`${f.sans} text-[13px] text-[var(--muted)]`}>no change</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ── Rulebook documents ── */
export type Doc = { name: string; file: string; kind: "Rulebook" | "Learn to play" | "Errata / FAQ"; pages?: number; state: "ready" | "importing" | "queued" | "review" | "new" };
export const rootDocs: Doc[] = [
  { name: "Learning to Play", file: "root rules.pdf", kind: "Learn to play", pages: 24, state: "review" },
  { name: "The Law of Root", file: "Root_Base_Law_Oct_2025.pdf", kind: "Rulebook", pages: 32, state: "importing" },
];
export function DocRow({ d, onKind }: { d: Doc; onKind?: () => void }) {
  const tag = { ready: "Ready", importing: "Reading…", queued: "Waiting", review: "Outline needs a look", new: "Not read yet" }[d.state];
  return (
    <div className="flex items-center gap-3 rounded-md border border-[var(--line)] px-3 py-2.5" style={{ background: "var(--bg-2)" }}>
      <FileText size={22} className="shrink-0 text-[var(--gold)]" />
      <div className="min-w-0 flex-1">
        <div className={`${f.serif} text-[17px] font-bold leading-snug`}>{d.name}</div>
        <div className={`truncate ${f.sans} text-[12.5px] text-[var(--muted)]`}>{d.file}{d.pages ? ` · ${d.pages} pages` : ""}</div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <button onClick={onKind} className={`min-h-8 rounded-full border border-[var(--line)] px-2.5 ${f.sc} text-[12.5px]`}>{d.kind} ▾</button>
        <span className={`${f.sans} text-[12px] ${d.state === "review" ? "text-[var(--blood)]" : "text-[var(--muted)]"}`}>{tag}</span>
      </div>
    </div>
  );
}
export function AddDocButton({ label = "Add a PDF" }: { label?: string }) {
  return (
    <label className={`flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-md border-2 border-dashed border-[var(--gold)]/60 ${f.sc} text-[16px] text-[var(--gold)]`}>
      <input type="file" accept="application/pdf" className="sr-only" /> <Plus size={18} /> {label}
    </label>
  );
}
export function ErrataNote() {
  return <p className={`${f.sans} text-[13px] leading-snug text-[var(--muted)]`}>Mark a document <b>Errata / FAQ</b> and its Rules win over the Rulebook&apos;s wherever they disagree.</p>;
}

/* ── Import progress. Stages and times from #14/#15; the bar runs on a short loop in the prototype. ── */
const stages = ["Reading the pages", "Finding the numbered clauses", "Cutting it into Rules", "Indexing for search"];
export function ImportProgress({ compact, done: doneProp }: { compact?: boolean; done?: boolean }) {
  const [t, setT] = useState(doneProp ? 1 : 0.38);
  useEffect(() => {
    if (doneProp) return;
    const id = setInterval(() => setT((x) => (x >= 0.97 ? 0.38 : x + 0.012)), 120);
    return () => clearInterval(id);
  }, [doneProp]);
  const done = doneProp || t >= 0.97;
  const at = Math.min(3, Math.floor(t * 4));
  const left = Math.max(0, Math.round(126 * (1 - t)));
  return (
    <div className="rounded-lg border border-[var(--line)] p-4" style={{ background: "var(--bg-2)" }} role="status" aria-live="polite">
      <div className="flex items-baseline justify-between gap-3">
        <div className={`${f.serif} text-[18px] font-bold`}>The Law of Root</div>
        <div className={`${f.sans} text-[13px] text-[var(--muted)]`}>{done ? "Done" : `about ${left < 60 ? `${left} s` : `${Math.ceil(left / 60)} min`} left`}</div>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--line)]"><motion.div className="h-full rounded-full bg-[var(--gold)]" animate={{ width: `${(done ? 1 : t) * 100}%` }} transition={{ ease: "linear", duration: 0.12 }} /></div>
      {!compact && (
        <ol className="mt-3 space-y-1.5">
          {stages.map((s, i) => (
            <li key={s} className={`flex items-center gap-2 ${f.sans} text-[14px] ${i < at || done ? "text-[var(--ink)]" : i === at ? "text-[var(--gold)]" : "text-[var(--muted)]"}`}>
              <span className="grid h-5 w-5 place-items-center">{i < at || done ? <Check size={16} className="text-[var(--gold)]" /> : i === at ? <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.2 }} className="h-2.5 w-2.5 rounded-full bg-[var(--gold)]" /> : <span className="h-2 w-2 rounded-full bg-[var(--line)]" />}</span>
              {s}{i === 0 && !done && at === 0 ? ` · page ${Math.max(1, Math.round(t * 4 * 32))} of 32` : ""}
            </li>
          ))}
        </ol>
      )}
      {done ? (
        <p className={`mt-3 ${f.serif} text-[16px]`}><Check size={16} className="mr-1 inline text-[var(--gold)]" />541 Rules. The clause numbers give the whole outline, so there&apos;s nothing to check.</p>
      ) : (
        <p className={`mt-3 ${f.sans} text-[13px] leading-snug text-[var(--muted)]`}>Takes about 2 minutes. You can leave this screen. It pauses while a Question is being answered.</p>
      )}
    </div>
  );
}

/* ── Outline review for Learning to Play: headings come out flat, so the app guesses their levels. ── */
export function OutlineReview({ tone = "dark" }: { tone?: "dark" | "page" }) {
  const rows = ltpRows.slice(0, 22);
  const [lv, setLv] = useState(rows.map((r) => (/Example$/.test(r[1]) ? 9 : r[0])));
  const muted = tone === "page" ? "text-[var(--page-muted)]" : "text-[var(--muted)]";
  return (
    <div>
      <div className={`flex items-start gap-2 rounded-md border-l-4 border-[var(--gold)] px-3 py-2 ${f.sans} text-[14px] leading-snug`} style={{ background: "color-mix(in srgb, var(--gold) 10%, transparent)" }}>
        <AlertTriangle size={17} className="mt-0.5 shrink-0 text-[var(--gold)]" />
        <span><b>Learning to Play</b> has no numbers, so the app guessed which headings sit inside which, from their type size. Fix any that look wrong, or accept the guess.</span>
      </div>
      <ul className="mt-3">
        {rows.map((r, i) => {
          const ex = lv[i] === 9;
          const level = ex ? 3 : lv[i];
          return (
            <li key={i} className="flex min-h-12 items-center gap-2 border-b border-[var(--line)]">
              <span className="flex min-w-0 flex-1 items-center gap-1.5" style={{ paddingLeft: (level - 1) * 18 }}>
                {ex && <CornerDownRight size={15} className={`shrink-0 ${muted}`} />}
                <span className={`truncate ${level === 1 ? `${f.sc} text-[17px] font-bold` : `${f.serif} text-[16px]`} ${ex ? `italic ${muted}` : ""}`}>{r[1]}</span>
                {ex && <span className={`shrink-0 ${f.sans} text-[11px] ${muted}`}>joins the Rule above</span>}
              </span>
              <span className={`shrink-0 ${f.sans} text-[12px] ${muted}`}>p.{r[2]}</span>
              <button aria-label={`Move "${r[1]}" out a level`} disabled={level <= 1 || ex} onClick={() => setLv(lv.map((x, k) => (k === i ? x - 1 : x)))} className="grid h-11 w-9 place-items-center text-[var(--gold)] disabled:opacity-25"><ChevronLeft size={18} /></button>
              <button aria-label={`Move "${r[1]}" in a level`} disabled={level >= 3 || ex} onClick={() => setLv(lv.map((x, k) => (k === i ? x + 1 : x)))} className="grid h-11 w-9 place-items-center text-[var(--gold)] disabled:opacity-25"><ChevronRight size={18} /></button>
            </li>
          );
        })}
      </ul>
      <p className={`mt-2 ${f.sans} text-[13px] ${muted}`}>Showing the first 22 of 64 headings.</p>
    </div>
  );
}
