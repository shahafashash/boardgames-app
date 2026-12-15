"use client";
// PROTOTYPE — Rules option 1 · Contents (#81). Throwaway.
// The Rules section is the book's own contents page. Sections fold open to headings and numbered clauses, the way
// the printed contents read. Typing in the search field prunes the same tree in place: only the branches with a hit
// stay, with the words marked, so you always see where a Rule sits. A Rule opens as its own screen: the Rule on
// parchment with its printed page beside it (under it on a phone). Tap the page to read it full size. ‹ › step
// through the Rules in book order. A citation in a Chat opens the same screen, with a way back to the Chat.
import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Search, ChevronRight, ChevronLeft, X, Plus, Minus, Feather } from "lucide-react";
import { GameScreen } from "../navigation/Option4Mix";
import { Shell } from "../navigation/Option3Ribbon";
import { byId } from "../navigation/data";
import { type Rule, type Node, type BookKey, type Book, books, rootBooks, sts, rule, search, neighbours } from "./model";
import { useLiftOnSearch, f, Hl, Mark, PrintedPage, StandInNote, RuleText, RuleHead, Parchment, BookSwitch, crumbs } from "./parts";
import { NoHits } from "./NoHits";

export const name1 = "Contents";

function SearchField({ value, onChange, placeholder, liftRef, liftFocus, liftClass }: { value: string; onChange: (v: string) => void; placeholder: string; liftRef: React.RefObject<HTMLLabelElement | null>; liftFocus: () => void; liftClass: string }) {
  return (
    <label ref={liftRef} className={`${liftClass} flex h-12 items-center gap-2.5 rounded-md border border-[var(--line)] px-3.5 focus-within:border-[var(--gold)]`} style={{ background: "var(--bg-2)" }}>
      <Search size={18} className="shrink-0 text-[var(--muted)]" />
      <input onFocus={liftFocus} aria-label="Search the Rules" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} enterKeyHint="search"
        className={`min-w-0 flex-1 bg-transparent ${f.serif} text-[18px] outline-none placeholder:text-[var(--muted)]`} />
      {value && <button aria-label="Clear the search" onClick={() => onChange("")} className="-mr-2 grid h-11 w-11 place-items-center text-[var(--muted)]"><X size={18} /></button>}
    </label>
  );
}

/* One row of the contents. Sections and headings fold; Rules open. */
function Row({ n, depth, open, onToggle, onOpen, q, numbered }: { n: Node; depth: number; open?: boolean; onToggle?: () => void; onOpen: (r: Rule) => void; q?: string; numbered: boolean }) {
  const folds = n.children.length > 0;
  const top = depth === 0;
  return (
    <div className="flex items-stretch" style={{ paddingLeft: depth ? 14 + (depth - 1) * 14 : 0 }}>
      {depth > 0 && <span aria-hidden className="mr-3 w-px shrink-0 bg-[var(--line)]" />}
      <button onClick={folds && onToggle ? onToggle : () => n.rule && onOpen(n.rule)} aria-expanded={folds ? !!open : undefined}
        className={`flex min-h-12 flex-1 items-center gap-3 py-1.5 text-left ${top ? "border-b border-[var(--line)]" : ""}`}>
        {numbered && <span className={`w-[52px] shrink-0 ${f.sc} ${top ? "text-[20px]" : "text-[15px]"} font-bold tabular-nums text-[var(--gold)]`}>{n.label}</span>}
        <span className={`min-w-0 flex-1 ${top ? `${f.sc} text-[19px] font-bold tracking-wide` : `${f.serif} text-[17px]`} leading-snug`}>
          <Hl text={n.title} q={q} />
          {n.rule?.text && !top && <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[var(--blood)] align-middle" aria-label="Asked about before" />}
        </span>
        <span className={`shrink-0 ${f.sans} text-[13px] tabular-nums text-[var(--muted)]`}>p.{n.page}</span>
        {folds ? (
          <motion.span animate={{ rotate: open ? 90 : 0 }} className="text-[var(--muted)]"><ChevronRight size={18} /></motion.span>
        ) : <ChevronRight size={16} className="text-[var(--muted)] opacity-50" />}
      </button>
    </div>
  );
}

export function Tree({ nodes, depth = 0, open, toggle, onOpen, q, numbered }: { nodes: Node[]; depth?: number; open: Set<string>; toggle: (k: string) => void; onOpen: (r: Rule) => void; q?: string; numbered: boolean }) {
  return (
    <>
      {nodes.map((n) => (
        <div key={n.key}>
          <Row n={n} depth={depth} open={open.has(n.key)} onToggle={() => toggle(n.key)} onOpen={onOpen} q={q} numbered={numbered} />
          <AnimatePresence initial={false}>
            {open.has(n.key) && n.children.length > 0 && (
              <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                {/* a heading that is also a Rule opens from its first row */}
                {n.rule && depth > 0 && (
                  <button onClick={() => onOpen(n.rule!)} className={`ml-[42px] flex min-h-11 items-center gap-1.5 ${f.sans} text-[14px] text-[var(--gold)]`}>Read {n.label} itself <ChevronRight size={14} /></button>
                )}
                <Tree nodes={n.children} depth={depth + 1} open={open} toggle={toggle} onOpen={onOpen} q={q} numbered={numbered} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </>
  );
}

/* Keep only branches holding a hit; open every kept branch. */
function prune(nodes: Node[], keys: Set<string>): Node[] {
  return nodes.flatMap((n) => {
    const kids = prune(n.children, keys);
    return keys.has(n.key) || kids.length ? [{ ...n, children: kids }] : [];
  });
}
const allKeys = (nodes: Node[]): string[] => nodes.flatMap((n) => [n.key, ...allKeys(n.children)]);

function Contents({ list, initialQ = "", initialBook, onOpen }: { list: Book[]; initialQ?: string; initialBook: BookKey; onOpen: (r: Rule) => void }) {
  const [q, setQ] = useState(initialQ);
  const [bk, setBk] = useState<BookKey>(initialBook);
  const [open, setOpen] = useState(new Set(["law:4", "law:4.3", "ltp:8:Battling", "sts:12:Combat Round - Player Turn"]));
  const toggle = (k: string) => setOpen((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const hits = useMemo(() => search(q, list.map((b) => b.key)), [q, list]);
  const total = list.reduce((a, b) => a + b.ruleCount, 0);
  const searching = q.trim().length > 1;
  const { ref: liftRef, onFocus: liftFocus, className: liftClass } = useLiftOnSearch(!!initialQ);
  return (
    <div>
      <SearchField liftRef={liftRef} liftFocus={liftFocus} liftClass={liftClass} value={q} onChange={setQ} placeholder={`Search ${total} Rules`} />
      {!searching && list.length > 1 && <div className="mt-3"><BookSwitch value={bk} onChange={setBk} list={list} /></div>}

      {!searching && (
        <div className="mt-4">
          <div className={`mb-1 flex items-baseline justify-between ${f.sc} text-[13px] tracking-[.14em] text-[var(--muted)]`}>
            <span>Contents · {books[bk].name}</span><span>{books[bk].pages} pages</span>
          </div>
          <Tree nodes={books[bk].tree} open={open} toggle={toggle} onOpen={onOpen} numbered={books[bk].numbered} />
        </div>
      )}

      {searching && hits.length > 0 && (
        <div className="mt-4 space-y-6">
          {list.map((b) => {
            const keys = new Set(hits.filter((h) => h.rule.book === b.key).map((h) => h.rule.key));
            if (!keys.size) return null;
            const tree = prune(b.tree, keys);
            const openAll = new Set(allKeys(tree));
            return (
              <section key={b.key} aria-label={`Hits in ${b.name}`}>
                <div className={`mb-1 flex items-baseline justify-between ${f.sc} text-[13px] tracking-[.14em] text-[var(--gold)]`}>
                  <span>{b.name}</span><span className="text-[var(--muted)]">{keys.size} Rule{keys.size > 1 ? "s" : ""}</span>
                </div>
                <Tree nodes={tree} open={openAll} toggle={() => {}} onOpen={onOpen} q={q} numbered={b.numbered} />
                {hits.filter((h) => h.rule.book === b.key && h.via === "index").slice(0, 3).map((h) => (
                  <div key={h.rule.key + h.term} className={`mt-1 ${f.sans} text-[13px] text-[var(--muted)]`}>Index: <i>{h.term}</i> → {h.rule.label}</div>
                ))}
              </section>
            );
          })}
        </div>
      )}
      {searching && hits.length === 0 && <div className="mt-5"><NoHits q={q} keys={list.map((b) => b.key)} onOpen={onOpen} /></div>}
    </div>
  );
}

/* Full-size page, over everything. Zoom by buttons, not only pinch. */
export function PageViewer({ r, onClose }: { r: Rule; onClose: () => void }) {
  const [z, setZ] = useState(1);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-[60] flex flex-col bg-black/90" role="dialog" aria-label={`Page ${r.page}`}>
      <div className="flex items-center justify-between px-3 pt-[calc(env(safe-area-inset-top)+8px)] pb-2 text-[#efe4c8]">
        <button onClick={onClose} aria-label="Close the page" className="grid h-11 w-11 place-items-center"><X size={24} /></button>
        <div className={`${f.sc} text-[16px]`}>{books[r.book].name} · page {r.page}</div>
        <div className="flex">
          <button aria-label="Zoom out" onClick={() => setZ(Math.max(1, z - 0.5))} className="grid h-11 w-11 place-items-center"><Minus size={20} /></button>
          <button aria-label="Zoom in" onClick={() => setZ(Math.min(2.5, z + 0.5))} className="grid h-11 w-11 place-items-center"><Plus size={20} /></button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-3 pb-6">
        <motion.div animate={{ width: `${z * 100}%` }} className="mx-auto max-w-[min(100%,620px)]" style={{ maxWidth: z > 1 ? "none" : undefined }}>
          <PrintedPage book={r.book} page={r.page} hl={r} w={600} className="!w-full" />
        </motion.div>
        <StandInNote className="mx-auto mt-2 max-w-[620px] text-center !text-[#a99a7f]" />
      </div>
    </motion.div>
  );
}

function RuleScreen({ r0, from }: { r0: Rule; from?: "chat" }) {
  const [r, setR] = useState(r0);
  const [viewing, setViewing] = useState(false);
  const { prev, next } = neighbours(r);
  return (
    <Shell tab={from ? "chats" : "library"} title={r.book === "law" ? `§ ${r.label}` : r.title} back={from ? "Tonight's Chat" : books[r.book].game === "root" ? "Root" : "Slay the Spire"}>
      {from && (
        <div className={`mb-3 flex items-center gap-2 rounded-md border border-[var(--line)] px-3 py-2 ${f.sans} text-[14px]`} style={{ background: "var(--bg-2)" }}>
          <Feather size={15} className="shrink-0 text-[var(--gold)]" />
          <span className="min-w-0 flex-1">Cited in Noa&apos;s answer: <i className={`${f.serif}`}>Defenseless</i></span>
        </div>
      )}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_230px] lg:items-start lg:gap-6">
        <motion.div key={r.key} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.22 }}>
          <Parchment>
            <RuleHead r={r} big />
            <div className="my-3 h-px bg-[var(--page-muted)]/30" />
            <RuleText r={r} onRef={setR} />
          </Parchment>
          {/* phone: the page sits under the Rule */}
          <button onClick={() => setViewing(true)} className="mt-4 flex w-full items-center gap-4 rounded-md border border-[var(--line)] p-3 text-left lg:hidden" style={{ background: "var(--bg-2)" }}>
            <PrintedPage book={r.book} page={r.page} hl={r} w={112} />
            <span className="min-w-0 flex-1">
              <span className={`block ${f.sc} text-[17px] font-bold`}>Page {r.page}</span>
              <span className={`block ${f.sans} text-[14px] leading-snug text-[var(--muted)]`}>See it as printed, with its pictures. The Rule is marked.</span>
              <span className={`mt-1.5 block ${f.sc} text-[14px] text-[var(--gold)]`}>Open the page ›</span>
            </span>
          </button>
          <nav className="mt-4 grid grid-cols-2 gap-2" aria-label="Rules in book order">
            {[prev, next].map((x, i) => x ? (
              <button key={x.key} onClick={() => setR(x)} className={`flex min-h-14 items-center gap-2 rounded-md border border-[var(--line)] px-3 ${i ? "flex-row-reverse text-right" : "text-left"}`}>
                {i ? <ChevronRight size={18} className="shrink-0 text-[var(--gold)]" /> : <ChevronLeft size={18} className="shrink-0 text-[var(--gold)]" />}
                <span className="min-w-0"><Mark r={x} size={14} /><span className={`block truncate ${f.serif} text-[15px]`}>{x.title}</span></span>
              </button>
            ) : <span key={i} />)}
          </nav>
        </motion.div>
        <div className="hidden lg:block lg:sticky lg:top-6">
          <button onClick={() => setViewing(true)} aria-label={`Open page ${r.page} full size`}><PrintedPage book={r.book} page={r.page} hl={r} w={230} /></button>
          <StandInNote className="mt-2" />
        </div>
      </div>
      <div className="mt-2 text-center"><span className={`${f.sans} text-[12px] text-[var(--muted)]`}>{crumbs(r)}</span></div>
      <AnimatePresence>{viewing && <PageViewer r={r} onClose={() => setViewing(false)} />}</AnimatePresence>
    </Shell>
  );
}

export function Option1({ screen }: { screen: string }) {
  const [opened, setOpened] = useState<Rule | null>(null);
  if (opened) return <RuleScreen r0={opened} />;
  const open = (r: Rule) => { setOpened(r); window.scrollTo(0, 0); };
  switch (screen) {
    case "rules": return <GameScreen seg0="rules" rules={<Contents list={rootBooks} initialBook="law" onOpen={open} />} />;
    case "search": return <GameScreen seg0="rules" rules={<Contents list={rootBooks} initialBook="law" initialQ="ambush" onOpen={open} />} />;
    case "none": return <GameScreen seg0="rules" rules={<Contents list={rootBooks} initialBook="law" initialQ="die rolled off the table" onOpen={open} />} />;
    case "rule": return <RuleScreen r0={rule("law:4.3.3")} />;
    case "cite": return <RuleScreen r0={rule("law:4.3.5")} from="chat" />;
    case "sts": return <GameScreen g={byId("slay-the-spire")} seg0="rules" rules={<Contents list={[sts]} initialBook="sts" onOpen={open} />} />;
  }
  return null;
}
