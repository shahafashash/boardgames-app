"use client";
// PROTOTYPE — "How do the remaining screens look in the chosen style?" (#84). Throwaway.
// One design per screen, in Candlelit Tome inside the chosen navigation (#80): no options, for approval.
// Found by walking every flow end to end: the Chats tab, the Pick tab with no Pick open, your own menu,
// the Host's PIN reset (Members & PINs, its confirm, and what the Member sees next), coming back to a running
// Tutorial, adding a Game from a phone, and changing a Game from its About section.
// Chats are paraphrased from the Host-verified Question test set (rows on each); no game facts are invented.
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { Search, Flag, Dices, Swords, LogOut, Moon, Sun, Smartphone, KeyRound, Laptop, Plus, Pencil, Layers, FileText, GraduationCap, ChevronRight, Check, Info } from "lucide-react";
import { library, rootG, byId, members, type LibGame } from "../navigation/data";
import { f, bg, Avatar, Crest, Wordmark, Chip, Sheet, PrimaryButton, Keypad, SectionTitle } from "../navigation/kit";
import { Shell } from "../navigation/Option3Ribbon";
import { LibraryScreen, GameScreen } from "../navigation/Option4Mix";
import { lessons } from "../tutorial/content";

const wingspan = byId("wingspan");
const sts = byId("slay-the-spire");

/* ── 1 · The Chats tab ─────────────────────────────────────────── */
type Row = { g: LibGame; q: string; head: string; kind: "verdict" | "none" | "back" | "shown"; by: string; when: string; n: number; live?: boolean; flagged?: number; row: string };
const chats: { group: string; rows: Row[] }[] = [
  {
    group: "Tonight",
    rows: [
      { g: rootG, q: "Who rules a clearing when two players are tied?", head: "No one", kind: "verdict", by: "Noa", when: "20:12", n: 7, live: true, row: "R02" },
      { g: sts, q: "Which character is easiest for a first game?", head: "Ironclad or Silent", kind: "verdict", by: "Noa", when: "19:58", n: 1, row: "S14" },
    ],
  },
  {
    group: "Last week",
    rows: [
      { g: wingspan, q: "How many eggs does it cost to play a bird into the fourth column?", head: "2 eggs", kind: "verdict", by: "Maya", when: "Thu", n: 6, flagged: 1, row: "W02" },
      { g: rootG, q: "they ambushed me, can I do anything", head: "Yes, foil it", kind: "verdict", by: "Dan", when: "Thu", n: 1, row: "R06" },
      { g: sts, q: "Can you draw the order of a combat round?", head: "Shown as a Sketch", kind: "shown", by: "Maya", when: "Thu", n: 2, row: "K1" },
    ],
  },
  {
    group: "Earlier",
    rows: [
      { g: rootG, q: "cats: can I recruit twice if I spend birds", head: "No", kind: "verdict", by: "Shahaf", when: "3 weeks ago", n: 3, row: "R14" },
      { g: sts, q: "whats the best strategy vs the act 1 boss", head: "Not in the Rulebook", kind: "none", by: "Dan", when: "3 weeks ago", n: 1, row: "SU5" },
    ],
  },
];

function Headline({ r }: { r: Row }) {
  if (r.kind === "verdict") return <span className={`rounded-sm bg-[var(--seal)] px-2 py-0.5 ${f.sc} text-[13px] font-bold tracking-wide text-[#f8e3cc]`}>{r.head}</span>;
  return <span className={`rounded-sm border border-[var(--line)] px-2 py-0.5 ${f.sc} text-[13px] tracking-wide text-[var(--muted)]`}>{r.head}</span>;
}

function ChatsScreen() {
  const [game, setGame] = useState<string | null>(null);
  const withChats = [rootG, sts, wingspan];
  return (
    <Shell tab="chats" title="Chats">
      <h1 className={`hidden lg:block ${f.sc} text-[42px] font-bold leading-none tracking-wide`}>Chats</h1>
      <label className="flex h-12 items-center gap-2.5 rounded-md border border-[var(--line)] px-3.5 lg:mt-5" style={{ background: "var(--bg-2)" }}>
        <Search size={18} className="text-[var(--muted)]" />
        <input aria-label="Search every Chat" placeholder="Search every Chat" className={`min-w-0 flex-1 bg-transparent ${f.serif} text-[18px] outline-none placeholder:text-[var(--muted)]`} />
      </label>
      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0" role="group" aria-label="Show Chats for">
        <Chip on={game === null} onClick={() => setGame(null)}>Every Game</Chip>
        {withChats.map((g) => <Chip key={g.id} on={game === g.id} onClick={() => setGame(g.id)}>{g.name}</Chip>)}
      </div>
      <div className="mt-2 space-y-6">
        {chats.map((grp) => {
          const rows = grp.rows.filter((r) => !game || r.g.id === game);
          if (!rows.length) return null;
          return (
            <section key={grp.group}>
              <h2 className={`sticky top-[calc(env(safe-area-inset-top)+56px)] lg:top-0 z-10 py-2 ${f.sc} text-[14px] tracking-[.16em] text-[var(--gold)] backdrop-blur`} style={{ background: "color-mix(in srgb, var(--bg) 88%, transparent)" }}>{grp.group}</h2>
              <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
                {rows.map((r, i) => (
                  <motion.li key={r.row} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                    <a className="flex gap-3 py-3.5 hover:bg-[var(--bg-2)]">
                      <Crest g={r.g} size={32} />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <Headline r={r} />
                          <span className={`${f.sans} text-[13px] text-[var(--muted)]`}>{r.g.name}</span>
                        </span>
                        <span className={`mt-1 block ${f.serif} text-[17px] leading-snug`}>{r.q}</span>
                        <span className={`mt-1 flex flex-wrap items-center gap-x-2 ${f.sans} text-[13px] text-[var(--muted)]`}>
                          {r.live && <span className="inline-flex items-center gap-1 text-[var(--gold)]"><span className="h-2 w-2 rounded-full bg-[var(--gold)]" />Open on the table</span>}
                          <span>{r.by} · {r.when}{r.n > 1 ? ` · ${r.n} Questions` : ""}</span>
                          {r.flagged && <span className="inline-flex items-center gap-1 text-[var(--blood)]"><Flag size={12} /> {r.flagged} flagged</span>}
                        </span>
                      </span>
                    </a>
                  </motion.li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <p className={`mt-6 ${f.serif} italic text-[15px] text-[var(--muted)]`}>Every Chat is shared with the whole group. Open one to read it or ask a follow-up.</p>
    </Shell>
  );
}

/* ── 2 · The Pick tab, no Pick open ────────────────────────────── */
function PickIdle() {
  return (
    <Shell tab="pick" title="Pick">
      <div className="mx-auto max-w-xl">
        <div className="rounded-xl border border-[var(--line)] p-5 text-center grain" style={{ background: "var(--bg-2)" }}>
          <div className="mx-auto flex w-fit -space-x-3">{[byId("blood-rage"), sts, wingspan].map((g) => <Crest key={g.id} g={g} size={44} />)}</div>
          <h1 className={`mt-4 ${f.sc} text-[28px] font-bold leading-tight tracking-wide`}>What shall we play?</h1>
          <p className={`mx-auto mt-1.5 max-w-sm ${f.serif} text-[17px] leading-snug text-[var(--muted)]`}>Say how many are playing, nominate a few Games, then spin the Wheel or vote. It opens on everyone&apos;s phone.</p>
          <PrimaryButton className="mt-5 h-14 w-full text-[19px]"><Dices size={20} /> Start a Pick</PrimaryButton>
        </div>
        <SectionTitle>Tonight&apos;s last Pick</SectionTitle>
        <a className="mt-2 flex items-center gap-3 rounded-lg border border-[var(--line)] p-3.5">
          <Crest g={rootG} size={40} />
          <span className="min-w-0 flex-1">
            <span className={`block ${f.serif} text-[19px] font-bold leading-tight`}>Root won</span>
            <span className={`block ${f.sans} text-[14px] text-[var(--muted)]`}>Ranked Vote · 4 voted · started by Maya at 19:40</span>
          </span>
          <ChevronRight size={20} className="text-[var(--muted)]" />
        </a>
        <p className={`mt-6 ${f.serif} italic text-[15px] text-[var(--muted)]`}>Already know? Put a Game on the table from its ⋯ menu in the Library.</p>
      </div>
    </Shell>
  );
}

/* ── 3 / 4 · Settings: the sidebar's Settings item on a laptop, the avatar on a phone ── */
function SettingsScreen({ host }: { host?: boolean }) {
  const who = host ? "Shahaf" : "Maya";
  const until = host ? "04:02" : "03:48";
  const router = useRouter();
  const params = useSearchParams();
  const look = params.get("look") ?? "vellum";
  const choose = (k: string) => {
    const q = new URLSearchParams(params.toString());
    q.set("look", k);
    q.set("theme", k === "candle" ? "dark" : "light"); // "Like this device": the prototype shows Vellum
    router.replace(`?${q.toString()}`, { scroll: false });
  };
  const looks = [
    { k: "vellum", label: "Vellum", sub: "Light", icon: <Sun size={18} /> },
    { k: "candle", label: "Candlelit", sub: "Dark", icon: <Moon size={18} /> },
    { k: "device", label: host ? "Like this laptop" : "Like this phone", sub: "Follows it", icon: host ? <Laptop size={18} /> : <Smartphone size={18} /> },
  ];
  return (
    <Shell tab="library" title="Library" member={who} until={until} settings>
      <LibraryBody />
      <Sheet title="Settings"
        footer={<button className={`flex h-12 w-full items-center justify-center gap-2 rounded-md border border-[var(--blood)] ${f.sc} text-[17px] font-bold text-[var(--blood)]`}><LogOut size={18} /> Sign out</button>}>
        <div className="space-y-6 pt-2">
          <div className="flex items-center gap-3">
            <Avatar name={who} size={44} />
            <div><div className={`${f.serif} text-[20px] font-bold leading-tight`}>{who}{host && <span className={`ml-2 ${f.sc} text-[13px] font-normal tracking-wider text-[var(--gold)]`}>Host</span>}</div><div className={`${f.sans} text-[14px] text-[var(--muted)]`}>Signed in on this {host ? "laptop" : "phone"} until {until}</div></div>
          </div>
          <div>
            <div className={`${f.sc} text-[13px] tracking-[.14em] text-[var(--muted)]`}>Look</div>
            <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg border border-[var(--line)] p-1" role="radiogroup" aria-label="Look">
              {looks.map((l) => (
                <button key={l.k} role="radio" aria-checked={look === l.k} onClick={() => choose(l.k)} className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-md px-1 text-center ${look === l.k ? "bg-[var(--gold)] text-[var(--gold-ink)]" : "text-[var(--muted)]"}`}>
                  {l.icon}<span className={`${f.sc} text-[14px] font-bold leading-tight`}>{l.label}</span><span className={`${f.sans} text-[12px] leading-tight opacity-80`}>{l.sub}</span>
                </button>
              ))}
            </div>
            <div className={`mt-1.5 ${f.sans} text-[13px] text-[var(--muted)]`}>Saved on this {host ? "laptop" : "phone"} only.</div>
          </div>
          {host && (
            <a className="flex items-center gap-3 rounded-lg border border-[var(--gold)]/60 p-3.5" style={{ background: "var(--bg)" }}>
              <KeyRound size={20} className="text-[var(--gold)]" />
              <span className="min-w-0 flex-1">
                <span className={`block ${f.sc} text-[17px] font-bold text-[var(--gold)]`}>Members &amp; PINs</span>
                <span className={`block ${f.sans} text-[13px] leading-snug text-[var(--muted)]`}>Only on this laptop, the one running Game Night</span>
              </span>
              <ChevronRight size={20} className="text-[var(--muted)]" />
            </a>
          )}
          {!host && <p className={`${f.sans} text-[14px] leading-snug text-[var(--muted)]`}>Signing out keeps your Chats. Forgot your PIN later? Shahaf, the Host, can reset it.</p>}
        </div>
      </Sheet>
    </Shell>
  );
}
function LibraryBody() {
  return (
    <>
      <h1 className={`hidden lg:block ${f.sc} text-[42px] font-bold leading-none tracking-wide`}>The Library</h1>
      <ul className="mt-2 divide-y divide-[var(--line)] border-y border-[var(--line)] lg:mt-5">
        {library.map((g) => <li key={g.id} className="flex min-h-14 items-center gap-3 py-2"><Crest g={g} size={30} /><span className={`flex-1 ${f.serif} text-[18px] font-bold`}>{g.name}</span></li>)}
      </ul>
    </>
  );
}

/* ── 5 / 6 · Members & PINs, on the Host's laptop ──────────────── */
const roster = [
  { name: "Shahaf", note: "The Host · signed in on this laptop", host: true },
  { name: "Maya", note: "Signed in on 1 phone until 03:48" },
  { name: "Noa", note: "Last signed in Thursday" },
  { name: "Dan", note: "Signed in on 1 phone until 04:10" },
  { name: "Ori", note: "Joined tonight at 19:31" },
];
function MembersScreen({ confirm, done }: { confirm?: boolean; done?: boolean }) {
  return (
    <Shell tab="library" title="Members & PINs" back="Library" member="Shahaf" until="04:02" toast={done ? "Noa's PIN is reset" : undefined}>
      <div className="mx-auto max-w-2xl">
        <h1 className={`hidden lg:block ${f.sc} text-[40px] font-bold leading-none tracking-wide`}>Members &amp; PINs</h1>
        <p className={`flex items-start gap-2 ${f.sans} text-[14px] leading-snug text-[var(--muted)] lg:mt-3`}><Laptop size={16} className="mt-0.5 shrink-0 text-[var(--gold)]" /> Only this laptop shows this page, because it runs Game Night. A reset PIN can&apos;t be seen by anyone, you included: the Member chooses a new one.</p>
        <ul className="mt-5 divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {roster.map((m) => (
            <li key={m.name} className="flex min-h-[68px] items-center gap-3 py-2">
              <Avatar name={m.name} size={40} />
              <span className="min-w-0 flex-1">
                <span className={`block ${f.serif} text-[19px] font-bold leading-tight`}>{m.name}</span>
                <span className={`block ${f.sans} text-[13px] text-[var(--muted)]`}>{done && m.name === "Noa" ? "Chooses a new PIN at next sign-in" : m.note}</span>
              </span>
              {m.host ? null : done && m.name === "Noa" ? (
                <span className={`inline-flex items-center gap-1 ${f.sc} text-[14px] text-[var(--gold)]`}><Check size={16} /> Reset</span>
              ) : (
                <button className={`flex h-11 items-center gap-1.5 rounded-md border border-[var(--line)] px-3.5 ${f.sc} text-[15px] hover:border-[var(--gold)]`}><KeyRound size={15} /> Reset PIN</button>
              )}
            </li>
          ))}
        </ul>
      </div>
      {confirm && (
        <Sheet title="Reset Noa's PIN?" sub="Noa chooses a new PIN the next time they sign in."
          footer={<div className="flex gap-3"><button className={`h-12 flex-1 rounded-md border border-[var(--line)] ${f.sc} text-[16px]`}>Keep it</button><PrimaryButton tone="blood" className="flex-[2]"><KeyRound size={17} /> Reset Noa&apos;s PIN</PrimaryButton></div>}>
          <div className="flex items-center gap-3 pt-1"><Avatar name="Noa" size={44} /><div><div className={`${f.serif} text-[20px] font-bold`}>Noa</div><div className={`${f.sans} text-[13px] text-[var(--muted)]`}>Last signed in Thursday</div></div></div>
          <ul className={`mt-4 space-y-2 ${f.sans} text-[15px] leading-snug`}>
            <li className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-[var(--gold)]" /> Noa&apos;s Chats and Questions stay.</li>
            <li className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-[var(--gold)]" /> Anywhere Noa is signed in now stays signed in.</li>
            <li className="flex gap-2"><Info size={16} className="mt-0.5 shrink-0 text-[var(--muted)]" /> Until Noa signs in, anyone who taps Noa&apos;s name chooses the PIN, so tell Noa now.</li>
          </ul>
        </Sheet>
      )}
    </Shell>
  );
}

/* ── 7 · Noa signs in after the reset ──────────────────────────── */
function NewPin() {
  const [pin, setPin] = useState("");
  const press = (k: string) => setPin((p) => (k === "del" ? p.slice(0, -1) : p.length < 4 ? p + k : p));
  return (
    <div className="flex min-h-dvh flex-col px-5 pt-[calc(env(safe-area-inset-top)+24px)] pb-[calc(env(safe-area-inset-bottom)+20px)]" style={bg}>
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col">
        <div className="text-center"><Wordmark size={28} /></div>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {members.map((m) => (
            <span key={m.name} aria-pressed={m.name === "Noa"} className={`flex h-12 items-center gap-2 rounded-full border pl-1.5 pr-4 ${f.serif} text-[18px] ${m.name === "Noa" ? "border-[var(--gold)] bg-[var(--gold)]/15" : "border-[var(--line)]"}`}><Avatar name={m.name} size={36} /> {m.name}</span>
          ))}
        </div>
        <div className={`mx-auto mt-5 flex w-fit items-center gap-2 rounded-full border border-[var(--gold)]/50 px-3.5 py-1.5 ${f.sans} text-[14px] text-[var(--gold)]`}><KeyRound size={15} /> Shahaf reset your PIN</div>
        <div className="mt-4 text-center">
          <div className={`${f.serif} text-[21px] italic`}>Noa, choose a new PIN</div>
          <div className={`${f.sans} text-[13px] text-[var(--muted)]`}>Step 1 of 2 · you&apos;ll type it once more</div>
          <div className="mt-4 flex justify-center gap-4" aria-label={`${pin.length} of 4 digits`}>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="grid h-7 w-7 place-items-center rounded-full border-2" style={{ borderColor: i < pin.length ? "var(--seal)" : "var(--line)", background: i < pin.length ? "var(--seal)" : "transparent" }}>
                {i < pin.length && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className={`${f.serif} text-[13px] font-bold text-[#fbe5cf]`}>§</motion.span>}
              </span>
            ))}
          </div>
        </div>
        <div className="mt-auto pt-5"><Keypad onKey={press} /></div>
      </div>
    </div>
  );
}

/* ── 8 · A Tutorial is running: coming back to it ──────────────── */
function TutorialRunning() {
  const at = 1;
  const card = (
    <a className="flex items-center gap-3 rounded-xl border-2 border-[var(--gold)] p-3" style={{ background: "var(--bg-2)" }} aria-label="Rejoin Slay the Spire's Tutorial">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--gold)]/15 text-[var(--gold)]"><GraduationCap size={22} /></span>
      <span className="min-w-0 flex-1">
        <span className={`block ${f.sc} text-[12px] tracking-[.16em] text-[var(--gold)]`}>Learning together · led by Maya</span>
        <span className={`block truncate ${f.serif} text-[17px] font-bold leading-tight`}>Lesson {at + 1} of {lessons.length}: {lessons[at].title}</span>
      </span>
      <span className={`flex h-11 items-center rounded-full bg-[var(--gold)] px-4 ${f.sc} text-[15px] font-bold text-[var(--gold-ink)]`}>Rejoin</span>
    </a>
  );
  return (
    <Shell tab="chats" title="Chats" member="Dan" until="04:10" onTable={{ g: sts }} action={card}>
      <p className={`mb-3 ${f.sans} text-[14px] text-[var(--muted)]`}>On Dan&apos;s phone. Dan left the Tutorial to look something up; the card above the ribbon takes Dan back to where the table is.</p>
      <ChatsList />
    </Shell>
  );
}
function ChatsList() {
  return (
    <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
      {chats.flatMap((g) => g.rows).slice(0, 4).map((r) => (
        <li key={r.row} className="flex gap-3 py-3"><Crest g={r.g} size={28} /><span className="min-w-0"><Headline r={r} /><span className={`mt-1 block ${f.serif} text-[16px] leading-snug`}>{r.q}</span></span></li>
      ))}
    </ul>
  );
}

/* ── 9 · Adding a Game from a phone ────────────────────────────── */
function AddFromPhone() {
  return (
    <LibraryScreen phoneAdd={
      <button className={`lg:hidden flex h-12 shrink-0 items-center gap-1.5 rounded-md border border-dashed border-[var(--gold)] px-3.5 ${f.sc} text-[16px] text-[var(--gold)]`}><Plus size={18} /> Add</button>
    } />
  );
}

/* ── 10 · About: what any Member can change ────────────────────── */
function AboutChanges() {
  const rows = [
    { icon: <Pencil size={18} />, t: "Edit details", s: "Players, time, weight, Modes" },
    { icon: <Layers size={18} />, t: "Add an Expansion", s: "From the list, or typed in" },
    { icon: <FileText size={18} />, t: "Add a document", s: "Rulebook, Learn to play or Errata" },
  ];
  return (
    <GameScreen seg0="about" about={
      <div className="mt-6 space-y-6">
        <section>
          <SectionTitle>Documents</SectionTitle>
          <ul className="mt-2 divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {rootG.docs!.map((d) => (
              <li key={d.name} className="flex min-h-14 items-center gap-3 py-2">
                <FileText size={18} className="text-[var(--gold)]" />
                <span className="min-w-0 flex-1"><span className={`block ${f.serif} text-[17px] font-bold`}>{d.name}</span><span className={`block ${f.sans} text-[13px] text-[var(--muted)]`}>Rulebook · {d.rules} Rules</span></span>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <SectionTitle>Change {rootG.name}</SectionTitle>
          <ul className="mt-2 grid gap-2 lg:grid-cols-3">
            {rows.map((r) => (
              <li key={r.t}>
                <a className="flex min-h-16 items-center gap-3 rounded-lg border border-[var(--line)] px-3.5 py-2.5 hover:border-[var(--gold)]/60" style={{ background: "var(--bg-2)" }}>
                  <span className="text-[var(--gold)]">{r.icon}</span>
                  <span className="min-w-0 flex-1"><span className={`block ${f.sc} text-[16px] font-bold`}>{r.t}</span><span className={`block ${f.sans} text-[13px] text-[var(--muted)]`}>{r.s}</span></span>
                  <ChevronRight size={18} className="text-[var(--muted)] lg:hidden" />
                </a>
              </li>
            ))}
          </ul>
          <p className={`mt-2 ${f.sans} text-[13px] text-[var(--muted)]`}>Each opens the same steps as adding a Game, on that one step. Any Member can change any Game.</p>
        </section>
      </div>
    } />
  );
}

export const screens = [
  { key: "chats", label: "1 · The Chats tab" },
  { key: "pick", label: "2 · Pick tab, no Pick open" },
  { key: "me", label: "3 · Settings (Maya)" },
  { key: "host", label: "4 · Settings on the Host's laptop" },
  { key: "members", label: "5 · Members & PINs" },
  { key: "reset", label: "6 · Reset Noa's PIN?" },
  { key: "resetdone", label: "7 · After the reset" },
  { key: "newpin", label: "8 · Noa signs in: a new PIN" },
  { key: "tutorial", label: "9 · Coming back to a Tutorial" },
  { key: "add", label: "10 · Add a Game from a phone" },
  { key: "about", label: "11 · About: changing a Game" },
];

export function Screen({ screen }: { screen: string }) {
  switch (screen) {
    case "chats": return <ChatsScreen />;
    case "pick": return <PickIdle />;
    case "me": return <SettingsScreen />;
    case "host": return <SettingsScreen host />;
    case "members": return <MembersScreen />;
    case "reset": return <MembersScreen confirm />;
    case "resetdone": return <MembersScreen done />;
    case "newpin": return <NewPin />;
    case "tutorial": return <TutorialRunning />;
    case "add": return <AddFromPhone />;
    case "about": return <AboutChanges />;
  }
  return null;
}
