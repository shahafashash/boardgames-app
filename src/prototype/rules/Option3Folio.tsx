"use client";
// PROTOTYPE — Rules option 3 · Folio (#81). Throwaway.
// The Rulebook as its printed pages. The Rules section is a shelf of page thumbnails (with each page's headings
// under it), the way you'd leaf through the book at the table. Searching keeps only the pages with a hit and marks
// where on each page the hits sit. Opening a page shows it large: tap any part of it to read the Rule printed
// there, or pick from "On this page" below. Turn pages with the arrows (or a swipe). A citation opens its page
// with the Rule already marked.
import { useMemo, useState } from "react";
import { motion, AnimatePresence, type PanInfo } from "motion/react";
import { Search, X, ChevronLeft, ChevronRight, Feather } from "lucide-react";
import { GameScreen } from "../navigation/Option4Mix";
import { Shell } from "../navigation/Option3Ribbon";
import { byId } from "../navigation/data";
import { type Rule, type BookKey, type Book, books, rootBooks, sts, rule, search, pageRules, pagesWithRules } from "./model";
import { useLiftOnSearch, f, Hl, PrintedPage, StandInNote, RuleText, BookSwitch } from "./parts";
import { NoHits } from "./NoHits";

export const name3 = "Folio";

function Shelf({ list, initialQ = "", initialBook, onOpen }: { list: Book[]; initialQ?: string; initialBook: BookKey; onOpen: (book: BookKey, page: number, r?: Rule) => void }) {
  const [q, setQ] = useState(initialQ);
  const [bk, setBk] = useState<BookKey>(initialBook);
  const searching = q.trim().length > 1;
  const hits = useMemo(() => (searching ? search(q, list.map((b) => b.key)).map((h) => h.rule) : []), [q, list, searching]);
  const shown = (b: BookKey) => (searching ? [...new Set(hits.filter((r) => r.book === b).map((r) => r.page))].sort((a, c) => a - c) : pagesWithRules(b));
  const { ref: liftRef, onFocus: liftFocus, className: liftClass } = useLiftOnSearch(!!initialQ);
  return (
    <div>
      <label ref={liftRef} className={`${liftClass} flex h-12 items-center gap-2.5 rounded-md border border-[var(--line)] px-3.5 focus-within:border-[var(--gold)]`} style={{ background: "var(--bg-2)" }}>
        <Search size={18} className="shrink-0 text-[var(--muted)]" />
        <input onFocus={liftFocus} aria-label="Find in the pages" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find in the pages" enterKeyHint="search" className={`min-w-0 flex-1 bg-transparent ${f.serif} text-[18px] outline-none placeholder:text-[var(--muted)]`} />
        {q && <button aria-label="Clear" onClick={() => setQ("")} className="-mr-2 grid h-11 w-11 place-items-center text-[var(--muted)]"><X size={18} /></button>}
      </label>
      {!searching && list.length > 1 && <div className="mt-3"><BookSwitch value={bk} onChange={setBk} list={list} /></div>}
      {searching && hits.length === 0 && <div className="mt-5"><NoHits q={q} keys={list.map((b) => b.key)} onOpen={(r) => onOpen(r.book, r.page, r)} /></div>}
      {(searching ? list.map((b) => b.key) : [bk]).map((b) => {
        const pages = shown(b);
        if (!pages.length) return null;
        return (
          <section key={b} className="mt-5" aria-label={books[b].name}>
            <div className={`mb-2 flex items-baseline justify-between ${f.sc} text-[13px] tracking-[.14em] ${searching ? "text-[var(--gold)]" : "text-[var(--muted)]"}`}>
              <span>{books[b].name}</span>
              <span className="text-[var(--muted)]">{searching ? `${hits.filter((r) => r.book === b).length} hit${hits.filter((r) => r.book === b).length > 1 ? "s" : ""} on ${pages.length} page${pages.length > 1 ? "s" : ""}` : `${books[b].pages} pages`}</span>
            </div>
            <ul className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 lg:grid-cols-5">
              {pages.map((p) => {
                const onPage = pageRules(b, p);
                const pageHits = hits.filter((r) => r.book === b && r.page === p);
                const heads = (searching ? pageHits : onPage.filter((r) => r.book !== "law" || r.label.split(".").length <= 2 || onPage.length < 3)).slice(0, searching ? 3 : 2);
                return (
                  <li key={p}>
                    <motion.button whileTap={{ scale: 0.97 }} onClick={() => onOpen(b, p, pageHits[0])} className="block w-full text-left" aria-label={`Page ${p}: ${onPage.slice(0, 3).map((r) => r.title).join(", ")}`}>
                      <div className="relative">
                        <PrintedPage book={b} page={p} w={200} hits={searching ? pageHits : undefined} className="!w-full" />
                        {searching && <span className={`absolute -right-1.5 -top-1.5 grid h-7 min-w-7 place-items-center rounded-full bg-[var(--gold)] px-1.5 ${f.sc} text-[14px] font-bold text-[var(--gold-ink)]`}>{pageHits.length}</span>}
                      </div>
                      <div className={`mt-1.5 ${f.sc} text-[14px] font-bold text-[var(--gold)]`}>p. {p}</div>
                      {heads.map((r) => (
                        <div key={r.key} className={`line-clamp-2 ${f.sans} text-[12.5px] leading-snug text-[var(--muted)]`}>
                          {r.book === "law" && <b className="text-[var(--ink)]/80">{r.label} </b>}<Hl text={r.title} q={searching ? q : undefined} />
                        </div>
                      ))}
                    </motion.button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Spread({ book, page: page0, sel: sel0, from, q }: { book: BookKey; page: number; sel?: Rule; from?: "chat"; q?: string }) {
  const [page, setPage] = useState(page0);
  const [sel, setSel] = useState<Rule | undefined>(sel0);
  const [dir, setDir] = useState(0);
  const pages = pagesWithRules(book);
  const i = pages.indexOf(page);
  const onPage = pageRules(book, page);
  const go = (d: number) => {
    const p = pages[i + d];
    if (p === undefined) return;
    setDir(d);
    setPage(p);
    setSel(undefined);
  };
  const drag = (_: unknown, info: PanInfo) => { if (info.offset.x < -60) go(1); else if (info.offset.x > 60) go(-1); };
  const b = books[book];
  const gameName = b.game === "root" ? "Root" : "Slay the Spire";
  return (
    <Shell tab={from ? "chats" : "library"} title={`${b.short} · p.${page}`} back={from ? "Tonight's Chat" : gameName}>
      {from && (
        <div className={`mb-3 flex items-center gap-2 rounded-md border border-[var(--line)] px-3 py-2 ${f.sans} text-[14px]`} style={{ background: "var(--bg-2)" }}>
          <Feather size={15} className="shrink-0 text-[var(--gold)]" /> Cited in Noa&apos;s answer: <i className={f.serif}>Defenseless</i>
        </div>
      )}
      <div className="mb-3 flex items-center justify-between">
        <button onClick={() => go(-1)} disabled={i <= 0} aria-label="Previous page" className="grid h-11 w-11 place-items-center rounded-full border border-[var(--line)] text-[var(--gold)] disabled:opacity-30"><ChevronLeft size={20} /></button>
        <div className="text-center">
          <div className={`${f.sc} text-[18px] font-bold`}>Page {page} <span className="font-normal text-[var(--muted)]">of {b.pages}</span></div>
          <div className={`${f.sans} text-[12px] text-[var(--muted)]`}>{b.name}</div>
        </div>
        <button onClick={() => go(1)} disabled={i >= pages.length - 1} aria-label="Next page" className="grid h-11 w-11 place-items-center rounded-full border border-[var(--line)] text-[var(--gold)] disabled:opacity-30"><ChevronRight size={20} /></button>
      </div>
      <div className="lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-8">
        <div className="overflow-hidden lg:sticky lg:top-6">
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.div key={page} drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.25} onDragEnd={drag}
              initial={{ x: dir * 80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: dir * -80, opacity: 0 }} transition={{ type: "spring", damping: 32, stiffness: 300 }}>
              <PrintedPage book={book} page={page} hl={sel} pins={onPage} onPin={setSel} w={440} className="!w-full" />
            </motion.div>
          </AnimatePresence>
          <StandInNote className="mt-2" />
          <p className={`mt-1 ${f.sans} text-[13px] text-[var(--muted)]`}>Tap anywhere on the page to read the Rule printed there.</p>
        </div>
        <section className="mt-5 lg:mt-0" aria-label="On this page">
          <div className={`${f.sc} text-[13px] tracking-[.14em] text-[var(--muted)]`}>On this page · {onPage.length} Rule{onPage.length === 1 ? "" : "s"}</div>
          <ul className="mt-1.5 space-y-1.5">
            {onPage.map((r) => {
              const on = sel?.key === r.key;
              return (
                <li key={r.key} className={`rounded-md ${on ? "grain shadow-[0_10px_30px_rgba(0,0,0,.4)]" : ""}`} style={on ? { background: "var(--page)", color: "var(--page-ink)" } : undefined}>
                  <button onClick={() => setSel(on ? undefined : r)} aria-expanded={on} className={`flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left ${on ? "" : "border-b border-[var(--line)]"}`}>
                    {r.book === "law" && <span className={`w-[54px] shrink-0 ${f.sc} text-[15px] font-bold tabular-nums ${on ? "text-[var(--blood)]" : "text-[var(--gold)]"}`}>{r.label}</span>}
                    <span className={`min-w-0 flex-1 ${f.serif} text-[17px] leading-snug ${on ? "font-bold" : ""}`}><Hl text={r.title} q={q} /></span>
                    {r.col === 1 && !on && <span className={`${f.sans} text-[11px] text-[var(--muted)]`}>right col.</span>}
                  </button>
                  <AnimatePresence initial={false}>
                    {on && (
                      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="px-3 pb-3">
                        <RuleText r={r} q={q} compact onRef={(t) => { setPage(t.page); setSel(t); }} />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </Shell>
  );
}

export function Option3({ screen }: { screen: string }) {
  const [at, setAt] = useState<{ book: BookKey; page: number; r?: Rule } | null>(null);
  if (at) return <Spread book={at.book} page={at.page} sel={at.r} />;
  const open = (book: BookKey, page: number, r?: Rule) => { setAt({ book, page, r }); window.scrollTo(0, 0); };
  switch (screen) {
    case "rules": return <GameScreen seg0="rules" rules={<Shelf list={rootBooks} initialBook="law" onOpen={open} />} />;
    case "search": return <GameScreen seg0="rules" rules={<Shelf list={rootBooks} initialBook="law" initialQ="ambush" onOpen={open} />} />;
    case "none": return <GameScreen seg0="rules" rules={<Shelf list={rootBooks} initialBook="law" initialQ="die rolled off the table" onOpen={open} />} />;
    case "rule": return <Spread book="law" page={4} sel={rule("law:4.3.3")} />;
    case "cite": return <Spread book="law" page={4} sel={rule("law:4.3.5")} from="chat" />;
    case "sts": return <GameScreen g={byId("slay-the-spire")} seg0="rules" rules={<Shelf list={[sts]} initialBook="sts" onOpen={open} />} />;
  }
  return null;
}
