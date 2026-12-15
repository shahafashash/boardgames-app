"use client";
// PROTOTYPE — Navigation option 1 · Three tabs (#80). Throwaway.
// Phone: Library · Pick · Now Playing tabs (sidebar on a laptop). Screens push on top of a tab.
// Now Playing is its own tab: a Pick's winner lands there, and "Change" on that tab sets it by hand.
// A Chat is a pushed screen: the tabs hide; Back returns to the Game.
// Sign-in: tap your name from the roll call, then a 4-box PIN.
import { useState } from "react";
import { motion } from "motion/react";
import { Library, Dices, ChevronLeft, Search, SlidersHorizontal, Plus, BookOpen, GraduationCap, MessagesSquare, Info, ChevronRight, ArrowLeftRight, Check, UserPlus } from "lucide-react";
import { ChatShell, root as chatRoot } from "../chat/parts";
import { library, rootG, members, nowPlaying, fits, type LibGame } from "./data";
import { f, bg, Avatar, Crest, Wordmark, Flourish, Chip, statsLine, RulebookTag, StatBlock, ChatRows, SectionTitle, Stepper, PinBoxes, Field, TextInput, PrimaryButton, Sheet, ChronicleExcerpt, ChronicleDock, ExpansionToggles, HostNote, AskBar, Index } from "./kit";
import { rootChat } from "../chat/content";

export const name1 = "Three tabs";

type Tab = "library" | "pick" | "playing";

function Shell({ tab, title, back, children, flat }: { tab: Tab; title: string; back?: string; children: React.ReactNode; flat?: boolean }) {
  const nav: { k: Tab; label: string; icon: React.ReactNode }[] = [
    { k: "library", label: "Library", icon: <Library size={22} strokeWidth={1.6} /> },
    { k: "pick", label: "Pick", icon: <Dices size={22} strokeWidth={1.6} /> },
    { k: "playing", label: "Now Playing", icon: <Crest g={rootG} size={19} /> },
  ];
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_1fr]" style={bg}>
      <aside className="hidden lg:flex flex-col gap-1 border-r border-[var(--line)] px-5 py-8 sticky top-0 h-dvh">
        <Wordmark size={28} />
        <div className="mb-6"><Flourish /></div>
        {nav.map((n) => (
          <a key={n.k} className={`flex min-h-12 items-center gap-3 rounded-md px-3 py-2 ${f.sc} text-[17px] tracking-wide ${tab === n.k ? "bg-[var(--bg-2)] text-[var(--gold)] ring-1 ring-[var(--line)]" : "text-[var(--muted)] hover:text-[var(--ink)]"}`}>
            {n.icon}
            <span className="min-w-0">
              {n.label}
              {n.k === "playing" && <span className={`block ${f.serif} text-[14px] normal-case italic tracking-normal text-[var(--muted)]`}>Root · Riverfolk</span>}
            </span>
          </a>
        ))}
        <div className="mt-auto flex items-center gap-3 border-t border-[var(--line)] pt-4">
          <Avatar name="Maya" size={36} />
          <div className={`${f.sans} text-sm`}>Maya<div className="text-xs text-[var(--muted)]">Signed in until 03:48</div></div>
        </div>
      </aside>

      <div className="min-w-0 pb-[calc(env(safe-area-inset-bottom)+92px)] lg:pb-16">
        <header className="lg:hidden sticky top-0 z-20 flex h-[calc(env(safe-area-inset-top)+56px)] items-end gap-1 border-b border-[var(--line)] px-2 pb-1.5 backdrop-blur" style={{ background: "color-mix(in srgb, var(--bg) 90%, transparent)" }}>
          {back ? (
            <button className={`flex h-11 items-center gap-0.5 pr-2 ${f.sc} text-[16px] text-[var(--gold)]`}><ChevronLeft size={22} /> {back}</button>
          ) : <span className="w-2" />}
          <span className={`min-w-0 flex-1 truncate ${back ? "text-center pr-16" : ""} ${f.sc} text-[20px] font-bold tracking-wide`}>{title}</span>
          {!back && <span className="grid h-11 w-11 place-items-center"><Avatar name="Maya" size={32} /></span>}
        </header>
        {back && (
          <a className={`hidden lg:inline-flex items-center gap-1 px-10 pt-8 ${f.sc} text-[16px] text-[var(--muted)]`}><ChevronLeft size={17} /> {back}</a>
        )}
        <div className={flat ? "" : "mx-auto max-w-5xl px-4 lg:px-10 pt-5 lg:pt-6"}>{children}</div>
      </div>

      <nav className="lg:hidden fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-[var(--line)] pb-[env(safe-area-inset-bottom)]" style={{ background: "var(--bg-2)" }}>
        {nav.map((n) => (
          <a key={n.k} aria-current={tab === n.k ? "page" : undefined} className={`relative flex h-16 flex-col items-center justify-center gap-1 ${f.sc} text-[13px] tracking-wide ${tab === n.k ? "text-[var(--gold)]" : "text-[var(--muted)]"}`}>
            {tab === n.k && <motion.span layoutId="tabmark" className="absolute top-0 h-[3px] w-10 rounded-b bg-[var(--gold)]" />}
            {n.icon}
            {n.label}
          </a>
        ))}
      </nav>
    </div>
  );
}

/* ── Sign-in: roll call, then PIN ─────────────────────────────── */
function SignIn({ register }: { register?: boolean }) {
  const [who, setWho] = useState<string | null>(register ? null : "Maya");
  return (
    <div className="min-h-dvh px-5 pt-[calc(env(safe-area-inset-top)+40px)] pb-10" style={bg}>
      <div className="mx-auto max-w-md">
        <div className="text-center">
          <Wordmark size={34} />
          <div className="mt-2 flex justify-center"><Flourish /></div>
          <h1 className={`mt-5 ${f.serif} text-[24px] italic`}>{register ? "Join the group" : "Who's at the table?"}</h1>
        </div>

        {!register ? (
          <>
            <ul className="mt-6 grid grid-cols-2 gap-3">
              {members.map((m) => (
                <li key={m.name}>
                  <button onClick={() => setWho(m.name)} aria-pressed={who === m.name}
                    className={`flex h-[72px] w-full items-center gap-3 rounded-lg border px-3 text-left transition-colors ${who === m.name ? "border-[var(--gold)] ring-2 ring-[var(--gold)]/40" : "border-[var(--line)]"}`} style={{ background: "var(--bg-2)" }}>
                    <Avatar name={m.name} size={42} />
                    <span>
                      <span className={`block ${f.serif} text-[20px] font-bold leading-tight`}>{m.name}</span>
                      {m.host && <span className={`${f.sc} text-[12px] tracking-wider text-[var(--gold)]`}>Host</span>}
                    </span>
                  </button>
                </li>
              ))}
              <li className="col-span-2">
                <a className={`flex h-12 items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--gold)]/70 ${f.sc} text-[16px] tracking-wide text-[var(--gold)]`}><UserPlus size={18} /> I&apos;m new here</a>
              </li>
            </ul>
            {who && (
              <motion.div key={who} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-6 rounded-lg p-5 grain shadow-[0_14px_40px_rgba(0,0,0,.4)]" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
                <div className={`${f.serif} text-[20px]`}><b>{who}</b>, your PIN</div>
                <div className="mt-3"><PinBoxes initial="12" label={`${who}'s PIN`} tone="page" /></div>
                <div className="mt-4"><HostNote tone="page" /></div>
              </motion.div>
            )}
          </>
        ) : (
          <div className="mt-6 space-y-6 rounded-lg p-5 grain shadow-[0_14px_40px_rgba(0,0,0,.4)]" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
            <Field label="Your name" tone="page" hint="This is how the group sees your Questions and votes."><TextInput label="Your name" value="Ori" tone="page" /></Field>
            <Field label="Choose a 4-digit PIN" tone="page"><PinBoxes initial="4821" label="Choose a PIN" tone="page" /></Field>
            <Field label="Type it again" tone="page"><PinBoxes initial="48" label="PIN again" tone="page" autoFocus /></Field>
            <PrimaryButton tone="blood" className="w-full">Join</PrimaryButton>
            <button className={`block w-full text-center ${f.sans} text-[15px] text-[var(--page-muted)] underline underline-offset-2`}>I&apos;m already in the group</button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Library ───────────────────────────────────────────────────── */
function GameRow({ g, i, dim }: { g: LibGame; i: number; dim?: boolean }) {
  return (
    <motion.li initial={{ opacity: 0, y: 8 }} animate={{ opacity: dim ? 0.45 : 1, y: 0 }} transition={{ delay: i * 0.04 }}>
      <a className="flex min-h-[84px] items-center gap-4 rounded-lg border border-[var(--line)] p-3 pr-3 hover:border-[var(--gold)]/50" style={{ background: "var(--bg-2)" }}>
        <Crest g={g} />
        <div className="min-w-0 flex-1">
          <div className={`${f.serif} text-[21px] font-bold leading-tight`}>{g.name}</div>
          {g.sub && <div className={`${f.serif} truncate text-[14px] italic text-[var(--muted)]`}>{g.sub}</div>}
          <div className={`mt-0.5 ${f.sans} text-[14px] text-[var(--muted)]`}>{statsLine(g)}</div>
          <div className="mt-1"><RulebookTag g={g} short /></div>
        </div>
        <ChevronRight size={20} className="shrink-0 text-[var(--muted)]" />
      </a>
    </motion.li>
  );
}

function LibraryScreen({ filters }: { filters?: boolean }) {
  const shown = filters ? library.filter((g) => fits(g, 5)) : library;
  return (
    <Shell tab="library" title="The Library">
      <div className="hidden lg:flex items-end justify-between">
        <h1 className={`${f.sc} text-[44px] font-bold leading-none tracking-wide`}>The Library</h1>
        <PrimaryButton><Plus size={18} /> Add a Game</PrimaryButton>
      </div>
      <label className="mt-1 lg:mt-6 flex h-12 items-center gap-2.5 rounded-md border border-[var(--line)] px-3.5" style={{ background: "var(--bg-2)" }}>
        <Search size={18} className="text-[var(--muted)]" />
        <input aria-label="Search the Library" placeholder="Search 6 Games" className={`min-w-0 flex-1 bg-transparent ${f.serif} text-[18px] outline-none placeholder:text-[var(--muted)]`} />
      </label>
      <div className="mt-3 flex flex-wrap gap-2">
        <Chip on={filters} icon={<SlidersHorizontal size={16} />}>{filters ? "5 players" : "Filters"}</Chip>
        <Chip>Under an hour</Chip>
        <Chip>Has a Rulebook</Chip>
        <Chip>Co-op</Chip>
      </div>
      <p className={`mt-4 ${f.serif} italic text-[16px] text-[var(--muted)]`}>{filters ? `${shown.length} of ${library.length} Games fit 5 players` : `${library.length} Games, A to Z`}</p>
      <ul className="mt-2 grid gap-3 lg:grid-cols-2">
        {shown.map((g, i) => <GameRow key={g.id} g={g} i={i} />)}
      </ul>
      <button className={`lg:hidden mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--gold)] ${f.sc} text-[16px] tracking-wide text-[var(--gold)]`}><Plus size={18} /> Add a Game</button>

      {filters && (
        <Sheet title="Filter the Library" footer={<div className="flex gap-3"><button className={`h-12 flex-1 rounded-md border border-[var(--line)] ${f.sc} text-[17px]`}>Clear</button><PrimaryButton className="flex-[2]">Show {shown.length} Games</PrimaryButton></div>}>
          <div className="space-y-6 pt-2">
            <Field label="How many are playing?" hint="A Game shows when it plays this many, with any of its Expansions."><Stepper value={5} label="Players" /></Field>
            <Field label="Time"><div className="flex flex-wrap gap-2"><Chip on>Any</Chip><Chip>Under 30 min</Chip><Chip>Under an hour</Chip><Chip>Up to 2 h</Chip></div></Field>
            <Field label="Weight"><div className="flex flex-wrap gap-2"><Chip on>Any</Chip><Chip>Light</Chip><Chip>Medium</Chip><Chip>Heavy</Chip></div></Field>
            <Field label="Modes"><div className="flex flex-wrap gap-2"><Chip>Competitive</Chip><Chip>Co-op</Chip><Chip>Solo</Chip></div></Field>
            <Field label="Rulebook"><div className="flex flex-wrap gap-2"><Chip on>Any</Chip><Chip>Has a Rulebook</Chip></div></Field>
          </div>
        </Sheet>
      )}
    </Shell>
  );
}

/* ── A Game's page: header, then Ask · Rules · Learn · About sections as a segmented control ── */
function GameScreen() {
  const segs = [
    { k: "ask", label: "Ask", icon: <MessagesSquare size={16} /> },
    { k: "rules", label: "Rules", icon: <BookOpen size={16} /> },
    { k: "learn", label: "Learn", icon: <GraduationCap size={16} /> },
    { k: "about", label: "About", icon: <Info size={16} /> },
  ];
  const [seg, setSeg] = useState("ask");
  return (
    <Shell tab="library" title="Root" back="Library">
      <div className="flex items-center gap-4 lg:mt-2">
        <Crest g={rootG} size={72} />
        <div className="min-w-0">
          <h1 className={`${f.sc} text-[36px] lg:text-[52px] font-bold leading-none tracking-wide`}>Root</h1>
          <div className={`mt-1 ${f.serif} italic text-[16px] text-[var(--muted)]`}>{rootG.sub}</div>
          <div className={`mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--gold)]/15 px-2.5 py-1 ${f.sc} text-[13px] tracking-wider text-[var(--gold)]`}>
            <span className="h-2 w-2 rounded-full bg-[var(--gold)]" /> Now Playing · with Riverfolk
          </div>
        </div>
      </div>

      <div role="tablist" aria-label="Root's sections" className="sticky top-[calc(env(safe-area-inset-top)+56px)] lg:top-0 z-10 -mx-4 mt-5 grid grid-cols-4 gap-1 border-b border-[var(--line)] px-4 py-2 backdrop-blur lg:mx-0 lg:max-w-xl lg:px-0" style={{ background: "color-mix(in srgb, var(--bg) 92%, transparent)" }}>
        {segs.map((s) => (
          <button key={s.k} role="tab" aria-selected={seg === s.k} onClick={() => setSeg(s.k)}
            className={`relative flex h-11 items-center justify-center gap-1.5 rounded-md ${f.sc} text-[15px] tracking-wide ${seg === s.k ? "text-[var(--gold)]" : "text-[var(--muted)]"}`}>
            {s.icon}{s.label}
            {seg === s.k && <motion.span layoutId="seg" className="absolute inset-x-2 -bottom-2 h-[3px] rounded-t bg-[var(--gold)]" />}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0">
          {seg === "ask" && (
            <div className="space-y-5">
              <AskBar placeholder="Ask about Root…" />
              <SectionTitle right={<span className={`${f.sans} text-[13px] text-[var(--muted)]`}>4 Chats</span>}>Chats</SectionTitle>
              <ChatRows />
            </div>
          )}
          {seg === "rules" && <Pending what="Browsing and searching the Rules" ticket="#81" lines={["Learning to Play · 60 Rules", "The Law of Root · 541 Rules"]} />}
          {seg === "learn" && <Pending what="Root's Tutorial" ticket="#83" lines={["Built from the Rulebook by the model"]} />}
          {seg === "about" && <div className="lg:hidden"><StatBlock g={rootG} playing={nowPlaying.expansions} /></div>}
        </div>
        <div className="hidden lg:block"><StatBlock g={rootG} playing={nowPlaying.expansions} /></div>
      </div>
    </Shell>
  );
}

export function Pending({ what, ticket, lines }: { what: string; ticket: string; lines: string[] }) {
  return (
    <div className="rounded-lg border border-dashed border-[var(--line)] p-5">
      <div className={`${f.sc} text-[18px] tracking-wide text-[var(--gold)]`}>{what}</div>
      {lines.map((l) => <div key={l} className={`mt-1 ${f.sans} text-[15px]`}>{l}</div>)}
      <div className={`mt-2 ${f.serif} italic text-[15px] text-[var(--muted)]`}>Its look is decided in {ticket}.</div>
    </div>
  );
}

/* ── Now Playing tab ───────────────────────────────────────────── */
function PlayingScreen({ changing }: { changing?: boolean }) {
  const withBook = library.filter((g) => g.docs);
  const rest = library.filter((g) => !g.docs);
  const [chosen, setChosen] = useState("root");
  return (
    <Shell tab="playing" title="Now Playing">
      <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-10">
      <div className="min-w-0">
        <div className={`${f.sc} text-[14px] tracking-[.16em] text-[var(--muted)]`}>On the table since {nowPlaying.at} · chosen by the Pick</div>
        <div className="mt-3 flex items-center gap-4">
          <Crest g={rootG} size={88} />
          <div className="min-w-0 flex-1">
            <h1 className={`${f.sc} text-[42px] lg:text-[56px] font-bold leading-none tracking-wide`}>Root</h1>
            <div className={`mt-1.5 ${f.serif} italic text-[17px] text-[var(--muted)]`}>with The Riverfolk Expansion</div>
          </div>
        </div>
        <button className={`mt-4 flex h-11 items-center gap-2 rounded-full border border-[var(--line)] px-4 ${f.sc} text-[15px] tracking-wide`}><ArrowLeftRight size={16} /> Change</button>

        <div className="mt-6"><AskBar placeholder="Ask about Root…" /></div>
        <a className="mt-5 flex min-h-[72px] items-center gap-3 rounded-lg border border-[var(--line)] p-3.5" style={{ background: "var(--bg-2)" }}>
          <MessagesSquare size={22} className="text-[var(--gold)]" />
          <div className="min-w-0 flex-1">
            <div className={`${f.sc} text-[17px] tracking-wide`}>Tonight&apos;s Chat</div>
            <div className={`${f.sans} truncate text-[14px] text-[var(--muted)]`}>{rootChat.filter((i) => !("divider" in i)).length} Questions · last by Maya</div>
          </div>
          <ChevronRight size={20} className="text-[var(--muted)]" />
        </a>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <a className={`flex h-14 items-center justify-center gap-2 rounded-lg border border-[var(--line)] ${f.sc} text-[16px]`}><BookOpen size={18} /> Rules</a>
          <a className={`flex h-14 items-center justify-center gap-2 rounded-lg border border-[var(--line)] ${f.sc} text-[16px]`}><Info size={18} /> Root&apos;s page</a>
        </div>
      </div>
      <div className="hidden lg:block"><StatBlock g={rootG} playing={nowPlaying.expansions} /></div>
      </div>

      {changing && (
        <Sheet title="What's on the table?" sub="Everyone sees the same Game. A Pick's winner goes here by itself." footer={<PrimaryButton className="w-full"><Check size={18} /> Put Root on the table</PrimaryButton>}>
          <div className={`mt-1 ${f.sc} text-[13px] tracking-[.14em] text-[var(--muted)]`}>With a Rulebook</div>
          <ul className="mt-1.5 space-y-2">
            {withBook.map((g) => (
              <li key={g.id}>
                <button onClick={() => setChosen(g.id)} aria-pressed={chosen === g.id} className={`flex min-h-14 w-full items-center gap-3 rounded-md border px-3 text-left ${chosen === g.id ? "border-[var(--gold)]" : "border-[var(--line)]"}`} style={{ background: "var(--bg)" }}>
                  <Crest g={g} size={30} />
                  <span className={`flex-1 ${f.serif} text-[18px] font-bold`}>{g.name}</span>
                  {chosen === g.id && <Check size={20} className="text-[var(--gold)]" />}
                </button>
                {chosen === g.id && g.expansions && (
                  <div className="mt-2 ml-4 border-l-2 border-[var(--gold)]/50 pl-3">
                    <div className={`mb-1.5 ${f.sc} text-[13px] tracking-[.14em] text-[var(--muted)]`}>Expansions in play</div>
                    <ExpansionToggles g={g} on={nowPlaying.expansions} />
                  </div>
                )}
              </li>
            ))}
          </ul>
          <div className={`mt-4 ${f.sc} text-[13px] tracking-[.14em] text-[var(--muted)]`}>No Rulebook yet</div>
          <div className={`mt-1 ${f.serif} text-[17px] text-[var(--muted)]`}>{rest.map((g) => g.name).join(" · ")}</div>
        </Sheet>
      )}
    </Shell>
  );
}

/* ── A Chat open: a pushed screen; the phone tabs hide, Back returns to the Game ── */
function ChatScreen() {
  return (
    <ChatShell member="Maya" game={chatRoot} title="Tonight&apos;s Chat" sub="Root · Riverfolk in play · 7 Questions" wide dock={<div className="mx-auto max-w-[1000px] xl:pr-[252px]"><ChronicleDock /></div>}>
      <div className="mx-auto flex max-w-[1000px] gap-8">
        <div className="min-w-0 flex-1 pb-6"><ChronicleExcerpt /></div>
        <Index items={rootChat} />
      </div>
    </ChatShell>
  );
}

export function Option1({ screen }: { screen: string }) {
  switch (screen) {
    case "signin": return <SignIn />;
    case "register": return <SignIn register />;
    case "home": return <PlayingScreen />;
    case "library": return <LibraryScreen />;
    case "filters": return <LibraryScreen filters />;
    case "game": return <GameScreen />;
    case "playing": return <PlayingScreen changing />;
    case "chat": return <ChatScreen />;
  }
  return null;
}
