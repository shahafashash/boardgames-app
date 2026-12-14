"use client";
// PROTOTYPE — Chat option 3 · Chapters (#78). Throwaway.
// A Chat reads like a book: each opening Question starts a chapter, follow-ups continue it.
// Follow-ups link automatically, with "New chapter" to break the link. Verdicts are small tags above
// the Question, as in the Game's list of rulings. Citations and page images sit in the margin.
// Older chapters fold to their contents line. The wait shows both Rules found and earlier answers.
// No "new Chat": a new chapter does that job.
import { useState } from "react";
import { motion } from "motion/react";
import { Feather, Send, Flag, TriangleAlert, Square, ChevronDown, ChevronRight, BookOpen, History, ArrowRight } from "lucide-react";
import { ChatShell, Avatar, PagePeek, mark, useWait, waitLabel, f, root, wingspan, headline, ShapeIcon, Forms, Placeholder, SketchFor, CaseLabel } from "./parts";
import { catalogue } from "./catalogue";
import { rootChat, wingspanChat, asking, queued, found, earlier, typingRepeat, typingOtherGame, expansionsInPlay, isDivider, type Exchange, type Item, type Divider } from "./content";

export const name3 = "Chapters";
const roman = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

type Chapter = { n: number; ex: Exchange[]; divider?: Divider };
function chapters(items: Item[]): Chapter[] {
  const out: Chapter[] = [];
  let pending: Divider | undefined;
  for (const i of items) {
    if (isDivider(i)) { pending = i; continue; }
    if (i.followsUp && out.length) out[out.length - 1].ex.push(i);
    else { out.push({ n: out.length, ex: [i], divider: pending }); pending = undefined; }
  }
  return out;
}

function Tag({ e, big }: { e: Exchange; big?: boolean }) {
  const s = big ? "text-[15px] px-2.5 py-1" : "text-[13px] px-2 py-0.5";
  if (e.kind === "ruling") return <span className={`inline-block rounded-sm bg-[var(--seal)] ${s} ${f.sc} font-bold tracking-wide text-[#f8e3cc]`}>{e.verdict}</span>;
  if (e.kind === "shown") return <span className={`inline-flex items-center gap-1.5 border-b-2 border-dotted border-[var(--ink)]/60 ${big ? "text-[15px] py-1" : "text-[13px] py-0.5"} ${f.sc} font-bold tracking-wide text-[var(--ink)]`}><ShapeIcon shape={e.shape} size={big ? 15 : 13} />{e.title}</span>;
  if (e.kind === "failed") return <span className={`inline-block rounded-sm border border-dashed border-[#e0816f] ${s} ${f.sc} font-bold tracking-wide text-[#e0816f]`}>The answer stopped</span>;
  if (e.kind === "ask") return <span className={`inline-block rounded-sm border border-[var(--gold)] ${s} ${f.sc} font-bold tracking-wide text-[var(--gold)]`}>Question back</span>;
  return <span className={`inline-block rounded-sm border border-[var(--muted)]/70 ${s} ${f.sc} font-bold tracking-wide text-[var(--muted)]`}>Not in the Rulebook</span>;
}

function MarginNote({ c, primary }: { c: Exchange["cites"][number]; primary?: boolean }) {
  return (
    <button className="flex w-full items-start gap-2.5 rounded-sm p-2 text-left grain" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
      <PagePeek c={c} w={primary ? 46 : 30} />
      <div className="min-w-0">
        <div className={`${f.sc} text-[15px] font-bold text-[var(--blood)]`}>{mark(c)}</div>
        <div className={`${f.sans} text-[12px] leading-tight text-[var(--page-muted)]`}>{c.book}{c.heading ? ` › ${c.heading}` : ""}</div>
        <div className={`${f.sans} mt-0.5 text-[13px] leading-snug`}>{c.gist}</div>
      </div>
    </button>
  );
}

function Entry({ e, first }: { e: Exchange; first: boolean }) {
  return (
    <article id={e.id} className={`grid gap-x-6 gap-y-3 lg:grid-cols-[1fr_230px] ${first ? "" : "mt-7 border-l-2 border-[var(--gold)]/40 pl-4 lg:ml-1"}`}>
      <div className="min-w-0">
        <Tag e={e} big />
        {headline(e).note && <span className={`ml-2 ${f.serif} text-[15px] italic text-[var(--muted)]`}>{e.kind === "shown" ? "no ruling · " : ""}{headline(e).note}</span>}
        <div className={`mt-2 flex items-center gap-2 ${f.sans} text-[13px] text-[var(--muted)]`}><Avatar name={e.by} size={20} /> {e.by} · {e.at}{!first && " · follow-up"}</div>
        <p className={`mt-1 ${f.serif} text-[20px] font-medium italic leading-snug`}>{e.question}</p>
        {e.stale && (
          <div className={`mt-3 flex gap-2 border-l-4 border-[#d9a441] bg-[#d9a441]/10 px-3 py-2 ${f.sans} text-[14px] leading-snug`}>
            <TriangleAlert size={16} className="mt-0.5 shrink-0 text-[#d9a441]" /><div><b>May be out of date.</b> {e.stale} <button className="font-bold text-[var(--gold)] underline underline-offset-2">Ask again</button></div>
          </div>
        )}
        {e.quote && <p className={`mt-3 border-l-2 border-[var(--blood)] pl-3 ${f.serif} text-[17px] italic leading-snug text-[var(--muted)]`}>{e.quote.text} <span className={`${f.sc} not-italic font-bold text-[var(--blood)]`}>{mark(e.cites.find((c) => c.label === e.quote!.cite) ?? { label: e.quote.cite })}</span></p>}
        <div className="mt-3"><Placeholder e={e} tone="dark" /></div>
        {e.kind === "shown" && e.sketch && <div className="mt-3 rounded-sm p-2 grain" style={{ background: "var(--page)" }}><SketchFor e={e} /></div>}
        <p className={`mt-3 ${f.serif} text-[18px] leading-relaxed ${e.kind === "failed" ? "opacity-60" : ""}`}>{e.answer}</p>
        {e.kind === "failed" && <button className={`mt-2 h-11 rounded-sm bg-[var(--gold)] px-5 ${f.sc} text-[16px] font-bold text-[var(--gold-ink)]`}>Ask again</button>}
        <Forms e={e} tone="dark" />
        {e.kind !== "shown" && e.sketch && <div className="mt-3 rounded-sm p-2 grain" style={{ background: "var(--page)" }}><SketchFor e={e} /></div>}
        {e.offBook && (
          <aside className="mt-3 rounded-sm border border-dashed border-[var(--muted)]/60 px-3.5 py-3">
            <div className={`flex items-center gap-1.5 ${f.sc} text-[14px] font-bold tracking-wider text-[var(--muted)]`}><Feather size={14} /> Not from the Rulebook</div>
            <p className={`mt-1 ${f.serif} text-[17px] italic leading-snug`}>{e.offBook}</p>
          </aside>
        )}
        <div className={`mt-2 flex items-center gap-3 ${f.sans} text-[13px] text-[var(--muted)]`}>
          {e.flagged ? (
            <span className="flex items-center gap-1.5 font-bold text-[#e0816f]"><Flag size={13} /> Flagged by {e.flagged.by} · {e.flagged.note}</span>
          ) : (
            <button className="flex min-h-11 items-center gap-1.5"><Flag size={13} /> Flag as wrong</button>
          )}
        </div>
      </div>
      <div className="space-y-2 lg:pt-1">
        <div className={`${f.sc} text-[12px] tracking-[.14em] text-[var(--muted)] lg:hidden`}>In the margin</div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
          {e.cites.map((c, i) => <MarginNote key={c.label} c={c} primary={i === 0} />)}
        </div>
      </div>
    </article>
  );
}

function ChapterHead({ ch, title }: { ch: Chapter; title: string }) {
  return (
    <div className="flex items-baseline gap-3">
      <span className={`${f.sc} text-[34px] font-bold leading-none text-[var(--gold)]`}>{roman[ch.n]}</span>
      <h2 className={`${f.sc} text-[19px] font-bold leading-tight tracking-wide`}>{title}</h2>
    </div>
  );
}

function DividerLine({ d }: { d: Divider }) {
  return (
    <div className="my-6 flex items-center gap-3" role="separator">
      <div className="h-px flex-1 bg-[var(--gold)]/40" />
      <span className={`${f.sc} text-[13px] tracking-wider text-[var(--gold)]`}>✦ {d.divider} · {d.at}</span>
      <div className="h-px flex-1 bg-[var(--gold)]/40" />
    </div>
  );
}

function Folded({ ch, onOpen }: { ch: Chapter; onOpen: () => void }) {
  const e = ch.ex[0];
  return (
    <button onClick={onOpen} className="flex w-full items-center gap-3 border-b border-[var(--line)] py-3 text-left">
      <span className={`${f.sc} w-9 shrink-0 text-[24px] font-bold text-[var(--gold)]`}>{roman[ch.n]}</span>
      <div className="min-w-0 flex-1">
        <Tag e={e} />
        <div className={`mt-1 ${f.serif} truncate text-[16px] italic`}>{e.question}</div>
      </div>
      <span className={`${f.sans} shrink-0 text-[12px] text-[var(--muted)]`}>{ch.ex.length} Q</span>
      <ChevronDown size={16} className="shrink-0 text-[var(--muted)]" />
    </button>
  );
}

function Contents({ chs, current }: { chs: Chapter[]; current: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {/* phone: sticky contents bar */}
      <div className="sticky top-[63px] z-10 -mx-4 border-b border-[var(--line)] px-4 py-2 lg:hidden" style={{ background: "var(--bg)" }}>
        <button onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-center gap-2" aria-expanded={open}>
          <BookOpen size={16} className="text-[var(--gold)]" />
          <span className={`${f.sc} text-[15px] tracking-wide text-[var(--gold)]`}>Contents</span>
          <span className="flex gap-1 overflow-hidden">
            {chs.map((c) => (
              <span key={c.n} className={`grid h-7 min-w-7 place-items-center rounded-sm px-1 ${f.sc} text-[13px] font-bold ${c.n === current ? "bg-[var(--gold)] text-[var(--gold-ink)]" : "border border-[var(--line)] text-[var(--muted)]"}`}>{roman[c.n]}</span>
            ))}
          </span>
          <ChevronDown size={16} className={`ml-auto text-[var(--muted)] transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        {open && <ol className="pb-2">{chs.map((c) => <li key={c.n}><a href={`#${c.ex[0].id}`} className="flex items-center gap-2 py-2"><span className={`${f.sc} w-8 text-[var(--gold)]`}>{roman[c.n]}</span><Tag e={c.ex[0]} /><span className={`${f.serif} truncate italic`}>{c.ex[0].question}</span></a></li>)}</ol>}
      </div>
      {/* laptop: contents column */}
      <nav aria-label="Contents" className="hidden lg:block sticky top-24 self-start">
        <div className={`${f.sc} text-[14px] tracking-[.14em] text-[var(--gold)]`}>Contents</div>
        <ol className="mt-2 space-y-1">
          {chs.map((c) => (
            <li key={c.n}>
              {c.divider && <div className={`${f.sc} my-2 text-[12px] tracking-wider text-[var(--gold)]/80`}>✦ Riverfolk joined</div>}
              <a href={`#${c.ex[0].id}`} className={`flex gap-2 rounded px-2 py-1.5 ${c.n === current ? "bg-[var(--bg-2)] ring-1 ring-[var(--line)]" : ""}`}>
                <span className={`${f.sc} w-7 shrink-0 text-[16px] font-bold text-[var(--gold)]`}>{roman[c.n]}</span>
                <span className="min-w-0">
                  <Tag e={c.ex[0]} />
                  <span className={`${f.serif} mt-0.5 block text-[14px] italic leading-snug text-[var(--muted)]`}>{c.ex[0].question}</span>
                </span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}

function Book({ items, openLast = 1, tail, live }: { items: Item[]; openLast?: number; tail?: React.ReactNode; live?: React.ReactNode }) {
  const chs = chapters(items);
  const [opened, setOpened] = useState<Set<number>>(new Set());
  const isOpen = (c: Chapter) => c.n >= chs.length - openLast || opened.has(c.n);
  return (
    <div className="lg:grid lg:grid-cols-[220px_1fr] lg:gap-10">
      <Contents chs={chs} current={live ? chs.length : chs.length - 1} />
      <div className="min-w-0 pb-6 pt-4">
        {chs.map((c) => (
          <div key={c.n}>
            {c.divider && <DividerLine d={c.divider} />}
            {isOpen(c) ? (
              <section className="mt-4 mb-8">
                <ChapterHead ch={c} title={c.ex[0].question} />
                <div className="mt-4">{c.ex.map((e, i) => <Entry key={e.id} e={e} first={i === 0} />)}</div>
              </section>
            ) : (
              <Folded ch={c} onOpen={() => setOpened(new Set(opened).add(c.n))} />
            )}
          </div>
        ))}
        {live}
        {tail}
      </div>
    </div>
  );
}

function Dock({ text, placeholder = "Ask about Root…", linkTo, hint, children }: { text?: string; placeholder?: string; linkTo?: string; hint?: React.ReactNode; children?: React.ReactNode }) {
  const [mode, setMode] = useState<"continue" | "new">("continue");
  return (
    <div>
      {children}
      {linkTo && (
        <div className="mb-2 grid grid-cols-2 gap-1 rounded-lg border border-[var(--line)] p-1" role="radiogroup" aria-label="Where this Question goes" style={{ background: "var(--bg-2)" }}>
          {(["continue", "new"] as const).map((m) => (
            <button key={m} role="radio" aria-checked={mode === m} onClick={() => setMode(m)} className={`h-10 truncate rounded-md px-2 ${f.sans} text-[14px] ${mode === m ? "bg-[var(--gold)] font-bold text-[var(--gold-ink)]" : "text-[var(--muted)]"}`}>
              {m === "continue" ? `Continue ${linkTo}` : "Start a new chapter"}
            </button>
          ))}
        </div>
      )}
      {hint}
      <div className="flex items-center gap-2 border-b-2 border-[var(--gold)] pb-1 pl-1">
        <Feather size={18} className="text-[var(--gold)] shrink-0" />
        <input aria-label="Ask a Question" defaultValue={text} placeholder={placeholder} className={`h-12 min-w-0 flex-1 bg-transparent ${f.serif} text-[18px] italic outline-none placeholder:text-[var(--muted)]`} />
        <button aria-label="Ask" className="grid h-11 w-11 place-items-center rounded-full bg-[var(--gold)] text-[var(--gold-ink)]"><Send size={18} /></button>
      </div>
    </div>
  );
}

/* ── States ─────────────────────────────────────────────────────── */
function ChatState() {
  return (
    <ChatShell game={root} title="Tonight's Chat" sub="Root · Riverfolk in play · 5 chapters" dock={<Dock linkTo="chapter V" placeholder="Ask a follow-up…" />} wide>
      <Book items={rootChat} openLast={2} />
    </ChatShell>
  );
}

function SavedState() {
  return (
    <ChatShell game={wingspan} title="Thursday's Chat" sub="Wingspan · 10 Dec · 4 chapters · reopened" dock={<Dock placeholder="Ask about Wingspan…" />} wide>
      <div className={`mt-4 ${f.serif} italic text-[var(--muted)] lg:ml-[260px]`}>Saved on 10 Dec. A new Question starts chapter V.</div>
      <Book items={wingspanChat} openLast={3} />
    </ChatShell>
  );
}

function WaitState() {
  const w = useWait(asking);
  const cited = new Set(asking.cites.map((c) => c.label));
  const live = (
    <section className="mt-4 mb-8" aria-busy={w.phase !== "done"}>
      <div className="flex items-baseline gap-3">
        <span className={`${f.sc} text-[34px] font-bold leading-none text-[var(--gold)]`}>VI</span>
        <h2 className={`${f.sc} text-[19px] font-bold leading-tight tracking-wide`}>{asking.question}</h2>
      </div>
      <div className="mt-4 grid gap-x-6 gap-y-3 lg:grid-cols-[1fr_230px]">
        <div className="min-w-0">
          {w.verdict ? (
            <motion.span initial={{ opacity: 0, scale: 1.3 }} animate={{ opacity: 1, scale: 1 }} className="inline-block"><Tag e={asking} big /></motion.span>
          ) : (
            <span className={`inline-block rounded-sm border border-dashed border-[var(--muted)]/60 px-2.5 py-1 ${f.sc} text-[15px] text-[var(--muted)]`}>{w.late && w.phase === "writing" ? "ruling comes last" : "ruling…"}</span>
          )}
          {w.verdict && <span className={`ml-2 ${f.serif} text-[15px] italic text-[var(--muted)]`}>{asking.verdictNote}</span>}
          <div className={`mt-2 flex items-center gap-2 ${f.sans} text-[13px] text-[var(--muted)]`}><Avatar name={asking.by} size={20} /> {asking.by} · {asking.at}</div>
          <div className={`mt-2 flex items-center justify-between gap-2 ${f.sans} text-[14px] text-[var(--muted)]`}>
            <span role="status">{waitLabel(w)}</span>
            {w.phase !== "done" ? <button className="flex min-h-11 items-center gap-1.5 rounded-md border border-[var(--line)] px-3 font-bold text-[var(--ink)]"><Square size={11} fill="currentColor" /> Stop</button> : <button onClick={w.replay} className="min-h-11 underline">Replay the wait</button>}
          </div>
          <div className="h-[2px] bg-[var(--line)]"><div className="h-full bg-[var(--gold)]" style={{ width: `${Math.min(100, (w.t / 31) * 100)}%` }} /></div>
          {w.quote && <p className={`mt-3 border-l-2 border-[var(--blood)] pl-3 ${f.serif} text-[17px] italic leading-snug text-[var(--muted)]`}>{w.quote}</p>}
          {w.answer && <p className={`mt-3 ${f.serif} text-[18px] leading-relaxed ${w.phase === "writing" ? "caret" : ""}`}>{w.answer}</p>}
          {w.phase !== "done" && (
            <div className="mt-4 rounded-md border border-[var(--line)] p-3" style={{ background: "var(--bg-2)" }}>
              <div className={`flex items-center gap-1.5 ${f.sc} text-[13px] tracking-[.12em] text-[var(--gold)]`}><History size={14} /> Asked before in this Chat</div>
              {earlier.slice(0, 1).map((x) => (
                <a key={x.id} href={`#${x.id}`} className="mt-1.5 flex min-h-11 items-center gap-2">
                  <Tag e={{ kind: "ruling", verdict: x.verdict } as Exchange} />
                  <span className={`${f.serif} min-w-0 flex-1 truncate italic`}>{x.question}</span>
                  <span className={`${f.sans} shrink-0 text-[13px] text-[var(--gold)]`}>Chapter I</span>
                </a>
              ))}
            </div>
          )}
        </div>
        <div className="space-y-2">
          <div className={`${f.sc} text-[12px] tracking-[.14em] text-[var(--muted)]`}>{w.phase === "search" ? "Searching the margins…" : w.phase === "done" ? "In the margin" : "Rules found · read ahead"}</div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {w.phase === "search"
              ? [0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-sm bg-[var(--bg-2)]" />)
              : found.filter((c) => w.phase !== "done" || cited.has(c.label)).map((c, i) => (
                  <motion.div key={c.label} initial={{ opacity: 0, x: 12 }} animate={{ opacity: w.phase === "writing" && !cited.has(c.label) ? 0.45 : 1, x: 0 }} transition={{ delay: i * 0.07 }}>
                    <MarginNote c={c} primary={i === 0} />
                  </motion.div>
                ))}
          </div>
        </div>
      </div>
    </section>
  );
  const tail = (
    <div className={`flex items-center gap-3 rounded-md border border-dashed border-[var(--line)] p-3 ${f.sans}`}>
      <Avatar name={queued.by} size={24} />
      <div className="min-w-0 flex-1">
        <div className="text-[12px] font-bold uppercase tracking-wider text-[var(--muted)]">Next · queued after Maya&apos;s</div>
        <div className={`${f.serif} truncate text-[16px] italic`}>{queued.question}</div>
      </div>
      <button className="min-h-11 px-2 text-[14px] font-bold text-[var(--gold)]">Cancel</button>
    </div>
  );
  return (
    <ChatShell game={root} title="Tonight's Chat" sub="Root · Riverfolk in play · 6 chapters" dock={<Dock placeholder="Ask now · it queues" />} wide>
      <Book items={rootChat} openLast={0} live={live} tail={tail} />
    </ChatShell>
  );
}

function TypingState() {
  const r = typingRepeat;
  return (
    <ChatShell game={root} title="Tonight's Chat" sub="Root · Riverfolk in play · 5 chapters" wide
      dock={
        <Dock text={r.text} linkTo="chapter V">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-2 overflow-hidden rounded-lg border border-[var(--line)] shadow-[0_-10px_30px_rgba(0,0,0,.35)]" style={{ background: "var(--bg-2)" }}>
            <div className={`border-b border-[var(--line)] px-3 py-2 ${f.sc} text-[13px] tracking-[.14em] text-[var(--gold)]`}>Already in the books</div>
            <div className="px-3 py-2.5">
              <div className="flex items-center gap-2"><Tag e={{ kind: "ruling", verdict: r.exact.verdict } as Exchange} /><span className={`${f.sans} text-[12px] text-[var(--muted)]`}>Same Question · {r.exact.by}, {r.exact.when} · 23 Nov Chat</span></div>
              <p className={`mt-1 ${f.serif} text-[16px] leading-snug`}>{r.exact.answer} <b className={`${f.sc} text-[var(--blood)]`}>§ {r.exact.cite}</b></p>
              <div className="mt-2 flex gap-2">
                <button className={`flex h-10 flex-1 items-center justify-center gap-1 rounded-md bg-[var(--gold)] ${f.sc} text-[14px] font-bold tracking-wide text-[var(--gold-ink)]`}>Copy in as chapter VI</button>
                <button className={`h-10 flex-1 rounded-md border border-[var(--line)] ${f.sc} text-[14px] tracking-wide`}>Ask anyway</button>
              </div>
            </div>
            <a className="flex min-h-11 items-center gap-2 border-t border-[var(--line)] px-3 py-2">
              <Tag e={{ kind: "ruling", verdict: "No one" } as Exchange} />
              <span className={`${f.serif} min-w-0 flex-1 truncate text-[15px] italic`}>{r.similar[0].question}</span>
              <span className={`${f.sans} flex shrink-0 items-center gap-0.5 text-[13px] text-[var(--gold)]`}>Chapter I <ChevronRight size={14} /></span>
            </a>
          </motion.div>
        </Dock>
      }>
      <div className="opacity-50"><Book items={rootChat} openLast={1} /></div>
    </ChatShell>
  );
}

function NudgeState() {
  const r = typingOtherGame;
  return (
    <ChatShell game={root} title="Tonight's Chat" sub="Root · Riverfolk in play · 5 chapters" wide
      dock={
        <Dock text={r.text} linkTo="chapter V"
          hint={
            <div className={`mb-2 flex items-center gap-2 rounded-md border-l-4 border-[var(--gold)] px-3 py-1.5 ${f.sans} text-[14px]`} style={{ background: "var(--bg-2)" }}>
              <span className="min-w-0 flex-1">Sounds like <b>Wingspan</b>, and Root&apos;s Rulebooks can&apos;t answer it. Wingspan already ruled: <b className={`${f.sc} text-[var(--gold)]`}>{r.earlier.verdict}</b>.</span>
              <button className={`flex min-h-11 shrink-0 items-center gap-1 font-bold text-[var(--gold)]`}>Ask there <ArrowRight size={15} /></button>
            </div>
          } />
      }>
      <div className="opacity-50"><Book items={rootChat} openLast={1} /></div>
    </ChatShell>
  );
}

function StartState() {
  const asked = (rootChat.filter((i) => !isDivider(i)) as Exchange[]).filter((e) => e.kind === "ruling" && !e.followsUp).slice(0, 4);
  return (
    <ChatShell game={root} title="A new Chat" sub="Root · from Learning to Play and The Law of Root" dock={<Dock placeholder="Ask about Root…" />}>
      <div className="pt-10 pb-6 text-center">
        <div className={`${f.sc} text-[14px] tracking-[.3em] text-[var(--muted)]`}>Root · Monday 14 December</div>
        <h1 className={`mt-2 ${f.sc} text-[40px] font-bold leading-none tracking-wide text-[var(--gold)]`}>Chapter I</h1>
        <p className={`mx-auto mt-3 max-w-sm ${f.serif} text-[17px] italic text-[var(--muted)]`}>Your first Question names the chapter. Follow-ups continue it; a new topic opens the next one.</p>
        <div className="mx-auto mt-6 flex max-w-sm flex-wrap justify-center gap-2">
          {expansionsInPlay.map((x) => (
            <button key={x.name} aria-pressed={x.on} className={`h-11 rounded-full border px-4 ${f.sans} text-[15px] ${x.on ? "border-[var(--gold)] text-[var(--gold)]" : "border-[var(--line)] text-[var(--muted)]"}`}>{x.on ? "✓ " : "+ "}{x.name.replace("The ", "").replace(" Expansion", "")}</button>
          ))}
        </div>
      </div>
      <div className={`${f.sc} text-[13px] tracking-[.14em] text-[var(--gold)]`}>Already in Root&apos;s books</div>
      <ol className="mt-2 border-t border-[var(--line)]">
        {asked.map((e) => (
          <li key={e.id} className="flex min-h-12 items-center gap-3 border-b border-[var(--line)] py-2">
            <Tag e={e} />
            <span className={`${f.serif} min-w-0 flex-1 truncate text-[16px] italic`}>{e.question}</span>
            <span className={`${f.sans} shrink-0 text-[12px] text-[var(--muted)]`}>{e.by}</span>
          </li>
        ))}
      </ol>
    </ChatShell>
  );
}

/* Every kind of answer as its own entry, with the contents lines (tag + Question) at the top. */
function AnswersState() {
  const all = catalogue.flatMap((g) => g.cases);
  return (
    <ChatShell game={root} title="Every kind of answer" sub="Catalogue · 17 cases · not a real Chat" wide>
      <div className="mx-auto max-w-[900px] pb-10">
        <div className={`mt-5 ${f.sc} text-[14px] tracking-[.14em] text-[var(--gold)]`}>Contents, as in a long Chat</div>
        <ol className="mt-1">
          {all.map((c) => (
            <li key={c.e.id + c.n}>
              <a href={"#" + c.e.id} className="block border-b border-[var(--line)] py-2.5">
                <Tag e={c.e} />
                <div className={`mt-1 ${f.serif} truncate text-[16px] italic`}>{c.e.question}</div>
              </a>
            </li>
          ))}
        </ol>
        {catalogue.map((g) => (
          <section key={g.title} className="mt-10">
            <h2 className={`${f.sc} text-[22px] font-bold tracking-wide text-[var(--gold)]`}>{g.title}</h2>
            <p className={`${f.serif} italic text-[var(--muted)]`}>{g.blurb}</p>
            {g.cases.map((c) => (
              <div key={c.e.id + c.n} className="mt-6 scroll-mt-20 border-t border-[var(--line)] pt-4">
                <CaseLabel n={c.n} name={c.name} row={c.e.row} />
                <Entry e={{ ...c.e, followsUp: undefined }} first />
              </div>
            ))}
          </section>
        ))}
        <p className={`mt-8 ${f.serif} italic text-[var(--muted)]`}>Case 16, a Question about another Game, is the “Another Game” screen.</p>
      </div>
    </ChatShell>
  );
}

export function Option3({ state }: { state: string }) {
  if (state === "answers") return <AnswersState />;
  if (state === "start") return <StartState />;
  if (state === "typing") return <TypingState />;
  if (state === "nudge") return <NudgeState />;
  if (state === "wait") return <WaitState />;
  if (state === "saved") return <SavedState />;
  return <ChatState />;
}
