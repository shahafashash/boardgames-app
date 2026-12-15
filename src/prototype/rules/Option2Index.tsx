"use client";
// PROTOTYPE — Rules option 2 · Index (#81). Throwaway.
// Search first, like the index at the back of a book. The Rules section opens on a search field, the Rules this
// table cited tonight, and the Law's own printed index (A–Z, terms → clause numbers) with a letter rail. Typing
// shows suggestions straight away, grouped: index terms, Rules (with their text), and Questions asked before.
// A Rule opens as a sheet over whatever you were doing (the results, or a Chat), so closing it puts you back.
// The printed page unfolds inside the sheet. The outline is one tap away ("Contents"), not the first thing.
import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Search, X, ChevronRight, Feather, ListTree, BookOpen, ChevronDown } from "lucide-react";
import { GameScreen } from "../navigation/Option4Mix";
import { ChatScreen } from "../navigation/Option3Ribbon";
import { byId } from "../navigation/data";
import { type Rule, type BookKey, type Book, books, rootBooks, sts, rule, search, lawRule, lawIndexTerms, citedTonight, askedBefore, indexSuggest } from "./model";
import { useLiftOnSearch, f, Hl, Mark, PrintedPage, RuleText, RuleHead, crumbs } from "./parts";
import { NoHits } from "./NoHits";
import { Chip } from "../navigation/kit";

export const name2 = "Index";

/* ── The Rule sheet: peek, then the page unfolds inside it ── */
function RuleSheet({ r0, onClose, showPage, from }: { r0: Rule; onClose: () => void; showPage?: boolean; from?: string }) {
  const [r, setR] = useState(r0);
  const [page, setPage] = useState(!!showPage);
  return (
    <div className="fixed inset-0 z-[55] flex items-end lg:items-center lg:justify-center" role="dialog" aria-modal="true" aria-label={`${r.book === "law" ? r.label + " " : ""}${r.title}`}>
      <motion.button aria-label="Close the Rule" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 bg-black/55" />
      <motion.div initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", damping: 30, stiffness: 320 }}
        className="relative flex max-h-[90dvh] w-full flex-col rounded-t-2xl grain shadow-[0_-20px_60px_rgba(0,0,0,.6)] lg:max-w-4xl lg:rounded-xl" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
        <div className="flex items-center justify-between px-3 pt-2">
          <span className="w-11" />
          <span className="h-1.5 w-10 rounded-full bg-[var(--page-muted)]/40 lg:invisible" aria-hidden />
          <button onClick={onClose} aria-label="Close the Rule" className="grid h-11 w-11 place-items-center text-[var(--page-muted)]"><X size={22} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-[calc(env(safe-area-inset-bottom)+18px)] lg:grid lg:grid-cols-[minmax(0,1fr)_330px] lg:gap-8 lg:px-8 lg:pb-8">
          <motion.div key={r.key} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {from && <div className={`mb-2 ${f.sc} text-[13px] tracking-[.12em] text-[var(--blood)]`}>{from}</div>}
            <RuleHead r={r} />
            <div className="my-3 h-px bg-[var(--page-muted)]/30" />
            <RuleText r={r} onRef={setR} />
            <button onClick={() => setPage(!page)} aria-expanded={page} className={`mt-4 flex min-h-12 w-full items-center justify-between rounded-md border border-[var(--page-muted)]/40 px-3.5 lg:hidden ${f.sc} text-[16px] font-bold text-[var(--blood)]`}>
              <span className="flex items-center gap-2"><BookOpen size={17} /> {page ? "Hide" : "Show"} page {r.page} as printed</span>
              <motion.span animate={{ rotate: page ? 180 : 0 }}><ChevronDown size={18} /></motion.span>
            </button>
            <AnimatePresence initial={false}>
              {page && (
                <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 lg:hidden">
                  <PrintedPage book={r.book} page={r.page} hl={r} w={600} className="!w-full" />
                  <p className={`mt-2 ${f.sans} text-[12px] text-[var(--page-muted)]`}>Stand-in page: real headings in their real places. The app shows the page image itself.</p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
          <div className="hidden lg:block">
            <PrintedPage book={r.book} page={r.page} hl={r} w={330} />
            <p className={`mt-2 ${f.sans} text-[12px] text-[var(--page-muted)]`}>Stand-in page: real headings in their real places. The app shows the page image itself.</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/* ── Index A–Z with a letter rail ── */
function IndexList({ onOpen }: { onOpen: (r: Rule) => void }) {
  const groups = useMemo(() => {
    const g = new Map<string, typeof lawIndexTerms>();
    let cur = "";
    for (const x of lawIndexTerms) {
      if (!x.parent) cur = x.term[0].toUpperCase();
      if (!g.has(cur)) g.set(cur, []);
      g.get(cur)!.push(x);
    }
    return [...g.entries()];
  }, []);
  return (
    <div className="relative pr-9">
      {groups.map(([letter, items]) => (
        <section key={letter} id={`ix-${letter}`} className="scroll-mt-[150px]" aria-label={letter}>
          <div className={`sticky top-[calc(env(safe-area-inset-top)+118px)] lg:top-[64px] z-[5] -mx-1 px-1 py-1 ${f.sc} text-[22px] font-bold text-[var(--gold)]`} style={{ background: "var(--bg)" }}>{letter}</div>
          <ul>
            {items.map((x, i) => (
              <li key={i} className={`flex flex-wrap items-center gap-x-2 gap-y-1 ${x.parent ? "pl-5" : "pt-2"} py-1`}>
                <span className={`${x.parent ? `${f.serif} text-[16px] text-[var(--ink)]/90` : `${f.serif} text-[17px] font-bold`}`}>{x.term}</span>
                {x.refs.map((ref) => {
                  const r = lawRule(ref);
                  return r ? (
                    <button key={ref} onClick={() => onOpen(r)} className={`min-h-9 rounded-sm border border-[var(--line)] px-2 ${f.sc} text-[14px] font-bold tabular-nums text-[var(--gold)]`} aria-label={`${ref}: ${r.title}`}>{ref}</button>
                  ) : <span key={ref} className={`${f.sc} text-[14px] text-[var(--muted)]`}>{ref}</span>;
                })}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <nav aria-label="Index letters" className="absolute right-0 top-0 bottom-0">
        <div className="sticky top-[calc(env(safe-area-inset-top)+130px)] lg:top-[80px] flex flex-col">
          {groups.map(([l]) => (
            <a key={l} href={`#ix-${l}`} className={`grid h-[26px] w-9 place-items-center ${f.sc} text-[14px] font-bold text-[var(--gold)]`}>{l}</a>
          ))}
        </div>
      </nav>
    </div>
  );
}

export function Suggestions({ q, keys, onOpen }: { q: string; keys: BookKey[]; onOpen: (r: Rule) => void }) {
  const hits = useMemo(() => search(q, keys), [q, keys]);
  const terms = keys.includes("law") ? indexSuggest(q.split(" ")[0]) : [];
  const asked = askedBefore.filter((a) => hits.some((h) => h.rule.key === a.key) || a.q.toLowerCase().includes(q.toLowerCase().trim().replace(/s$/, "")));
  if (!hits.length) return <NoHits q={q} keys={keys} onOpen={onOpen} />;
  return (
    <div className="space-y-6">
      {terms.length > 0 && (
        <section aria-label="In the index">
          <div className={`${f.sc} text-[13px] tracking-[.14em] text-[var(--muted)]`}>In the Law&apos;s index</div>
          <ul className="mt-1">
            {terms.map((t) => (
              <li key={t.full}>
                <button onClick={() => { const r = lawRule(t.refs[0]); if (r) onOpen(r); }} className="flex min-h-11 w-full items-center gap-3 py-1 text-left">
                  <span className={`min-w-0 flex-1 ${f.serif} text-[17px]`}><Hl text={t.full} q={q} /></span>
                  <span className={`${f.sc} text-[15px] font-bold tabular-nums text-[var(--gold)]`}>{t.refs.join(", ")}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-label="Rules">
        <div className={`${f.sc} text-[13px] tracking-[.14em] text-[var(--muted)]`}>{hits.length} Rule{hits.length > 1 ? "s" : ""}</div>
        <ul className="mt-1.5 space-y-2">
          {hits.slice(0, 8).map((h) => (
            <li key={h.rule.key}>
              <button onClick={() => onOpen(h.rule)} className="block w-full rounded-md border border-[var(--line)] px-3.5 py-3 text-left hover:border-[var(--gold)]/60" style={{ background: "var(--bg-2)" }}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className={`${f.serif} text-[18px] font-bold leading-snug`}>{h.rule.book === "law" && <span className={`${f.sc} mr-1.5 text-[var(--gold)]`}>{h.rule.label}</span>}<Hl text={h.rule.title} q={q} /></span>
                  <span className={`shrink-0 ${f.sans} text-[12px] text-[var(--muted)]`}>{books[h.rule.book].short} · p.{h.rule.page}</span>
                </div>
                <div className={`mt-0.5 truncate ${f.sans} text-[13px] text-[var(--muted)]`}>{crumbs(h.rule) || books[h.rule.book].name}</div>
                {h.rule.text && <p className={`mt-1.5 line-clamp-2 ${f.serif} text-[16px] leading-snug text-[var(--ink)]/85`}><Hl text={h.rule.text} q={q} /></p>}
              </button>
            </li>
          ))}
        </ul>
      </section>
      {asked.length > 0 && (
        <section aria-label="Asked before">
          <div className={`${f.sc} text-[13px] tracking-[.14em] text-[var(--muted)]`}>Asked before</div>
          {asked.map((a) => (
            <a key={a.q} className="mt-1.5 block border-y border-[var(--line)] py-2.5">
              <span className={`rounded-sm bg-[var(--seal)] px-2 py-0.5 ${f.sc} text-[13px] font-bold text-[#f8e3cc]`}>{a.verdict}</span>
              <span className={`ml-2 ${f.sans} text-[13px] text-[var(--muted)]`}>{a.by} · {a.when}</span>
              <span className={`mt-1 block ${f.serif} text-[17px]`}>{a.q}</span>
            </a>
          ))}
        </section>
      )}
      <button className={`flex min-h-12 w-full items-center gap-2 rounded-md border border-dashed border-[var(--blood)] px-4 ${f.sc} text-[16px] font-bold text-[var(--blood)]`}>
        <Feather size={16} /> Ask &ldquo;{q}&rdquo; as a Question
      </button>
    </div>
  );
}

function ContentsSheet({ book, onClose, onOpen }: { book: Book; onClose: () => void; onOpen: (r: Rule) => void }) {
  return (
    <div className="fixed inset-0 z-[55] flex items-end lg:items-center lg:justify-center" role="dialog" aria-label={`Contents of ${book.name}`}>
      <button aria-label="Close the contents" onClick={onClose} className="absolute inset-0 bg-black/55" />
      <motion.div initial={{ y: 50 }} animate={{ y: 0 }} className="relative max-h-[85dvh] w-full overflow-y-auto rounded-t-2xl border-t border-[var(--line)] px-5 pb-8 pt-4 lg:max-w-lg lg:rounded-xl" style={{ background: "var(--bg-2)" }}>
        <div className={`${f.sc} text-[22px] font-bold`}>Contents · {book.name}</div>
        <ul className="mt-2 divide-y divide-[var(--line)]">
          {book.tree.map((n) => (
            <li key={n.key}>
              <button onClick={() => n.rule && onOpen(n.rule)} className="flex min-h-12 w-full items-center gap-3 text-left">
                {book.numbered && <span className={`w-9 ${f.sc} text-[18px] font-bold text-[var(--gold)]`}>{n.label}</span>}
                <span className={`flex-1 ${f.serif} text-[17px]`}>{n.title}</span>
                <span className={`${f.sans} text-[13px] text-[var(--muted)]`}>p.{n.page}</span>
              </button>
            </li>
          ))}
        </ul>
      </motion.div>
    </div>
  );
}

function IndexSection({ list, initialQ = "", sheet, sheetPage }: { list: Book[]; initialQ?: string; sheet?: Rule; sheetPage?: boolean }) {
  const [q, setQ] = useState(initialQ);
  const [scope, setScope] = useState<"all" | BookKey>("all");
  const [open, setOpen] = useState<Rule | undefined>(sheet);
  const [contents, setContents] = useState(false);
  const keys = scope === "all" ? list.map((b) => b.key) : [scope];
  const typing = q.trim().length > 1;
  const law = list.some((b) => b.key === "law");
  const { ref: liftRef, onFocus: liftFocus, className: liftClass } = useLiftOnSearch(!!initialQ);
  return (
    <div>
      <label ref={liftRef} className={`${liftClass} flex h-14 items-center gap-3 rounded-xl border-2 border-[var(--gold)]/60 px-4 focus-within:border-[var(--gold)]`} style={{ background: "var(--bg-2)" }}>
        <Search size={20} className="shrink-0 text-[var(--gold)]" />
        <input onFocus={liftFocus} aria-label="Look up a Rule" value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search"
          placeholder={law ? "Look up a word or a number" : "Look up a word"} className={`min-w-0 flex-1 bg-transparent ${f.serif} text-[19px] outline-none placeholder:text-[var(--muted)]`} />
        {q && <button aria-label="Clear" onClick={() => setQ("")} className="-mr-2 grid h-11 w-11 place-items-center text-[var(--muted)]"><X size={18} /></button>}
      </label>
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {list.length > 1 && <Chip on={scope === "all"} onClick={() => setScope("all")}>Both books</Chip>}
        {list.length > 1 && list.map((b) => <Chip key={b.key} on={scope === b.key} onClick={() => setScope(b.key)}>{b.short}</Chip>)}
        <Chip icon={<ListTree size={16} />} onClick={() => setContents(true)}>Contents</Chip>
      </div>

      <div className="mt-5">
        {typing ? <Suggestions q={q} keys={keys} onOpen={setOpen} /> : (
          <div className="space-y-7">
            {list[0].game === "root" ? (
              <section aria-label="Cited at this table tonight">
                <div className={`flex items-center gap-2 ${f.sc} text-[17px] tracking-wide text-[var(--gold)]`}>Cited at this table tonight</div>
                <ul className="mt-1.5 divide-y divide-[var(--line)] border-y border-[var(--line)]">
                  {citedTonight.map((c) => {
                    const r = rule(c.key);
                    return (
                      <li key={c.key}>
                        <button onClick={() => setOpen(r)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
                          <span className="w-[62px] shrink-0"><Mark r={r} /></span>
                          <span className="min-w-0 flex-1">
                            <span className={`block ${f.serif} text-[17px] leading-snug`}>{r.title}</span>
                            <span className={`block truncate ${f.sans} text-[13px] text-[var(--muted)]`}>{c.times > 1 ? `${c.times} times · ` : ""}&ldquo;{c.last}&rdquo;</span>
                          </span>
                          <ChevronRight size={16} className="text-[var(--muted)]" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : (
              <section aria-label="Keywords">
                <div className={`${f.sc} text-[17px] tracking-wide text-[var(--gold)]`}>Abilities &amp; Keywords · p.24</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {list[0].rules.filter((r) => r.page === 24 && r.path.length).map((r) => <Chip key={r.key} onClick={() => setOpen(r)}>{r.title}</Chip>)}
                </div>
                <div className={`mt-6 ${f.sc} text-[17px] tracking-wide text-[var(--gold)]`}>Asked about before</div>
                <ul className="mt-1.5 divide-y divide-[var(--line)] border-y border-[var(--line)]">
                  {list[0].rules.filter((r) => r.text).slice(0, 6).map((r) => (
                    <li key={r.key}><button onClick={() => setOpen(r)} className="flex min-h-12 w-full items-center gap-3 py-2 text-left"><span className="w-12 shrink-0"><Mark r={r} /></span><span className={`flex-1 ${f.serif} text-[17px]`}>{r.title}</span><ChevronRight size={16} className="text-[var(--muted)]" /></button></li>
                  ))}
                </ul>
              </section>
            )}
            {law && (scope === "all" || scope === "law") && (
              <section aria-label="The Law's index">
                <div className={`flex items-baseline justify-between ${f.sc} text-[17px] tracking-wide text-[var(--gold)]`}>The Law&apos;s index <span className={`${f.sans} text-[13px] text-[var(--muted)]`}>as printed, pp.30–31</span></div>
                <div className="mt-1"><IndexList onOpen={setOpen} /></div>
              </section>
            )}
          </div>
        )}
      </div>
      <AnimatePresence>{open && <RuleSheet key={open.key} r0={open} onClose={() => setOpen(undefined)} showPage={sheetPage && open === sheet} />}</AnimatePresence>
      {contents && <ContentsSheet book={books[scope === "all" ? (law ? "law" : list[0].key) : scope]} onClose={() => setContents(false)} onOpen={(r) => { setContents(false); setOpen(r); }} />}
    </div>
  );
}

function CiteScreen() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <ChatScreen />
      <AnimatePresence>{open && <RuleSheet r0={rule("law:4.3.5")} onClose={() => setOpen(false)} from="Cited in Noa's answer · Defenseless" />}</AnimatePresence>
    </>
  );
}

export function Option2({ screen }: { screen: string }) {
  switch (screen) {
    case "rules": return <GameScreen seg0="rules" rules={<IndexSection list={rootBooks} />} />;
    case "search": return <GameScreen seg0="rules" rules={<IndexSection list={rootBooks} initialQ="ambush" />} />;
    case "none": return <GameScreen seg0="rules" rules={<IndexSection list={rootBooks} initialQ="die rolled off the table" />} />;
    case "rule": return <GameScreen seg0="rules" rules={<IndexSection list={rootBooks} initialQ="roll" sheet={rule("law:4.3.3")} sheetPage />} />;
    case "cite": return <CiteScreen />;
    case "sts": return <GameScreen g={byId("slay-the-spire")} seg0="rules" rules={<IndexSection list={[sts]} />} />;
  }
  return null;
}
