"use client";
// PROTOTYPE — pieces shared by the three Rules options (#81). Throwaway.
import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { ScrollText, ArrowUpRight, Link2 } from "lucide-react";
import { f, TaperRule } from "../navigation/kit";
import { type Rule, type Book, type BookKey, books, region, pageMarks, rule as getRule, queryWords } from "./model";

export { f };

/* Highlight the words of a query inside a string. */
export function Hl({ text, q }: { text: string; q?: string }) {
  const ws = q ? queryWords(q).map((w) => w.replace(/(ing|ed|es|s)$/, "")).filter((w) => w.length > 1) : [];
  if (!ws.length) return <>{text}</>;
  const re = new RegExp(`\\b(${ws.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})[a-z]*`, "gi");
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    parts.push(text.slice(last, m.index));
    parts.push(<mark key={m.index} className="rounded-[2px] bg-[var(--gold)]/30 px-0.5 text-inherit">{m[0]}</mark>);
    last = (m.index ?? 0) + m[0].length;
  }
  parts.push(text.slice(last));
  return <>{parts}</>;
}

export const bookOf = (r: Rule) => books[r.book];
export function where(r: Rule) {
  return r.book === "law" ? `${books.law.short} · § ${r.label} · p.${r.page}` : `${bookOf(r).short} · p.${r.page}`;
}
export function crumbs(r: Rule) {
  if (r.book === "law") return r.pathLabels.map((l, i) => `${l} ${r.path[i]}`).join(" › ");
  return r.path.join(" › ");
}
/* The label shown in front of a Rule: its number in the Law, its page elsewhere. */
export function Mark({ r, size = 15, tone = "dark" }: { r: Rule; size?: number; tone?: "dark" | "page" }) {
  return (
    <span className={`${f.sc} font-bold tabular-nums ${tone === "page" ? "text-[var(--blood)]" : "text-[var(--gold)]"}`} style={{ fontSize: size }}>
      {r.book === "law" ? `§ ${r.label}` : `p. ${r.page}`}
    </span>
  );
}

/* ── The printed page, drawn as a stand-in. Real positions of every heading and clause; body text as rules.
   The app shows the real page image here (#10); this prototype doesn't reproduce the Rulebook. ── */
export function PrintedPage({ book, page, hl, pins, onPin, q, w = 300, hits, className = "" }: {
  book: BookKey; page: number; hl?: Rule; pins?: Rule[]; onPin?: (r: Rule) => void; q?: string; w?: number; hits?: Rule[]; className?: string;
}) {
  const marks = pageMarks(book, page);
  const reg = hl && hl.page === page ? region(hl) : undefined;
  const lines: { col: number; y: number; w: number }[] = [];
  for (const col of [0, 1]) {
    const ys = marks.filter((m) => m.col === col).map((m) => m.y);
    for (let y = 0.06; y < 0.93; y += 0.0165) {
      if (ys.some((my) => y > my - 0.012 && y < my + 0.022)) continue;
      lines.push({ col, y, w: 0.62 + ((y * 977 + col * 13) % 0.3) });
    }
  }
  const isLaw = book === "law";
  return (
    <figure className={`relative shrink-0 overflow-hidden rounded-[3px] shadow-[0_10px_34px_rgba(0,0,0,.5)] grain ${className}`} style={{ width: w, aspectRatio: "8.5 / 11", background: "#efe4c8", color: "#2a1d10" }} aria-label={`Page ${page} of ${books[book].name}${hl ? `, with ${hl.book === "law" ? hl.label : hl.title} marked` : ""}`}>
      {reg && hl && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5, delay: 0.15 }}
          className="absolute rounded-[2px]" style={{ left: hl.col ? "50.5%" : "5%", width: "44.5%", top: `${reg.top * 100}%`, height: `${(reg.bottom - reg.top) * 100}%`, background: "rgba(178,58,47,.13)", boxShadow: "inset 3px 0 0 #b23a2f" }} />
      )}
      {lines.map((l, i) => (
        <div key={i} className="absolute h-[0.55%] rounded-full" style={{ left: `${(l.col ? 52 : 6.5) + 0}%`, width: `${l.w * 41}%`, top: `${l.y * 100}%`, background: "rgba(60,40,20,.22)" }} />
      ))}
      {marks.map((m, i) => {
        const big = m.kind === "s";
        const mid = m.kind === "h";
        const fs = Math.max(5, w * (big ? 0.034 : mid ? 0.027 : 0.022));
        return (
          <div key={i} className={`absolute truncate ${f.sc} leading-none`} style={{ left: m.col ? "52%" : "6.5%", width: "42%", top: `${m.y * 100}%`, fontSize: fs, fontWeight: big || mid ? 700 : 600, color: big ? "#7a2a20" : "#3a2814", opacity: m.kind === "i" || m.kind === "a" ? 0.6 : 1 }}>
            {isLaw && m.kind !== "s" ? <span className="mr-1 text-[#7a2a20]">{m.label}</span> : null}
            {isLaw && m.kind === "s" ? `${m.label}. ${m.title}` : m.title}
          </div>
        );
      })}
      {hits?.filter((r) => r.page === page).map((r) => (
        <span key={r.key} className="absolute h-[2.2%] w-[1.6%] rounded-full bg-[#d9ab4f] shadow" style={{ left: r.col ? "49.4%" : "3.6%", top: `${r.y * 100}%` }} aria-hidden />
      ))}
      {pins?.map((r) => {
        const g = region(r);
        return (
          <button key={r.key} onClick={() => onPin?.(r)} aria-label={`${r.book === "law" ? r.label + " " : ""}${r.title}`} aria-pressed={hl?.key === r.key}
            className="absolute rounded-[2px] outline-none transition-colors hover:bg-[#b23a2f]/10 focus-visible:ring-2 focus-visible:ring-[#b23a2f]"
            style={{ left: r.col ? "50.5%" : "5%", width: "44.5%", top: `${g.top * 100}%`, height: `${Math.max(0.02, g.bottom - g.top) * 100}%` }} />
        );
      })}
      <div className={`absolute inset-x-0 bottom-[2.5%] text-center ${f.sc} text-[#6e5a40]`} style={{ fontSize: Math.max(7, w * 0.026) }}>{page}</div>
      {q !== undefined && null}
    </figure>
  );
}
export function StandInNote({ className = "" }: { className?: string }) {
  return <p className={`${f.sans} text-[12px] leading-snug text-[var(--muted)] ${className}`}>Stand-in page: real headings in their real places. The app shows the page image itself.</p>;
}

/* ── A Rule on parchment: number, title, path, text, sub-clauses, links. ── */
export function RuleText({ r, q, compact, onRef }: { r: Rule; q?: string; compact?: boolean; onRef?: (r: Rule) => void }) {
  return (
    <div>
      {r.text ? (
        <p className={`${f.serif} ${compact ? "text-[17px]" : "text-[19px]"} leading-relaxed`}><Hl text={r.text} q={q} /></p>
      ) : (
        <div className="space-y-2 py-1" aria-label="The Rule's text, as imported">
          {[0.96, 0.88, 0.93, 0.6].slice(0, compact ? 3 : 4).map((w, i) => <div key={i} className="h-[11px] rounded-full bg-[var(--page-muted)]/25" style={{ width: `${w * 100}%` }} />)}
        </div>
      )}
      {r.subs.length > 0 && (
        <ul className="mt-3 space-y-1.5 border-l-2 border-[var(--blood)]/30 pl-3">
          {r.subs.map((s) => (
            <li key={s.mark} className={`${f.serif} text-[16px] leading-snug`}><b className={`${f.sc} mr-1.5 text-[var(--blood)]`}>{s.mark}</b><Hl text={s.title} q={q} /></li>
          ))}
        </ul>
      )}
      {r.example && <div className={`mt-3 ${f.sans} text-[14px] text-[var(--page-muted)]`}><ScrollText size={14} className="mr-1 inline" />Includes <i>{r.example}</i></div>}
      <div className={`mt-3 ${f.sans} text-[12.5px] leading-snug text-[var(--page-muted)]`}>
        {r.text ? <>Paraphrased from the Host-checked test set ({r.rows?.join(", ")}). The app shows the Rulebook&apos;s own words.</> : <>The Rule&apos;s own words go here. This prototype doesn&apos;t reproduce the Rulebook.</>}
      </div>
      {r.refs && r.refs.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {r.refs.map((k) => {
            const t = getRule(k);
            return (
              <button key={k} onClick={() => onRef?.(t)} className="flex min-h-11 items-center gap-1.5 rounded-sm border border-[var(--page-muted)]/40 bg-black/[.03] px-2.5 text-left">
                <Link2 size={14} className="text-[var(--blood)]" />
                <span className={`${f.sc} text-[14px] font-bold text-[var(--blood)]`}>{t.book === "law" ? `§ ${t.label}` : `${books[t.book].short} p.${t.page}`}</span>
                <span className={`${f.sans} text-[13px] text-[var(--page-muted)]`}>{t.title}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function RuleHead({ r, q, big }: { r: Rule; q?: string; big?: boolean }) {
  return (
    <div>
      <div className={`${f.sans} text-[13px] leading-snug text-[var(--page-muted)]`}>{crumbs(r) || books[r.book].name}</div>
      <h2 className={`mt-1 ${f.sc} ${big ? "text-[28px]" : "text-[23px]"} font-bold leading-[1.1] text-[var(--page-ink)]`}>
        {r.book === "law" && <span className="mr-2 text-[var(--blood)] tabular-nums">{r.label}</span>}
        <Hl text={r.title} q={q} />
      </h2>
      <div className={`mt-1 flex items-center gap-1.5 ${f.sc} text-[13px] tracking-wider text-[var(--page-muted)]`}>{books[r.book].name} · page {r.page}</div>
    </div>
  );
}

export function Parchment({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-sm px-4 py-4 sm:px-6 shadow-[0_14px_40px_rgba(0,0,0,.45)] grain ${className}`} style={{ background: "var(--page)", color: "var(--page-ink)" }}>{children}</div>;
}
export { TaperRule };

/* Which Rulebook: a two-way switch for Root. */
export function BookSwitch({ value, onChange, list }: { value: BookKey; onChange: (k: BookKey) => void; list: Book[] }) {
  return (
    <div role="tablist" aria-label="Rulebook" className="grid gap-1 rounded-lg border border-[var(--line)] p-1" style={{ gridTemplateColumns: `repeat(${list.length}, 1fr)`, background: "var(--bg-2)" }}>
      {list.map((b) => (
        <button key={b.key} role="tab" aria-selected={value === b.key} onClick={() => onChange(b.key)}
          className={`relative flex min-h-11 flex-col items-center justify-center rounded-md px-2 py-1 ${value === b.key ? "text-[var(--gold-ink)]" : "text-[var(--ink)]"}`}>
          {value === b.key && <motion.span layoutId="bookswitch" className="absolute inset-0 rounded-md bg-[var(--gold)]" transition={{ type: "spring", damping: 30, stiffness: 400 }} />}
          <span className={`relative ${f.sc} text-[15px] font-bold leading-tight`}>{b.name}</span>
          <span className={`relative ${f.sans} text-[12px] ${value === b.key ? "opacity-80" : "text-[var(--muted)]"}`}>{b.ruleCount} Rules{b.numbered ? " · numbered" : ""}</span>
        </button>
      ))}
    </div>
  );
}

export function OpenPageButton({ r, onClick }: { r: Rule; onClick?: () => void }) {
  return (
    <button onClick={onClick} className={`flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--blood)]/50 px-3.5 ${f.sc} text-[14px] font-bold text-[var(--blood)]`}>
      Page {r.page} <ArrowUpRight size={15} />
    </button>
  );
}

/* Searching on a phone: lift the field to just under the Game's section tabs, so results have the screen. */
export function useLiftOnSearch(active: boolean) {
  const ref = useRef<HTMLLabelElement>(null);
  useEffect(() => {
    if (active && window.matchMedia("(max-width: 1023px)").matches) ref.current?.scrollIntoView({ block: "start" });
  }, [active]);
  const onFocus = () => { if (window.matchMedia("(max-width: 1023px)").matches) ref.current?.scrollIntoView({ block: "start", behavior: "smooth" }); };
  return { ref, onFocus, className: "scroll-mt-[calc(env(safe-area-inset-top)+124px)] lg:scroll-mt-[72px]" };
}
