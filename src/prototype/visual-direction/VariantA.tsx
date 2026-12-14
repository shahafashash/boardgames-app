"use client";
// PROTOTYPE — Direction A · Candlelit Tome (D&D, Slay the Spire, Blood Rage, Talisman).
import { motion } from "motion/react";
import { BookOpen, Dices, Library, Swords, Search, Send, ChevronLeft, ScrollText, Plus, Feather } from "lucide-react";
import { games, root, rootDocs, rootChats, chat, tonight, type Game } from "./data";

export const nameA = "Candlelit Tome";

const jewel = ["#5b1f1c", "#1f3a33", "#2b2a52", "#4a3417", "#3b1f40", "#1e3346", "#43321f"];
const hash = (s: string) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0);

export function Crest({ g, size = 56 }: { g: Game; size?: number }) {
  const bg = jewel[hash(g.id) % jewel.length];
  return (
    <div
      className="relative shrink-0 grid place-items-center"
      style={{ width: size, height: size * 1.18 }}
      aria-hidden
    >
      <svg viewBox="0 0 100 118" className="absolute inset-0 h-full w-full drop-shadow-[0_2px_6px_rgba(0,0,0,.45)]">
        <path d="M6 6h88v62c0 26-22 40-44 46C28 108 6 94 6 68Z" fill={bg} stroke="var(--gold)" strokeWidth="3" />
        <path d="M14 14h72v52c0 21-18 33-36 38-18-5-36-17-36-38Z" fill="none" stroke="var(--gold)" strokeOpacity=".45" strokeWidth="1.2" />
      </svg>
      <span className="relative -mt-2 font-[family-name:var(--font-tome-sc)] font-bold text-[#f1d68f]" style={{ fontSize: size * 0.46 }}>
        {g.name[0]}
      </span>
    </div>
  );
}

export function Flourish() {
  return (
    <svg viewBox="0 0 240 12" className="h-3 w-48 text-[var(--gold)]" aria-hidden>
      <path d="M0 6h96M144 6h96" stroke="currentColor" strokeWidth="1" />
      <path d="M120 1l5 5-5 5-5-5z" fill="currentColor" />
      <circle cx="104" cy="6" r="1.6" fill="currentColor" />
      <circle cx="136" cy="6" r="1.6" fill="currentColor" />
    </svg>
  );
}

export function TaperRule() {
  return <div className="h-[3px] my-2" style={{ background: "linear-gradient(90deg, var(--blood), transparent)" }} />;
}

function Shell({ children, active, title }: { children: React.ReactNode; active: string; title: string }) {
  const nav = [
    { k: "library", label: "Library", icon: Library },
    { k: "pick", label: "Pick", icon: Dices },
    { k: "playing", label: "Now Playing", icon: Swords },
  ];
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_1fr]" style={{ background: "radial-gradient(ellipse at 50% -10%, var(--glow), transparent 60%), var(--bg)", color: "var(--ink)" }}>
      {/* laptop: table of contents */}
      <aside className="hidden lg:flex flex-col gap-1 border-r border-[var(--line)] px-6 py-8 sticky top-0 h-dvh">
        <div className="font-[family-name:var(--font-tome-sc)] text-[28px] font-bold tracking-wide text-[var(--gold)]">Game Night</div>
        <div className="mb-6 font-[family-name:var(--font-tome)] italic text-[var(--muted)]">Tonight · {tonight.playing} at the table</div>
        {nav.map((n) => (
          <a key={n.k} className={`flex items-center gap-3 rounded-md px-3 py-2.5 font-[family-name:var(--font-tome-sc)] text-[17px] tracking-wide ${active === n.k ? "bg-[var(--bg-2)] text-[var(--gold)] ring-1 ring-[var(--line)]" : "text-[var(--muted)] hover:text-[var(--ink)]"}`}>
            <n.icon size={18} strokeWidth={1.6} /> {n.label}
          </a>
        ))}
        <div className="mt-auto flex items-center gap-3 border-t border-[var(--line)] pt-4">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-[var(--seal)] font-[family-name:var(--font-tome-sc)] font-bold text-[#f6dcc0]">S</div>
          <div className="font-[family-name:var(--font-tome-sans)] text-sm">{tonight.member}<div className="text-[var(--muted)] text-xs">Signed in · 7 h left</div></div>
        </div>
      </aside>

      <div className="min-w-0 pb-[calc(env(safe-area-inset-bottom)+150px)] lg:pb-16">
        <header className="lg:hidden sticky top-0 z-20 flex items-center justify-between border-b border-[var(--line)] px-4 pt-[calc(env(safe-area-inset-top)+10px)] pb-2.5 backdrop-blur" style={{ background: "color-mix(in srgb, var(--bg) 88%, transparent)" }}>
          <span className="font-[family-name:var(--font-tome-sc)] text-[20px] font-bold tracking-wide text-[var(--gold)]">{title}</span>
          <div className="grid h-9 w-9 place-items-center rounded-full bg-[var(--seal)] font-[family-name:var(--font-tome-sc)] font-bold text-[#f6dcc0]" aria-label="Signed in as Shahaf">S</div>
        </header>
        {children}
      </div>

      {/* phone: bottom tabs */}
      <nav className="lg:hidden fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-[var(--line)] pb-[env(safe-area-inset-bottom)]" style={{ background: "var(--bg-2)" }}>
        {nav.map((n) => (
          <a key={n.k} className={`flex h-16 flex-col items-center justify-center gap-1 font-[family-name:var(--font-tome-sc)] text-[13px] tracking-wide ${active === n.k ? "text-[var(--gold)]" : "text-[var(--muted)]"}`}>
            <n.icon size={21} strokeWidth={1.6} />
            {n.label}
          </a>
        ))}
      </nav>
    </div>
  );
}

function LibraryA() {
  return (
    <Shell active="library" title="The Library">
      <div className="mx-auto max-w-5xl px-4 lg:px-10 pt-6 lg:pt-12">
        <div className="hidden lg:block">
          <h1 className="font-[family-name:var(--font-tome-sc)] text-[44px] font-bold leading-none tracking-wide">The Library</h1>
          <div className="mt-3"><Flourish /></div>
        </div>
        <p className="font-[family-name:var(--font-tome)] italic text-[17px] text-[var(--muted)] lg:mt-3">Seven games on the shelf. Five of you at the table tonight.</p>

        <div className="mt-5 flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
          {["Fits 5", "Under an hour", "Rulebook ready", "Co-op"].map((f, i) => (
            <button key={f} className={`h-11 shrink-0 rounded-full border px-4 font-[family-name:var(--font-tome-sc)] text-[15px] tracking-wide ${i === 0 ? "border-[var(--gold)] bg-[var(--gold)] text-[var(--gold-ink)]" : "border-[var(--line)] text-[var(--ink)]"}`}>{f}</button>
          ))}
        </div>

        <ul className="mt-6 grid gap-3 lg:grid-cols-2">
          {games.map((g, i) => (
            <motion.li key={g.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
              className={`flex items-center gap-4 rounded-lg border border-[var(--line)] p-3 pr-4 ${g.fits ? "" : "opacity-55"}`} style={{ background: "var(--bg-2)" }}>
              <Crest g={g} />
              <div className="min-w-0 flex-1">
                <div className="font-[family-name:var(--font-tome)] text-[21px] font-bold leading-tight">{g.name}</div>
                <div className="mt-1 font-[family-name:var(--font-tome-sans)] text-[14px] text-[var(--muted)]">{g.players} players · {g.time} · weight {g.weight.toFixed(1)}</div>
              </div>
              {g.rulebook && (
                <span className="flex items-center gap-1 font-[family-name:var(--font-tome-sc)] text-[12px] tracking-wider text-[var(--gold)]"><ScrollText size={15} /> Rules</span>
              )}
            </motion.li>
          ))}
        </ul>
        <button className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--gold)] font-[family-name:var(--font-tome-sc)] text-[16px] tracking-wide text-[var(--gold)] lg:w-auto lg:px-6">
          <Plus size={18} /> Add a game
        </button>
      </div>
    </Shell>
  );
}

function StatBlock() {
  const rows = [
    ["Players", root.players + " (best 4)"],
    ["Time", root.time],
    ["Weight", root.weight.toFixed(1) + " / 5"],
    ["Modes", root.modes.join(", ")],
  ];
  return (
    <div className="rounded-sm p-4 shadow-[0_10px_30px_rgba(0,0,0,.35)] grain" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
      <div className="font-[family-name:var(--font-tome-sc)] text-[26px] font-bold leading-none text-[var(--blood)]">Root</div>
      <div className="font-[family-name:var(--font-tome)] italic text-[15px] text-[var(--page-muted)]">A Game of Woodland Might and Right</div>
      <TaperRule />
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 font-[family-name:var(--font-tome-sans)] text-[15px]">
        {rows.map(([k, v]) => (
          <div key={k}><dt className="inline font-bold text-[var(--blood)]">{k} </dt><dd className="inline">{v}</dd></div>
        ))}
      </dl>
      <TaperRule />
      <div className="font-[family-name:var(--font-tome-sans)] text-[15px]"><b className="text-[var(--blood)]">Expansions </b>{root.expansions!.join(" · ")}</div>
    </div>
  );
}

function AskBar({ placeholder }: { placeholder: string }) {
  return (
    <div className="flex items-center gap-2 rounded-full border border-[var(--gold)]/60 pl-5 pr-1.5 h-14" style={{ background: "var(--bg-2)", boxShadow: "0 0 0 4px var(--glow)" }}>
      <Feather size={18} className="text-[var(--gold)] shrink-0" />
      <input aria-label="Ask a Question" placeholder={placeholder} className="min-w-0 flex-1 bg-transparent font-[family-name:var(--font-tome)] text-[17px] italic outline-none placeholder:text-[var(--muted)]" />
      <button aria-label="Ask" className="grid h-11 w-11 place-items-center rounded-full bg-[var(--gold)] text-[var(--gold-ink)]"><Send size={18} /></button>
    </div>
  );
}

function GameA() {
  return (
    <Shell active="library" title="Root">
      <div className="mx-auto max-w-5xl px-4 lg:px-10 pt-5 lg:pt-10">
        <a className="hidden lg:inline-flex items-center gap-1 font-[family-name:var(--font-tome-sc)] text-[var(--muted)]"><ChevronLeft size={16} /> The Library</a>
        <div className="mt-2 flex items-center gap-4">
          <Crest g={root} size={84} />
          <div>
            <h1 className="font-[family-name:var(--font-tome-sc)] text-[40px] lg:text-[56px] font-bold leading-none tracking-wide">Root</h1>
            <div className="mt-2 font-[family-name:var(--font-tome)] italic text-[17px] text-[var(--muted)]">A Game of Woodland Might and Right</div>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="order-2 lg:order-1 space-y-6">
            <AskBar placeholder="Ask about Root…" />
            <section>
              <h2 className="font-[family-name:var(--font-tome-sc)] text-[20px] tracking-wide text-[var(--gold)]">Chronicle of rulings</h2>
              <ul className="mt-2 divide-y divide-[var(--line)] border-y border-[var(--line)]">
                {rootChats.map((c) => (
                  <li key={c.title} className="py-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="rounded-sm bg-[var(--seal)] px-2 py-0.5 font-[family-name:var(--font-tome-sc)] text-[13px] font-bold tracking-wide text-[#f8e3cc]">{c.verdict}</span>
                      <span className="font-[family-name:var(--font-tome-sans)] text-[13px] text-[var(--muted)]">{c.by} · {c.when}</span>
                    </div>
                    <p className="mt-1.5 font-[family-name:var(--font-tome)] text-[17px] leading-snug">{c.title}</p>
                  </li>
                ))}
              </ul>
            </section>
          </div>
          <div className="order-1 lg:order-2 space-y-4">
            <StatBlock />
            <div className="rounded-lg border border-[var(--line)] p-4" style={{ background: "var(--bg-2)" }}>
              <h2 className="flex items-center gap-2 font-[family-name:var(--font-tome-sc)] text-[18px] tracking-wide text-[var(--gold)]"><BookOpen size={17} /> The Rulebook</h2>
              {rootDocs.map((d) => (
                <div key={d.name} className="mt-2 flex justify-between font-[family-name:var(--font-tome-sans)] text-[15px]"><span>{d.name}</span><span className="text-[var(--muted)]">{d.rules} Rules</span></div>
              ))}
              <button className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-md border border-[var(--line)] font-[family-name:var(--font-tome-sc)] tracking-wide"><Search size={16} /> Browse the Rules</button>
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}

export function Seal({ text }: { text: string }) {
  return (
    <div className="relative grid h-[74px] w-[74px] shrink-0 place-items-center rotate-[-8deg]" aria-hidden>
      <svg viewBox="0 0 100 100" className="absolute inset-0">
        <path d="M50 3c6 0 8 5 14 6s11-2 15 2 1 10 4 15 8 7 8 13-5 8-6 14 2 11-2 15-10 1-15 4-7 8-13 8-8-5-14-6-11 2-15-2-1-10-4-15-8-7-8-13 5-8 6-14-2-11 2-15 10-1 15-4 7-8 13-8Z" fill="var(--seal)" />
        <circle cx="50" cy="50" r="33" fill="none" stroke="#f3c9a8" strokeOpacity=".5" strokeWidth="1.5" />
      </svg>
      <span className="relative font-[family-name:var(--font-tome)] text-[34px] font-bold leading-none text-[#fbe5cf]">{text}</span>
    </div>
  );
}

function ChatA() {
  return (
    <Shell active="playing" title="Root · Rulings">
      <div className="mx-auto max-w-3xl px-4 lg:px-10 pt-5 lg:pt-10">
        <div className="flex items-center gap-3">
          <Crest g={root} size={40} />
          <div>
            <div className="font-[family-name:var(--font-tome-sc)] text-[22px] font-bold tracking-wide">Rulings at the table</div>
            <div className="font-[family-name:var(--font-tome-sans)] text-[13px] text-[var(--muted)]">Root · from Learning to Play and The Law of Root</div>
          </div>
        </div>

        <div className="mt-6 space-y-7">
          {chat.map((t, i) => (
            <motion.article key={i} initial={{ opacity: 0, y: 14, rotate: -0.4 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ delay: i * 0.12, type: "spring", stiffness: 140, damping: 18 }}>
              <div className="mb-2 flex items-baseline gap-2 pl-1">
                <span className="font-[family-name:var(--font-tome-sc)] text-[13px] tracking-wider text-[var(--gold)]">{t.by} asks</span>
              </div>
              <p className="pl-1 font-[family-name:var(--font-tome)] text-[21px] italic leading-snug">&ldquo;{t.question}&rdquo;</p>

              <div className="relative mt-3 rounded-sm px-5 pt-5 pb-4 shadow-[0_14px_40px_rgba(0,0,0,.4)] grain" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
                {t.streaming ? (
                  <>
                    <div className="mb-2 font-[family-name:var(--font-tome-sc)] text-[13px] tracking-wider text-[var(--page-muted)]">Consulting the Law of Root · 6 Rules found</div>
                    <p className="caret font-[family-name:var(--font-tome)] text-[18px] leading-relaxed">{t.answer}</p>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-4">
                      <Seal text="§" />
                      <div className="font-[family-name:var(--font-tome-sc)] text-[30px] font-extrabold leading-none text-[var(--blood)]">{t.verdict}.</div>
                    </div>
                    <TaperRule />
                    <p className="font-[family-name:var(--font-tome)] text-[18px] leading-relaxed">
                      <span className="float-left mr-0.5 mt-1 font-[family-name:var(--font-tome-sc)] text-[44px] font-bold leading-[0.8] text-[var(--blood)]">{t.answer[0]}</span>
                      {t.answer.slice(1)}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {t.cites.map((c) => (
                        <button key={c.label + t.by} className="group flex min-h-11 items-center gap-2 rounded-sm border border-[var(--page-muted)]/40 bg-black/[.03] px-3 py-1.5 text-left">
                          <span className="font-[family-name:var(--font-tome-sc)] text-[15px] font-bold text-[var(--blood)]">§ {c.label}</span>
                          <span className="font-[family-name:var(--font-tome-sans)] text-[13px] leading-tight text-[var(--page-muted)] max-w-[220px]">{c.gist}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </motion.article>
          ))}
        </div>

        <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+76px)] lg:bottom-6 mt-8">
          <AskBar placeholder="Ask a follow-up…" />
        </div>
      </div>
    </Shell>
  );
}

export function VariantA({ screen }: { screen: string }) {
  if (screen === "game") return <GameA />;
  if (screen === "chat") return <ChatA />;
  return <LibraryA />;
}
