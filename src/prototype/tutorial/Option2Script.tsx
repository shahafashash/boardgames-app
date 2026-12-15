"use client";
// PROTOTYPE — Tutorial option 2 · Read aloud (#83). Throwaway.
// One Member teaches; the others just listen and handle the components. The Learn section is the whole Tutorial as
// one continuous parchment page, like a Chat's Chronicle: chapters with numbered paragraphs to read out, their Rules
// in the margin, "Everyone:" boxes for what the table does with the real components, and "Ask the table" questions
// whose answer stays hidden until tapped. The round Sketch sits in its chapter. A sticky bar says which chapter you're
// in and jumps between them; on a laptop the chapters are a margin index. "Large text" makes it readable from across
// the table when the phone or laptop is propped up.
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Users, MessageCircleQuestion, Eye, Type, ChevronDown } from "lucide-react";
import { GameScreen } from "../navigation/Option4Mix";
import { f, goal, lessons, sts, roman, teachMinutes, Cites, MadeBy, FlagButton, CheckQ, RoundSketch, Building, type Lesson } from "./parts";

export const name2 = "Read aloud";

function AskTable({ l, open }: { l: Lesson; open?: boolean }) {
  const [shown, setShown] = useState(!!open);
  return (
    <div id={`ask${l === lessons[0] ? 0 : lessons.indexOf(l)}`} className="mt-4 scroll-mt-44 rounded-sm border-l-4 border-[var(--gold)] bg-[var(--page-ink)]/[.05] px-4 py-3">
      <div className={`flex items-center gap-2 ${f.sc} text-[14px] font-bold tracking-[.12em] text-[var(--page-muted)]`}><MessageCircleQuestion size={16} /> Ask the table</div>
      {shown ? <div className="mt-2"><CheckQ l={l} picked={l.check.answer} /></div> : (
        <>
          <p className={`mt-1.5 ${f.serif} text-[1.05em] font-bold leading-snug`}>{l.check.question}</p>
          <ol className={`mt-1.5 space-y-0.5 ${f.serif}`}>{l.check.choices.map((c, i) => <li key={i}><span className={`${f.sc} mr-2 text-[var(--blood)]`}>{"ABC"[i]}</span>{c}</li>)}</ol>
          <button onClick={() => setShown(true)} className={`mt-2 flex min-h-11 items-center gap-1.5 ${f.sc} text-[16px] text-[var(--blood)]`}><Eye size={16} /> Show the answer</button>
        </>
      )}
    </div>
  );
}

function Chapter({ l, i, openCheck }: { l: Lesson; i: number; openCheck?: boolean }) {
  return (
    <section id={`ch${i}`} className="scroll-mt-28">
      <div className="flex items-baseline gap-3">
        <span className={`${f.sc} text-[1.6em] font-bold text-[var(--blood)]`}>{roman[i]}</span>
        <h2 className={`${f.sc} text-[1.45em] font-bold leading-tight`}>{l.title}</h2>
      </div>
      <div className="h-[3px] my-2" style={{ background: "linear-gradient(90deg, var(--blood), transparent)" }} />
      <ol className="mt-3 space-y-3.5">
        {l.steps.map((s, k) => (
          <li key={k} className="grid grid-cols-[1.6em_1fr] gap-x-2">
            <span className={`${f.sc} pt-0.5 text-[.85em] font-bold text-[var(--page-muted)]`}>{k + 1}</span>
            <div>
              <p className={`${f.serif} leading-[1.45]`}>{s.say}</p>
              <div className="mt-1 flex flex-wrap items-center gap-x-1"><Cites ns={s.cites} /><FlagButton /></div>
            </div>
          </li>
        ))}
      </ol>
      {l.kind === "turn" && l === lessons.find((x) => x.kind === "turn") && <div id={`sk${i}`} className="mt-5 scroll-mt-44 rounded-sm border border-[var(--page-ink)]/15 bg-white/20 p-3"><RoundSketch /></div>}
      {l.try_it && (
        <div id={`try${i}`} className="mt-4 scroll-mt-44 rounded-sm border-2 border-[var(--blood)]/60 px-4 py-3">
          <div className={`flex items-center gap-2 ${f.sc} text-[14px] font-bold tracking-[.12em] text-[var(--blood)]`}><Users size={16} /> Everyone</div>
          <p className={`mt-1 ${f.serif} italic leading-snug`}>{l.try_it}</p>
        </div>
      )}
      <AskTable l={l} open={openCheck} />
    </section>
  );
}

function Script({ at = 0, large, openCheck }: { at?: number; large?: boolean; openCheck?: number }) {
  const [big, setBig] = useState(!!large);
  const [cur, setCur] = useState(at);
  const [menu, setMenu] = useState(false);
  const go = (i: number) => { setCur(i); setMenu(false); document.getElementById(`ch${i}`)?.scrollIntoView({ behavior: "smooth" }); };
  return (
    <div className="2xl:grid 2xl:grid-cols-[200px_minmax(0,1fr)] 2xl:gap-8">
      <nav aria-label="Chapters" className="hidden 2xl:block">
        <div className="sticky top-6 space-y-1">
          <div className={`${f.sc} text-[13px] tracking-[.14em] text-[var(--muted)]`}>Chapters</div>
          {lessons.map((l, i) => (
            <button key={i} onClick={() => go(i)} className={`flex min-h-10 w-full items-baseline gap-2 text-left ${f.serif} text-[15px] leading-tight ${cur === i ? "text-[var(--gold)]" : "text-[var(--muted)]"}`}><span className={`${f.sc} w-6 shrink-0`}>{roman[i]}</span>{l.title}</button>
          ))}
        </div>
      </nav>
      <div>
        <div className="sticky top-[calc(env(safe-area-inset-top)+108px)] lg:top-[60px] z-10 -mx-4 flex items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-1.5 lg:mx-0 lg:px-0" style={{ background: "var(--bg)" }}>
          <button onClick={() => setMenu(!menu)} aria-expanded={menu} className={`flex min-h-11 min-w-0 items-center gap-1.5 ${f.sc} text-[16px] 2xl:pointer-events-none`}>
            <span className="text-[var(--blood)]">{roman[cur]}</span><span className="truncate">{lessons[cur].title}</span><ChevronDown size={16} className="shrink-0 text-[var(--muted)] 2xl:hidden" />
          </button>
          <button onClick={() => setBig(!big)} aria-pressed={big} className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 ${f.sc} text-[14px] ${big ? "bg-[var(--gold)] text-[var(--gold-ink)]" : "border border-[var(--line)] text-[var(--muted)]"}`}><Type size={15} /> Large text</button>
          {menu && (
            <motion.ol initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="absolute left-2 right-2 top-full mt-1 rounded-md border border-[var(--line)] p-1 shadow-[0_18px_50px_rgba(0,0,0,.55)] 2xl:hidden" style={{ background: "var(--bg-2)" }}>
              {lessons.map((l, i) => <li key={i}><button onClick={() => go(i)} className={`flex min-h-12 w-full items-center gap-3 px-3 text-left ${f.serif} text-[17px] ${cur === i ? "text-[var(--gold)]" : ""}`}><span className={`${f.sc} w-7 text-[var(--blood)]`}>{roman[i]}</span>{l.title}</button></li>)}
            </motion.ol>
          )}
        </div>

        <article className="mt-4 rounded-sm px-5 py-6 sm:px-8 shadow-[0_14px_40px_rgba(0,0,0,.45)] grain" style={{ background: "var(--page)", color: "var(--page-ink)", fontSize: big ? 23 : 18 }}>
          <div className={`text-center ${f.sc} text-[.75em] tracking-[.2em] text-[var(--page-muted)]`}>How to teach</div>
          <h1 className={`text-center ${f.sc} text-[1.7em] font-bold leading-tight`}>Slay the Spire</h1>
          <p className={`mx-auto mt-2 max-w-md text-center ${f.serif} italic leading-snug`}>{goal}</p>
          <p className={`mt-2 text-center ${f.sans} text-[.7em] text-[var(--page-muted)]`}>{lessons.length} chapters · about {teachMinutes} min read aloud · one person reads, everyone plays along</p>
          <div className="mt-6 space-y-10">{lessons.map((l, i) => <Chapter key={i} l={l} i={i} openCheck={openCheck === i} />)}</div>
        </article>
        <MadeBy className="mt-4" />
      </div>
    </div>
  );
}

export function Option2({ screen }: { screen: string }) {
  const turn = Math.max(0, lessons.findIndex((l) => l.kind === "turn"));
  const jump = (i: number, id = "ch") => () => { setTimeout(() => document.getElementById(`${id}${i}`)?.scrollIntoView(), 400); };
  switch (screen) {
    case "learn": return <GameScreen g={sts} seg0="learn" learn={<Script />} />;
    case "building": return <GameScreen g={sts} seg0="learn" learn={<Building />} />;
    case "step": return <Jump i={1} run={jump(1)}><GameScreen g={sts} seg0="learn" learn={<Script at={1} />} /></Jump>;
    case "try": return <Jump i={1} run={jump(1, "try")}><GameScreen g={sts} seg0="learn" learn={<Script at={1} large />} /></Jump>;
    case "sketch": return <Jump i={turn} run={jump(turn, "sk")}><GameScreen g={sts} seg0="learn" learn={<Script at={turn} />} /></Jump>;
    case "check": return <Jump i={turn} run={jump(turn, "ask")}><GameScreen g={sts} seg0="learn" learn={<Script at={turn} openCheck={turn} />} /></Jump>;
  }
  return null;
}

function Jump({ children, run }: { i: number; run: () => void; children: React.ReactNode }) {
  useEffect(() => { run(); }, [run]);
  return <>{children}</>;
}
