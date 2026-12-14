"use client";
// PROTOTYPE — Chat option 2 · Deck of Rulings (#78). Throwaway.
// Each exchange is one ruling card; the deck strip is the jump list. Follow-ups are explicit
// ("Follow up" on a card). An exact repeat deals the earlier card straight away. The wait shows
// earlier rulings first; the new card flips face-up when the model writes. "New Chat" is offered.
import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Feather, Send, CornerDownRight, Flag, TriangleAlert, Square, Plus, ChevronLeft, ChevronRight, Hourglass, ArrowUpRight, History, X } from "lucide-react";
import { Seal } from "../visual-direction/VariantA";
import { ChatShell, Avatar, PagePeek, mark, useWait, waitLabel, f, root, wingspan, headline, ShapeIcon, Forms, Placeholder, SketchFor, CaseLabel } from "./parts";
import { catalogue } from "./catalogue";
import { Crest } from "../visual-direction/VariantA";
import { rootChat, wingspanChat, asking, queued, found, earlier, typingRepeat, typingOtherGame, expansionsInPlay, isDivider, type Exchange, type Item } from "./content";

export const name2 = "Deck of Rulings";

/* Ribbon colours by headline kind: oxblood ruling, ink-blue Caption (no ruling), gold question back, grey not covered / stopped. */
const ribbon = (e: Exchange) => {
  const h = headline(e);
  const c = e.kind === "ruling" ? { bg: "var(--seal)", fg: "#fbe5cf" }
    : e.kind === "shown" ? { bg: "#24384a", fg: "#e6eef2" }
    : e.kind === "ask" ? { bg: "#b5893a", fg: "#1a1208" }
    : e.kind === "failed" ? { bg: "#3b342c", fg: "#f1e6cc" }
    : { bg: "#5f574c", fg: "#f1e6cc" };
  return { text: h.text, sub: h.note, ...c };
};

const exOf = (items: Item[]) => items.filter((i) => !isDivider(i)) as Exchange[];

/* ── Deck strip: one tab per card; doubles as the jump list. ── */
function Strip({ items, current, extra }: { items: Item[]; current: string; extra?: React.ReactNode }) {
  const ex = exOf(items);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const cur = el.querySelector('[aria-current="true"]') ?? el.querySelector("ol > li:last-child");
    if (cur && el.scrollWidth > el.clientWidth) el.scrollLeft = (cur as HTMLElement).offsetLeft - el.clientWidth / 2 + 46;
  }, []);
  return (
    <nav ref={ref} aria-label="Cards in this Chat" className="-mx-4 lg:mx-0 overflow-x-auto lg:overflow-visible px-4 lg:px-0">
      <ol className="flex gap-2 py-3 lg:flex-col lg:gap-1.5">
        {ex.map((e, n) => {
          const r = ribbon(e);
          const on = e.id === current;
          const div = items.find((i, k) => isDivider(i) && items[k + 1] === e);
          return (
            <li key={e.id} className="flex shrink-0 items-center gap-2 lg:block">
              {div && isDivider(div) && <span className={`hidden lg:block ${f.sc} mb-1 mt-2 text-[12px] tracking-wider text-[var(--gold)]`}>✦ Riverfolk joined</span>}
              {div && <span className="h-10 w-px bg-[var(--gold)] lg:hidden" aria-label="Riverfolk joined" />}
              <a href={`#${e.id}`} aria-current={on} className={`relative flex h-[58px] w-[92px] lg:w-full flex-col justify-between overflow-hidden rounded-md border px-2 py-1.5 lg:h-auto lg:flex-row lg:items-center lg:gap-2 ${on ? "border-[var(--gold)] ring-2 ring-[var(--gold)]/40" : "border-[var(--line)]"}`} style={{ background: on ? "var(--page)" : "var(--bg-2)", color: on ? "var(--page-ink)" : "var(--ink)" }}>
                <span className="absolute inset-x-0 top-0 h-1.5 lg:inset-y-0 lg:right-auto lg:h-auto lg:w-1.5" style={{ background: r.bg }} />
                <span className={`${f.sans} text-[11px] opacity-70 lg:order-2 lg:ml-auto`}>{n + 1} · {e.by}</span>
                <span className={`${f.sc} truncate text-[14px] font-bold leading-tight lg:pl-2 ${e.kind !== "ruling" ? "opacity-75" : ""}`}>
                  {e.flagged && <Flag size={11} className="mr-1 inline text-[var(--blood)]" />}
                  {e.stale && <TriangleAlert size={11} className="mr-1 inline text-[#b5893a]" />}
                  {e.kind === "shown" && <span className="mr-1 inline-block align-[-2px]"><ShapeIcon shape={e.shape} size={12} /></span>}
                  {e.kind === "ruling" || e.kind === "shown" ? headline(e).text : e.kind === "ask" ? "Question back" : e.kind === "failed" ? "Stopped" : "Not in Rulebook"}
                </span>
              </a>
            </li>
          );
        })}
        {extra}
      </ol>
    </nav>
  );
}

/* ── One ruling card. ── */
function Card({ e, items, footer = true }: { e: Exchange; items: Item[]; footer?: boolean }) {
  const r = ribbon(e);
  const parent = e.followsUp ? exOf(items).find((x) => x.id === e.followsUp) : undefined;
  const parentN = parent ? exOf(items).indexOf(parent) + 1 : 0;
  return (
    <motion.article id={e.id} initial={{ opacity: 0, y: 24, rotate: 1.5 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: "spring", stiffness: 160, damping: 20 }}
      className="relative rounded-lg shadow-[0_22px_60px_rgba(0,0,0,.5)] grain" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
      <div className="relative rounded-t-lg px-5 pt-4 pb-3.5 pr-20" style={{ background: r.bg, color: r.fg }}>
        <div className={`${f.sc} ${e.kind === "shown" ? "flex items-center gap-2 text-[25px] font-bold" : "text-[30px] font-extrabold"} leading-none tracking-wide`}>{e.kind === "shown" && <ShapeIcon shape={e.shape} size={22} />}{r.text}</div>
        {r.sub && <div className={`${f.serif} mt-1 text-[16px] italic opacity-85`}>{e.kind === "shown" && <span className={`${f.sans} not-italic mr-1.5 rounded-sm border border-current/50 px-1.5 py-px text-[11px] font-semibold uppercase tracking-wider`}>No ruling</span>}{r.sub}</div>}
        <div className="absolute -bottom-6 right-3 z-10">{e.kind === "ruling" ? <Seal text="§" /> : null}</div>
      </div>
      <div className="px-5 pt-4 pb-4">
        {parent && (
          <a href={`#${parent.id}`} className={`mb-2 inline-flex items-center gap-1.5 rounded-full border border-[var(--page-muted)]/40 px-2.5 py-1 ${f.sans} text-[13px] text-[var(--page-muted)]`}>
            <CornerDownRight size={13} /> Follows card {parentN} · <b className={f.sc}>{parent.verdict}</b>
          </a>
        )}
        <div className="flex items-center gap-2">
          <Avatar name={e.by} size={22} />
          <span className={`${f.sans} text-[13px] text-[var(--page-muted)]`}>{e.by} asked at {e.at}</span>
        </div>
        <p className={`mt-1 ${f.serif} text-[20px] italic leading-snug`}>&ldquo;{e.question}&rdquo;</p>

        {e.stale && (
          <div className={`mt-3 flex gap-2 rounded-md bg-[#b5893a]/15 px-3 py-2 ${f.sans} text-[14px] leading-snug`}>
            <TriangleAlert size={17} className="mt-0.5 shrink-0 text-[#8a5d0f]" />
            <div><b>May be out of date.</b> {e.stale}</div>
          </div>
        )}
        {e.flagged && (
          <div className={`mt-3 flex items-center gap-2 rounded-md bg-[var(--seal)]/12 px-3 py-2 ${f.sans} text-[14px]`}>
            <Flag size={15} className="shrink-0 text-[var(--blood)]" /><span><b>Flagged by {e.flagged.by}.</b> {e.flagged.note}</span>
          </div>
        )}

        <div className="my-3 h-px bg-[var(--page-muted)]/30" />
        {e.quote && (
          <div className="mb-3 flex gap-3">
            <PagePeek c={e.cites.find((c) => c.label === e.quote!.cite) ?? e.cites[0]} w={58} />
            <div className="min-w-0">
              <div className={`${f.sc} text-[13px] font-bold tracking-wide text-[var(--blood)]`}>{mark(e.cites.find((c) => c.label === e.quote!.cite) ?? { label: e.quote.cite })} · the deciding Rule</div>
              <p className={`${f.serif} text-[17px] italic leading-snug`}>{e.quote.text}</p>
            </div>
          </div>
        )}
        <Placeholder e={e} />
        {e.kind === "shown" && e.sketch && <div className="mb-3 rounded-md border border-[var(--page-muted)]/30 bg-black/[.03] p-2"><SketchFor e={e} /></div>}
        <p className={`${f.serif} text-[18px] leading-relaxed ${e.kind === "failed" ? "opacity-60" : ""}`}>{e.answer}</p>
        {e.kind === "failed" && <button className={`mt-2 h-11 rounded-md bg-[var(--blood)] px-5 ${f.sc} text-[16px] font-bold text-[#fbe5cf]`}>Ask again</button>}
        <Forms e={e} />
        {e.kind !== "shown" && e.sketch && <div className="my-3 rounded-md border border-[var(--page-muted)]/30 bg-black/[.03] p-2"><SketchFor e={e} /></div>}
        {e.offBook && (
          <div className="relative mt-4 -mx-5 px-5 pt-5 pb-3" style={{ background: "color-mix(in srgb, var(--page) 78%, #7a6a50)" }}>
            <svg className="absolute inset-x-0 -top-2 h-3 w-full" preserveAspectRatio="none" viewBox="0 0 100 4" aria-hidden><path d="M0 4 L3 1 L6 3 L9 0 L12 3 L15 1 L18 3 L21 0 L24 2 L27 1 L30 3 L33 0 L36 2 L39 1 L42 3 L45 0 L48 2 L51 1 L54 3 L57 0 L60 2 L63 1 L66 3 L69 0 L72 2 L75 1 L78 3 L81 0 L84 2 L87 1 L90 3 L93 0 L96 2 L100 1 L100 4Z" fill="color-mix(in srgb, var(--page) 78%, #7a6a50)" /></svg>
            <div className={`flex items-center gap-1.5 ${f.sc} text-[14px] font-bold tracking-wider text-[var(--page-muted)]`}><Feather size={14} /> Not from the Rulebook</div>
            <p className={`mt-1 ${f.serif} text-[17px] leading-snug`}>{e.offBook}</p>
          </div>
        )}
        <ol className={`mt-3 space-y-1 ${f.sans} text-[14px]`}>
          {e.cites.map((c) => (
            <li key={c.label} className="flex gap-2"><b className={`${f.sc} shrink-0 text-[var(--blood)]`}>{mark(c)}</b><span className="text-[var(--page-muted)]">{c.book}{c.heading ? ` › ${c.heading}` : ""} — {c.gist}</span></li>
          ))}
        </ol>
      </div>
      {footer && (
        <div className="flex items-center gap-2 border-t border-[var(--page-muted)]/25 px-3 py-2">
          <button className={`flex h-11 flex-1 items-center justify-center gap-2 rounded-md border border-[var(--blood)]/50 ${f.sc} text-[16px] font-bold tracking-wide text-[var(--blood)]`}><CornerDownRight size={16} /> {e.kind === "ask" ? `Answer ${e.by}` : "Follow up"}</button>
          {!e.flagged && <button aria-label="Flag as wrong" className="grid h-11 w-11 place-items-center rounded-md text-[var(--page-muted)]"><Flag size={17} /></button>}
          <button aria-label="Previous card" className="grid h-11 w-11 place-items-center rounded-md text-[var(--page-muted)]"><ChevronLeft size={20} /></button>
          <button aria-label="Next card" className="grid h-11 w-11 place-items-center rounded-md text-[var(--page-muted)]"><ChevronRight size={20} /></button>
        </div>
      )}
    </motion.article>
  );
}

function Dock({ text, placeholder = "Ask a new Question…", send = "Ask", chip, children }: { text?: string; placeholder?: string; send?: string; chip?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div>
      {children}
      {chip}
      <div className="flex items-center gap-2 rounded-xl border border-[var(--gold)]/60 pl-4 pr-1.5 h-14" style={{ background: "var(--bg-2)" }}>
        <Feather size={18} className="text-[var(--gold)] shrink-0" />
        <input aria-label="Ask a Question" defaultValue={text} placeholder={placeholder} className={`min-w-0 flex-1 bg-transparent ${f.serif} text-[17px] italic outline-none placeholder:text-[var(--muted)]`} />
        <button className={`flex h-11 items-center gap-1.5 rounded-lg bg-[var(--gold)] px-3.5 ${f.sc} text-[15px] font-bold tracking-wide text-[var(--gold-ink)]`}>{send} <Send size={15} /></button>
      </div>
    </div>
  );
}

const NewChat = () => (
  <button className={`flex h-11 items-center gap-1.5 rounded-full border border-[var(--line)] px-3 ${f.sc} text-[15px] tracking-wide text-[var(--gold)]`}><Plus size={16} /><span>New Chat</span></button>
);

function Layout({ items, current, children, extra, dock, title = "Tonight's Chat", sub = "Root · Riverfolk in play · 7 cards", game = root }: { items: Item[]; current: string; children: React.ReactNode; extra?: React.ReactNode; dock: React.ReactNode; title?: string; sub?: string; game?: typeof root }) {
  return (
    <ChatShell game={game} title={title} sub={sub} right={<NewChat />} dock={dock} wide>
      <div className="lg:grid lg:grid-cols-[230px_1fr] lg:gap-8 lg:pt-4">
        <div className="lg:sticky lg:top-20 lg:self-start"><Strip items={items} current={current} extra={extra} /></div>
        <div className="pb-6 pt-1 lg:max-w-[640px]">{children}</div>
      </div>
    </ChatShell>
  );
}

/* ── States ─────────────────────────────────────────────────────── */
function ChatState() {
  const e = rootChat.find((i) => !isDivider(i) && i.id === "e7") as Exchange;
  return (
    <Layout items={rootChat} current="e7" dock={<Dock />}>
      <Card e={e} items={rootChat} />
    </Layout>
  );
}

function SavedState() {
  const e = wingspanChat.find((i) => !isDivider(i) && i.id === "w5") as Exchange;
  return (
    <Layout items={wingspanChat} current="w5" game={wingspan} title="Thursday's Chat" sub="Wingspan · 10 Dec · 6 cards · reopened" dock={<Dock placeholder="Ask about Wingspan…" />}>
      <div className={`mb-3 ${f.serif} italic text-[var(--muted)]`}>Saved on 10 Dec. New Questions join this deck.</div>
      <Card e={e} items={wingspanChat} />
    </Layout>
  );
}

function WaitState() {
  const w = useWait(asking);
  const faceUp = w.t >= 22;
  const tab = (
    <>
      <li className="shrink-0">
        <span className={`relative flex h-[58px] w-[92px] lg:w-full flex-col justify-between overflow-hidden rounded-md border border-dashed border-[var(--gold)] px-2 py-1.5 lg:h-auto lg:flex-row lg:items-center`} style={{ background: "var(--bg-2)" }}>
          <span className={`${f.sans} text-[11px] text-[var(--muted)] lg:order-2 lg:ml-auto`}>8 · Maya</span>
          <span className={`${f.sc} flex items-center gap-1 text-[14px] font-bold text-[var(--gold)]`}><Hourglass size={12} className="animate-pulse" /> {Math.floor(w.t)} s</span>
        </span>
      </li>
      <li className="shrink-0">
        <span className={`flex h-[58px] w-[92px] lg:w-full flex-col justify-between rounded-md border border-dashed border-[var(--line)] px-2 py-1.5 opacity-70 lg:h-auto lg:flex-row lg:items-center`}>
          <span className={`${f.sans} text-[11px] lg:order-2 lg:ml-auto`}>9 · Dan</span>
          <span className={`${f.sc} text-[14px]`}>Queued</span>
        </span>
      </li>
    </>
  );
  return (
    <Layout items={rootChat} current="none" extra={tab} dock={<Dock placeholder="Ask now · it joins the queue" />}>
      <div style={{ perspective: 1200 }}>
        <AnimatePresence mode="wait">
          {!faceUp ? (
            <motion.div key="back" exit={{ rotateY: 90, opacity: 0.6 }} transition={{ duration: 0.25 }} className="relative overflow-hidden rounded-lg border-2 border-[var(--gold)]/50 p-5 shadow-[0_22px_60px_rgba(0,0,0,.5)]" style={{ background: "repeating-linear-gradient(45deg, #2a1a14 0 10px, #24160f 10px 20px)" }}>
              <div className="flex items-center gap-3">
                <Crest g={root} size={40} />
                <div className="min-w-0">
                  <div className={`${f.sans} text-[13px] text-[#cdbb98]`}>Maya asked at {asking.at}</div>
                  <p className={`${f.serif} text-[19px] italic leading-snug text-[#f1e6cc]`}>&ldquo;{asking.question}&rdquo;</p>
                </div>
              </div>
              <div className={`mt-4 flex items-center justify-between gap-2 ${f.sans} text-[14px] text-[#cdbb98]`} role="status">
                <span>{waitLabel(w)}</span>
                <button className="flex min-h-11 items-center gap-1.5 rounded-md border border-[#cdbb98]/40 px-3 font-bold"><Square size={11} fill="currentColor" /> Stop</button>
              </div>
              <div className="mt-1 h-[3px] rounded-full bg-white/10"><div className="h-full rounded-full bg-[var(--gold)]" style={{ width: `${(w.t / 31) * 100}%` }} /></div>
              {w.phase === "found" && <div className={`mt-2 ${f.sans} text-[13px] text-[#cdbb98]`}>{found.length} Rules found; the card turns over when the answer starts.</div>}
            </motion.div>
          ) : (
            <motion.div key="front" initial={{ rotateY: -90 }} animate={{ rotateY: 0 }} transition={{ duration: 0.35 }}>
              <LiveCard w={w} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {!faceUp && (
        <section className="mt-6" aria-label="Earlier rulings">
          <div className={`flex items-center gap-1.5 ${f.sc} text-[14px] tracking-[.12em] text-[var(--gold)]`}><History size={15} /> While you wait · close rulings already made</div>
          <p className={`mt-1 ${f.sans} text-[14px] text-[var(--muted)]`}>If one settles it, stop Maya&apos;s Question and free the queue.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {earlier.map((x) => {
              const e = exOf(rootChat).find((y) => y.id === x.id)!;
              return (
                <button key={x.id} className="overflow-hidden rounded-md text-left shadow-[0_8px_24px_rgba(0,0,0,.4)] grain" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
                  <div className={`px-3 py-1.5 ${f.sc} text-[19px] font-extrabold`} style={{ background: "var(--seal)", color: "#fbe5cf" }}>{x.verdict}</div>
                  <div className="px-3 py-2">
                    <p className={`${f.serif} text-[16px] italic leading-snug`}>&ldquo;{x.question}&rdquo;</p>
                    <p className={`mt-1 ${f.sans} text-[13px] text-[var(--page-muted)]`}>{x.by} · {x.when} · {e.cites.map((c) => mark(c)).join(", ")}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
      <div className={`mt-5 flex items-center gap-3 rounded-md border border-dashed border-[var(--line)] p-3 ${f.sans}`}>
        <Avatar name={queued.by} size={24} />
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-bold uppercase tracking-wider text-[var(--muted)]">Card 9 · queued after Maya&apos;s</div>
          <div className={`${f.serif} truncate text-[16px] italic`}>&ldquo;{queued.question}&rdquo;</div>
        </div>
        <button className="min-h-11 px-2 text-[14px] font-bold text-[var(--gold)]">Cancel</button>
      </div>
    </Layout>
  );
}

function LiveCard({ w }: { w: ReturnType<typeof useWait> }) {
  return (
    <article className="relative rounded-lg shadow-[0_22px_60px_rgba(0,0,0,.5)] grain" style={{ background: "var(--page)", color: "var(--page-ink)" }} aria-busy={w.phase !== "done"}>
      <div className="relative min-h-[84px] rounded-t-lg px-5 pt-4 pb-3.5 pr-20" style={{ background: w.verdict ? "var(--seal)" : "#5f574c33", color: "#fbe5cf" }}>
        {w.verdict ? (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
            <div className={`${f.sc} text-[30px] font-extrabold leading-none`}>{asking.verdict}</div>
            <div className={`${f.serif} mt-1 text-[16px] italic opacity-85`}>{asking.verdictNote}</div>
            <div className="absolute -bottom-6 right-3 z-10"><Seal text="§" /></div>
          </motion.div>
        ) : (
          <div className={`${f.sc} text-[16px] tracking-wide text-[var(--page-muted)]`}>{w.late ? "The ruling lands when the reasoning ends…" : "Reading the deciding Rule…"}</div>
        )}
      </div>
      <div className="px-5 pt-4 pb-4">
        <p className={`${f.serif} text-[20px] italic leading-snug`}>&ldquo;{asking.question}&rdquo;</p>
        <div className="my-3 h-px bg-[var(--page-muted)]/30" />
        {w.quote && <p className={`${f.serif} text-[17px] italic leading-snug`}><b className={`${f.sc} not-italic text-[var(--blood)]`}>§ {asking.quote!.cite} </b>{w.quote}</p>}
        {w.answer && <p className={`mt-2 ${f.serif} text-[18px] leading-relaxed ${w.phase === "writing" ? "caret" : ""}`}>{w.answer}</p>}
        <div className={`mt-3 flex items-center justify-between ${f.sans} text-[13px] text-[var(--page-muted)]`}><span role="status">{waitLabel(w)}</span>{w.phase === "done" ? <button onClick={w.replay} className="min-h-11 underline">Replay the wait</button> : <button className="flex min-h-11 items-center gap-1.5 rounded-md border border-[var(--page-muted)]/40 px-3 font-bold"><Square size={11} fill="currentColor" /> Stop</button>}</div>
      </div>
    </article>
  );
}

function TypingState() {
  const r = typingRepeat;
  return (
    <Layout items={rootChat} current="none" dock={<Dock text={r.text} send="Ask again" />}>
      <div className={`mb-3 flex items-center gap-2 rounded-md border border-[var(--gold)]/50 px-3 py-2 ${f.sans} text-[14px]`} style={{ background: "var(--bg-2)" }} role="status">
        <History size={16} className="shrink-0 text-[var(--gold)]" />
        <span className="flex-1">Already ruled: the same Question, same Expansions. Here&apos;s that card.</span>
        <button aria-label="Close the earlier card" className="grid h-10 w-10 place-items-center text-[var(--muted)]"><X size={16} /></button>
      </div>
      <motion.article initial={{ opacity: 0, x: 60, rotate: 4 }} animate={{ opacity: 1, x: 0, rotate: 0 }} transition={{ type: "spring", stiffness: 140, damping: 18 }}
        className="rounded-lg shadow-[0_22px_60px_rgba(0,0,0,.5)] grain" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
        <div className="relative rounded-t-lg px-5 pt-4 pb-3.5" style={{ background: "var(--seal)", color: "#fbe5cf" }}>
          <div className={`${f.sc} text-[30px] font-extrabold leading-none`}>{r.exact.verdict}</div>
          <div className={`${f.serif} mt-1 text-[16px] italic opacity-85`}>once per turn, extra actions or not</div>
          <div className="absolute -bottom-6 right-3 z-10"><Seal text="§" /></div>
        </div>
        <div className="px-5 pt-4 pb-4">
          <div className={`${f.sans} text-[13px] text-[var(--page-muted)]`}>{r.exact.by} asked {r.exact.when} · Chat of 23 Nov</div>
          <p className={`mt-1 ${f.serif} text-[20px] italic leading-snug`}>&ldquo;{r.exact.question}&rdquo;</p>
          <div className="my-3 h-px bg-[var(--page-muted)]/30" />
          <p className={`${f.serif} text-[18px] leading-relaxed`}>{r.exact.answer}</p>
          <div className={`mt-2 ${f.sans} text-[14px]`}><b className={`${f.sc} text-[var(--blood)]`}>§ {r.exact.cite}</b> <span className="text-[var(--page-muted)]">Law of Root — Recruit, once per turn.</span></div>
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-[var(--page-muted)]/25 px-3 py-2">
          <button className={`h-11 rounded-md bg-[var(--blood)] ${f.sc} text-[15px] font-bold tracking-wide text-[#fbe5cf]`}>Add to tonight&apos;s deck</button>
          <button className={`h-11 rounded-md border border-[var(--page-muted)]/40 ${f.sc} text-[15px] tracking-wide`}>Ask again · ~30 s</button>
        </div>
      </motion.article>
    </Layout>
  );
}

function NudgeState() {
  const r = typingOtherGame;
  return (
    <Layout items={rootChat} current="none" dock={<Dock text={r.text} />}>
      <motion.article initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="overflow-hidden rounded-lg border border-[var(--line)] shadow-[0_22px_60px_rgba(0,0,0,.5)]" style={{ background: "var(--bg-2)" }}>
        <div className="flex items-center gap-3 border-b border-[var(--line)] p-4">
          <Crest g={wingspan} size={44} />
          <div>
            <div className={`${f.sc} text-[22px] font-bold leading-tight text-[var(--gold)]`}>A Wingspan Question?</div>
            <div className={`${f.sans} text-[14px] text-[var(--muted)]`}>This Chat only reads Root&apos;s Rulebooks.</div>
          </div>
        </div>
        <div className="p-4">
          <div className={`${f.sc} text-[13px] tracking-[.12em] text-[var(--muted)]`}>Wingspan already has this card</div>
          <div className="mt-2 overflow-hidden rounded-md grain" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
            <div className={`px-3 py-1.5 ${f.sc} text-[19px] font-extrabold`} style={{ background: "var(--seal)", color: "#fbe5cf" }}>{r.earlier.verdict}</div>
            <p className={`px-3 py-2 ${f.serif} text-[16px] italic`}>&ldquo;{r.earlier.question}&rdquo; <span className={`${f.sans} not-italic text-[13px] text-[var(--page-muted)]`}>· {r.earlier.by}, {r.earlier.when}</span></p>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <button className={`flex h-11 items-center justify-center gap-1.5 rounded-md bg-[var(--gold)] ${f.sc} text-[15px] font-bold tracking-wide text-[var(--gold-ink)]`}>Ask in a Wingspan Chat <ArrowUpRight size={16} /></button>
            <button className={`h-11 rounded-md border border-[var(--line)] ${f.sc} text-[15px] tracking-wide`}>Ask Root anyway</button>
          </div>
        </div>
      </motion.article>
    </Layout>
  );
}

function StartState() {
  const asked = exOf(rootChat).filter((e) => e.kind === "ruling" && !e.followsUp).slice(0, 3);
  return (
    <ChatShell game={root} title="A new Chat" sub="Root · from Learning to Play and The Law of Root" dock={<Dock placeholder="Ask about Root…" />} wide>
      <div className="mx-auto max-w-[640px] pb-6 pt-5">
        <div className="grid h-56 place-items-center rounded-lg border-2 border-dashed border-[var(--line)] p-6 text-center">
          <div>
            <div className={`${f.sc} text-[26px] font-bold text-[var(--gold)]`}>An empty deck</div>
            <p className={`mt-1 ${f.serif} text-[17px] italic text-[var(--muted)]`}>Each Question becomes a ruling card the whole table can flip through.</p>
          </div>
        </div>
        <div className={`mt-6 ${f.sc} text-[13px] tracking-[.14em] text-[var(--gold)]`}>Expansions in play</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {expansionsInPlay.map((x) => (
            <button key={x.name} aria-pressed={x.on} className={`h-11 rounded-full border px-4 ${f.sans} text-[15px] ${x.on ? "border-[var(--gold)] bg-[var(--gold)] text-[var(--gold-ink)]" : "border-[var(--line)]"}`}>{x.on ? "✓ " : ""}{x.name.replace("The ", "").replace(" Expansion", "")}</button>
          ))}
        </div>
        <div className={`mt-6 ${f.sc} text-[13px] tracking-[.14em] text-[var(--gold)]`}>Root&apos;s most-asked cards</div>
        <div className="-mx-4 mt-2 flex gap-3 overflow-x-auto px-4 pb-3">
          {asked.map((e, i) => (
            <div key={e.id} className="w-[200px] shrink-0 overflow-hidden rounded-md shadow-[0_8px_24px_rgba(0,0,0,.4)] grain" style={{ background: "var(--page)", color: "var(--page-ink)", rotate: `${(i - 1) * 1.5}deg` }}>
              <div className={`px-3 py-1.5 ${f.sc} text-[18px] font-extrabold`} style={{ background: "var(--seal)", color: "#fbe5cf" }}>{e.verdict}</div>
              <p className={`px-3 py-2 ${f.serif} text-[15px] italic leading-snug`}>&ldquo;{e.question}&rdquo;</p>
            </div>
          ))}
        </div>
      </div>
    </ChatShell>
  );
}

/* Every kind of answer as a card, with the deck strip showing them all side by side. */
function AnswersState() {
  const all = catalogue.flatMap((g) => g.cases);
  const items = all.map((c) => ({ ...c.e, followsUp: undefined }));
  return (
    <ChatShell game={root} title="Every kind of answer" sub="Catalogue · 17 cards · not a real Chat" wide>
      <div className="lg:grid lg:grid-cols-[200px_1fr] lg:gap-8">
        <div className="sticky top-[63px] z-10 -mx-4 px-4 lg:mx-0 lg:px-0 lg:top-24 lg:self-start" style={{ background: "var(--bg)" }}><Strip items={items} current={items[0].id} /></div>
        <div className="min-w-0 pb-10">
          {catalogue.map((g) => (
            <section key={g.title} className="mt-8">
              <h2 className={`${f.sc} text-[22px] font-bold tracking-wide text-[var(--gold)]`}>{g.title}</h2>
              <p className={`${f.serif} italic text-[var(--muted)]`}>{g.blurb}</p>
              {g.cases.map((c) => (
                <div key={c.e.id + c.n} className="mt-5 scroll-mt-40">
                  <CaseLabel n={c.n} name={c.name} row={c.e.row} />
                  <Card e={{ ...c.e, followsUp: undefined }} items={items} />
                </div>
              ))}
            </section>
          ))}
          <p className={`mt-8 ${f.serif} italic text-[var(--muted)]`}>Case 16, a Question about another Game, is the “Another Game” screen.</p>
        </div>
      </div>
    </ChatShell>
  );
}

export function Option2({ state }: { state: string }) {
  if (state === "answers") return <AnswersState />;
  if (state === "start") return <StartState />;
  if (state === "typing") return <TypingState />;
  if (state === "nudge") return <NudgeState />;
  if (state === "wait") return <WaitState />;
  if (state === "saved") return <SavedState />;
  return <ChatState />;
}
