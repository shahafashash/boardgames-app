"use client";
// PROTOTYPE — Chat option 1 · Chronicle (#78). Throwaway.
// One continuous page per Chat. Older exchanges fold into Verdict rows; an index jumps between them.
// Follow-ups link automatically (dismissible chip). Repeats are suggested. The wait shows the Rules found.
// No "new Chat": a Chat simply keeps going.
import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Feather, Send, X, CornerDownRight, ListOrdered, Flag, TriangleAlert, Square, BookmarkCheck, Clock, ArrowUpRight, ChevronDown } from "lucide-react";
import { Seal, TaperRule } from "../visual-direction/VariantA";
import { ChatShell, Avatar, PagePeek, mark, useWait, waitLabel, f, root, wingspan, headline, ShapeIcon, Forms, Placeholder, SketchFor, CaseLabel } from "./parts";
import { catalogue } from "./catalogue";
import { rootChat, wingspanChat, asking, queued, found, typingRepeat, typingOtherGame, expansionsInPlay, isDivider, type Exchange, type Item } from "./content";

export const name1 = "Chronicle";

function MiniSeal({ kind, shape }: { kind: Exchange["kind"]; shape?: Exchange["shape"] }) {
  if (kind === "shown") return <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-[1.5px] border-[var(--page-ink)] text-[var(--page-ink)]" aria-hidden><ShapeIcon shape={shape} size={14} /></span>;
  const bg = kind === "ruling" ? "var(--seal)" : kind === "ask" ? "var(--gold)" : "#6b6155";
  const ch = kind === "ruling" ? "§" : kind === "ask" ? "?" : kind === "failed" ? "!" : "—";
  return <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${f.serif} text-[15px] font-bold`} style={{ background: bg, color: kind === "ask" ? "var(--gold-ink)" : "#fbe5cf" }} aria-hidden>{ch}</span>;
}

export function BrokenSeal({ ch }: { ch: string }) {
  return (
    <div className="relative grid h-[62px] w-[62px] shrink-0 place-items-center rotate-[6deg]" aria-hidden>
      <svg viewBox="0 0 100 100" className="absolute inset-0">
        <path d="M50 4c6 0 8 5 14 6s11-2 15 2 1 10 4 15 8 7 8 13-5 8-6 14 2 11-2 15-10 1-15 4-7 8-13 8-8-5-14-6-11 2-15-2-1-10-4-15-8-7-8-13 5-8 6-14-2-11 2-15 10-1 15-4 7-8 13-8Z" fill={ch === "?" ? "#b5893a" : "#7d7264"} />
        {ch !== "?" && <path d="M38 8l10 30-8 18 12 40" stroke="var(--page)" strokeWidth="4" fill="none" />}
      </svg>
      <span className={`relative ${f.serif} text-[28px] font-bold text-[#fbf0dc]`}>{ch}</span>
    </div>
  );
}

const headerFor = (e: Exchange) => headline(e).text;

/* A Caption's mark: an open ink frame with the kind of picture, never a seal. */
function TitleMark({ e }: { e: Exchange }) {
  return (
    <div className="grid h-[62px] w-[62px] shrink-0 place-items-center rounded-full border-2 border-[var(--page-ink)]/70 text-[var(--page-ink)]" aria-hidden>
      <div className="grid h-[50px] w-[50px] place-items-center rounded-full border border-dashed border-[var(--page-ink)]/50"><ShapeIcon shape={e.shape} size={24} /></div>
    </div>
  );
}

export function Exchange1({ e, items, live }: { e: Exchange; items: Item[]; live?: React.ReactNode }) {
  const parent = e.followsUp ? (items.find((i) => !isDivider(i) && i.id === e.followsUp) as Exchange | undefined) : undefined;
  return (
    <article id={e.id} className="scroll-mt-24">
      <div className="flex items-center gap-2">
        <Avatar name={e.by} size={22} />
        <span className={`${f.sc} text-[14px] tracking-wider text-[var(--page-muted)]`}>{e.by} asks · {e.at}</span>
      </div>
      {parent && (
        <div className={`mt-1 flex items-center gap-1.5 ${f.sans} text-[13px] text-[var(--page-muted)]`}>
          <CornerDownRight size={14} /> following up on <i className={f.serif}>{parent.verdict}</i>
        </div>
      )}
      <p className={`mt-1.5 ${f.serif} text-[21px] italic leading-snug`}>&ldquo;{e.question}&rdquo;</p>

      {live ?? (
        <>
          <div className="mt-4 flex items-center gap-3.5">
            {e.kind === "ruling" ? <Seal text="§" /> : e.kind === "shown" ? <TitleMark e={e} /> : <BrokenSeal ch={e.kind === "ask" ? "?" : e.kind === "failed" ? "!" : "—"} />}
            <div>
              <div className={`${f.sc} ${e.kind === "shown" ? "text-[25px] font-bold" : "text-[30px] font-extrabold"} leading-[0.95] ${e.kind === "ruling" ? "text-[var(--blood)]" : e.kind === "ask" ? "text-[#8a5d0f]" : e.kind === "shown" ? "text-[var(--page-ink)]" : "text-[var(--page-muted)]"}`}>{headerFor(e)}{e.kind === "ruling" ? "." : ""}</div>
              {headline(e).note && <div className={`${f.serif} mt-1 text-[16px] italic text-[var(--page-muted)]`}>{e.kind === "shown" && <span className={`${f.sans} not-italic mr-1.5 rounded-sm border border-[var(--page-muted)]/50 px-1.5 py-px text-[11px] font-semibold uppercase tracking-wider`}>No ruling</span>}{headline(e).note}</div>}
            </div>
          </div>
          <TaperRule />
          <Body e={e} />
        </>
      )}
    </article>
  );
}

function Body({ e }: { e: Exchange }) {
  return (
    <>
      {e.stale && (
        <div className={`mb-3 flex gap-2 rounded-sm border-l-4 border-[#b5893a] bg-[#b5893a]/12 px-3 py-2 ${f.sans} text-[14px] leading-snug`}>
          <TriangleAlert size={17} className="mt-0.5 shrink-0 text-[#8a5d0f]" />
          <div><b>May be out of date.</b> {e.stale} <button className="ml-1 font-bold text-[var(--blood)] underline underline-offset-2">Ask again</button></div>
        </div>
      )}
      {e.quote && (
        <blockquote className="mb-3 flex gap-3 border-l-2 border-[var(--blood)]/60 pl-3">
          <div className="min-w-0 flex-1">
            <p className={`${f.serif} text-[17px] italic leading-snug text-[var(--page-ink)]`}>{e.quote.text}</p>
            <div className={`mt-1 ${f.sc} text-[13px] font-bold tracking-wide text-[var(--blood)]`}>{mark(e.cites.find((c) => c.label === e.quote!.cite) ?? { label: e.quote.cite })}</div>
          </div>
          <PagePeek c={e.cites.find((c) => c.label === e.quote!.cite) ?? e.cites[0]} w={44} />
        </blockquote>
      )}
      <Placeholder e={e} />
      {e.kind === "shown" && e.sketch && <div className="mb-3 rounded-sm border border-[var(--page-muted)]/30 bg-black/[.03] p-2"><SketchFor e={e} /></div>}
      <p className={`${f.serif} text-[18px] leading-relaxed ${e.kind === "failed" ? "opacity-60" : ""}`}>{e.answer}</p>
      {e.kind === "failed" && <button className={`mt-2 h-11 rounded-full bg-[var(--blood)] px-5 ${f.sc} text-[16px] font-bold text-[#fbe5cf]`}>Ask again</button>}
      <Forms e={e} />
      {e.kind !== "shown" && e.sketch && <div className="my-3 rounded-sm border border-[var(--page-muted)]/30 bg-black/[.03] p-2"><SketchFor e={e} /></div>}
      {e.offBook && (
        <div className="mt-3 rounded-sm border border-dashed border-[var(--page-muted)]/70 px-3.5 py-3" style={{ background: "color-mix(in srgb, var(--page) 80%, #8a7a60)" }}>
          <div className={`flex items-center gap-1.5 ${f.sc} text-[14px] font-bold tracking-wider text-[var(--page-muted)]`}><Feather size={14} /> Not from the Rulebook</div>
          <p className={`mt-1 ${f.serif} text-[17px] leading-snug`}>{e.offBook}</p>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {e.cites.map((c) => (
          <button key={c.label} className="flex min-h-11 items-center gap-2 rounded-sm border border-[var(--page-muted)]/40 bg-black/[.03] px-2.5 py-1 text-left">
            <span className={`${f.sc} text-[15px] font-bold text-[var(--blood)]`}>{mark(c)}</span>
            <span className={`${f.sans} max-w-[230px] text-[13px] leading-tight text-[var(--page-muted)]`}>{c.gist}</span>
          </button>
        ))}
      </div>
      <div className={`mt-2 flex items-center justify-end ${f.sans} text-[13px] text-[var(--page-muted)]`}>
        {e.flagged ? (
          <span className="flex items-center gap-1.5 rounded-sm bg-[var(--seal)] px-2 py-1 font-bold text-[#fbe5cf]"><Flag size={13} /> Flagged by {e.flagged.by} · {e.flagged.note}</span>
        ) : (
          <button className="flex min-h-11 items-center gap-1.5 px-1"><Flag size={14} /> Flag as wrong</button>
        )}
      </div>
    </>
  );
}

export function FoldedRow({ e, onOpen }: { e: Exchange; onOpen: () => void }) {
  return (
    <button onClick={onOpen} className="flex w-full items-center gap-3 border-b border-[var(--page-muted)]/25 py-2.5 text-left">
      <MiniSeal kind={e.kind} shape={e.shape} />
      <div className="min-w-0 flex-1">
        <div className={`${f.sc} text-[16px] font-bold leading-tight ${e.kind === "ruling" ? "text-[var(--blood)]" : e.kind === "shown" ? "text-[var(--page-ink)]" : "text-[var(--page-muted)]"}`}>{headerFor(e)}</div>
        <div className={`${f.serif} truncate text-[15px] italic`}>{e.question}</div>
      </div>
      <span className={`${f.sans} shrink-0 text-[12px] text-[var(--page-muted)]`}>{e.by}<br />{e.at}</span>
      <ChevronDown size={16} className="shrink-0 text-[var(--page-muted)]" />
    </button>
  );
}

function DividerRow({ text, at }: { text: string; at: string }) {
  return (
    <div className="my-2 flex items-center gap-3" role="separator">
      <div className="h-px flex-1 bg-[var(--blood)]/40" />
      <span className={`${f.sc} text-center text-[13px] tracking-wider text-[var(--blood)]`}>✦ {text} · {at} ✦</span>
      <div className="h-px flex-1 bg-[var(--blood)]/40" />
    </div>
  );
}

/* The whole Chat as one page: older exchanges folded to Verdict rows, the last two open. */
export function Page({ items, openLast = 2, live }: { items: Item[]; openLast?: number; live?: React.ReactNode }) {
  const ex = items.filter((i) => !isDivider(i)) as Exchange[];
  const firstOpen = items.indexOf(ex[Math.max(0, ex.length - openLast)]);
  const before = items.slice(0, firstOpen);
  const after = items.slice(firstOpen);
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const foldedCount = before.filter((i) => !isDivider(i)).length;
  return (
    <div className="relative mt-5 rounded-sm px-4 pt-5 pb-6 sm:px-7 shadow-[0_18px_50px_rgba(0,0,0,.45)] grain" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
      {foldedCount > 0 && (
        <section aria-label="Earlier rulings">
          <div className={`mb-1 ${f.sc} text-[13px] tracking-[.14em] text-[var(--page-muted)]`}>Earlier tonight · {foldedCount} rulings</div>
          {before.map((i, k) => {
            if (isDivider(i)) return <DividerRow key={k} text={i.divider} at={i.at} />;
            return opened.has(i.id) ? (
              <div key={i.id} className="py-4 border-b border-[var(--page-muted)]/25"><Exchange1 e={i} items={items} /></div>
            ) : (
              <FoldedRow key={i.id} e={i} onOpen={() => setOpened(new Set(opened).add(i.id))} />
            );
          })}
        </section>
      )}
      <div className="mt-6 space-y-9">
        {after.map((i, k) => (isDivider(i) ? <DividerRow key={k} text={i.divider} at={i.at} /> : <Exchange1 key={i.id} e={i} items={items} />))}
        {live}
      </div>
    </div>
  );
}

export function Index({ items }: { items: Item[] }) {
  return (
    <nav aria-label="Index of rulings" className="hidden xl:block sticky top-24 mt-5 w-[220px] shrink-0 self-start max-h-[calc(100dvh-8rem)] overflow-y-auto">
      <div className={`${f.sc} text-[14px] tracking-[.14em] text-[var(--gold)]`}>Index</div>
      <ol className="mt-2 space-y-1.5">
        {items.filter((i) => !isDivider(i)).map((e, n) => {
          const x = e as Exchange;
          return (
            <li key={x.id}>
              <a href={`#${x.id}`} className="flex gap-2 rounded px-1.5 py-1 hover:bg-[var(--bg-2)]">
                <span className={`${f.sc} w-5 text-[13px] text-[var(--muted)]`}>{n + 1}</span>
                <span className="min-w-0">
                  <span className={`${f.sc} block text-[14px] font-bold ${x.kind === "ruling" ? "text-[var(--gold)]" : "text-[var(--muted)]"}`}>{headerFor(x)}</span>
                  <span className={`${f.serif} block truncate text-[13px] italic text-[var(--muted)]`}>{x.question}</span>
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function AskBar({ text, chip, placeholder = "Ask about Root…", children }: { text?: string; chip?: React.ReactNode; placeholder?: string; children?: React.ReactNode }) {
  return (
    <div>
      {children}
      {chip}
      <div className="flex items-center gap-2 rounded-full border border-[var(--gold)]/60 pl-5 pr-1.5 h-14" style={{ background: "var(--bg-2)", boxShadow: "0 0 0 4px var(--glow)" }}>
        <Feather size={18} className="text-[var(--gold)] shrink-0" />
        <input aria-label="Ask a Question" defaultValue={text} placeholder={placeholder} className={`min-w-0 flex-1 bg-transparent ${f.serif} text-[17px] italic outline-none placeholder:text-[var(--muted)]`} />
        <button aria-label="Ask" className="grid h-11 w-11 place-items-center rounded-full bg-[var(--gold)] text-[var(--gold-ink)]"><Send size={18} /></button>
      </div>
    </div>
  );
}

export function FollowChip({ e }: { e: Exchange }) {
  const [on, setOn] = useState(true);
  if (!on) return null;
  return (
    <div className={`mb-2 flex items-center gap-2 rounded-full border border-[var(--line)] pl-3 pr-1 ${f.sans} text-[14px]`} style={{ background: "var(--bg-2)" }}>
      <CornerDownRight size={15} className="shrink-0 text-[var(--gold)]" />
      <span className="min-w-0 flex-1 truncate">Following up on <b className={`${f.sc} text-[var(--gold)]`}>{e.verdict}</b> · <i className={f.serif}>{e.question}</i></span>
      <button onClick={() => setOn(false)} aria-label="Ask as a new topic instead" className="grid h-10 w-10 place-items-center rounded-full text-[var(--muted)]"><X size={16} /></button>
    </div>
  );
}

/* ── Wait: the Rules found at ~7 s fill the page, then the answer writes itself over them. ── */
function Live() {
  const w = useWait(asking);
  const cited = new Set(asking.cites.map((c) => c.label));
  return (
    <div aria-busy={w.phase !== "done"}>
      <div className="mt-4 flex items-center gap-3.5">
        <AnimatePresence mode="wait">
          {w.verdict ? (
            <motion.div key="v" initial={{ scale: 1.6, opacity: 0, rotate: -20 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 16 }} className="flex items-center gap-3.5">
              <Seal text="§" />
              <div>
                <div className={`${f.sc} text-[30px] font-extrabold leading-[0.95] text-[var(--blood)]`}>{asking.verdict}.</div>
                <div className={`${f.serif} mt-1 text-[16px] italic text-[var(--page-muted)]`}>{asking.verdictNote}</div>
              </div>
            </motion.div>
          ) : (
            <motion.div key="w" exit={{ opacity: 0 }} className="flex items-center gap-3.5">
              <div className="grid h-[62px] w-[62px] place-items-center rounded-full border-2 border-dashed border-[var(--page-muted)]/50"><Clock size={22} className="text-[var(--page-muted)] animate-pulse" /></div>
              <div className={`${f.sc} text-[17px] tracking-wide text-[var(--page-muted)]`}>{w.late && w.phase === "writing" ? "The ruling comes last…" : "The ruling will be sealed here"}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <TaperRule />
      <div className={`flex items-center justify-between gap-2 ${f.sans} text-[13px] text-[var(--page-muted)]`}>
        <span role="status">{waitLabel(w)}</span>
        {w.phase !== "done" ? <button className="flex min-h-11 items-center gap-1.5 rounded-sm border border-[var(--page-muted)]/40 px-3 font-bold"><Square size={12} fill="currentColor" /> Stop</button> : <button onClick={w.replay} className="min-h-11 px-2 underline">Replay the wait</button>}
      </div>
      <div className="mt-1 h-[3px] w-full overflow-hidden rounded-full bg-[var(--page-muted)]/20"><div className="h-full bg-[var(--blood)] transition-[width] duration-300" style={{ width: `${Math.min(100, (w.t / 31) * 100)}%` }} /></div>

      {w.quote && (
        <blockquote className="mt-3 border-l-2 border-[var(--blood)]/60 pl-3">
          <p className={`${f.serif} text-[17px] italic leading-snug`}>{w.quote}</p>
          {w.quote.length === asking.quote!.text.length && <div className={`mt-1 ${f.sc} text-[13px] font-bold text-[var(--blood)]`}>§ {asking.quote!.cite}</div>}
        </blockquote>
      )}
      {w.answer && <p className={`mt-3 ${f.serif} text-[18px] leading-relaxed ${w.phase === "writing" ? "caret" : ""}`}>{w.answer}</p>}

      {w.phase === "search" ? (
        <div className="mt-4 space-y-2" aria-hidden>
          {[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-sm bg-[var(--page-muted)]/15" />)}
        </div>
      ) : (
        <div className="mt-4">
          <div className={`${f.sc} flex items-center gap-1.5 text-[13px] tracking-[.12em] text-[var(--page-muted)]`}><BookmarkCheck size={14} /> {w.phase === "done" ? "Cited" : "Rules found · read ahead while it writes"}</div>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {found.filter((c) => w.phase !== "done" || cited.has(c.label)).map((c, i) => {
              const dim = w.phase !== "found" && !cited.has(c.label);
              return (
                <motion.li key={c.label} initial={{ opacity: 0, x: -10 }} animate={{ opacity: dim ? 0.4 : 1, x: 0 }} transition={{ delay: i * 0.08 }}
                  className="flex items-center gap-3 rounded-sm border border-[var(--page-muted)]/30 bg-black/[.03] p-2">
                  <PagePeek c={c} w={34} />
                  <div className="min-w-0">
                    <div className={`${f.sc} text-[15px] font-bold text-[var(--blood)]`}>{mark(c)} <span className={`${f.sans} text-[12px] font-normal text-[var(--page-muted)]`}>{c.book}</span></div>
                    <div className={`${f.sans} text-[13px] leading-tight`}>{c.gist}</div>
                  </div>
                </motion.li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

export function Queued() {
  return (
    <div className={`mt-6 flex items-center gap-3 rounded-sm border border-dashed border-[var(--page-muted)]/50 p-3 ${f.sans}`}>
      <Avatar name={queued.by} size={24} />
      <div className="min-w-0 flex-1">
        <div className="text-[12px] font-bold uppercase tracking-wider text-[var(--page-muted)]">Queued · asks after Maya&apos;s answer</div>
        <div className={`${f.serif} truncate text-[16px] italic`}>&ldquo;{queued.question}&rdquo;</div>
      </div>
      <button className="min-h-11 px-2 text-[14px] font-bold text-[var(--blood)]">Cancel</button>
    </div>
  );
}

/* ── States ─────────────────────────────────────────────────────── */
function ChatState({ wait }: { wait?: boolean }) {
  const last = rootChat[rootChat.length - 1] as Exchange;
  return (
    <ChatShell game={root} title="Tonight's Chat" sub="Root · Riverfolk in play · 7 Questions"
      right={<button className="grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] xl:hidden" aria-label="Index of rulings"><ListOrdered size={20} /></button>}
      dock={<div className="mx-auto max-w-[1000px] xl:pr-[252px]"><AskBar chip={!wait ? <FollowChip e={last} /> : undefined} placeholder={wait ? "Ask now · it queues" : "Ask a follow-up…"} /></div>} wide>
      <div className="mx-auto flex max-w-[1000px] gap-8">
        <div className="min-w-0 flex-1 pb-6">
          <Page items={rootChat} openLast={wait ? 1 : 2}
            live={wait ? (
              <>
                <article>
                  <div className="flex items-center gap-2"><Avatar name={asking.by} size={22} /><span className={`${f.sc} text-[14px] tracking-wider text-[var(--page-muted)]`}>{asking.by} asks · {asking.at}</span></div>
                  <p className={`mt-1.5 ${f.serif} text-[21px] italic leading-snug`}>&ldquo;{asking.question}&rdquo;</p>
                  <Live />
                </article>
                <Queued />
              </>
            ) : undefined} />
        </div>
        <Index items={rootChat} />
      </div>
    </ChatShell>
  );
}

function SuggestPanel({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-2 rounded-md border border-[var(--line)] p-3 shadow-[0_-10px_30px_rgba(0,0,0,.35)]" style={{ background: "var(--bg-2)" }}>
      <div className={`${f.sc} text-[13px] tracking-[.14em] text-[var(--gold)]`}>{title}</div>
      {children}
    </motion.div>
  );
}

function TypingState() {
  const r = typingRepeat;
  return (
    <ChatShell game={root} title="Tonight's Chat" sub="Root · Riverfolk in play · 7 Questions"
      dock={
        <AskBar text={r.text}>
          <SuggestPanel title="Asked before · same Question">
            <div className="mt-2 rounded-sm p-3 grain" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
              <div className="flex items-center gap-2.5">
                <MiniSeal kind="ruling" />
                <span className={`${f.sc} text-[22px] font-extrabold text-[var(--blood)]`}>{r.exact.verdict}.</span>
                <span className={`${f.sans} ml-auto text-[12px] text-[var(--page-muted)]`}>{r.exact.by} · {r.exact.when}</span>
              </div>
              <p className={`mt-1 ${f.serif} text-[16px] leading-snug`}>{r.exact.answer} <b className={`${f.sc} text-[var(--blood)]`}>§ {r.exact.cite}</b></p>
              <div className={`mt-1 ${f.sans} text-[12px] text-[var(--page-muted)]`}>Same Game, same Expansions in play</div>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button className={`h-11 rounded-md bg-[var(--gold)] ${f.sc} text-[15px] font-bold tracking-wide text-[var(--gold-ink)]`}>Open that answer</button>
              <button className={`h-11 rounded-md border border-[var(--line)] ${f.sc} text-[15px] tracking-wide`}>Ask anyway · ~30 s</button>
            </div>
          </SuggestPanel>
        </AskBar>
      }>
      <div className="opacity-50 pointer-events-none"><Page items={rootChat} openLast={1} /></div>
    </ChatShell>
  );
}

function NudgeState() {
  const r = typingOtherGame;
  return (
    <ChatShell game={root} title="Tonight's Chat" sub="Root · Riverfolk in play · 7 Questions"
      dock={
        <AskBar text={r.text}>
          <SuggestPanel title="This names another Game">
            <p className={`mt-1 ${f.serif} text-[17px] leading-snug`}>Root&apos;s Rulebooks can&apos;t answer for <b>Wingspan</b>. Ask in a Wingspan Chat instead?</p>
            <div className="mt-2 flex items-center gap-2.5 rounded-sm border border-[var(--line)] p-2.5">
              <MiniSeal kind="ruling" />
              <div className="min-w-0 flex-1">
                <div className={`${f.sc} text-[16px] font-bold text-[var(--gold)]`}>{r.earlier.verdict}</div>
                <div className={`${f.serif} truncate text-[14px] italic text-[var(--muted)]`}>Wingspan · {r.earlier.by} · {r.earlier.when}</div>
              </div>
              <button className={`min-h-11 px-2 ${f.sans} text-[14px] font-bold text-[var(--gold)]`}>Open</button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button className={`flex h-11 items-center justify-center gap-1.5 rounded-md bg-[var(--gold)] ${f.sc} text-[15px] font-bold tracking-wide text-[var(--gold-ink)]`}>Ask in Wingspan <ArrowUpRight size={16} /></button>
              <button className={`h-11 rounded-md border border-[var(--line)] ${f.sc} text-[15px] tracking-wide`}>Ask here anyway</button>
            </div>
          </SuggestPanel>
        </AskBar>
      }>
      <div className="opacity-50 pointer-events-none"><Page items={rootChat} openLast={1} /></div>
    </ChatShell>
  );
}

function StartState() {
  return (
    <ChatShell game={root} title="A new Chat" sub="Root · from Learning to Play and The Law of Root" dock={<AskBar placeholder="Ask about Root…" />}>
      <div className="relative mt-5 rounded-sm px-5 pt-6 pb-8 sm:px-8 shadow-[0_18px_50px_rgba(0,0,0,.45)] grain" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
        <div className={`${f.sc} text-[28px] font-bold leading-none text-[var(--blood)]`}>A fresh page</div>
        <p className={`mt-2 ${f.serif} text-[17px] italic text-[var(--page-muted)]`}>Everyone at the table sees this Chat. Ask in your own words; answers cite the Rulebook.</p>
        <TaperRule />
        <div className={`${f.sc} text-[13px] tracking-[.14em] text-[var(--page-muted)]`}>Expansions in play</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {expansionsInPlay.map((x) => (
            <button key={x.name} aria-pressed={x.on} className={`h-11 rounded-full border px-4 ${f.sans} text-[15px] ${x.on ? "border-[var(--blood)] bg-[var(--blood)] text-[#fbe5cf]" : "border-[var(--page-muted)]/50"}`}>{x.on ? "✓ " : ""}{x.name.replace("The ", "").replace(" Expansion", "")}</button>
          ))}
        </div>
        <div className={`mt-6 ${f.sc} text-[13px] tracking-[.14em] text-[var(--page-muted)]`}>Asked before about Root</div>
        {(rootChat.filter((i) => !isDivider(i)) as Exchange[]).filter((e) => e.kind === "ruling" && !e.followsUp).slice(0, 3).map((e) => (
          <FoldedRow key={e.id} e={{ ...e, at: "Last week" }} onOpen={() => {}} />
        ))}
      </div>
    </ChatShell>
  );
}

function SavedState() {
  return (
    <ChatShell game={wingspan} title="Thursday's Chat" sub="Wingspan · 10 Dec · 6 Questions · reopened"
      dock={<div className="mx-auto max-w-[1000px] xl:pr-[252px]"><AskBar placeholder="Ask about Wingspan…" /></div>} wide>
      <div className="mx-auto flex max-w-[1000px] gap-8">
        <div className="min-w-0 flex-1 pb-6">
          <div className={`mt-4 ${f.serif} italic text-[var(--muted)]`}>Saved on 10 Dec. Ask a new Question and it continues here.</div>
          <Page items={wingspanChat} openLast={4} />
        </div>
        <Index items={wingspanChat} />
      </div>
    </ChatShell>
  );
}

/* Every kind of answer, one after another, plus how they all look folded. */
function AnswersState() {
  const all = catalogue.flatMap((g) => g.cases);
  return (
    <ChatShell game={root} title="Every kind of answer" sub="Catalogue · 17 cases · not a real Chat">
      <div className="pb-10">
        <div className="relative mt-5 rounded-sm px-4 pt-5 pb-4 sm:px-7 shadow-[0_18px_50px_rgba(0,0,0,.45)] grain" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
          <div className={`mb-1 ${f.sc} text-[13px] tracking-[.14em] text-[var(--page-muted)]`}>Folded, as in a long Chat</div>
          {all.map((c) => <FoldedRow key={c.e.id + c.n} e={c.e} onOpen={() => document.getElementById("case-" + c.e.id)?.scrollIntoView({ behavior: "smooth" })} />)}
        </div>
        {catalogue.map((g) => (
          <section key={g.title} className="mt-10">
            <h2 className={`${f.sc} text-[22px] font-bold tracking-wide text-[var(--gold)]`}>{g.title}</h2>
            <p className={`${f.serif} italic text-[var(--muted)]`}>{g.blurb}</p>
            {g.cases.map((c) => (
              <div key={c.e.id + c.n} id={"case-" + c.e.id} className="mt-4 scroll-mt-20 rounded-sm px-4 pt-4 pb-5 sm:px-7 shadow-[0_18px_50px_rgba(0,0,0,.45)] grain" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
                <CaseLabel n={c.n} name={c.name} row={c.e.row} tone="page" />
                <Exchange1 e={{ ...c.e, followsUp: undefined }} items={[]} />
              </div>
            ))}
          </section>
        ))}
        <p className={`mt-8 ${f.serif} italic text-[var(--muted)]`}>Case 16, a Question about another Game, is the “Another Game” screen.</p>
      </div>
    </ChatShell>
  );
}

export function Option1({ state }: { state: string }) {
  if (state === "answers") return <AnswersState />;
  if (state === "start") return <StartState />;
  if (state === "typing") return <TypingState />;
  if (state === "nudge") return <NudgeState />;
  if (state === "wait") return <ChatState wait />;
  if (state === "saved") return <SavedState />;
  return <ChatState />;
}
