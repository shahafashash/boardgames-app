"use client";
// PROTOTYPE — Tutorial option 1 · Lessons (#83). Throwaway.
// The Learn section is a short course: the Game's goal, then numbered lessons the table works through in order
// (progress is the group's, kept on the server). A lesson opens full-screen over the tabs, like adding a Game and the
// Pick: one step per screen to read aloud, its Rules under it, then "At the table" (do it with the real components),
// then one check question everyone answers out loud. Skip and Back are always there.
import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, ChevronLeft, ChevronRight, Check, Hand, HelpCircle, Play } from "lucide-react";
import { bg } from "../navigation/kit";
import { GameScreen } from "../navigation/Option4Mix";
import { f, goal, lessons, sts, roman, teachMinutes, Cites, MadeBy, FlagButton, CheckQ, RoundSketch, ParchmentCard, Building, Avatar, table, type Lesson } from "./parts";

export const name1 = "Lessons";
const doneUpTo = 1; // the table finished lesson I last week

function Contents({ building }: { building?: boolean }) {
  return (
    <div className="space-y-6">
      <ParchmentCard>
        <div className={`${f.sc} text-[13px] tracking-[.14em] text-[var(--page-muted)]`}>The goal</div>
        <p className={`mt-1 ${f.serif} text-[20px] leading-snug`}>{goal}</p>
      </ParchmentCard>
      {building ? <Building /> : (
        <>
          <div className="flex items-baseline justify-between">
            <h2 className={`${f.sc} text-[22px] font-bold tracking-wide`}>{lessons.length} lessons</h2>
            <span className={`${f.sans} text-[14px] text-[var(--muted)]`}>about {teachMinutes} min to teach</span>
          </div>
          <ol className="-mt-3 divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {lessons.map((l, i) => {
              const done = i < doneUpTo, next = i === doneUpTo;
              return (
                <li key={l.title}>
                  <button className="flex min-h-[76px] w-full items-center gap-3 py-3 text-left">
                    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${f.sc} text-[16px] font-bold ${done ? "bg-[var(--gold)] text-[var(--gold-ink)]" : next ? "border-2 border-[var(--gold)] text-[var(--gold)]" : "border border-[var(--line)] text-[var(--muted)]"}`}>
                      {done ? <Check size={20} /> : roman[i]}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block ${f.serif} text-[19px] font-bold leading-tight`}>{l.title}</span>
                      <span className={`mt-0.5 block ${f.sans} text-[14px] leading-snug text-[var(--muted)]`}>{l.teaches.replace(/^Players will (be able to )?/i, "").replace(/^./, (c) => c.toUpperCase())}</span>
                      <span className={`mt-1 block ${f.sc} text-[12px] tracking-wider text-[var(--muted)]`}>{l.steps.length} steps{l.try_it ? " · at the table" : ""} · a check{done ? " · done Thursday" : ""}</span>
                    </span>
                    <ChevronRight size={18} className="shrink-0 text-[var(--muted)]" />
                  </button>
                </li>
              );
            })}
          </ol>
          <MadeBy />
        </>
      )}
    </div>
  );
}

const flowSteps = (l: Lesson) => [...l.steps.map((_, i) => `Step ${i + 1}`), ...(l.try_it ? ["At the table"] : []), "Check"];

function LessonFlow({ li, at: at0 }: { li: number; at: number }) {
  const l = lessons[li];
  const labels = flowSteps(l);
  const [at, setAt] = useState(Math.min(at0, labels.length - 1));
  const kind = at < l.steps.length ? "step" : labels[at] === "At the table" ? "try" : "check";
  const showSketch = l.kind === "turn" && kind === "step" && at === l.steps.length - 1;
  return (
    <div className="flex min-h-dvh flex-col" style={bg}>
      <header className="sticky top-0 z-20 border-b border-[var(--line)] px-4 pt-[calc(env(safe-area-inset-top)+8px)] pb-3 backdrop-blur" style={{ background: "color-mix(in srgb, var(--bg) 92%, transparent)" }}>
        <div className="mx-auto flex max-w-xl items-center justify-between">
          <button aria-label="Close the lesson" className="-ml-2 grid h-11 w-11 place-items-center text-[var(--muted)]"><X size={22} /></button>
          <div className="min-w-0 text-center">
            <div className={`${f.sc} text-[13px] tracking-[.14em] text-[var(--gold)]`}>Lesson {roman[li]} of {roman[lessons.length - 1]}</div>
            <div className={`truncate ${f.sc} text-[18px] font-bold tracking-wide`}>{l.title}</div>
          </div>
          <button className={`-mr-2 h-11 px-2 ${f.sc} text-[15px] text-[var(--muted)]`}>Skip</button>
        </div>
        <div className="mx-auto mt-2 flex max-w-xl gap-1" aria-label={`${labels[at]}, ${at + 1} of ${labels.length}`}>
          {labels.map((s, i) => (
            <div key={s} className="h-1 flex-1 overflow-hidden rounded-full bg-[var(--line)]">{i <= at && <motion.div initial={{ width: i === at ? 0 : "100%" }} animate={{ width: "100%" }} transition={{ duration: 0.35 }} className="h-full bg-[var(--gold)]" />}</div>
          ))}
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-6 pb-40">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={at} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -18 }} transition={{ duration: 0.22 }}>
            {kind === "step" && (
              <>
                <div className={`${f.sc} text-[14px] tracking-[.14em] text-[var(--muted)]`}>Read aloud · {at + 1} of {l.steps.length}</div>
                <p className={`mt-3 ${f.serif} text-[26px] leading-[1.3]`}>{l.steps[at].say}</p>
                <div className="mt-5 flex items-center justify-between gap-2"><Cites ns={l.steps[at].cites} tone="dark" /><FlagButton tone="dark" /></div>
                {showSketch && <ParchmentCard className="mt-6"><RoundSketch /></ParchmentCard>}
              </>
            )}
            {kind === "try" && (
              <div className="rounded-md border-2 border-[var(--blood)]/70 p-5" style={{ background: "color-mix(in srgb, var(--blood) 10%, var(--bg-2))" }}>
                <div className={`flex items-center gap-2 ${f.sc} text-[16px] font-bold tracking-[.12em] text-[#e8a89b]`}><Hand size={18} /> At the table</div>
                <p className={`mt-3 ${f.serif} text-[24px] leading-[1.3]`}>{l.try_it}</p>
                <div className="mt-5 flex -space-x-1.5" aria-label="Who's done">{table.slice(0, 3).map((p) => <span key={p} className="rounded-full ring-2 ring-[var(--bg-2)]"><Avatar name={p} size={28} /></span>)}<span className={`ml-3 self-center ${f.sans} text-[14px] text-[var(--muted)]`}>3 of 4 done</span></div>
              </div>
            )}
            {kind === "check" && (
              <>
                <div className={`flex items-center gap-2 ${f.sc} text-[14px] tracking-[.14em] text-[var(--gold)]`}><HelpCircle size={16} /> Check · answer out loud, then tap</div>
                <div className="mt-3"><CheckQ l={l} tone="dark" big /></div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--line)] px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)]" style={{ background: "var(--bg-2)" }}>
        <div className="mx-auto flex max-w-xl gap-3">
          <button onClick={() => setAt(Math.max(0, at - 1))} disabled={at === 0} aria-label="Back" className="grid h-14 w-16 place-items-center rounded-md border border-[var(--line)] disabled:opacity-35"><ChevronLeft size={22} /></button>
          <motion.button whileTap={{ scale: 0.97 }} onClick={() => setAt(Math.min(labels.length - 1, at + 1))} className={`flex h-14 flex-1 items-center justify-center gap-2 rounded-md bg-[var(--gold)] ${f.sc} text-[19px] font-bold tracking-wide text-[var(--gold-ink)]`}>
            {kind === "check" ? <>Next lesson <ChevronRight size={20} /></> : kind === "try" ? <>We&apos;ve done it <Check size={20} /></> : <>Next <ChevronRight size={20} /></>}
          </motion.button>
        </div>
      </footer>
    </div>
  );
}

export function Option1({ screen }: { screen: string }) {
  const turn = Math.max(0, lessons.findIndex((l) => l.kind === "turn"));
  switch (screen) {
    case "learn": return <GameScreen g={sts} seg0="learn" learn={<><Contents /><div className="mt-6"><button className={`flex h-14 w-full items-center justify-center gap-2 rounded-md bg-[var(--gold)] ${f.sc} text-[19px] font-bold text-[var(--gold-ink)]`}><Play size={18} /> Go on with lesson {roman[doneUpTo]}</button></div></>} />;
    case "building": return <GameScreen g={sts} seg0="learn" learn={<Contents building />} />;
    case "step": return <LessonFlow li={1} at={1} />;
    case "sketch": return <LessonFlow li={turn} at={lessons[turn].steps.length - 1} />;
    case "try": return <LessonFlow li={1} at={lessons[1].steps.length} />;
    case "check": return <LessonFlow li={turn} at={flowSteps(lessons[turn]).length - 1} />;
  }
  return null;
}
