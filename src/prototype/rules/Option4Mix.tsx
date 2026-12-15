"use client";
// PROTOTYPE — Rules option 4 · Mix (#81), Claude's pick when the user asked for "what would best fit the design". Throwaway.
// First screen: option 2's search box and "Cited at this table tonight", then option 1's contents underneath.
// Typing: option 2's suggestions (index terms, Rules with their text, asked before, "Ask it as a Question").
// A Rule: its own screen, like the rest of the navigation (Library › Root › Rule). The Rule's text comes first,
// then its printed page with the Rule marked; tap anywhere on the page to read the Rule printed there (option 3).
// ‹ › step through the Rules in book order. A citation in a Chat opens the same screen with a way back to the Chat.
import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Search, X, ChevronLeft, ChevronRight, Feather, Maximize2 } from "lucide-react";
import { GameScreen } from "../navigation/Option4Mix";
import { Shell } from "../navigation/Option3Ribbon";
import { byId } from "../navigation/data";
import { type Rule, type Book, type BookKey, books, rootBooks, sts, rule, citedTonight, neighbours, pageRules } from "./model";
import { useLiftOnSearch, f, Mark, PrintedPage, StandInNote, RuleText, RuleHead, Parchment, BookSwitch } from "./parts";
import { Tree, PageViewer } from "./Option1Contents";
import { Suggestions } from "./Option2Index";

export const name4 = "Mix (Claude's pick)";

function Landing({ list, initialQ = "", onOpen }: { list: Book[]; initialQ?: string; onOpen: (r: Rule) => void }) {
  const [q, setQ] = useState(initialQ);
  const [bk, setBk] = useState<BookKey>(list.some((b) => b.key === "law") ? "law" : list[0].key);
  const [open, setOpen] = useState(new Set(["law:4", "law:4.3", "sts:12:Combat Round - Player Turn"]));
  const toggle = (k: string) => setOpen((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const { ref: liftRef, onFocus: liftFocus, className: liftClass } = useLiftOnSearch(!!initialQ);
  const typing = q.trim().length > 1;
  const root = list[0].game === "root";
  const asked = root ? citedTonight.slice(0, 4).map((c) => ({ r: rule(c.key), note: `${c.times > 1 ? `${c.times} times · ` : ""}“${c.last}”` })) : list[0].rules.filter((r) => r.text).slice(0, 4).map((r) => ({ r, note: r.path.join(" › ") }));
  return (
    <div>
      <label ref={liftRef} className={`${liftClass} flex h-14 items-center gap-3 rounded-xl border-2 border-[var(--gold)]/60 px-4 focus-within:border-[var(--gold)]`} style={{ background: "var(--bg-2)" }}>
        <Search size={20} className="shrink-0 text-[var(--gold)]" />
        <input onFocus={liftFocus} aria-label="Look up a Rule" value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search"
          placeholder={root ? "Look up a word or a number" : "Look up a word"} className={`min-w-0 flex-1 bg-transparent ${f.serif} text-[19px] outline-none placeholder:text-[var(--muted)]`} />
        {q && <button aria-label="Clear" onClick={() => setQ("")} className="-mr-2 grid h-11 w-11 place-items-center text-[var(--muted)]"><X size={18} /></button>}
      </label>

      <div className="mt-5">
        {typing ? <Suggestions q={q} keys={list.map((b) => b.key)} onOpen={onOpen} /> : (
          <div className="space-y-7">
            <section aria-label={root ? "Cited at this table tonight" : "Asked about before"}>
              <div className={`${f.sc} text-[17px] tracking-wide text-[var(--gold)]`}>{root ? "Cited at this table tonight" : "Asked about before"}</div>
              <ul className="mt-1.5 divide-y divide-[var(--line)] border-y border-[var(--line)]">
                {asked.map(({ r, note }) => (
                  <li key={r.key}>
                    <button onClick={() => onOpen(r)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
                      <span className="w-[62px] shrink-0"><Mark r={r} /></span>
                      <span className="min-w-0 flex-1">
                        <span className={`block ${f.serif} text-[17px] leading-snug`}>{r.title}</span>
                        <span className={`block truncate ${f.sans} text-[13px] text-[var(--muted)]`}>{note}</span>
                      </span>
                      <ChevronRight size={16} className="text-[var(--muted)]" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
            <section aria-label="Contents">
              <div className={`mb-2 flex items-baseline justify-between ${f.sc} text-[17px] tracking-wide text-[var(--gold)]`}>Contents <span className={`${f.sans} text-[13px] text-[var(--muted)]`}>{books[bk].pages} pages</span></div>
              {list.length > 1 && <div className="mb-2"><BookSwitch value={bk} onChange={setBk} list={list} /></div>}
              <Tree nodes={books[bk].tree} open={open} toggle={toggle} onOpen={onOpen} numbered={books[bk].numbered} />
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

function Reader({ r0, from }: { r0: Rule; from?: "chat" }) {
  const [r, setR] = useState(r0);
  const [full, setFull] = useState(false);
  const { prev, next } = neighbours(r);
  const pick = (x: Rule) => { setR(x); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const page = (w: number, cls = "") => (
    <div className={cls}>
      <div className="mb-2 flex items-center justify-between">
        <div className={`${f.sc} text-[13px] tracking-[.14em] text-[var(--muted)]`}>Page {r.page} · {pageRules(r.book, r.page).length} Rules</div>
        <button onClick={() => setFull(true)} className={`flex min-h-11 items-center gap-1.5 px-1 ${f.sc} text-[14px] text-[var(--gold)]`}><Maximize2 size={15} /> Full size</button>
      </div>
      <PrintedPage book={r.book} page={r.page} hl={r} pins={pageRules(r.book, r.page)} onPin={pick} w={w} className="!w-full" />
      <StandInNote className="mt-2" />
      <p className={`mt-1 ${f.sans} text-[13px] text-[var(--muted)]`}>Tap another part of the page to read the Rule printed there.</p>
    </div>
  );
  return (
    <Shell tab={from ? "chats" : "library"} title={r.book === "law" ? `§ ${r.label}` : r.title} back={from ? "Tonight's Chat" : books[r.book].game === "root" ? "Root" : "Slay the Spire"}>
      {from && (
        <div className={`mb-3 flex items-center gap-2 rounded-md border border-[var(--line)] px-3 py-2 ${f.sans} text-[14px]`} style={{ background: "var(--bg-2)" }}>
          <Feather size={15} className="shrink-0 text-[var(--gold)]" /> Cited in Noa&apos;s answer: <i className={f.serif}>Defenseless</i>
        </div>
      )}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_250px] lg:items-start lg:gap-6">
        <div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={r.key} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
              <Parchment>
                <RuleHead r={r} big />
                <div className="my-3 h-px bg-[var(--page-muted)]/30" />
                <RuleText r={r} onRef={pick} />
              </Parchment>
            </motion.div>
          </AnimatePresence>
          <nav className="mt-3 grid grid-cols-2 gap-2" aria-label="Rules in book order">
            {[prev, next].map((x, i) => x ? (
              <button key={x.key} onClick={() => pick(x)} className={`flex min-h-14 items-center gap-2 rounded-md border border-[var(--line)] px-3 ${i ? "flex-row-reverse text-right" : "text-left"}`}>
                {i ? <ChevronRight size={18} className="shrink-0 text-[var(--gold)]" /> : <ChevronLeft size={18} className="shrink-0 text-[var(--gold)]" />}
                <span className="min-w-0"><Mark r={x} size={14} /><span className={`block truncate ${f.serif} text-[15px]`}>{x.title}</span></span>
              </button>
            ) : <span key={i} />)}
          </nav>
          {page(600, "mt-6 lg:hidden")}
        </div>
        {page(250, "hidden lg:block lg:sticky lg:top-6")}
      </div>
      <AnimatePresence>{full && <PageViewer r={r} onClose={() => setFull(false)} />}</AnimatePresence>
    </Shell>
  );
}

export function Option4({ screen }: { screen: string }) {
  const [opened, setOpened] = useState<Rule | null>(null);
  if (opened) return <Reader key={opened.key} r0={opened} />;
  const open = (r: Rule) => { setOpened(r); window.scrollTo(0, 0); };
  switch (screen) {
    case "rules": return <GameScreen seg0="rules" rules={<Landing list={rootBooks} onOpen={open} />} />;
    case "search": return <GameScreen seg0="rules" rules={<Landing list={rootBooks} initialQ="ambush" onOpen={open} />} />;
    case "none": return <GameScreen seg0="rules" rules={<Landing list={rootBooks} initialQ="die rolled off the table" onOpen={open} />} />;
    case "rule": return <Reader r0={rule("law:4.3.3")} />;
    case "cite": return <Reader r0={rule("law:4.3.5")} from="chat" />;
    case "sts": return <GameScreen g={byId("slay-the-spire")} seg0="rules" rules={<Landing list={[sts]} onOpen={open} />} />;
  }
  return null;
}
