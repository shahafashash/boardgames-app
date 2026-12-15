"use client";
// PROTOTYPE — Navigation · the user's mix (#80). Throwaway.
// From option 3: the ribbon shell (tabs Library · Pick · Chats, Now Playing ribbon, right dock on a laptop),
// sign-in and Join, the first screen, the Library ledger, and the Chat that rises over the tabs.
// From option 1: the Game's page (Ask · Rules · Learn · About) and the full filter sheet.
// Filters mix: option 3's drop-down chips for one filter at a time, plus an "All filters" chip that opens
// option 1's sheet for several at once.
// Now Playing (Claude's pick, asked for by the user): a Pick's winner lands on the table by itself; by hand,
// "Put on the table" from a Game's ⋯ menu or its page opens a confirm sheet with its Expansions to tick.
import { motion } from "motion/react";
import { SlidersHorizontal, Plus, Search, MessagesSquare, BookOpen, GraduationCap, Info, Swords, ChevronDown, Check } from "lucide-react";
import { library, rootG, nowPlaying, fits, byId, type LibGame } from "./data";
import { f, Chip, SectionTitle, Stepper, Field, PrimaryButton, Sheet, ExpansionToggles, AskBar, ChatRows, StatBlock, Crest } from "./kit";
import { Shell, SignIn, Ledger, ChatScreen, type OnTable } from "./Option3Ribbon";
import { Pending } from "./Option1Tabs";
import { useState } from "react";

export const name4 = "Your mix";

/* ── Library: option 3's ledger; chips from 3 plus option 1's sheet ── */
export function LibraryScreen({ quick, all, toast, empty, phoneAdd }: { quick?: boolean; all?: boolean; toast?: string; empty?: boolean; phoneAdd?: React.ReactNode }) {
  const players = quick || all ? 5 : undefined;
  const shown = players ? library.filter((g) => fits(g, players)) : library;
  return (
    <Shell tab="library" title="Library" toast={toast} onTable={empty ? null : undefined}>
      <div className="hidden lg:flex items-end justify-between">
        <h1 className={`${f.sc} text-[42px] font-bold leading-none tracking-wide`}>The Library</h1>
        <button className={`flex h-11 items-center gap-2 rounded-md border border-dashed border-[var(--gold)] px-4 ${f.sc} text-[16px] text-[var(--gold)]`}><Plus size={17} /> Add a Game</button>
      </div>
      <div className="flex gap-2 lg:mt-5">
      <label className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-md border border-[var(--line)] px-3.5" style={{ background: "var(--bg-2)" }}>
        <Search size={18} className="text-[var(--muted)]" />
        <input aria-label="Search the Library" placeholder="Search 6 Games" className={`min-w-0 flex-1 bg-transparent ${f.serif} text-[18px] outline-none placeholder:text-[var(--muted)]`} />
      </label>
      {phoneAdd}
      </div>
      <div className="relative mt-3 flex flex-wrap gap-2">
        <Chip icon={<SlidersHorizontal size={16} />}>{players ? "All filters · 1" : "All filters"}</Chip>
        <Chip on={!!players} caret>{players ? "5 players" : "Players"}</Chip>
        <Chip caret>Time</Chip>
        <Chip caret>Weight</Chip>
        <Chip caret>Modes</Chip>
        <Chip caret>Rulebook</Chip>
        {quick && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="absolute left-0 top-[104px] z-30 w-[300px] rounded-lg border border-[var(--line)] p-4 shadow-[0_18px_50px_rgba(0,0,0,.55)] sm:top-[52px]" style={{ background: "var(--bg-2)" }}>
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
      <p className={`mt-4 ${f.serif} italic text-[16px] text-[var(--muted)]`}>{players ? `${shown.length} of ${library.length} fit 5 players` : "6 Games, A to Z"}</p>
      <div className="mt-2"><Ledger players={players} onTableId={empty ? null : undefined} /></div>

      {all && (
        <Sheet title="All filters" footer={<div className="flex gap-3"><button className={`h-12 flex-1 rounded-md border border-[var(--line)] ${f.sc} text-[17px]`}>Clear</button><PrimaryButton className="flex-[2]">Show {shown.length} Games</PrimaryButton></div>}>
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

/* ── Confirm sheet: putting a Game on the table, with its Expansions ── */
function PutOnTable({ g }: { g: LibGame }) {
  return (
    <Sheet title={`Put ${g.name} on the table?`} sub="Replaces Root · Riverfolk for everyone at the table."
      footer={<div className="flex gap-3"><button className={`h-12 flex-1 rounded-md border border-[var(--line)] ${f.sc} text-[17px]`}>Cancel</button><PrimaryButton className="flex-[2]"><Swords size={18} /> Put it on the table</PrimaryButton></div>}>
      <div className="flex items-center gap-3 pt-1">
        <Crest g={g} size={44} />
        <div className={`${f.serif} text-[20px] font-bold`}>{g.name}</div>
      </div>
      <div className={`mt-4 ${f.sc} text-[13px] tracking-[.14em] text-[var(--muted)]`}>Expansions in play</div>
      {g.expansions ? <div className="mt-1.5"><ExpansionToggles g={g} /></div>
        : <div className={`mt-1 ${f.serif} italic text-[16px] text-[var(--muted)]`}>The Library has no Expansions for {g.name}.</div>}
    </Sheet>
  );
}

function ChangeExpansions() {
  return (
    <Sheet title="Root is on the table" sub="Change which Expansions are in play. Everyone sees the change."
      footer={<PrimaryButton className="w-full"><Check size={18} /> Save for everyone</PrimaryButton>}>
      <div className={`mt-1 ${f.sc} text-[13px] tracking-[.14em] text-[var(--muted)]`}>Expansions in play</div>
      <div className="mt-1.5"><ExpansionToggles g={rootG} on={nowPlaying.expansions} /></div>
    </Sheet>
  );
}

/* ── A Game's page: option 1's, inside the ribbon shell ── */
export function GameScreen({ g = rootG, sheet, seg0 = "ask", rules, learn, about, ask, onTable }: { ask?: React.ReactNode; onTable?: OnTable; g?: LibGame; sheet?: "expansions" | "put"; seg0?: string; rules?: React.ReactNode; learn?: React.ReactNode; about?: React.ReactNode }) {
  const segs = [
    { k: "ask", label: "Ask", icon: <MessagesSquare size={16} /> },
    { k: "rules", label: "Rules", icon: <BookOpen size={16} /> },
    { k: "learn", label: "Learn", icon: <GraduationCap size={16} /> },
    { k: "about", label: "About", icon: <Info size={16} /> },
  ];
  const [seg, setSeg] = useState(seg0);
  const playing = g.id === (onTable?.g ?? rootG).id;
  return (
    <Shell tab="library" title={g.name} back="Library" onTable={onTable}>
      <div className="flex items-center gap-4">
        <Crest g={g} size={72} />
        <div className="min-w-0">
          <h1 className={`${f.sc} text-[36px] lg:text-[48px] font-bold leading-none tracking-wide`}>{g.name}</h1>
          {g.sub && <div className={`mt-1 ${f.serif} italic text-[16px] text-[var(--muted)]`}>{g.sub}</div>}
          {playing ? (
            <button className={`mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[var(--gold)]/15 px-3 ${f.sc} text-[13px] tracking-wider text-[var(--gold)]`} aria-label="On the table. Change Expansions in play">
              <span className="h-2 w-2 rounded-full bg-[var(--gold)]" /> {g.id === rootG.id ? <>On the table · with Riverfolk <ChevronDown size={14} /></> : "On the table"}
            </button>
          ) : (
            <button className={`mt-2 inline-flex h-11 items-center gap-2 rounded-full border border-[var(--gold)] px-4 ${f.sc} text-[15px] tracking-wide text-[var(--gold)]`}><Swords size={16} /> Put on the table</button>
          )}
        </div>
      </div>

      <div role="tablist" aria-label={`${g.name}'s sections`} className="sticky top-[calc(env(safe-area-inset-top)+56px)] lg:top-0 z-10 -mx-4 mt-5 grid grid-cols-4 gap-1 border-b border-[var(--line)] px-4 py-2 backdrop-blur lg:mx-0 lg:px-0" style={{ background: "color-mix(in srgb, var(--bg) 92%, transparent)" }}>
        {segs.map((s) => (
          <button key={s.k} role="tab" aria-selected={seg === s.k} onClick={() => setSeg(s.k)}
            className={`relative flex h-11 items-center justify-center gap-1.5 rounded-md ${f.sc} text-[15px] tracking-wide ${seg === s.k ? "text-[var(--gold)]" : "text-[var(--muted)]"}`}>
            {s.icon}{s.label}
            {seg === s.k && <motion.span layoutId="seg4" className="absolute inset-x-2 -bottom-2 h-[3px] rounded-t bg-[var(--gold)]" />}
          </button>
        ))}
      </div>

      <div className="mt-5">
        {seg === "ask" && ask}
        {seg === "ask" && !ask && (
          <div className="space-y-5">
            <AskBar placeholder={`Ask about ${g.name}…`} />
            <SectionTitle right={<span className={`${f.sans} text-[13px] text-[var(--muted)]`}>{g.chats ?? 0} Chat{g.chats === 1 ? "" : "s"}</span>}>Chats</SectionTitle>
            {g.id === rootG.id ? <ChatRows /> : <div className={`${f.serif} italic text-[16px] text-[var(--muted)]`}>{g.chats ? `${g.chats} earlier Chat${g.chats > 1 ? "s" : ""}` : "No Chats yet."}</div>}
          </div>
        )}
        {seg === "rules" && rules}
        {seg === "rules" && !rules && <Pending what="Browsing and searching the Rules" ticket="#81" lines={(g.docs ?? []).map((d) => `${d.name} · ${d.rules} Rules`)} />}
        {seg === "learn" && learn}
        {seg === "learn" && !learn && <Pending what={`${g.name}'s Tutorial`} ticket="#83" lines={["Built from the Rulebook by the model"]} />}
        {seg === "about" && <StatBlock g={g} playing={playing ? nowPlaying.expansions : undefined} />}
        {seg === "about" && about}
      </div>

      {sheet === "expansions" && <ChangeExpansions />}
      {sheet === "put" && <PutOnTable g={g} />}
    </Shell>
  );
}

export function Option4({ screen }: { screen: string }) {
  switch (screen) {
    case "signin": return <SignIn />;
    case "register": return <SignIn register />;
    case "home": return <LibraryScreen toast="Signed in as Maya until 03:48" />;
    case "library": return <LibraryScreen />;
    case "filters": return <LibraryScreen quick />;
    case "allfilters": return <LibraryScreen all />;
    case "game": return <GameScreen />;
    case "playing": return <GameScreen g={byId("wingspan")} sheet="put" />;
    case "expansions": return <GameScreen sheet="expansions" />;
    case "chat": return <ChatScreen />;
    case "empty": return <LibraryScreen empty />;
  }
  return null;
}
