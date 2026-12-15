"use client";
// PROTOTYPE — Navigation option 3 · Now Playing ribbon (#80). Throwaway.
// Tabs: Library · Pick · Chats. Above them, on every screen, a ribbon holds Now Playing with an Ask button
// (like a music app's mini-player). Tap it and the Chat rises as a sheet over the tabs; pull it down and
// you're back where you were. On a laptop the ribbon is a panel docked on the right (#83 follow-up: hidden when
// nothing is on the table, and it collapses to a slim bar of crest + Ask, remembered on that device).
// Now Playing is set by a Pick's winner, or from any Game's ⋯ menu in the Library ("Put on the table").
// Sign-in: tap your name, then a big on-screen keypad; the 4th digit signs you in.
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ChevronLeft, PanelRightClose, PanelRightOpen, Library, Dices, MessagesSquare, Feather, ChevronDown, MoreHorizontal, BookOpen, GraduationCap, Layers, ScrollText, Search, Plus, Check, Swords, ArrowUpDown, Settings2 } from "lucide-react";
import { library, rootG, members, nowPlaying, fits, byId, playersText, timeText, type LibGame } from "./data";
import { f, bg, Avatar, Crest, Wordmark, Flourish, Chip, ChatRows, SectionTitle, Keypad, Field, TextInput, ChronicleExcerpt, ChronicleDock, HostNote, AskBar, StatBlock } from "./kit";

export const name3 = "Now Playing ribbon";

type Tab = "library" | "pick" | "chats";

/* What's on the table; defaults to tonight's Root · Riverfolk. The Pick prototype (#82) passes its winner. */
/* off: the laptop can't be reached, so asking is paused (#85). */
export type OnTable = { g: LibGame; ex?: string; fresh?: boolean; off?: boolean };
const rootOnTable: OnTable = { g: rootG, ex: "Riverfolk" };

function Ribbon({ t = rootOnTable }: { t?: OnTable }) {
  return (
    <motion.a key={t.g.id} initial={t.fresh ? { y: 30, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", damping: 22, stiffness: 260, delay: 0.5 }} className="mx-2 mb-2 flex h-16 items-center gap-3 rounded-xl px-3 grain shadow-[0_-6px_24px_rgba(0,0,0,.45)]" style={{ background: "var(--page)", color: "var(--page-ink)" }} aria-label={`Now Playing: ${t.g.name}${t.ex ? ` with ${t.ex}` : ""}. Open tonight's Chat`}>
      <Crest g={t.g} size={34} />
      <span className="min-w-0 flex-1">
        <span className={`block ${f.sc} text-[12px] tracking-[.16em] text-[var(--page-muted)]`}>{t.fresh ? "Just put on the table" : "On the table"}</span>
        <span className={`block truncate ${f.serif} text-[18px] font-bold leading-tight`}>{t.g.name}{t.ex && <span className="font-normal italic text-[var(--page-muted)]"> · {t.ex}</span>}</span>
      </span>
      {!t.g.docs
        ? <span className={`flex h-11 items-center gap-1.5 rounded-full border border-[var(--blood)] px-3.5 ${f.sc} text-[14px] font-bold text-[var(--blood)]`}><ScrollText size={15} /> Add Rulebook</span>
        : <span aria-disabled={t.off || undefined} className={`flex h-11 items-center gap-1.5 rounded-full px-4 ${f.sc} text-[15px] font-bold ${t.off ? "border border-dashed border-[var(--page-muted)] text-[var(--page-muted)]" : "bg-[var(--blood)] text-[#fbe5cf]"}`}><Feather size={16} /> Ask</span>}
    </motion.a>
  );
}

/* Laptop: Now Playing docked on the right; collapses to a slim bar (crest + Ask), remembered on this device. */
function useDockCollapsed() {
  const [c, setC] = useState(false);
  useEffect(() => { setC(localStorage.getItem("dock-collapsed") === "1"); }, []);
  return [c, (v: boolean) => { setC(v); localStorage.setItem("dock-collapsed", v ? "1" : "0"); }] as const;
}
function Dock({ chat, t = rootOnTable, body, dock }: { chat?: boolean; t?: OnTable; body?: React.ReactNode; dock?: React.ReactNode }) {
  const isRoot = t.g.id === rootG.id;
  const [collapsed, setCollapsed] = useDockCollapsed();
  if (collapsed && !chat) return (
    <aside aria-label={`On the table: ${t.g.name}`} className="hidden lg:flex sticky top-0 h-dvh w-[76px] shrink-0 flex-col items-center gap-3 border-l border-[var(--line)] py-4" style={{ background: "var(--bg-2)" }}>
      <button onClick={() => setCollapsed(false)} aria-label="Open the panel" className="grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:text-[var(--gold)]"><PanelRightOpen size={20} /></button>
      <button onClick={() => setCollapsed(false)} aria-label={`${t.g.name} is on the table. Open the panel`} className="mt-1"><Crest g={t.g} size={40} /></button>
      <span className={`${f.sc} text-[11px] tracking-[.14em] text-[var(--muted)] [writing-mode:vertical-rl] rotate-180`}>On the table · {t.g.name}</span>
      <button aria-label={`Ask about ${t.g.name}`} className="mt-auto grid h-12 w-12 place-items-center rounded-full bg-[var(--blood)] text-[#fbe5cf]"><Feather size={19} /></button>
    </aside>
  );
  return (
    <aside className={`hidden lg:flex flex-col border-l border-[var(--line)] sticky top-0 h-dvh ${chat ? "w-[620px]" : "w-[380px]"} shrink-0`} style={{ background: "var(--bg-2)" }}>
      <div className="flex items-center gap-3 border-b border-[var(--line)] px-5 py-4">
        <Crest g={t.g} size={40} />
        <div className="min-w-0 flex-1">
          <div className={`${f.sc} text-[12px] tracking-[.16em] text-[var(--muted)]`}>{t.fresh ? "Just put on the table" : `On the table · since ${nowPlaying.at}`}</div>
          <div className={`${f.serif} text-[22px] font-bold leading-tight`}>{t.g.name}{t.ex && <span className="text-[16px] font-normal italic text-[var(--muted)]"> · {t.ex}</span>}</div>
        </div>
        <button aria-label="Change what's on the table" className="grid h-11 w-11 place-items-center rounded-full text-[var(--muted)]"><MoreHorizontal size={20} /></button>
        {!chat && <button onClick={() => setCollapsed(true)} aria-label="Collapse the panel" className="-mr-2 grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:text-[var(--gold)]"><PanelRightClose size={20} /></button>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
        {body ?? (!isRoot ? <div className={`pt-4 ${f.serif} italic text-[16px] text-[var(--muted)]`}>{t.g.docs ? `No Questions about ${t.g.name} tonight yet.` : `${t.g.name} has no Rulebook yet, so it can't be asked about.`}</div> : chat ? <ChronicleExcerpt /> : (
          <div className="pt-4 space-y-4">
            <div className={`${f.sc} text-[15px] tracking-wide text-[var(--gold)]`}>Tonight&apos;s Chat · 7 Questions</div>
            <ChatRows limit={1} dense />
            <a className={`block ${f.sans} text-[14px] text-[var(--gold)] underline underline-offset-2`}>Open the whole Chat</a>
          </div>
        ))}
      </div>
      <div className="border-t border-[var(--line)] p-4">{dock ?? (chat ? <ChronicleDock /> : !t.g.docs ? <button className={`flex h-12 w-full items-center justify-center gap-2 rounded-md border border-[var(--gold)] ${f.sc} text-[16px] font-bold text-[var(--gold)]`}><ScrollText size={17} /> Add its Rulebook</button> : <div className={t.off ? "pointer-events-none opacity-50" : ""}><AskBar placeholder={t.off ? "Asking waits for the laptop" : `Ask about ${t.g.name}…`} /></div>)}</div>
    </aside>
  );
}

export function Shell({ tab, title, children, chat, toast, back, onTable, action, member = "Maya", until = "03:48", settings, banner, chatBody, chatDock }: { banner?: React.ReactNode; chatBody?: React.ReactNode; chatDock?: React.ReactNode; tab: Tab; title: string; children: React.ReactNode; chat?: boolean; toast?: string; back?: string; onTable?: OnTable | null; action?: React.ReactNode; member?: string; until?: string; settings?: boolean }) {
  const nav: { k: Tab; label: string; icon: React.ReactNode }[] = [
    { k: "library", label: "Library", icon: <Library size={22} strokeWidth={1.6} /> },
    { k: "pick", label: "Pick", icon: <Dices size={22} strokeWidth={1.6} /> },
    { k: "chats", label: "Chats", icon: <MessagesSquare size={22} strokeWidth={1.6} /> },
  ];
  return (
    <div className="min-h-dvh lg:flex" style={bg}>
      <aside className="hidden lg:flex w-[232px] shrink-0 flex-col gap-1 border-r border-[var(--line)] px-5 py-8 sticky top-0 h-dvh">
        <Wordmark size={26} />
        <div className="mb-6"><Flourish /></div>
        {nav.map((n) => (
          <a key={n.k} className={`flex min-h-12 items-center gap-3 rounded-md px-3 ${f.sc} text-[17px] tracking-wide ${tab === n.k ? "bg-[var(--bg-2)] text-[var(--gold)] ring-1 ring-[var(--line)]" : "text-[var(--muted)]"}`}>{n.icon}{n.label}</a>
        ))}
        <a aria-current={settings ? "page" : undefined} className={`mt-auto flex min-h-12 items-center gap-3 rounded-md px-3 ${f.sc} text-[17px] tracking-wide ${settings ? "bg-[var(--bg-2)] text-[var(--gold)] ring-1 ring-[var(--line)]" : "text-[var(--muted)]"}`}><Settings2 size={22} strokeWidth={1.6} />Settings</a>
        <div className="mt-2 flex items-center gap-3 border-t border-[var(--line)] pt-4">
          <Avatar name={member} size={36} /><div className={`${f.sans} text-sm`}>{member}<div className="text-xs text-[var(--muted)]">Signed in until {until}</div></div>
        </div>
      </aside>

      <div className={`min-w-0 flex-1 ${action ? "pb-[calc(env(safe-area-inset-bottom)+228px)]" : "pb-[calc(env(safe-area-inset-bottom)+160px)]"} lg:pb-16`}>
        <header className="lg:hidden sticky top-0 z-20 flex h-[calc(env(safe-area-inset-top)+56px)] items-end justify-between border-b border-[var(--line)] px-4 pb-1.5 backdrop-blur" style={{ background: "color-mix(in srgb, var(--bg) 90%, transparent)" }}>
          {back ? (
            <>
              <button className={`-ml-2 flex h-11 items-center gap-0.5 pr-2 ${f.sc} text-[16px] text-[var(--gold)]`}><ChevronLeft size={22} /> {back}</button>
              <span className={`min-w-0 flex-1 truncate pb-1.5 pr-16 text-center ${f.sc} text-[20px] font-bold tracking-wide`}>{title}</span>
            </>
          ) : (
            <>
              <span className={`${f.sc} pb-1.5 text-[21px] font-bold tracking-wide`}>{title}</span>
              <button aria-label={`Settings (signed in as ${member})`} className="grid h-11 w-11 place-items-center"><Avatar name={member} size={32} /></button>
            </>
          )}
        </header>
        {banner}
        {back && <a className={`hidden lg:inline-flex items-center gap-1 px-8 pt-8 ${f.sc} text-[16px] text-[var(--muted)]`}><ChevronLeft size={17} /> {back}</a>}
        <div className={`mx-auto max-w-5xl px-4 pt-5 lg:px-8 ${back ? "lg:pt-4" : "lg:pt-10"}`}>{children}{action && <div className="mt-6 hidden lg:block max-w-md">{action}</div>}</div>
      </div>

      {onTable !== null && <Dock chat={chat} t={onTable} body={chatBody} dock={chatDock} />}

      <div className="lg:hidden fixed inset-x-0 bottom-0 z-30">
        <AnimatePresence>
          {toast && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`mx-auto mb-2 w-fit rounded-full border border-[var(--line)] px-4 py-2 ${f.sans} text-[14px]`} style={{ background: "var(--bg-2)" }}>
              <Check size={15} className="mr-1.5 inline text-[var(--gold)]" />{toast}
            </motion.div>
          )}
        </AnimatePresence>
        {action && <div className="mx-2 mb-2">{action}</div>}
        {onTable !== null && <Ribbon t={onTable} />}
        <nav className="grid grid-cols-3 border-t border-[var(--line)] pb-[env(safe-area-inset-bottom)]" style={{ background: "var(--bg-2)" }}>
          {nav.map((n) => (
            <a key={n.k} aria-current={tab === n.k ? "page" : undefined} className={`flex h-14 flex-col items-center justify-center gap-0.5 ${f.sc} text-[13px] tracking-wide ${tab === n.k ? "text-[var(--gold)]" : "text-[var(--muted)]"}`}>{n.icon}{n.label}</a>
          ))}
        </nav>
      </div>
    </div>
  );
}

/* ── Sign-in: name chips, then a keypad ────────────────────────── */
export function SignIn({ register }: { register?: boolean }) {
  const [who, setWho] = useState(register ? "new" : "Maya");
  const [pin, setPin] = useState(register ? "" : "47");
  const done = pin.length === 4;
  const press = (k: string) => setPin((p) => (k === "del" ? p.slice(0, -1) : p.length < 4 ? p + k : p));
  return (
    <div className="flex min-h-dvh flex-col px-5 pt-[calc(env(safe-area-inset-top)+24px)] pb-[calc(env(safe-area-inset-bottom)+20px)]" style={bg}>
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col">
        <div className="text-center"><Wordmark size={28} /></div>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {members.map((m) => (
            <button key={m.name} onClick={() => { setWho(m.name); setPin(""); }} aria-pressed={who === m.name}
              className={`flex h-12 shrink-0 items-center gap-2 rounded-full border pl-1.5 pr-4 ${f.serif} text-[18px] ${who === m.name ? "border-[var(--gold)] bg-[var(--gold)]/15" : "border-[var(--line)]"}`}>
              <Avatar name={m.name} size={36} /> {m.name}
            </button>
          ))}
          <button onClick={() => { setWho("new"); setPin(""); }} aria-pressed={who === "new"} className={`flex h-12 shrink-0 items-center gap-1.5 rounded-full border border-dashed px-4 ${f.sc} text-[16px] ${who === "new" ? "border-[var(--gold)] text-[var(--gold)]" : "border-[var(--line)] text-[var(--muted)]"}`}><Plus size={16} /> New here</button>
        </div>

        {who === "new" && (
          <div className="mt-4"><Field label="Your name"><TextInput label="Your name" value="Ori" /></Field></div>
        )}

        <div className={`${who === "new" ? "mt-4" : "mt-6"} text-center`}>
          <div className={`${f.serif} text-[21px] italic`}>{who === "new" ? "Choose a 4-digit PIN" : done ? `Welcome, ${who}` : `${who}, your PIN`}</div>
          {who === "new" && <div className={`${f.sans} text-[13px] text-[var(--muted)]`}>Step 1 of 2 · you&apos;ll type it once more</div>}
          <div className="mt-4 flex justify-center gap-4" aria-label={`${pin.length} of 4 digits`}>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="grid h-7 w-7 place-items-center rounded-full border-2" style={{ borderColor: i < pin.length ? "var(--seal)" : "var(--line)", background: i < pin.length ? "var(--seal)" : "transparent" }}>
                {i < pin.length && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className={`${f.serif} text-[13px] font-bold text-[#fbe5cf]`}>§</motion.span>}
              </span>
            ))}
          </div>
        </div>
        <div className="mt-auto pt-5"><Keypad onKey={press} compact={who === "new"} /></div>
        {who !== "new" && <div className="mt-4 text-center"><HostNote /></div>}
      </div>
    </div>
  );
}

/* ── Library: a ledger, with drop-down filters ─────────────────── */
export function Ledger({ menuOn, players, onTableId = "root" }: { menuOn?: string; players?: number; onTableId?: string | null }) {
  const rows = players ? library.filter((g) => fits(g, players)) : library;
  return (
    <>
      {/* phone */}
      <ul className="lg:hidden divide-y divide-[var(--line)] border-y border-[var(--line)]">
        {rows.map((g) => (
          <li key={g.id} className="relative flex min-h-[68px] items-center gap-3 py-2">
            <Crest g={g} size={34} />
            <a className="min-w-0 flex-1">
              <span className={`block ${f.serif} text-[19px] font-bold leading-tight`}>{g.name}{g.id === onTableId && <Swords size={14} className="ml-1.5 inline text-[var(--gold)]" aria-label="On the table" />}</span>
              <span className={`block ${f.sans} text-[13px] text-[var(--muted)]`}>{playersText(g)} pl · {timeText(g)} · {g.weight.toFixed(1)}{g.docs ? " · Rulebook" : ""}</span>
            </a>
            <button aria-label={`More for ${g.name}`} aria-expanded={menuOn === g.id} className={`grid h-11 w-11 place-items-center rounded-full ${menuOn === g.id ? "bg-[var(--bg-2)] text-[var(--gold)]" : "text-[var(--muted)]"}`}><MoreHorizontal size={20} /></button>
          </li>
        ))}
      </ul>
      {/* laptop */}
      <table className={`hidden lg:table w-full border-collapse ${f.sans} text-[15px]`}>
        <thead>
          <tr className={`border-b border-[var(--line)] text-left ${f.sc} text-[14px] tracking-wider text-[var(--muted)] [&>th]:pr-4`}>
            <th className="py-2 pl-2 font-normal"><span className="inline-flex items-center gap-1">Game <ArrowUpDown size={13} /></span></th><th className="font-normal">Players</th><th className="font-normal">Time</th><th className="font-normal">Weight</th><th className="hidden 2xl:table-cell font-normal">Modes</th><th className="font-normal">Rules</th><th />
          </tr>
        </thead>
        <tbody>
          {rows.map((g) => (
            <tr key={g.id} className="relative border-b border-[var(--line)] hover:bg-[var(--bg-2)] [&>td]:pr-4">
              <td className="py-2.5 pl-2"><span className="flex items-center gap-3"><Crest g={g} size={30} /><span><span className={`block ${f.serif} text-[18px] font-bold leading-tight`}>{g.name}</span>{g.sub && <span className={`${f.serif} text-[13px] italic text-[var(--muted)]`}>{g.sub}</span>}</span>{g.id === onTableId && <Swords size={15} className="shrink-0 text-[var(--gold)]" aria-label="On the table" />}</span></td>
              <td className="whitespace-nowrap">{playersText(g)}</td>
              <td className="whitespace-nowrap">{timeText(g)}</td>
              <td>{g.weight.toFixed(2)}</td>
              <td className="hidden 2xl:table-cell text-[var(--muted)]">{g.modes.join(", ")}</td>
              <td>{g.docs ? <ScrollText size={17} className="text-[var(--gold)]" aria-label="Has a Rulebook" /> : <span className="text-[var(--muted)]">—</span>}</td>
              <td className="relative w-12"><button aria-label={`More for ${g.name}`} className="grid h-11 w-11 place-items-center text-[var(--muted)]"><MoreHorizontal size={18} /></button>{menuOn === g.id && <RowMenu g={g} />}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export function ActionSheet({ g }: { g: LibGame }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end" role="dialog" aria-modal="true" aria-label={g.name}>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 bg-black/60" />
      <motion.div initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", damping: 30, stiffness: 320 }} className="relative w-full px-2 pb-[calc(env(safe-area-inset-bottom)+8px)]" style={{ color: "var(--ink)" }}>
        <div className="overflow-hidden rounded-2xl border border-[var(--line)]" style={{ background: "var(--bg-2)" }}>
          <div className="flex items-center gap-3 border-b border-[var(--line)] px-4 py-3">
            <Crest g={g} size={34} />
            <div><div className={`${f.serif} text-[20px] font-bold leading-tight`}>{g.name}</div><div className={`${f.sans} text-[13px] text-[var(--muted)]`}>{playersText(g)} players · {timeText(g)}</div></div>
          </div>
          <button className="flex w-full items-start gap-3 px-4 py-3.5 text-left">
            <Swords size={20} className="mt-0.5 text-[var(--gold)]" />
            <span><span className={`block ${f.sc} text-[18px] font-bold text-[var(--gold)]`}>Put on the table</span><span className={`block ${f.sans} text-[14px] text-[var(--muted)]`}>Replaces Root for everyone</span></span>
          </button>
          <button className={`flex h-14 w-full items-center gap-3 border-t border-[var(--line)] px-4 ${f.sc} text-[17px]`}><BookOpen size={19} className="text-[var(--muted)]" /> Open {g.name}</button>
          <button className={`flex h-14 w-full items-center gap-3 border-t border-[var(--line)] px-4 ${f.sc} text-[17px]`}><Dices size={19} className="text-[var(--muted)]" /> Nominate for a Pick</button>
        </div>
        <button className={`mt-2 h-14 w-full rounded-2xl border border-[var(--line)] ${f.sc} text-[18px] font-bold`} style={{ background: "var(--bg-2)" }}>Cancel</button>
      </motion.div>
    </div>
  );
}

export function RowMenu({ g }: { g: LibGame }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.95, y: -4 }} animate={{ opacity: 1, scale: 1, y: 0 }} className="absolute right-0 top-[calc(100%-6px)] z-40 w-[290px] overflow-hidden rounded-lg border border-[var(--line)] shadow-[0_18px_50px_rgba(0,0,0,.55)]" style={{ background: "var(--bg-2)" }} role="menu">
      <button role="menuitem" className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-[var(--bg)]">
        <Swords size={19} className="mt-0.5 text-[var(--gold)]" />
        <span><span className={`block ${f.sc} text-[17px] font-bold text-[var(--gold)]`}>Put on the table</span><span className={`block ${f.sans} text-[13px] text-[var(--muted)]`}>Replaces Root for everyone</span></span>
      </button>
      <button role="menuitem" className={`flex h-12 w-full items-center gap-3 border-t border-[var(--line)] px-4 ${f.sc} text-[16px]`}><BookOpen size={18} className="text-[var(--muted)]" /> Open {g.name}</button>
      <button role="menuitem" className={`flex h-12 w-full items-center gap-3 border-t border-[var(--line)] px-4 ${f.sc} text-[16px]`}><Dices size={18} className="text-[var(--muted)]" /> Nominate for a Pick</button>
    </motion.div>
  );
}

function LibraryScreen({ filters, menu, toast }: { filters?: boolean; menu?: string; toast?: string }) {
  return (
    <Shell tab="library" title="Library" toast={toast}>
      {menu && <div className="lg:hidden"><ActionSheet g={byId(menu)} /></div>}
      <div className="hidden lg:flex items-end justify-between">
        <h1 className={`${f.sc} text-[42px] font-bold leading-none tracking-wide`}>The Library</h1>
        <button className={`flex h-11 items-center gap-2 rounded-md border border-dashed border-[var(--gold)] px-4 ${f.sc} text-[16px] text-[var(--gold)]`}><Plus size={17} /> Add a Game</button>
      </div>
      <label className="flex h-12 items-center gap-2.5 rounded-md border border-[var(--line)] px-3.5 lg:mt-5" style={{ background: "var(--bg-2)" }}>
        <Search size={18} className="text-[var(--muted)]" />
        <input aria-label="Search the Library" placeholder="Search 6 Games" className={`min-w-0 flex-1 bg-transparent ${f.serif} text-[18px] outline-none placeholder:text-[var(--muted)]`} />
      </label>
      <div className="relative mt-3 flex flex-wrap gap-2">
        <Chip on={filters} caret>{filters ? "5 players" : "Players"}</Chip>
        <Chip caret>Time</Chip>
        <Chip caret>Weight</Chip>
        <Chip caret>Modes</Chip>
        <Chip caret>Rulebook</Chip>
        {filters && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="absolute left-0 top-[52px] z-30 w-[300px] rounded-lg border border-[var(--line)] p-4 shadow-[0_18px_50px_rgba(0,0,0,.55)]" style={{ background: "var(--bg-2)" }}>
            <div className={`${f.sc} text-[15px] tracking-wide text-[var(--gold)]`}>How many are playing?</div>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <button key={n} aria-pressed={n === 5} className={`h-12 rounded-md border ${f.sc} text-[20px] font-bold ${n === 5 ? "border-[var(--gold)] bg-[var(--gold)] text-[var(--gold-ink)]" : "border-[var(--line)]"}`}>{n}</button>
              ))}
            </div>
            <div className={`mt-2 ${f.sans} text-[13px] text-[var(--muted)]`}>Counts every Expansion we have.</div>
          </motion.div>
        )}
      </div>
      <p className={`mt-4 ${f.serif} italic text-[16px] text-[var(--muted)]`}>{filters ? "3 of 6 fit 5 players" : "6 Games, A to Z"}</p>
      <div className={`mt-2 ${filters ? "lg:mt-2" : ""}`}><Ledger menuOn={menu} players={filters ? 5 : undefined} /></div>
    </Shell>
  );
}

/* ── A Game's page: a board of tiles ───────────────────────────── */
function GameScreen() {
  const tiles = [
    { icon: <BookOpen size={22} />, t: "Rules", s: "601 Rules in 2 documents", n: "#81" },
    { icon: <GraduationCap size={22} />, t: "Tutorial", s: "Learn Root step by step", n: "#83" },
    { icon: <MessagesSquare size={22} />, t: "Chats", s: "4 Chats · 1 tonight" },
    { icon: <Layers size={22} />, t: "Expansions", s: "Riverfolk · Underworld" },
  ];
  return (
    <Shell tab="library" title="Root">
      <div className="flex items-center gap-4">
        <Crest g={rootG} size={68} />
        <div className="min-w-0">
          <h1 className={`${f.sc} text-[36px] lg:text-[48px] font-bold leading-none tracking-wide`}>Root</h1>
          <div className={`mt-1 ${f.sans} text-[14px] text-[var(--muted)]`}>{playersText(rootG)} players (best {rootG.best}) · {timeText(rootG)} · weight {rootG.weight.toFixed(2)}</div>
        </div>
      </div>
      <div className="mt-5 lg:hidden"><AskBar placeholder="Ask about Root…" /></div>
      <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t, i) => (
          <motion.li key={t.t} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
            <a className="flex h-[120px] flex-col justify-between rounded-lg border border-[var(--line)] p-3.5" style={{ background: "var(--bg-2)" }}>
              <span className="text-[var(--gold)]">{t.icon}</span>
              <span>
                <span className={`block ${f.sc} text-[19px] font-bold tracking-wide`}>{t.t}</span>
                <span className={`block ${f.sans} text-[13px] leading-snug text-[var(--muted)]`}>{t.s}</span>
              </span>
            </a>
          </motion.li>
        ))}
      </ul>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
        <section>
          <SectionTitle>Latest Chats</SectionTitle>
          <div className="mt-2"><ChatRows limit={3} /></div>
        </section>
        <div><StatBlock g={rootG} playing={nowPlaying.expansions} /></div>
      </div>
    </Shell>
  );
}

/* ── A Chat open: the ribbon rises into a sheet over the tabs ─── */
export function ChatScreen({ body, dock, sub = "Root · Riverfolk in play · 7 Questions" }: { body?: React.ReactNode; dock?: React.ReactNode; sub?: string }) {
  return (
    <div className="relative">
      <div className="lg:hidden" aria-hidden><LibraryScreen /></div>
      <div className="hidden lg:block"><Shell tab="library" title="Library" chat chatBody={body} chatDock={dock}><LibraryInner /></Shell></div>
      <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} transition={{ type: "spring", damping: 32, stiffness: 300 }}
        className="lg:hidden fixed inset-x-0 bottom-0 top-[calc(env(safe-area-inset-top)+14px)] z-50 flex flex-col rounded-t-2xl border-t border-[var(--line)] shadow-[0_-20px_60px_rgba(0,0,0,.6)]" style={{ background: "var(--bg)", color: "var(--ink)" }} role="dialog" aria-label="Tonight's Chat">
        <button className="flex flex-col items-center pt-2" aria-label="Pull down to close the Chat"><span className="h-1.5 w-10 rounded-full bg-[var(--line)]" /></button>
        <div className="flex items-center gap-3 border-b border-[var(--line)] px-4 pb-2.5 pt-1.5">
          <Crest g={rootG} size={30} />
          <div className="min-w-0 flex-1"><div className={`${f.sc} text-[18px] font-bold leading-tight`}>Tonight&apos;s Chat</div><div className={`${f.sans} text-[13px] text-[var(--muted)]`}>{sub}</div></div>
          <button aria-label="Close the Chat" className="grid h-11 w-11 place-items-center rounded-full text-[var(--muted)]"><ChevronDown size={24} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">{body ?? <ChronicleExcerpt />}</div>
        <div className="px-3 pb-[calc(env(safe-area-inset-bottom)+10px)] pt-2">{dock ?? <ChronicleDock />}</div>
      </motion.div>
    </div>
  );
}
function LibraryInner() {
  return (
    <>
      <h1 className={`${f.sc} text-[42px] font-bold leading-none tracking-wide`}>The Library</h1>
      <ul className="mt-5 divide-y divide-[var(--line)] border-y border-[var(--line)]">
        {library.map((g) => (
          <li key={g.id} className="flex min-h-14 items-center gap-3 py-2"><Crest g={g} size={30} /><span className={`flex-1 ${f.serif} text-[18px] font-bold`}>{g.name}</span><span className={`${f.sans} text-[13px] text-[var(--muted)]`}>{playersText(g)} · {timeText(g)}</span></li>
        ))}
      </ul>
    </>
  );
}

export function Option3({ screen }: { screen: string }) {
  switch (screen) {
    case "signin": return <SignIn />;
    case "register": return <SignIn register />;
    case "home": return <LibraryScreen toast="Signed in as Maya until 03:48" />;
    case "library": return <LibraryScreen />;
    case "filters": return <LibraryScreen filters />;
    case "game": return <GameScreen />;
    case "playing": return <LibraryScreen menu={byId("wingspan").id} />;
    case "chat": return <ChatScreen />;
  }
  return null;
}
