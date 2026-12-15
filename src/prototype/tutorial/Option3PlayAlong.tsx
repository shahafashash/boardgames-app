"use client";
// PROTOTYPE — Tutorial option 3 · Play along (#83). Throwaway.
// Learn by doing it: the Tutorial runs live on every phone while the table sets up and plays its first round.
// One Member leads (like a Pick's starter); the others follow along on their own phones. Each lesson is a checklist
// everyone ticks with the real components, with who has ticked shown; the leader moves the table on when all are done.
// The round Sketch is the map: "you are here" on the phase being played, tap a box to read it. A check pops up as a
// sheet between phases. Lessons that aren't part of the first round (rewards, the map…) wait under
// "When it comes up" and open when the table gets there.
import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, Check, Hand, Map as MapIcon, Workflow, HelpCircle, Swords, ChevronRight } from "lucide-react";
import { bg, Sheet } from "../navigation/kit";
import { GameScreen } from "../navigation/Option4Mix";
import { f, goal, lessons, sketch, sts, table, Cites, MadeBy, FlagButton, CheckQ, RoundSketch, ParchmentCard, Building, Avatar, type Lesson } from "./parts";

export const name3 = "Play along";
const leader = "Maya";
const firstRound = lessons.filter((l) => l.kind === "setup" || l.kind === "turn");
const later = lessons.filter((l) => !firstRound.includes(l));

function Landing({ building }: { building?: boolean }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className={`${f.sc} text-[26px] font-bold leading-tight`}>Learn it by playing</h2>
        <p className={`mt-1 ${f.serif} text-[18px] italic text-[var(--muted)]`}>{goal}</p>
      </div>
      {building ? <Building /> : (
        <>
          <ol className="space-y-2">
            {[
              { t: "Set up together", d: firstRound.filter((l) => l.kind === "setup").map((l) => l.title).join(" · "), icon: <Hand size={18} /> },
              { t: "Play the first round, phase by phase", d: firstRound.filter((l) => l.kind === "turn").map((l) => l.title).join(" · "), icon: <Swords size={18} /> },
              { t: "The rest when it comes up", d: later.map((l) => l.title).join(" · "), icon: <MapIcon size={18} /> },
            ].map((x, i) => (
              <li key={i} className="flex gap-3 rounded-md border border-[var(--line)] p-3" style={{ background: "var(--bg-2)" }}>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[var(--gold)] text-[var(--gold)]">{x.icon}</span>
                <span><span className={`block ${f.serif} text-[18px] font-bold`}>{x.t}</span><span className={`block ${f.sans} text-[14px] leading-snug text-[var(--muted)]`}>{x.d}</span></span>
              </li>
            ))}
          </ol>
          <motion.button whileTap={{ scale: 0.97 }} className={`flex h-14 w-full items-center justify-center gap-2 rounded-md bg-[var(--gold)] ${f.sc} text-[19px] font-bold text-[var(--gold-ink)]`}><Swords size={18} /> Start at the table</motion.button>
          <p className={`-mt-3 text-center ${f.sans} text-[13px] text-[var(--muted)]`}>Opens on every phone signed in tonight. You lead; the others follow along.</p>
          <ParchmentCard><RoundSketch /></ParchmentCard>
          <MadeBy />
        </>
      )}
    </div>
  );
}

type Ticks = Record<string, string[]>;
function seedTicks(l: Lesson, upTo: number): Ticks {
  const t: Ticks = {};
  l.steps.forEach((_, i) => { t[i] = i < upTo ? table : i === upTo ? table.slice(0, 2) : []; });
  return t;
}

function Session({ li, upTo = 1, showSketch, check, nowTogether }: { li: number; upTo?: number; showSketch?: boolean; check?: boolean; nowTogether?: boolean }) {
  const l = firstRound[li];
  const [ticks, setTicks] = useState<Ticks>(() => seedTicks(l, upTo));
  const [sk, setSk] = useState(!!showSketch);
  const me = "Maya";
  const tick = (i: number) => setTicks((t) => ({ ...t, [i]: t[i].includes(me) ? t[i].filter((p) => p !== me) : [...t[i], me] }));
  const allDone = l.steps.every((_, i) => ticks[i].length === table.length);
  const cur = l.steps[Math.min(upTo, l.steps.length - 1)];
  const here = sketch.nodes.find((n) => cur.cites.includes(n.cite))?.id ?? sketch.nodes.find((n) => l.steps.some((s) => s.cites.includes(n.cite)))?.id;
  return (
    <div className="flex min-h-dvh flex-col" style={bg}>
      <header className="sticky top-0 z-20 border-b border-[var(--line)] px-4 pt-[calc(env(safe-area-inset-top)+8px)] pb-2 backdrop-blur" style={{ background: "color-mix(in srgb, var(--bg) 92%, transparent)" }}>
        <div className="mx-auto flex max-w-xl items-center justify-between">
          <button aria-label="Leave the Tutorial" className="-ml-2 grid h-11 w-11 place-items-center text-[var(--muted)]"><X size={22} /></button>
          <div className="text-center">
            <div className={`${f.sc} text-[18px] font-bold tracking-wide`}>Learning Slay the Spire</div>
            <div className={`${f.sans} text-[12px] text-[var(--muted)]`}>Led by {leader} · live on {table.length} phones</div>
          </div>
          <button onClick={() => setSk(!sk)} aria-pressed={sk} aria-label="The round at a glance" className={`-mr-2 grid h-11 w-11 place-items-center rounded-full ${sk ? "text-[var(--gold)]" : "text-[var(--muted)]"}`}><Workflow size={21} /></button>
        </div>
        <div className="mx-auto mt-1.5 flex max-w-xl gap-1.5 overflow-x-auto pb-1" role="list" aria-label="Where the table is">
          {firstRound.map((x, i) => (
            <span role="listitem" key={x.title} className={`flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 ${f.sc} text-[13px] tracking-wide ${i === li ? "bg-[var(--gold)] text-[var(--gold-ink)]" : i < li ? "text-[var(--gold)] ring-1 ring-[var(--gold)]/50" : "text-[var(--muted)] ring-1 ring-[var(--line)]"}`}>
              {i < li && <Check size={13} />}{x.title}
            </span>
          ))}
          <span className={`flex h-8 shrink-0 items-center rounded-full px-3 ${f.sc} text-[13px] text-[var(--muted)] ring-1 ring-dashed ring-[var(--line)]`}>Then as it comes up</span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-4 pb-44">
        <AnimatePresence mode="wait" initial={false}>
          {sk ? (
            <motion.div key="sk" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className={`mb-2 ${f.serif} italic text-[16px] text-[var(--muted)]`}>The table is at the gold box. Tap a box to read it.</p>
              <ParchmentCard><RoundSketch active={here} /></ParchmentCard>
            </motion.div>
          ) : (
            <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {(nowTogether || l.try_it) && (
                <div className={`rounded-md border-2 p-4 ${nowTogether ? "border-[var(--blood)]" : "border-[var(--blood)]/40"}`} style={{ background: "color-mix(in srgb, var(--blood) 9%, var(--bg-2))" }}>
                  <div className={`flex items-center gap-2 ${f.sc} text-[14px] font-bold tracking-[.12em] text-[#e8a89b]`}><Hand size={16} /> Now, together</div>
                  <p className={`mt-1.5 ${f.serif} text-[19px] leading-snug`}>{l.try_it}</p>
                </div>
              )}
              <h1 className={`mt-5 ${f.sc} text-[26px] font-bold leading-tight`}>{l.title}</h1>
              <ol className="mt-3 space-y-2.5">
                {l.steps.map((s, i) => {
                  const mine = ticks[i].includes(me), all = ticks[i].length === table.length;
                  return (
                    <li key={i} className={`rounded-md border p-3 ${all ? "border-[var(--gold)]/40" : "border-[var(--line)]"}`} style={{ background: all ? "color-mix(in srgb, var(--gold) 7%, var(--bg-2))" : "var(--bg-2)" }}>
                      <div className="flex gap-3">
                        <motion.button whileTap={{ scale: 0.9 }} onClick={() => tick(i)} role="checkbox" aria-checked={mine} aria-label={`I've done step ${i + 1}`}
                          className={`grid h-11 w-11 shrink-0 place-items-center rounded-md border-2 ${mine ? "border-[var(--gold)] bg-[var(--gold)] text-[var(--gold-ink)]" : "border-[var(--line)]"}`}>{mine && <Check size={22} />}</motion.button>
                        <div className="min-w-0 flex-1">
                          <p className={`${f.serif} text-[18px] leading-snug ${all ? "text-[var(--muted)]" : ""}`}>{s.say}</p>
                          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5">
                            <span className="flex items-center gap-1.5">
                              <span className="flex -space-x-1.5">{ticks[i].map((p) => <span key={p} className="rounded-full ring-2 ring-[var(--bg-2)]"><Avatar name={p} size={22} /></span>)}</span>
                              <span className={`${f.sans} text-[12px] text-[var(--muted)]`}>{all ? "everyone" : `${ticks[i].length} of ${table.length}`}</span>
                            </span>
                            <FlagButton tone="dark" />
                          </div>
                          <div className="mt-1"><Cites ns={s.cites} tone="dark" /></div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--line)] px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)]" style={{ background: "var(--bg-2)" }}>
        <div className="mx-auto max-w-xl">
          <motion.button whileTap={{ scale: 0.97 }} className={`flex h-14 w-full items-center justify-center gap-2 rounded-md ${allDone ? "bg-[var(--gold)] text-[var(--gold-ink)]" : "border border-[var(--gold)] text-[var(--gold)]"} ${f.sc} text-[19px] font-bold`}>
            {li < firstRound.length - 1 ? <>On to {firstRound[li + 1].title} <ChevronRight size={20} /></> : <>Finish the round <Check size={20} /></>}
          </motion.button>
          <div className={`mt-2 text-center ${f.sans} text-[13px] text-[var(--muted)]`}>{allDone ? "Everyone's done." : "Not everyone has ticked yet; the leader can move on anyway."} Only {leader} sees this button.</div>
        </div>
      </footer>

      {check && (
        <Sheet title="Quick check before moving on" sub="Answer out loud, then tap. Nobody's scored.">
          <div className="pt-1"><CheckQ l={l} tone="dark" /></div>
        </Sheet>
      )}
    </div>
  );
}

function WhenItComesUp() {
  return (
    <GameScreen g={sts} seg0="learn" learn={
      <div className="space-y-4">
        <div className={`flex items-center gap-2 rounded-md border border-[var(--gold)]/50 px-3 py-2 ${f.sans} text-[14px]`} style={{ background: "var(--bg-2)" }}>
          <Check size={16} className="text-[var(--gold)]" /> First round played on Thursday, led by {leader}.
        </div>
        <h2 className={`${f.sc} text-[22px] font-bold`}>When it comes up</h2>
        <p className={`-mt-3 ${f.serif} italic text-[16px] text-[var(--muted)]`}>Open one when the table gets there.</p>
        <ul className="space-y-2">
          {later.map((l) => (
            <li key={l.title}><button className="flex min-h-16 w-full items-center gap-3 rounded-md border border-[var(--line)] px-3 py-2 text-left" style={{ background: "var(--bg-2)" }}>
              <HelpCircle size={20} className="shrink-0 text-[var(--gold)]" />
              <span className="min-w-0 flex-1"><span className={`block ${f.serif} text-[18px] font-bold`}>{l.title}</span><span className={`block ${f.sans} text-[13px] text-[var(--muted)]`}>{l.steps.length} steps · {l.teaches.replace(/^Players will (be able to )?/i, "")}</span></span>
              <ChevronRight size={18} className="text-[var(--muted)]" />
            </button></li>
          ))}
        </ul>
        <button className={`flex min-h-12 items-center gap-2 ${f.sc} text-[16px] text-[var(--gold)]`}><Swords size={16} /> Play the first round again</button>
      </div>} />
  );
}

export function Option3({ screen }: { screen: string }) {
  const turn = Math.max(0, firstRound.findIndex((l) => l.kind === "turn"));
  switch (screen) {
    case "learn": return <GameScreen g={sts} seg0="learn" learn={<Landing />} />;
    case "building": return <GameScreen g={sts} seg0="learn" learn={<Landing building />} />;
    case "step": return <Session li={0} upTo={2} />;
    case "try": return <Session li={0} upTo={0} nowTogether />;
    case "sketch": return <Session li={turn} upTo={2} showSketch />;
    case "check": return <Session li={turn} upTo={99} check />;
    case "later": return <WhenItComesUp />;
  }
  return null;
}
