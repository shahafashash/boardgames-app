"use client";
// PROTOTYPE — Navigation option 2 · The Table (#80). Throwaway.
// No tabs anywhere. One home screen, the Table: Now Playing on top with its ask bar, then doors to the
// Pick and the Library. Every other screen is one step away and has a Back to the Table.
// Now Playing is set only by a Pick's winner. A Chat is an ordinary screen (there are no tabs to hide).
// Sign-in: one parchment page, "Sign the book", with a Sign in / Join switch.
import { useState } from "react";
import { motion } from "motion/react";
import { Dices, Library, ChevronLeft, ChevronRight, SlidersHorizontal, Plus, BookOpen, Users, Search, X, ScrollText } from "lucide-react";
import { library, rootG, nowPlaying, fits, type LibGame, playersText, timeText } from "./data";
import { f, bg, Avatar, Crest, Wordmark, Flourish, Seal, TaperRule, Chip, StatBlock, ChatRows, SectionTitle, Stepper, PinBoxes, Field, TextInput, PrimaryButton, ChronicleExcerpt, ChronicleDock, ExpansionToggles, HostNote, AskBar, Index } from "./kit";
import { rootChat } from "../chat/content";

export const name2 = "The Table";

function Shell({ trail, title, children, wide }: { trail?: string[]; title?: string; children: React.ReactNode; wide?: boolean }) {
  const back = trail?.[trail.length - 1];
  return (
    <div className="min-h-dvh pb-[calc(env(safe-area-inset-bottom)+40px)]" style={bg}>
      <header className="sticky top-0 z-20 border-b border-[var(--line)] backdrop-blur" style={{ background: "color-mix(in srgb, var(--bg) 90%, transparent)" }}>
        <div className={`mx-auto flex h-[calc(env(safe-area-inset-top)+56px)] items-end gap-2 px-2 pb-1.5 lg:h-16 lg:items-center lg:px-10 lg:pb-0 ${wide ? "max-w-7xl" : "max-w-6xl"}`}>
          {back ? (
            <button className={`flex h-11 items-center gap-0.5 pr-2 ${f.sc} text-[16px] text-[var(--gold)] lg:hidden`}><ChevronLeft size={22} /> {back}</button>
          ) : <span className="pl-2 lg:hidden"><Wordmark /></span>}
          <span className="hidden lg:flex items-center gap-2">
            <Wordmark />
            {trail?.map((t) => (
              <span key={t} className={`flex items-center gap-2 ${f.sc} text-[16px] text-[var(--muted)]`}><ChevronRight size={15} /> <a className="hover:text-[var(--ink)]">{t}</a></span>
            ))}
            {title && trail && <span className={`flex items-center gap-2 ${f.sc} text-[16px]`}><ChevronRight size={15} className="text-[var(--muted)]" /> {title}</span>}
          </span>
          <span className={`min-w-0 flex-1 truncate text-center lg:hidden ${f.sc} text-[19px] font-bold tracking-wide ${back ? "pr-24" : ""}`}>{back ? title : ""}</span>
          {!back && <span className="grid h-11 w-11 place-items-center lg:hidden"><Avatar name="Maya" size={32} /></span>}
          <span className={`hidden lg:flex ml-auto items-center gap-2.5 ${f.sans} text-[14px] text-[var(--muted)]`}>Maya · until 03:48 <Avatar name="Maya" size={32} /></span>
        </div>
      </header>
      <main className={`mx-auto px-4 pt-5 lg:px-10 lg:pt-10 ${wide ? "max-w-7xl" : "max-w-6xl"}`}>{children}</main>
    </div>
  );
}

/* ── Sign the book ─────────────────────────────────────────────── */
function SignIn({ register }: { register?: boolean }) {
  const [mode, setMode] = useState(register ? "join" : "in");
  return (
    <div className="min-h-dvh px-4 pt-[calc(env(safe-area-inset-top)+28px)] pb-10" style={bg}>
      <div className="mx-auto max-w-md">
        <div className="text-center"><Wordmark size={30} /></div>
        <div className="relative mt-5 rounded-sm px-5 pt-6 pb-7 grain shadow-[0_18px_50px_rgba(0,0,0,.5)]" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
          <div className="absolute -top-5 right-4"><Seal text="§" /></div>
          <h1 className={`${f.sc} text-[30px] font-extrabold leading-none text-[var(--blood)]`}>{mode === "in" ? "Sign the book" : "Join the group"}</h1>
          <div className={`mt-1 ${f.serif} italic text-[16px] text-[var(--page-muted)]`}>{mode === "in" ? "Your name and your PIN." : "A name the group knows, and a PIN only you know."}</div>
          <div role="tablist" className="mt-4 grid grid-cols-2 rounded-md border border-[var(--page-muted)]/50 p-1">
            {[["in", "Sign in"], ["join", "I'm new"]].map(([k, l]) => (
              <button key={k} role="tab" aria-selected={mode === k} onClick={() => setMode(k)} className={`h-10 rounded ${f.sc} text-[16px] font-bold tracking-wide ${mode === k ? "bg-[var(--blood)] text-[#fbe5cf]" : "text-[var(--page-muted)]"}`}>{l}</button>
            ))}
          </div>
          <TaperRule />
          <div className="mt-4 space-y-5">
            {mode === "in" ? (
              <>
                <Field label="Your name" tone="page">
                  <div className="relative">
                    <TextInput label="Your name" value="Ma" tone="page" />
                    <div className="absolute inset-x-0 top-[52px] z-10 rounded-md border border-[var(--page-muted)]/50 shadow-lg" style={{ background: "var(--page)" }} role="listbox">
                      <button role="option" aria-selected className={`flex h-12 w-full items-center gap-2.5 px-3 ${f.serif} text-[18px] bg-black/[.05]`}><Avatar name="Maya" size={26} /> Maya</button>
                    </div>
                  </div>
                </Field>
                <div className="pt-12"><Field label="PIN" tone="page"><PinBoxes label="PIN" tone="page" /></Field></div>
                <PrimaryButton tone="blood" className="w-full">Sign in</PrimaryButton>
                <HostNote tone="page" />
              </>
            ) : (
              <>
                <Field label="Your name" tone="page" hint="This is how the group sees your Questions and votes."><TextInput label="Your name" value="Ori" tone="page" /></Field>
                <Field label="Choose a PIN" tone="page"><PinBoxes initial="4821" label="Choose a PIN" tone="page" /></Field>
                <Field label="Once more" tone="page"><PinBoxes initial="48" label="PIN again" tone="page" /></Field>
                <PrimaryButton tone="blood" className="w-full">Join</PrimaryButton>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── The Table (home) ──────────────────────────────────────────── */
function TableHome() {
  return (
    <Shell wide>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_1fr] lg:gap-10">
        <section aria-label="Now Playing" className="min-w-0">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden rounded-xl border border-[var(--gold)]/40 p-5 lg:p-8" style={{ background: "radial-gradient(ellipse at 20% 0%, var(--glow), transparent 70%), var(--bg-2)", boxShadow: "0 0 0 1px rgba(0,0,0,.3), 0 24px 60px rgba(0,0,0,.35)" }}>
            <div className={`${f.sc} text-[14px] tracking-[.18em] text-[var(--gold)]`}>On the table</div>
            <div className="mt-3 flex items-center gap-4">
              <Crest g={rootG} size={84} />
              <div className="min-w-0">
                <h1 className={`${f.sc} text-[44px] lg:text-[60px] font-bold leading-none tracking-wide`}>Root</h1>
                <div className={`mt-1.5 ${f.serif} italic text-[17px] text-[var(--muted)]`}>with The Riverfolk Expansion</div>
              </div>
            </div>
            <div className={`mt-2 ${f.sans} text-[13px] text-[var(--muted)]`}>The Pick chose it at {nowPlaying.at}</div>
            <div className="mt-5"><AskBar placeholder="Ask about Root…" /></div>
            <a className="mt-4 flex min-h-[64px] items-center gap-3 rounded-lg border border-[var(--line)] p-3" style={{ background: "var(--bg)" }}>
              <span className={`shrink-0 rounded-sm bg-[var(--seal)] px-2 py-0.5 ${f.sc} text-[13px] font-bold text-[#f8e3cc]`}>No one</span>
              <div className="min-w-0 flex-1">
                <div className={`${f.sc} text-[16px] tracking-wide`}>Tonight&apos;s Chat · 7 Questions</div>
                <div className={`${f.serif} truncate text-[15px] italic text-[var(--muted)]`}>Who rules a clearing when two players are tied?</div>
              </div>
              <ChevronRight size={20} className="shrink-0 text-[var(--muted)]" />
            </a>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <a className={`flex h-12 items-center justify-center gap-2 rounded-lg border border-[var(--line)] ${f.sc} text-[16px]`}><BookOpen size={17} /> Rules</a>
              <a className={`flex h-12 items-center justify-center gap-2 rounded-lg border border-[var(--line)] ${f.sc} text-[16px]`}>Root&apos;s page</a>
            </div>
          </motion.div>
        </section>

        <section aria-label="Elsewhere" className="min-w-0 space-y-3">
          {[
            { icon: <Dices size={26} />, t: "Start a Pick", s: "Choose what to play next. The winner goes on the table.", gold: true },
            { icon: <Library size={26} />, t: "The Library", s: "6 Games · 3 with a Rulebook" },
            { icon: <Users size={26} />, t: "The group", s: "4 Members · Shahaf is the Host" },
          ].map((d, i) => (
            <motion.a key={d.t} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.08 + i * 0.05 }}
              className={`flex min-h-[84px] items-center gap-4 rounded-xl border p-4 ${d.gold ? "border-[var(--gold)]/60" : "border-[var(--line)]"}`} style={{ background: "var(--bg-2)" }}>
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${d.gold ? "bg-[var(--gold)] text-[var(--gold-ink)]" : "border border-[var(--line)] text-[var(--gold)]"}`}>{d.icon}</span>
              <span className="min-w-0 flex-1">
                <span className={`block ${f.sc} text-[21px] font-bold tracking-wide`}>{d.t}</span>
                <span className={`block ${f.sans} text-[14px] text-[var(--muted)]`}>{d.s}</span>
              </span>
              <ChevronRight size={20} className="text-[var(--muted)]" />
            </motion.a>
          ))}
          <div className="hidden lg:block pt-4">
            <SectionTitle>The Library</SectionTitle>
            <ul className="mt-2 divide-y divide-[var(--line)]">
              {library.map((g) => (
                <li key={g.id} className="flex items-center gap-3 py-2"><Crest g={g} size={26} /><span className={`flex-1 ${f.serif} text-[17px]`}>{g.name}</span><span className={`${f.sans} text-[13px] text-[var(--muted)]`}>{playersText(g)} · {timeText(g)}</span></li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </Shell>
  );
}

/* ── Library: crest cards; Refine opens on the page and dims what doesn't fit ── */
function Card({ g, dim, i }: { g: LibGame; dim?: boolean; i: number }) {
  return (
    <motion.li initial={{ opacity: 0, y: 10 }} animate={{ opacity: dim ? 0.35 : 1, y: 0 }} transition={{ delay: i * 0.04 }}>
      <a className="relative flex h-full flex-col items-center rounded-lg border border-[var(--line)] px-3 pt-4 pb-3 text-center" style={{ background: "var(--bg-2)" }}>
        {g.docs && <span className="absolute right-2.5 top-2.5 text-[var(--gold)]" aria-label="Has a Rulebook"><ScrollText size={18} /></span>}
        <Crest g={g} size={60} />
        <div className={`mt-2 ${f.serif} text-[19px] font-bold leading-tight`}>{g.name}</div>
        {g.sub && <div className={`${f.serif} text-[13px] italic leading-tight text-[var(--muted)]`}>{g.sub}</div>}
        <div className={`mt-auto pt-2 ${f.sans} text-[13px] leading-snug text-[var(--muted)]`}>{playersText(g)} players · {timeText(g)}<br />weight {g.weight.toFixed(1)}</div>
      </a>
    </motion.li>
  );
}

function LibraryScreen({ refine }: { refine?: boolean }) {
  return (
    <Shell trail={["The Table"]} title="The Library">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className={`hidden lg:block ${f.sc} text-[44px] font-bold leading-none tracking-wide`}>The Library</h1>
          <p className={`${f.serif} italic text-[16px] text-[var(--muted)] lg:mt-2`}>{refine ? "3 of 6 fit 5 players. The rest are dimmed." : "6 Games, held in common."}</p>
        </div>
        <div className="flex gap-2">
          <button aria-expanded={!!refine} className={`flex h-11 items-center gap-1.5 rounded-full border px-4 ${f.sc} text-[15px] ${refine ? "border-[var(--gold)] text-[var(--gold)]" : "border-[var(--line)]"}`}><SlidersHorizontal size={16} /> Refine{refine && <span className="ml-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--gold)] px-1 text-[12px] font-bold text-[var(--gold-ink)]">1</span>}</button>
          <button aria-label="Add a Game" className="grid h-11 w-11 place-items-center rounded-full bg-[var(--gold)] text-[var(--gold-ink)]"><Plus size={20} /></button>
        </div>
      </div>

      {refine && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="overflow-hidden">
          <div className="mt-4 rounded-sm p-4 grain shadow-[0_10px_30px_rgba(0,0,0,.35)]" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
            <div className="flex items-center justify-between">
              <div className={`${f.sc} text-[20px] font-bold text-[var(--blood)]`}>Refine</div>
              <button aria-label="Close Refine" className="grid h-11 w-11 place-items-center text-[var(--page-muted)]"><X size={20} /></button>
            </div>
            <TaperRule />
            <dl className={`grid gap-3 ${f.sans} text-[15px] sm:grid-cols-2`}>
              <div className="flex items-center justify-between gap-3"><dt className="font-bold text-[var(--blood)]">Players</dt><dd className="[&_button]:border-[var(--page-muted)]/50 [&_span]:text-[var(--blood)]"><Stepper value={5} label="Players" /></dd></div>
              <div className="flex items-center justify-between gap-3"><dt className="font-bold text-[var(--blood)]">Time</dt><dd>any</dd></div>
              <div className="flex items-center justify-between gap-3"><dt className="font-bold text-[var(--blood)]">Weight</dt><dd>any</dd></div>
              <div className="flex items-center justify-between gap-3"><dt className="font-bold text-[var(--blood)]">Modes</dt><dd>any</dd></div>
              <div className="flex items-center justify-between gap-3"><dt className="font-bold text-[var(--blood)]">Rulebook</dt><dd>any</dd></div>
            </dl>
          </div>
        </motion.div>
      )}

      <label className="mt-4 flex h-12 items-center gap-2.5 rounded-md border border-[var(--line)] px-3.5" style={{ background: "var(--bg-2)" }}>
        <Search size={18} className="text-[var(--muted)]" />
        <input aria-label="Search the Library" placeholder="Search by name" className={`min-w-0 flex-1 bg-transparent ${f.serif} text-[18px] outline-none placeholder:text-[var(--muted)]`} />
      </label>
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {library.map((g, i) => <Card key={g.id} g={g} i={i} dim={refine && !fits(g, 5)} />)}
      </ul>
    </Shell>
  );
}

/* ── A Game's page: one long tome page with a contents strip ───── */
function GameScreen() {
  const toc = ["Ask", "Chats", "Rules", "Learn", "Details"];
  return (
    <Shell trail={["The Table", "The Library"]} title="Root">
      <div className="lg:grid lg:grid-cols-[180px_1fr] lg:gap-10">
        <nav aria-label="Contents" className="sticky top-[calc(env(safe-area-inset-top)+56px)] z-10 -mx-4 mb-4 flex gap-1 overflow-x-auto border-b border-[var(--line)] px-3 py-1.5 backdrop-blur lg:top-24 lg:mx-0 lg:mb-0 lg:flex-col lg:self-start lg:border-b-0 lg:border-l lg:px-0 lg:py-0" style={{ background: "color-mix(in srgb, var(--bg) 92%, transparent)" }}>
          <div className={`hidden lg:block pl-4 pb-2 ${f.sc} text-[14px] tracking-[.16em] text-[var(--muted)]`}>Contents</div>
          {toc.map((t, i) => (
            <a key={t} href={`#${t.toLowerCase()}`} className={`flex h-11 shrink-0 items-center gap-1.5 rounded-md px-3 lg:rounded-none lg:pl-4 ${f.sc} text-[16px] tracking-wide ${i === 0 ? "text-[var(--gold)] lg:border-l-2 lg:border-[var(--gold)] lg:-ml-px" : "text-[var(--muted)]"}`}>
              <span className="text-[13px] opacity-70">§{i + 1}</span> {t}
            </a>
          ))}
        </nav>
        <div className="min-w-0 space-y-10">
          <div className="flex items-center gap-4">
            <Crest g={rootG} size={76} />
            <div>
              <h1 className={`${f.sc} text-[40px] lg:text-[56px] font-bold leading-none tracking-wide`}>Root</h1>
              <div className={`mt-1 ${f.serif} italic text-[16px] text-[var(--muted)]`}>{rootG.sub}</div>
              <div className={`mt-1.5 ${f.sans} text-[14px] text-[var(--gold)]`}>On the table now · with Riverfolk</div>
            </div>
          </div>
          <section id="ask" className="scroll-mt-28"><SectionTitle>§1 Ask</SectionTitle><div className="mt-3"><AskBar placeholder="Ask about Root…" /></div></section>
          <section id="chats" className="scroll-mt-28"><SectionTitle right={<span className={`${f.sans} text-[13px] text-[var(--muted)]`}>4 Chats</span>}>§2 Chats</SectionTitle><div className="mt-2"><ChatRows /></div></section>
          <section id="rules" className="scroll-mt-28">
            <SectionTitle>§3 Rules</SectionTitle>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {rootG.docs!.map((d) => (
                <a key={d.name} className="flex min-h-16 items-center gap-3 rounded-lg border border-[var(--line)] p-3" style={{ background: "var(--bg-2)" }}>
                  <BookOpen size={20} className="text-[var(--gold)]" /><span className="flex-1"><span className={`block ${f.serif} text-[18px] font-bold`}>{d.name}</span><span className={`${f.sans} text-[13px] text-[var(--muted)]`}>{d.rules} Rules</span></span><ChevronRight size={18} className="text-[var(--muted)]" />
                </a>
              ))}
            </div>
            <p className={`mt-2 ${f.serif} italic text-[14px] text-[var(--muted)]`}>Browsing and searching the Rules is decided in #81.</p>
          </section>
          <section id="learn" className="scroll-mt-28"><SectionTitle>§4 Learn</SectionTitle><p className={`mt-2 ${f.serif} italic text-[16px] text-[var(--muted)]`}>Root&apos;s Tutorial goes here; what it is is decided in #83.</p></section>
          <section id="details" className="scroll-mt-28"><SectionTitle>§5 Details</SectionTitle><div className="mt-3 max-w-lg"><StatBlock g={rootG} playing={nowPlaying.expansions} /></div></section>
        </div>
      </div>
    </Shell>
  );
}

/* ── Now Playing comes only from a Pick: the winner screen hands the Game to the Table ── */
function PickWinner() {
  return (
    <Shell trail={["The Table"]} title="The Pick">
      <div className="mx-auto max-w-xl text-center">
        <div className={`${f.sc} text-[15px] tracking-[.18em] text-[var(--muted)]`}>The Wheel has spoken</div>
        <motion.div initial={{ scale: 0.7, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", damping: 12 }} className="mt-5 flex justify-center"><Crest g={rootG} size={120} /></motion.div>
        <h1 className={`mt-4 ${f.sc} text-[54px] font-bold leading-none tracking-wide`}>Root</h1>
        <div className={`mt-2 ${f.serif} italic text-[17px] text-[var(--muted)]`}>out of Root, Wingspan and Slay the Spire · 4 playing</div>
        <div className="mt-6 text-left">
          <div className={`mb-2 ${f.sc} text-[14px] tracking-[.16em] text-[var(--gold)]`}>Which Expansions are in play?</div>
          <ExpansionToggles g={rootG} on={nowPlaying.expansions} />
        </div>
        <PrimaryButton className="mt-6 w-full">Put Root on the table</PrimaryButton>
        <p className={`mt-4 ${f.sans} text-[14px] leading-snug text-[var(--muted)]`}>This is the only way a Game goes on the table. Already know what you&apos;re playing? Start a Pick with just that Game.</p>
      </div>
    </Shell>
  );
}

function ChatScreen() {
  return (
    <Shell trail={["The Table"]} title="Tonight's Chat" wide>
      <div className="hidden lg:flex items-center gap-3">
        <Crest g={rootG} size={34} />
        <div><div className={`${f.sc} text-[20px] font-bold leading-tight`}>Tonight&apos;s Chat</div><div className={`${f.sans} text-[13px] text-[var(--muted)]`}>Root · Riverfolk in play · 7 Questions</div></div>
      </div>
      <div className="mx-auto flex max-w-[1000px] gap-8">
        <div className="min-w-0 flex-1 pb-28"><ChronicleExcerpt /></div>
        <Index items={rootChat} />
      </div>
      <div className="fixed inset-x-0 bottom-0 z-20 pb-[calc(env(safe-area-inset-bottom)+10px)] pt-6" style={{ background: "linear-gradient(transparent, var(--bg) 30%)" }}>
        <div className="mx-auto max-w-[1000px] px-3 lg:px-10 xl:pr-[262px]"><ChronicleDock /></div>
      </div>
    </Shell>
  );
}

export function Option2({ screen }: { screen: string }) {
  switch (screen) {
    case "signin": return <SignIn />;
    case "register": return <SignIn register />;
    case "home": return <TableHome />;
    case "library": return <LibraryScreen />;
    case "filters": return <LibraryScreen refine />;
    case "game": return <GameScreen />;
    case "playing": return <PickWinner />;
    case "chat": return <ChatScreen />;
  }
  return null;
}
