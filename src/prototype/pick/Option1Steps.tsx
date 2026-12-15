"use client";
// PROTOTYPE — Pick option 1 · Steps (#82). Throwaway.
// Like adding a Game (#79): the Pick opens full-screen over the tabs, one question per screen, a progress line on
// top and the main button at the thumb. Everyone who joins sees the same steps; the set-up steps are the starter's,
// the others watch them fill in. The Wheel is a round wheel of crests. A ranked ballot is tapped in order on big
// rows. Results are a points table, then the winner fills the screen and goes on the table.
import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, Check, Lock, Dices, Vote, ListOrdered, Eye, Swords, Sparkles, Minus, Plus } from "lucide-react";
import { bg, Chip, Field, Avatar } from "../navigation/kit";
import { library } from "../navigation/data";
import { Shell } from "../navigation/Option3Ribbon";
import { f, Crest, me, starter, playing, players, fitting, leftOut, shortlist, sts, tally, tied, placeName, useBallot, useNoms, LockedCount, Wheel, type LibGame } from "./parts";

export const name1 = "Steps";

const steps = ["Players", "Filters", "Shortlist", "Way", "Vote", "Result"];

function Flow({ at, children, main, sub, starterOnly, hint, live }: { at: number; children: React.ReactNode; main?: React.ReactNode; sub?: React.ReactNode; starterOnly?: boolean; hint?: string; live?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col" style={bg}>
      <header className="sticky top-0 z-20 border-b border-[var(--line)] px-4 pt-[calc(env(safe-area-inset-top)+8px)] pb-3 backdrop-blur" style={{ background: "color-mix(in srgb, var(--bg) 92%, transparent)" }}>
        <div className="mx-auto flex max-w-xl items-center justify-between">
          <button aria-label="Close the Pick (it stays open for the others)" className="-ml-2 grid h-11 w-11 place-items-center text-[var(--muted)]"><X size={22} /></button>
          <div className="text-center">
            <div className={`${f.sc} text-[18px] font-bold tracking-wide`}>Pick</div>
            <div className={`${f.sans} text-[12px] text-[var(--muted)]`}>Started by {starter} · {live ? "live on every phone" : `${playing} playing`}</div>
          </div>
          <div className="flex -space-x-2" aria-label={`${players.length} Members in the Pick`}>{players.slice(0, 3).map((p) => <span key={p} className="rounded-full ring-2 ring-[var(--bg)]"><Avatar name={p} size={26} /></span>)}</div>
        </div>
        <div className="mx-auto mt-2 flex max-w-xl gap-1.5" aria-label={`Step ${at + 1} of ${steps.length}: ${steps[at]}`}>
          {steps.map((s, i) => (
            <div key={s} className="min-w-0 flex-1">
              <div className="h-1 overflow-hidden rounded-full bg-[var(--line)]">{i <= at && <motion.div initial={{ width: i === at ? 0 : "100%" }} animate={{ width: "100%" }} transition={{ duration: 0.4 }} className="h-full bg-[var(--gold)]" />}</div>
              <div className={`mt-1 truncate ${f.sans} text-[11px] ${i === at ? "text-[var(--gold)]" : "text-[var(--muted)]"}`}>{s}</div>
            </div>
          ))}
        </div>
      </header>
      <motion.main initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }} className="mx-auto w-full max-w-xl flex-1 px-4 pt-5 pb-40">{children}</motion.main>
      {main && (
        <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--line)] px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)]" style={{ background: "var(--bg-2)" }}>
          <div className="mx-auto max-w-xl">
            {sub && <div className="mb-2.5">{sub}</div>}
            {main}
            {(starterOnly || hint) && <div className={`mt-2 text-center ${f.sans} text-[13px] text-[var(--muted)]`}>{hint ?? `Only ${starter}, who started the Pick, sees this button.`}</div>}
          </div>
        </footer>
      )}
    </div>
  );
}

const H = ({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) => (
  <div className="mb-5"><h1 className={`${f.sc} text-[30px] font-bold leading-tight`}>{children}</h1>{sub && <p className={`mt-1 ${f.serif} text-[17px] italic text-[var(--muted)]`}>{sub}</p>}</div>
);
const Btn = ({ children, on = true, onClick, tone = "gold" }: { children: React.ReactNode; on?: boolean; onClick?: () => void; tone?: "gold" | "blood" }) => (
  <motion.button whileTap={on ? { scale: 0.97 } : undefined} disabled={!on} onClick={onClick} className={`flex h-14 w-full items-center justify-center gap-2 rounded-md ${f.sc} text-[19px] font-bold tracking-wide disabled:opacity-40 ${tone === "gold" ? "bg-[var(--gold)] text-[var(--gold-ink)]" : "bg-[var(--blood)] text-[#fbe5cf]"}`}>{children}</motion.button>
);
const Meta = ({ g }: { g: LibGame }) => <span className={`${f.sans} text-[14px] text-[var(--muted)]`}>{g.players[0]}–{g.players[1]} · {g.time[0] === g.time[1] ? g.time[0] : `${g.time[0]}–${g.time[1]}`} min · weight {g.weight.toFixed(1)}</span>;

/* 1 · How many are playing (the Pick tab, nobody has started one) */
function Players() {
  const [n, setN] = useState(playing);
  return (
    <Flow at={0} main={<Btn>Next</Btn>}>
      <H sub="That sets the player count for the Games shown.">How many are playing?</H>
      <div className="flex items-center justify-center gap-6 py-6">
        <button aria-label="Fewer" onClick={() => setN(Math.max(1, n - 1))} className="grid h-16 w-16 place-items-center rounded-full border border-[var(--line)]"><Minus size={26} /></button>
        <motion.span key={n} initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={`w-24 text-center ${f.sc} text-[88px] font-bold leading-none text-[var(--gold)]`} aria-live="polite">{n}</motion.span>
        <button aria-label="More" onClick={() => setN(n + 1)} className="grid h-16 w-16 place-items-center rounded-full border border-[var(--line)]"><Plus size={26} /></button>
      </div>
      <p className={`text-center ${f.serif} italic text-[17px] text-[var(--muted)]`}>{library.filter((g) => g.players[0] <= n && n <= g.players[1]).length} of {library.length} Games play {n}</p>
      <p className={`mt-8 ${f.sans} text-[14px] leading-snug text-[var(--muted)]`}>Starting a Pick tells every phone. Anyone signed in can nominate and vote; there is one Pick open at a time.</p>
    </Flow>
  );
}

/* 2 · Filters */
function Filters() {
  return (
    <Flow at={1} main={<Btn>Show {fitting.length} Games</Btn>} starterOnly>
      <H sub="All optional. Expansions count: a Game fits if any of its Expansions makes it fit.">Anything else?</H>
      <div className="space-y-6">
        <Field label="Time"><div className="flex flex-wrap gap-2"><Chip on>Any</Chip><Chip>Under an hour</Chip><Chip>Up to 2 h</Chip><Chip>Long is fine</Chip></div></Field>
        <Field label="Weight"><div className="flex flex-wrap gap-2"><Chip>Any</Chip><Chip>Light</Chip><Chip on>Medium</Chip><Chip on>Heavy</Chip></div></Field>
        <Field label="Modes"><div className="flex flex-wrap gap-2"><Chip on>Any</Chip><Chip>Competitive</Chip><Chip>Co-op</Chip></div></Field>
      </div>
      <p className={`mt-6 ${f.serif} italic text-[16px] text-[var(--muted)]`}>Left out: {leftOut.map((g) => g.name).join(", ")} (too light).</p>
    </Flow>
  );
}

/* 3 · Shortlist: nominations arrive live */
function Shortlist() {
  const { by, toggle, count } = useNoms();
  return (
    <Flow at={2} live main={<Btn>Next · choose the way</Btn>} starterOnly sub={<p className={`text-center ${f.sans} text-[14px] text-[var(--muted)]`} role="status">{count} of 6 nominated</p>}>
      <H sub="Tap to nominate. Everyone's nominations show here as they come in.">Nominate Games</H>
      <ul className="space-y-2">
        {fitting.map((g) => {
          const who = by(g.id);
          return (
            <li key={g.id}>
              <button onClick={() => toggle(g.id)} aria-pressed={!!who} className={`flex min-h-[72px] w-full items-center gap-3 rounded-lg border px-3 text-left transition-colors ${who ? "border-[var(--gold)] bg-[var(--gold)]/10" : "border-[var(--line)]"}`}>
                <Crest g={g} size={40} />
                <span className="min-w-0 flex-1">
                  <span className={`block ${f.serif} text-[19px] font-bold leading-tight`}>{g.name}</span>
                  <Meta g={g} />
                </span>
                <AnimatePresence>
                  {who && (
                    <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} className="flex items-center gap-1.5">
                      <Avatar name={who} size={26} /><span className={`${f.sans} text-[13px] text-[var(--muted)]`}>{who === me ? "You" : who}</span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </li>
          );
        })}
      </ul>
      <button className={`mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-md border border-dashed border-[var(--line)] ${f.sc} text-[16px] text-[var(--muted)]`}><Sparkles size={17} /> Nobody nominating? Let the app suggest</button>
    </Flow>
  );
}

/* 4 · Choose the way */
function Way() {
  const [way, setWay] = useState("ranked");
  const ways = [
    { k: "wheel", icon: <Dices size={26} />, t: "The Wheel", d: "One spin. Every Game has the same chance." },
    { k: "ranked", icon: <ListOrdered size={26} />, t: "Ranked Vote", d: "Everyone ranks their top 3: 3, 2 and 1 points." },
    { k: "unranked", icon: <Vote size={26} />, t: "Vote", d: "One vote each. Most votes wins." },
  ];
  return (
    <Flow at={3} main={<Btn>Start the {way === "wheel" ? "Wheel" : "Vote"}</Btn>} starterOnly hint={`Only ${starter} chooses. The way can't change once it starts.`}>
      <H sub={`${shortlist.length} Games: ${shortlist.map((g) => g.name).join(", ")}.`}>How do we choose?</H>
      <div className="space-y-3" role="radiogroup" aria-label="Way to choose">
        {ways.map((w) => (
          <button key={w.k} role="radio" aria-checked={way === w.k} onClick={() => setWay(w.k)} className={`flex min-h-[84px] w-full items-center gap-4 rounded-lg border-2 px-4 text-left ${way === w.k ? "border-[var(--gold)] bg-[var(--gold)]/10" : "border-[var(--line)]"}`}>
            <span className={way === w.k ? "text-[var(--gold)]" : "text-[var(--muted)]"}>{w.icon}</span>
            <span className="flex-1"><span className={`block ${f.sc} text-[21px] font-bold`}>{w.t}</span><span className={`${f.sans} text-[15px] text-[var(--muted)]`}>{w.d}</span></span>
            <span className={`grid h-6 w-6 place-items-center rounded-full border-2 ${way === w.k ? "border-[var(--gold)] bg-[var(--gold)]" : "border-[var(--line)]"}`}>{way === w.k && <Check size={14} className="text-[var(--gold-ink)]" />}</span>
          </button>
        ))}
      </div>
      <p className={`mt-4 ${f.sans} text-[14px] text-[var(--muted)]`}>A tie in either Vote spins the Wheel between the tied Games.</p>
    </Flow>
  );
}

/* 5 · The Wheel */
function WheelStep({ items = shortlist, land = 1, tie }: { items?: LibGame[]; land?: number; tie?: boolean }) {
  const [state, setState] = useState<"idle" | "spinning" | "done">("idle");
  return (
    <Flow at={tie ? 5 : 4} live main={state === "done" ? <Btn><Swords size={19} /> See {items[land].name}</Btn> : <Btn on={state === "idle"} onClick={() => setState("spinning")}><Dices size={20} /> {state === "spinning" ? "Spinning…" : "Spin"}</Btn>} starterOnly={state === "idle"} hint={state === "idle" ? `${starter} spins. Every phone sees the same spin.` : undefined}>
      <H sub={tie ? `${tied.map((g) => g.name).join(" and ")} tied on 9 points.` : "Every Game has the same chance."}>{tie ? "A tie. The Wheel decides." : "The Wheel"}</H>
      <div className="py-4"><Wheel items={items} land={land} spinning={state !== "idle"} onDone={() => setState("done")} /></div>
      <div className="h-16 text-center" role="status">
        {state === "done" && <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`${f.sc} text-[28px] font-bold text-[var(--gold)]`}>{items[land].name}</motion.div>}
      </div>
    </Flow>
  );
}

/* 6 · Ranked ballot */
function Ranked({ lockedStart }: { lockedStart?: boolean }) {
  const b = useBallot(lockedStart ? ["root", "slay-the-spire", "wingspan"] : ["root"]);
  const locked = b.locked || lockedStart;
  return (
    <Flow at={4} live
      sub={<LockedCount n={locked ? 3 : 2} />}
      main={locked ? <Btn tone="blood"><Eye size={20} /> Show results to everyone</Btn> : <Btn on={b.full} onClick={b.lock}><Lock size={18} /> Lock my vote</Btn>}
      starterOnly={!!locked}
      hint={locked ? `Only ${starter} sees this. Nobody sees a ballot until then.` : b.full ? "Once locked, it can't change." : `Tap ${3 - b.ranks.length} more, in order.`}>
      <H sub={locked ? "Locked. Waiting for the others." : "Tap your favourite first, then your 2nd and 3rd. Tap again to take one out."}>Your top 3</H>
      <ul className="space-y-2">
        {shortlist.map((g) => {
          const i = (locked && lockedStart ? ["root", "slay-the-spire", "wingspan"] : b.ranks).indexOf(g.id);
          return (
            <li key={g.id}>
              <button onClick={() => b.tap(g.id)} disabled={!!locked} aria-label={`${g.name}${i >= 0 ? `, your ${placeName[i]} choice` : ""}`} className={`flex min-h-[76px] w-full items-center gap-3 rounded-lg border-2 px-3 text-left ${i >= 0 ? "border-[var(--gold)]" : "border-[var(--line)]"} ${locked && i < 0 ? "opacity-45" : ""}`} style={{ background: i >= 0 ? "color-mix(in srgb, var(--gold) 10%, transparent)" : undefined }}>
                <span className="grid h-12 w-12 shrink-0 place-items-center">
                  <AnimatePresence mode="wait">
                    {i >= 0 ? (
                      <motion.span key="n" initial={{ scale: 0.4, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0.4, opacity: 0 }} className={`grid h-12 w-12 place-items-center rounded-full bg-[var(--gold)] ${f.sc} text-[24px] font-bold text-[var(--gold-ink)]`}>{i + 1}</motion.span>
                    ) : <motion.span key="c" initial={{ opacity: 0 }} animate={{ opacity: 1 }}><Crest g={g} size={38} /></motion.span>}
                  </AnimatePresence>
                </span>
                <span className="min-w-0 flex-1"><span className={`block ${f.serif} text-[19px] font-bold`}>{g.name}</span><Meta g={g} /></span>
                {i >= 0 && <span className={`${f.sc} text-[15px] text-[var(--gold)]`}>{3 - i} pt{i < 2 ? "s" : ""}</span>}
                {locked && i >= 0 && <Lock size={16} className="text-[var(--muted)]" />}
              </button>
            </li>
          );
        })}
      </ul>
    </Flow>
  );
}

/* 7 · Unranked ballot */
function Unranked() {
  const [pick, setPick] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  return (
    <Flow at={4} live sub={<LockedCount n={locked ? 2 : 1} />} main={<Btn on={!!pick && !locked} onClick={() => setLocked(true)}><Lock size={18} /> {locked ? "Locked" : "Lock my vote"}</Btn>} hint={pick ? "Once locked, it can't change." : "Choose one Game."}>
      <H sub="One vote each. Most votes wins.">Your vote</H>
      <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Your vote">
        {shortlist.map((g) => (
          <button key={g.id} role="radio" aria-checked={pick === g.id} disabled={locked} onClick={() => setPick(g.id)} className={`flex min-h-[150px] flex-col items-center justify-center gap-2 rounded-lg border-2 p-3 ${pick === g.id ? "border-[var(--gold)] bg-[var(--gold)]/10" : "border-[var(--line)]"} ${locked && pick !== g.id ? "opacity-40" : ""}`}>
            <Crest g={g} size={52} />
            <span className={`text-center ${f.serif} text-[18px] font-bold leading-tight`}>{g.name}</span>
            {pick === g.id && <Check size={18} className="text-[var(--gold)]" />}
          </button>
        ))}
      </div>
    </Flow>
  );
}

/* Dan's Pick tab while Maya's Pick is open: one card that opens the full-screen steps */
function Join() {
  return (
    <Shell tab="pick" title="Pick">
      <p className={`mb-3 ${f.sans} text-[14px] text-[var(--muted)]`}>On Dan&apos;s phone. The tab shows the open Pick; tapping it opens the same steps Maya sees.</p>
      <div className="rounded-xl border-2 border-[var(--gold)] p-4" style={{ background: "var(--bg-2)" }}>
        <div className="flex items-center gap-3"><Avatar name="Maya" size={44} /><div className="flex-1"><div className={`${f.serif} text-[20px] font-bold`}>Maya started a Pick</div><div className={`${f.sans} text-[14px] text-[var(--muted)]`}>4 playing · step 3 of 6: Shortlist · 3 nominated</div></div></div>
        <div className="mt-3 flex gap-2">{shortlist.slice(0, 3).map((g) => <Crest key={g.id} g={g} size={34} />)}</div>
        <button className={`mt-4 h-14 w-full rounded-md bg-[var(--gold)] ${f.sc} text-[19px] font-bold text-[var(--gold-ink)]`}>Join the Pick</button>
      </div>
      <p className={`mt-6 ${f.serif} italic text-[16px] text-[var(--muted)]`}>One Pick is open at a time. When it ends, this tab offers to start a new one.</p>
    </Shell>
  );
}

/* 9 · Waiting, on Dan's phone (not the starter) */
function Waiting() {
  return (
    <Flow at={4} live main={<div className={`flex h-14 items-center justify-center gap-2 rounded-md border border-[var(--line)] ${f.sc} text-[17px] text-[var(--muted)]`}><Lock size={17} /> Locked · waiting for Maya</div>} sub={<LockedCount n={3} />} hint="On Dan's phone. Maya shows the results when she's ready.">
      <H sub="Your ballot is sealed. Nobody sees it until Maya shows the results.">Vote locked</H>
      <ol className="space-y-2">
        {["root", "blood-rage", "slay-the-spire"].map((id, i) => {
          const g = shortlist.find((x) => x.id === id)!;
          return (
            <li key={id} className="flex min-h-[64px] items-center gap-3 rounded-lg border border-[var(--line)] px-3">
              <span className={`grid h-10 w-10 place-items-center rounded-full border-2 border-[var(--gold)] ${f.sc} text-[20px] font-bold text-[var(--gold)]`}>{i + 1}</span>
              <span className={`flex-1 ${f.serif} text-[18px] font-bold`}>{g.name}</span>
              <Lock size={16} className="text-[var(--muted)]" />
            </li>
          );
        })}
      </ol>
    </Flow>
  );
}

/* 10 · Results */
function Results() {
  const rows = tally();
  const max = rows[0].pts;
  return (
    <Flow at={5} live main={<Btn><Dices size={20} /> Spin for the tie</Btn>} starterOnly hint={`${starter} spins; every phone sees it.`}>
      <H sub="All 4 ballots, shown on every phone.">The results</H>
      <ul className="space-y-3">
        {rows.map((r, i) => (
          <li key={r.g.id}>
            <div className="flex items-center gap-3">
              <Crest g={r.g} size={36} />
              <span className={`flex-1 ${f.serif} text-[19px] font-bold`}>{r.g.name}</span>
              <span className={`${f.sc} text-[22px] font-bold ${r.pts === max ? "text-[var(--gold)]" : "text-[var(--muted)]"}`}>{r.pts}</span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[var(--line)]">
              <motion.div initial={{ width: 0 }} animate={{ width: `${(r.pts / 12) * 100}%` }} transition={{ delay: 0.15 * i, duration: 0.7 }} className="h-full rounded-full" style={{ background: r.pts === max ? "var(--gold)" : "var(--muted)" }} />
            </div>
          </li>
        ))}
      </ul>
      <div className={`mt-5 rounded-md border border-[var(--seal)] px-4 py-3 ${f.serif} text-[17px]`} style={{ background: "color-mix(in srgb, var(--seal) 18%, transparent)" }}>
        <b>Root and Slay the Spire tie on 9.</b> The Wheel decides between them.
      </div>
      <details className="mt-5">
        <summary className={`cursor-pointer ${f.sc} text-[16px] text-[var(--gold)] min-h-11 flex items-center`}>See every ballot</summary>
        <BallotTable />
      </details>
    </Flow>
  );
}

export function BallotTable() {
  const rows: [string, string[]][] = [["Maya", ["Root", "Slay the Spire", "Wingspan"]], ["Noa", ["Slay the Spire", "Root", "Blood Rage"]], ["Dan", ["Root", "Blood Rage", "Slay the Spire"]], ["Shahaf", ["Slay the Spire", "Wingspan", "Root"]]];
  return (
    <table className={`mt-2 w-full ${f.sans} text-[14px]`}>
      <thead><tr className="text-left text-[var(--muted)]"><th className="py-1 font-normal"></th><th className="font-normal">1st</th><th className="font-normal">2nd</th><th className="font-normal">3rd</th></tr></thead>
      <tbody>{rows.map(([who, r]) => <tr key={who} className="border-t border-[var(--line)]"><td className="py-2 pr-2 font-bold">{who}</td>{r.map((x) => <td key={x} className="pr-2">{x}</td>)}</tr>)}</tbody>
    </table>
  );
}

/* 12 · Winner */
function Winner() {
  return (
    <Flow at={5} live main={<Btn><Swords size={19} /> Open Slay the Spire</Btn>} hint="It's on the table for everyone. The Pick is closed.">
      <div className="flex flex-col items-center pt-6 text-center">
        <div className={`${f.sc} text-[15px] tracking-[.2em] text-[var(--muted)]`}>Tonight we play</div>
        <motion.div initial={{ scale: 0.5, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: "spring", damping: 12, stiffness: 140 }} className="mt-6"><Crest g={sts} size={140} /></motion.div>
        <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className={`mt-5 ${f.sc} text-[42px] font-bold leading-none text-[var(--gold)]`}>Slay the Spire</motion.h1>
        <p className={`mt-2 ${f.serif} italic text-[18px] text-[var(--muted)]`}>won the tie on the Wheel · 9 points</p>
        <div className={`mt-6 inline-flex items-center gap-2 rounded-full bg-[var(--gold)]/15 px-4 py-2 ${f.sc} text-[15px] text-[var(--gold)]`}><span className="h-2 w-2 rounded-full bg-[var(--gold)]" /> Now on the table · replaces Root</div>
        <p className={`mt-4 ${f.sans} text-[14px] text-[var(--muted)]`}>1–4 players · 30–150 min · co-op · no Expansions needed</p>
      </div>
    </Flow>
  );
}

export function Option1({ screen }: { screen: string }) {
  switch (screen) {
    case "start": return <Players />;
    case "filters": return <Filters />;
    case "join": return <Join />;
    case "shortlist": return <Shortlist />;
    case "way": return <Way />;
    case "wheel": return <WheelStep land={1} />;
    case "ranked": return <Ranked />;
    case "unranked": return <Unranked />;
    case "locked": return <Ranked lockedStart />;
    case "waiting": return <Waiting />;
    case "results": return <Results />;
    case "tie": return <WheelStep items={tied} land={1} tie />;
    case "winner": return <Winner />;
  }
  return null;
}
