"use client";
// PROTOTYPE — Direction C · Player Board (Codenames, Here to Slay; printed cardboard, punch-out tokens).
import { motion } from "motion/react";
import { LayoutGrid, Dices, Play, ArrowUp, ChevronLeft, Plus, Minus, BookOpen } from "lucide-react";
import { games, root, rootDocs, rootChats, chat, tonight, type Game } from "./data";

export const nameC = "Player Board";

const suits = ["var(--red)", "var(--blue)", "var(--yellow)", "var(--teal)"];
const hash = (s: string) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0);
const initials = (n: string) => n.split(/\s+/).filter((w) => !/^(the|to|of)$/i.test(w)).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

const wide = { fontStretch: "125%" } as const;
const narrow = { fontStretch: "62%" } as const;
const card = "rounded-[14px] border-[2.5px] border-[var(--edge)] bg-[var(--card)] shadow-[4px_4px_0_var(--shadow)]";
const press = "active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_var(--shadow)] transition-transform";

function Token({ g, size = 88 }: { g: Game; size?: number }) {
  const c = suits[hash(g.id) % suits.length];
  return (
    <div className="relative grid shrink-0 place-items-center rounded-full border-[2.5px] border-[var(--edge)] shadow-[3px_3px_0_var(--shadow)]" style={{ width: size, height: size, background: c }} aria-hidden>
      <div className="absolute inset-[6px] rounded-full border-2 border-dashed border-black/25" />
      <span className="font-[family-name:var(--font-board)] font-black leading-none text-[var(--on-accent)]" style={{ ...wide, fontSize: size * 0.32 }}>{initials(g.name)}</span>
    </div>
  );
}

function Shell({ children, active }: { children: React.ReactNode; active: string }) {
  const nav = [
    { k: "library", label: "Library", icon: LayoutGrid, c: "var(--blue)" },
    { k: "pick", label: "Pick", icon: Dices, c: "var(--yellow)" },
    { k: "playing", label: "Root", icon: Play, c: "var(--red)" },
  ];
  return (
    <div className="min-h-dvh font-[family-name:var(--font-board)]" style={{ background: "var(--bg)", color: "var(--ink)", backgroundImage: "radial-gradient(color-mix(in srgb, var(--ink) 9%, transparent) 1.2px, transparent 1.2px)", backgroundSize: "18px 18px" }}>
      <header className="sticky top-0 z-20 border-b-[2.5px] border-[var(--edge)] bg-[var(--card)] pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 lg:px-8 h-14">
          <span className="text-[19px] font-black uppercase tracking-tight" style={wide}>Game&nbsp;Night</span>
          <nav className="ml-6 hidden lg:flex gap-2" aria-label="Sections">
            {nav.map((n) => (
              <a key={n.k} className={`flex h-10 items-center gap-2 rounded-full border-[2.5px] border-[var(--edge)] px-4 text-[14px] font-extrabold uppercase ${active === n.k ? "shadow-[3px_3px_0_var(--shadow)]" : "border-transparent opacity-70"}`} style={active === n.k ? { background: n.c, color: "var(--on-accent)" } : {}}>
                <n.icon size={16} strokeWidth={2.5} /> {n.k === "playing" ? "Now playing: Root" : n.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden sm:block text-[14px] font-bold">{tonight.member}</span>
            <span className="grid h-9 w-9 place-items-center rounded-full border-[2.5px] border-[var(--edge)] bg-[var(--yellow)] text-[15px] font-black text-[#121212]">S</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 lg:px-8 pt-5 pb-[calc(env(safe-area-inset-bottom)+170px)] lg:pb-16">{children}</main>

      {/* phone: chunky dock */}
      <nav className="lg:hidden fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+10px)] z-30 grid grid-cols-3 gap-2 rounded-[18px] border-[2.5px] border-[var(--edge)] bg-[var(--card)] p-2 shadow-[4px_4px_0_var(--shadow)]">
        {nav.map((n) => (
          <a key={n.k} className={`flex h-12 items-center justify-center gap-1.5 rounded-[11px] text-[14px] font-extrabold uppercase ${active === n.k ? "border-2 border-[var(--edge)]" : "opacity-70"}`} style={active === n.k ? { background: n.c, color: "var(--on-accent)" } : {}}>
            <n.icon size={17} strokeWidth={2.5} /> {n.label}
          </a>
        ))}
      </nav>
    </div>
  );
}

function LibraryC() {
  return (
    <Shell active="library">
      <div className={`${card} flex items-center gap-4 p-4`}>
        <div className="flex-1">
          <div className="text-[12px] font-extrabold uppercase tracking-[.12em] text-[var(--muted)]">Tonight</div>
          <div className="text-[22px] font-black uppercase leading-tight" style={wide}>Playing</div>
        </div>
        <button aria-label="Fewer players" className={`grid h-11 w-11 place-items-center rounded-full border-[2.5px] border-[var(--edge)] shadow-[2px_2px_0_var(--shadow)] ${press}`}><Minus size={18} strokeWidth={3} /></button>
        <div className="w-14 text-center text-[44px] font-black leading-none tabular-nums" style={narrow}>{tonight.playing}</div>
        <button aria-label="More players" className={`grid h-11 w-11 place-items-center rounded-full border-[2.5px] border-[var(--edge)] bg-[var(--yellow)] text-[#121212] shadow-[2px_2px_0_var(--shadow)] ${press}`}><Plus size={18} strokeWidth={3} /></button>
      </div>

      <div className="mt-6 flex items-end justify-between">
        <h1 className="text-[34px] lg:text-[48px] font-black uppercase leading-none tracking-tight" style={wide}>Library</h1>
        <span className="text-[15px] font-bold text-[var(--muted)]">4 of 7 fit</span>
      </div>
      <div className="mt-4 flex gap-2 overflow-x-auto -mx-4 px-4 pb-2">
        {["Fits 5", "< 1 hour", "Rulebook", "Co-op"].map((f, i) => (
          <button key={f} className={`h-11 shrink-0 rounded-full border-[2.5px] border-[var(--edge)] px-4 text-[14px] font-extrabold uppercase ${i === 0 ? "bg-[var(--ink)] text-[var(--bg)]" : "bg-[var(--card)]"}`}>{f}</button>
        ))}
      </div>

      <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {games.map((g, i) => (
          <motion.li key={g.id} initial={{ opacity: 0, scale: 0.9, rotate: -3 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ delay: i * 0.04, type: "spring", stiffness: 260, damping: 18 }}
            className={`${card} ${press} flex flex-col items-center p-4 text-center ${g.fits ? "" : "opacity-45 grayscale-[.6]"}`}>
            <Token g={g} size={76} />
            <div className="mt-3 text-[17px] font-extrabold uppercase leading-tight" style={{ fontStretch: "100%" }}>{g.name}</div>
            <div className="mt-2 flex gap-1.5 text-[13px] font-bold">
              <span className="rounded-md border-2 border-[var(--edge)] px-1.5">{g.players}</span>
              <span className="rounded-md border-2 border-[var(--edge)] px-1.5">{g.time.replace(" min", "′")}</span>
            </div>
            {g.rulebook && <div className="mt-2 text-[11px] font-black uppercase tracking-wider text-[var(--teal)]">● Rulebook</div>}
          </motion.li>
        ))}
        <li className="grid min-h-[190px] place-items-center rounded-[14px] border-[2.5px] border-dashed border-[var(--edge)] text-center">
          <div><Plus className="mx-auto" size={28} strokeWidth={3} /><div className="mt-1 text-[14px] font-extrabold uppercase">Add a game</div></div>
        </li>
      </ul>
    </Shell>
  );
}

function AskC({ placeholder }: { placeholder: string }) {
  return (
    <div className={`${card} flex items-center gap-2 p-2 pl-4`}>
      <input aria-label="Ask a Question" placeholder={placeholder} className="h-11 min-w-0 flex-1 bg-transparent text-[17px] font-semibold outline-none placeholder:text-[var(--muted)]" />
      <button aria-label="Ask" className={`grid h-12 w-12 place-items-center rounded-[10px] border-[2.5px] border-[var(--edge)] bg-[var(--red)] text-[var(--on-accent)] shadow-[2px_2px_0_var(--shadow)] ${press}`}><ArrowUp size={22} strokeWidth={3} /></button>
    </div>
  );
}

function GameC() {
  const stats = [
    { k: "Players", v: "2–4", c: "var(--blue)" },
    { k: "Minutes", v: "60–90", c: "var(--yellow)" },
    { k: "Weight", v: "3.8", c: "var(--red)" },
  ];
  return (
    <Shell active="library">
      <a className="inline-flex items-center gap-1 text-[14px] font-extrabold uppercase text-[var(--muted)]"><ChevronLeft size={16} strokeWidth={3} /> Library</a>
      <div className={`${card} mt-3 overflow-hidden`}>
        <div className="h-3 bg-[var(--red)] border-b-[2.5px] border-[var(--edge)]" />
        <div className="flex items-center gap-4 p-4 lg:p-6">
          <Token g={root} size={92} />
          <div className="min-w-0">
            <h1 className="text-[54px] lg:text-[80px] font-black uppercase leading-[.85] tracking-tight" style={wide}>Root</h1>
            <div className="mt-2 text-[14px] font-bold text-[var(--muted)]">Competitive · Best with 4</div>
          </div>
          <button className={`ml-auto hidden lg:flex h-12 items-center rounded-full border-[2.5px] border-[var(--edge)] bg-[var(--yellow)] px-5 text-[14px] font-black uppercase text-[#121212] shadow-[3px_3px_0_var(--shadow)] ${press}`}>We&rsquo;re playing this</button>
        </div>
        <div className="grid grid-cols-3 border-t-[2.5px] border-[var(--edge)]">
          {stats.map((s, i) => (
            <div key={s.k} className={`p-3 text-center ${i ? "border-l-[2.5px] border-[var(--edge)]" : ""}`}>
              <div className="text-[34px] font-black leading-none tabular-nums" style={narrow}>{s.v}</div>
              <div className="mt-1 inline-block rounded-full px-2 text-[11px] font-black uppercase tracking-wider" style={{ background: s.c, color: s.c === "var(--yellow)" ? "#121212" : "var(--on-accent)" }}>{s.k}</div>
            </div>
          ))}
        </div>
      </div>
      <button className={`lg:hidden mt-3 h-12 w-full rounded-full border-[2.5px] border-[var(--edge)] bg-[var(--yellow)] text-[14px] font-black uppercase text-[#121212] shadow-[3px_3px_0_var(--shadow)] ${press}`}>We&rsquo;re playing this</button>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div>
          <AskC placeholder="Ask about Root…" />
          <h2 className="mt-7 text-[22px] font-black uppercase" style={wide}>Rulings</h2>
          <ul className="mt-3 space-y-3">
            {rootChats.map((c) => (
              <li key={c.title} className={`${card} ${press} flex items-center gap-3 p-3`}>
                <span className="shrink-0 rounded-[8px] border-2 border-[var(--edge)] bg-[var(--ink)] px-2.5 py-1 text-[15px] font-black uppercase text-[var(--bg)]" style={narrow}>{c.verdict}</span>
                <span className="min-w-0 flex-1 text-[16px] font-semibold leading-snug">{c.title}</span>
                <span className="hidden sm:block shrink-0 text-[13px] font-bold text-[var(--muted)]">{c.by}</span>
              </li>
            ))}
          </ul>
        </div>
        <aside className="space-y-4">
          <div className={`${card} p-4`}>
            <h2 className="flex items-center gap-2 text-[17px] font-black uppercase"><BookOpen size={18} strokeWidth={2.5} /> Rulebook</h2>
            {rootDocs.map((d) => (
              <div key={d.name} className="mt-2 flex justify-between text-[15px] font-semibold"><span>{d.name}</span><span className="tabular-nums text-[var(--muted)]">{d.rules}</span></div>
            ))}
          </div>
          <div className={`${card} p-4`}>
            <h2 className="text-[17px] font-black uppercase">Expansions</h2>
            {root.expansions!.map((e) => <div key={e} className="mt-2 text-[15px] font-semibold">{e}</div>)}
          </div>
        </aside>
      </div>
    </Shell>
  );
}

function ChatC() {
  const who: Record<string, string> = { Noa: "var(--teal)", Dan: "var(--blue)", Maya: "var(--yellow)" };
  return (
    <Shell active="playing">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-[26px] lg:text-[34px] font-black uppercase leading-none" style={wide}>Root · Rulings</h1>
        <div className="mt-6 space-y-6">
          {chat.map((t, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 30, rotate: 2 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ delay: i * 0.12, type: "spring", stiffness: 220, damping: 20 }}>
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-[var(--edge)] text-[13px] font-black text-[#121212]" style={{ background: who[t.by] }}>{t.by[0]}</span>
                <p className="text-[17px] font-bold leading-snug">{t.question}</p>
              </div>
              <div className={`${card} mt-2.5 p-4 lg:p-5`}>
                {t.streaming ? (
                  <>
                    <div className="flex items-center gap-1.5" aria-label="Read 6 Rules, writing">
                      {Array.from({ length: 6 }).map((_, j) => <span key={j} className="h-2.5 w-7 rounded-sm border-2 border-[var(--edge)] bg-[var(--teal)]" />)}
                      <span className="ml-2 text-[13px] font-extrabold uppercase text-[var(--muted)]">6 Rules read · writing</span>
                    </div>
                    <p className="caret mt-3 text-[18px] leading-relaxed">{t.answer}</p>
                  </>
                ) : (
                  <>
                    <div className="text-[56px] lg:text-[72px] font-black uppercase leading-[.85] tracking-tight" style={narrow}>{t.verdict}.</div>
                    <p className="mt-3 text-[18px] leading-relaxed">{t.answer}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {t.cites.map((c) => (
                        <button key={c.label} className={`flex min-h-11 items-center gap-2 rounded-[10px] border-[2.5px] border-[var(--edge)] bg-[var(--card)] px-3 shadow-[2px_2px_0_var(--shadow)] ${press}`}>
                          <span className="rounded-[5px] bg-[var(--ink)] px-1.5 text-[14px] font-black text-[var(--bg)]">{c.label}</span>
                          <span className="text-[13px] font-bold">{c.book}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          ))}
        </div>
        <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+92px)] lg:bottom-6 mt-8"><AskC placeholder="Ask a follow-up…" /></div>
      </div>
    </Shell>
  );
}

export function VariantC({ screen }: { screen: string }) {
  if (screen === "game") return <GameC />;
  if (screen === "chat") return <ChatC />;
  return <LibraryC />;
}
