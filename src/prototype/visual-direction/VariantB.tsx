"use client";
// PROTOTYPE — Direction B · Field Guide (Root, Wingspan, Twisted Cryptids).
import { motion } from "motion/react";
import { Search, ArrowUp, ChevronLeft, Plus, BookOpen, Users, Clock, Weight } from "lucide-react";
import { games, root, rootDocs, rootChats, chat, tonight, type Game } from "./data";

export const nameB = "Field Guide";

const hash = (s: string) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0);
const tints = [
  ["var(--forest-soft)", "var(--forest)"],
  ["var(--clay-soft)", "var(--clay)"],
  ["var(--mustard-soft)", "var(--mustard)"],
];

// Line-drawn emblems, picked per Game (stands in for a cover: the app is fully offline).
const emblems = [
  // leaf
  "M50 88C30 70 26 40 50 12c24 28 20 58 0 76Zm0 0V30M50 48l-12-8M50 60l14-10M50 72l-10-6",
  // feather
  "M30 86 72 18c6 16 2 40-16 56L30 86Zm8-14 22-8M44 60l20-6M50 48l16-4",
  // acorn
  "M30 44h40c0-14-10-22-20-22S30 30 30 44Zm4 0c0 20 8 36 16 40 8-4 16-20 16-40M50 22v-8",
  // mushroom
  "M18 50c0-20 14-32 32-32s32 12 32 32Zm22 0v30c0 4 4 6 10 6s10-2 10-6V50M36 34h2M58 30h2M66 40h2",
  // paw
  "M50 82c-12 0-20-8-16-18s10-12 16-12 12 2 16 12-4 18-16 18ZM30 46a6 8 0 1 0 0.1 0M70 46a6 8 0 1 0 .1 0M42 30a6 8 0 1 0 .1 0M58 30a6 8 0 1 0 .1 0",
];

function Emblem({ g, size = 64 }: { g: Game; size?: number }) {
  const [soft, ink] = tints[hash(g.id) % tints.length];
  return (
    <div className="grid shrink-0 place-items-center rounded-full" style={{ width: size, height: size, background: soft }} aria-hidden>
      <svg viewBox="0 0 100 100" style={{ width: size * 0.7, height: size * 0.7 }}>
        <path d={emblems[hash(g.name) % emblems.length]} fill="none" stroke={ink} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

function Shell({ children, active }: { children: React.ReactNode; active: string }) {
  const tabs = [
    { k: "library", label: "Library" },
    { k: "pick", label: "Pick" },
    { k: "playing", label: "Now Playing · Root" },
  ];
  return (
    <div className="min-h-dvh grain" style={{ background: "var(--bg)", color: "var(--ink)" }}>
      <header className="sticky top-0 z-20 border-b border-[var(--line)] pt-[env(safe-area-inset-top)]" style={{ background: "color-mix(in srgb, var(--bg) 92%, transparent)", backdropFilter: "blur(8px)" }}>
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 lg:px-8 pt-3">
          <div className="font-[family-name:var(--font-field)] text-[22px] font-semibold italic tracking-tight" style={{ fontVariationSettings: '"SOFT" 100, "WONK" 1' }}>
            Game Night <span className="not-italic font-normal text-[var(--muted)] text-[15px]">field guide</span>
          </div>
          <div className="flex items-center gap-2 font-[family-name:var(--font-field-sans)] text-[14px] text-[var(--muted)]">
            <span className="hidden sm:inline">{tonight.member}</span>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--forest)] font-semibold text-[var(--bg)]">S</span>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 lg:px-8 pt-3" aria-label="Sections">
          {tabs.map((t) => (
            <a key={t.k} className={`relative shrink-0 rounded-t-lg border border-b-0 px-4 py-2.5 font-[family-name:var(--font-field-sans)] text-[15px] font-semibold ${active === t.k ? "border-[var(--line)] bg-[var(--card)] text-[var(--ink)] -mb-px" : "border-transparent text-[var(--muted)]"}`}>
              {t.label}
            </a>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 lg:px-8 pt-6 pb-40">{children}</main>
    </div>
  );
}

function LibraryB() {
  return (
    <Shell active="library">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="font-[family-name:var(--font-field-sans)] text-[13px] font-semibold uppercase tracking-[.14em] text-[var(--clay)]">Our shelf · 7 specimens</div>
          <h1 className="font-[family-name:var(--font-field)] text-[40px] lg:text-[56px] leading-[1.02] tracking-tight" style={{ fontVariationSettings: '"SOFT" 50, "opsz" 144' }}>
            What fits <em className="text-[var(--forest)]">five</em> of us tonight?
          </h1>
        </div>
        <button className="flex h-12 items-center gap-2 rounded-full bg-[var(--forest)] px-5 font-[family-name:var(--font-field-sans)] text-[15px] font-semibold text-[var(--bg)]"><Plus size={18} /> Add a game</button>
      </div>

      <div className="mt-5 flex flex-wrap gap-2 font-[family-name:var(--font-field-sans)] text-[15px]">
        {["Fits 5", "Under an hour", "Rulebook ready", "Co-op"].map((f, i) => (
          <button key={f} className={`h-11 rounded-full border px-4 font-semibold ${i === 0 ? "border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--forest)]" : "border-[var(--line)] text-[var(--muted)]"}`}>{f}</button>
        ))}
      </div>

      <ul className="mt-7 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
        {games.map((g, i) => (
          <motion.li key={g.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            className={`relative flex flex-col rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 ${g.fits ? "" : "opacity-60"}`}>
            <div className="flex items-start justify-between">
              <Emblem g={g} size={56} />
              <span className="font-[family-name:var(--font-field-sans)] text-[12px] tabular-nums text-[var(--muted)]">No. {String(i + 1).padStart(2, "0")}</span>
            </div>
            <div className="mt-4 font-[family-name:var(--font-field)] text-[22px] leading-tight" style={{ fontVariationSettings: '"SOFT" 100' }}>{g.name}</div>
            <div className="mt-2 space-y-0.5 font-[family-name:var(--font-field-sans)] text-[14px] text-[var(--muted)]">
              <div>{g.players} players</div>
              <div>{g.time}</div>
            </div>
            <div className="mt-3 flex gap-1.5">
              {g.fits && <span className="rounded-full bg-[var(--mustard-soft)] px-2 py-0.5 font-[family-name:var(--font-field-sans)] text-[12px] font-bold text-[var(--mustard)]">Fits 5</span>}
              {g.rulebook && <span className="rounded-full bg-[var(--forest-soft)] px-2 py-0.5 font-[family-name:var(--font-field-sans)] text-[12px] font-bold text-[var(--forest)]">Rulebook</span>}
            </div>
          </motion.li>
        ))}
      </ul>
    </Shell>
  );
}

function AskField({ placeholder }: { placeholder: string }) {
  return (
    <div className="flex items-center gap-2 rounded-2xl border-2 border-[var(--forest)] bg-[var(--card)] p-1.5 pl-4">
      <Search size={18} className="shrink-0 text-[var(--forest)]" />
      <input aria-label="Ask a Question" placeholder={placeholder} className="h-11 min-w-0 flex-1 bg-transparent font-[family-name:var(--font-field-sans)] text-[17px] outline-none placeholder:text-[var(--muted)]" />
      <button aria-label="Ask" className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--forest)] text-[var(--bg)]"><ArrowUp size={20} /></button>
    </div>
  );
}

function GameB() {
  const facts = [
    { icon: Users, k: "Players", v: "2–4 · best 4" },
    { icon: Clock, k: "Time", v: root.time },
    { icon: Weight, k: "Weight", v: "3.8 of 5" },
  ];
  return (
    <Shell active="library">
      <a className="inline-flex items-center gap-1 font-[family-name:var(--font-field-sans)] text-[15px] font-semibold text-[var(--muted)]"><ChevronLeft size={16} /> Library</a>
      <div className="mt-3 grid gap-8 lg:grid-cols-[1fr_300px]">
        <div>
          <div className="flex items-center gap-4">
            <Emblem g={root} size={88} />
            <div>
              <div className="font-[family-name:var(--font-field-sans)] text-[13px] font-semibold uppercase tracking-[.14em] text-[var(--clay)]">Specimen No. 04</div>
              <h1 className="font-[family-name:var(--font-field)] text-[52px] lg:text-[72px] leading-none tracking-tight" style={{ fontVariationSettings: '"SOFT" 100, "opsz" 144, "WONK" 1' }}>Root</h1>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2">
            {facts.map((f) => (
              <div key={f.k} className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3">
                <f.icon size={17} className="text-[var(--forest)]" />
                <div className="mt-1.5 font-[family-name:var(--font-field-sans)] text-[12px] uppercase tracking-wider text-[var(--muted)]">{f.k}</div>
                <div className="font-[family-name:var(--font-field)] text-[17px] leading-tight">{f.v}</div>
              </div>
            ))}
          </div>
          <div className="mt-6"><AskField placeholder="Ask about Root…" /></div>

          <h2 className="mt-8 font-[family-name:var(--font-field)] text-[26px] italic">Field notes</h2>
          <ul className="mt-2">
            {rootChats.map((c) => (
              <li key={c.title} className="grid grid-cols-[72px_1fr] gap-3 border-t border-dashed border-[var(--line)] py-3.5 sm:grid-cols-[110px_1fr]">
                <div className="font-[family-name:var(--font-field-sans)] text-[13px] text-[var(--muted)] leading-tight pt-1">{c.when}<br />{c.by}</div>
                <div>
                  <div className="font-[family-name:var(--font-field-sans)] text-[17px] leading-snug">{c.title}</div>
                  <div className="mt-1 inline-block font-[family-name:var(--font-field)] text-[17px] font-semibold italic" style={{ background: "linear-gradient(transparent 55%, var(--mustard-soft) 55%)" }}>{c.verdict}.</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <aside className="space-y-4">
          <button className="h-12 w-full rounded-full border-2 border-[var(--clay)] font-[family-name:var(--font-field-sans)] text-[15px] font-bold text-[var(--clay)]">We&rsquo;re playing this</button>
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
            <h2 className="flex items-center gap-2 font-[family-name:var(--font-field)] text-[20px]"><BookOpen size={18} className="text-[var(--forest)]" /> Rulebook</h2>
            {rootDocs.map((d) => (
              <div key={d.name} className="mt-2.5 flex justify-between font-[family-name:var(--font-field-sans)] text-[15px]"><span>{d.name}</span><span className="text-[var(--muted)] tabular-nums">{d.rules}</span></div>
            ))}
            <button className="mt-3 h-11 w-full rounded-xl bg-[var(--forest-soft)] font-[family-name:var(--font-field-sans)] text-[15px] font-semibold text-[var(--forest)]">Browse the Rules</button>
          </div>
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
            <h2 className="font-[family-name:var(--font-field)] text-[20px]">Expansions</h2>
            {root.expansions!.map((e) => <div key={e} className="mt-2 font-[family-name:var(--font-field-sans)] text-[15px]">{e}</div>)}
          </div>
        </aside>
      </div>
    </Shell>
  );
}

function ChatB() {
  return (
    <Shell active="playing">
      <div className="mx-auto max-w-4xl">
        <div className="font-[family-name:var(--font-field-sans)] text-[13px] font-semibold uppercase tracking-[.14em] text-[var(--clay)]">Root · tonight&rsquo;s notes</div>
        <h1 className="font-[family-name:var(--font-field)] text-[32px] lg:text-[40px] leading-tight tracking-tight" style={{ fontVariationSettings: '"SOFT" 100' }}>Ruling a tied clearing</h1>

        <div className="mt-6 space-y-8">
          {chat.map((t, i) => {
            const marks = ["¹", "²", "³"];
            return (
              <motion.section key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.12 }}
                className="grid gap-x-8 lg:grid-cols-[1fr_240px]">
                <div>
                  <div className="flex items-baseline gap-2 font-[family-name:var(--font-field-sans)] text-[14px] text-[var(--muted)]">
                    <span className="font-semibold text-[var(--ink)]">{t.by}</span> asked
                  </div>
                  <p className="mt-1 font-[family-name:var(--font-field-sans)] text-[19px] font-semibold leading-snug">{t.question}</p>
                  <div className="mt-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 lg:p-5">
                    {t.streaming ? (
                      <>
                        <div className="mb-2 flex items-center gap-2 font-[family-name:var(--font-field-sans)] text-[13px] font-semibold text-[var(--forest)]">
                          <span className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--forest-soft)]"><span className="block h-full w-1/2 animate-pulse rounded-full bg-[var(--forest)]" /></span>
                          Read 6 Rules · writing…
                        </div>
                        <p className="caret font-[family-name:var(--font-field)] text-[18px] leading-relaxed">{t.answer}</p>
                      </>
                    ) : (
                      <>
                        <div className="font-[family-name:var(--font-field)] text-[34px] font-semibold italic leading-none" style={{ fontVariationSettings: '"SOFT" 100, "WONK" 1' }}>
                          <span style={{ background: "linear-gradient(transparent 58%, var(--mustard-soft) 58%)" }}>{t.verdict}.</span>
                        </div>
                        <p className="mt-3 font-[family-name:var(--font-field)] text-[18px] leading-relaxed">
                          {t.answer}
                          {t.cites.map((_, j) => <sup key={j} className="ml-0.5 font-[family-name:var(--font-field-sans)] font-bold text-[var(--clay)]">{marks[j]}</sup>)}
                        </p>
                        {/* phone: footnotes */}
                        <ol className="mt-3 space-y-1.5 border-t border-dashed border-[var(--line)] pt-3 lg:hidden">
                          {t.cites.map((c, j) => (
                            <li key={j} className="flex gap-2 font-[family-name:var(--font-field-sans)] text-[14px] leading-snug">
                              <span className="font-bold text-[var(--clay)]">{marks[j]}</span>
                              <span><b>{c.book} {c.label}</b> <span className="text-[var(--muted)]">— {c.gist}</span></span>
                            </li>
                          ))}
                        </ol>
                      </>
                    )}
                  </div>
                </div>
                {/* laptop: marginalia */}
                <aside className="hidden lg:block pt-12 space-y-3">
                  {t.cites.map((c, j) => (
                    <button key={j} className="block w-full rounded-xl border-l-4 border-[var(--clay)] bg-[var(--clay-soft)] p-3 text-left font-[family-name:var(--font-field-sans)] text-[14px] leading-snug">
                      <div className="font-bold text-[var(--clay)]">{marks[j]} {c.book} · {c.label}</div>
                      <div className="mt-0.5 text-[var(--ink)]">{c.gist}</div>
                    </button>
                  ))}
                </aside>
              </motion.section>
            );
          })}
        </div>
        <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+16px)] mt-10"><AskField placeholder="Ask a follow-up…" /></div>
      </div>
    </Shell>
  );
}

export function VariantB({ screen }: { screen: string }) {
  if (screen === "game") return <GameB />;
  if (screen === "chat") return <ChatB />;
  return <LibraryB />;
}
