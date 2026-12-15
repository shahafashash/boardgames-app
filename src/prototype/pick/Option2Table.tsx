"use client";
// PROTOTYPE — Pick option 2 · The Table (#82). Throwaway.
// The Pick never leaves its tab. One live page, under the tabs and the Now Playing ribbon: the candidate Games are
// cards dealt on the table, and every stage happens on those same cards. Filters fade cards out, nominations pull
// cards forward with the nominator's name, the Wheel is a light that chases round the cards and slows to a stop.
// A ranked Vote hands you three tokens (3, 2, 1): tap a card to place the next one. Show results turns the cards
// over to show their points. The main action sits in a bar above the ribbon.
import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Lock, Dices, Eye, Swords, Sparkles, ListOrdered, Vote, Check, X } from "lucide-react";
import { Shell } from "../navigation/Option3Ribbon";
import { Chip, Avatar } from "../navigation/kit";
import { library } from "../navigation/data";
import { f, Crest, me, starter, playing, fitting, shortlist, sts, tally, tied, useBallot, useNoms, useChase, LockedCount, type LibGame } from "./parts";

export const name2 = "The Table";

type Stage = "setup" | "shortlist" | "vote" | "result";
const stages: { k: Stage; t: string }[] = [{ k: "setup", t: "Set up" }, { k: "shortlist", t: "Nominate" }, { k: "vote", t: "Choose" }, { k: "result", t: "Result" }];

function Stages({ at, who = starter }: { at: Stage; who?: string }) {
  const i = stages.findIndex((s) => s.k === at);
  return (
    <div className="mb-4">
      <div className="flex items-center justify-between gap-3">
        <div className={`${f.sc} text-[13px] tracking-[.16em] text-[var(--muted)]`}>Pick · started by {who} · {playing} playing</div>
        <button aria-label="Leave the Pick screen" className="grid h-9 w-9 place-items-center rounded-full text-[var(--muted)] lg:hidden"><X size={18} /></button>
      </div>
      <ol className="mt-2 flex gap-1.5" aria-label={`Stage ${i + 1} of 4: ${stages[i].t}`}>
        {stages.map((s, j) => (
          <li key={s.k} className={`flex h-8 flex-1 items-center justify-center rounded-full ${f.sc} text-[13px] tracking-wide ${j === i ? "bg-[var(--gold)] text-[var(--gold-ink)] font-bold" : j < i ? "bg-[var(--gold)]/15 text-[var(--gold)]" : "border border-[var(--line)] text-[var(--muted)]"}`}>{s.t}</li>
        ))}
      </ol>
    </div>
  );
}

/* A card on the table. */
function Card({ g, state = "plain", by, token, lit, pts, rank, onTap, label }: {
  g: LibGame; state?: "plain" | "dim" | "nominated" | "chosen" | "gone"; by?: string; token?: number; lit?: boolean; pts?: number; rank?: number; onTap?: () => void; label?: string;
}) {
  const flipped = pts !== undefined;
  return (
    <motion.button layout onClick={onTap} aria-label={label ?? g.name} aria-pressed={state === "nominated" || token !== undefined}
      animate={{ opacity: state === "dim" ? 0.35 : 1, y: state === "nominated" || lit ? -6 : 0, scale: lit ? 1.04 : 1 }}
      transition={{ type: "spring", damping: 22, stiffness: 300 }}
      className={`relative flex h-[168px] sm:h-auto sm:aspect-[3/4] w-full flex-col items-center rounded-xl border-2 p-3 text-center ${lit ? "border-[var(--gold)] shadow-[0_0_0_4px_rgba(217,171,79,.35),0_18px_40px_rgba(0,0,0,.6)]" : state === "nominated" || token !== undefined ? "border-[var(--gold)] shadow-[0_14px_30px_rgba(0,0,0,.5)]" : "border-[var(--line)] shadow-[0_8px_20px_rgba(0,0,0,.35)]"}`}
      style={{ background: flipped ? "var(--page)" : "linear-gradient(170deg, var(--bg-2), var(--bg))", color: flipped ? "var(--page-ink)" : undefined }}>
      {flipped ? (
        <motion.div initial={{ rotateY: 90 }} animate={{ rotateY: 0 }} transition={{ duration: 0.45, delay: (rank ?? 0) * 0.12 }} className="flex h-full w-full flex-col items-center justify-between grain">
          <div className={`${f.sc} text-[12px] tracking-[.14em] text-[var(--page-muted)]`}>{(rank ?? 0) < 2 ? "Tied 1st" : "Tied 3rd"}</div>
          <div className={`${f.sc} text-[46px] font-bold leading-none ${rank! < 2 ? "text-[var(--blood)]" : "text-[var(--page-muted)]"}`}>{pts}</div>
          <div className={`${f.serif} text-[16px] font-bold leading-tight`}>{g.name}</div>
        </motion.div>
      ) : (
        <>
          <div className="mt-1"><Crest g={g} size={44} /></div>
          <div className={`mt-2 ${f.serif} text-[18px] font-bold leading-tight`}>{g.name}</div>
          <div className={`mt-1 ${f.sans} text-[13px] text-[var(--muted)]`}>{g.players[0]}–{g.players[1]} · {g.time[0]}–{g.time[1]}′</div>
          <div className="mt-auto h-7">
            {by && <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold)]/15 py-0.5 pl-0.5 pr-2.5"><Avatar name={by} size={24} /><span className={`${f.sans} text-[13px] text-[var(--gold)]`}>{by === me ? "You" : by}</span></span>}
          </div>
        </>
      )}
      <AnimatePresence>
        {token !== undefined && (
          <motion.span key={token} initial={{ y: -60, scale: 1.4, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: -30, opacity: 0 }} transition={{ type: "spring", damping: 14, stiffness: 260 }}
            className={`absolute -right-2 -top-2 grid h-12 w-12 place-items-center rounded-full border-2 border-[#f1d68f] ${f.sc} text-[24px] font-bold text-[var(--gold-ink)] shadow-[0_6px_14px_rgba(0,0,0,.5)]`} style={{ background: "radial-gradient(circle at 35% 30%, #f3d78e, var(--gold) 60%, #8a6420)" }}>{token}</motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

const Grid = ({ children }: { children: React.ReactNode }) => <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{children}</div>;
const Action = ({ children, on = true, onClick, tone = "gold" }: { children: React.ReactNode; on?: boolean; onClick?: () => void; tone?: "gold" | "blood" }) => (
  <motion.button whileTap={on ? { scale: 0.97 } : undefined} disabled={!on} onClick={onClick} className={`flex h-14 w-full items-center justify-center gap-2 rounded-xl ${f.sc} text-[19px] font-bold tracking-wide shadow-[0_-4px_20px_rgba(0,0,0,.5)] disabled:bg-[var(--bg-2)] disabled:text-[var(--muted)] disabled:border disabled:border-[var(--line)] ${tone === "gold" ? "bg-[var(--gold)] text-[var(--gold-ink)]" : "bg-[var(--blood)] text-[#fbe5cf]"}`}>{children}</motion.button>
);
const Note = ({ children }: { children: React.ReactNode }) => <p className={`mt-4 ${f.sans} text-[14px] leading-snug text-[var(--muted)]`}>{children}</p>;

/* 0 · The Pick tab with nothing open: set up right on the table */
function Setup({ filtersOpen }: { filtersOpen?: boolean }) {
  const [n, setN] = useState(filtersOpen ? playing : 0);
  const heavy = filtersOpen;
  const fits = (g: LibGame) => (!n || (g.players[0] <= n && n <= g.players[1])) && (!heavy || g.weight >= 2);
  const count = library.filter(fits).length;
  return (
    <Shell tab="pick" title="Pick" action={<Action on={!!n}>{n ? `Deal ${count} Games · start the Pick` : "How many are playing?"}</Action>}>
      <Stages at="setup" />
      <div className={`${f.sc} text-[19px] tracking-wide text-[var(--gold)]`}>How many are playing?</div>
      <div className="mt-2 grid max-w-md grid-cols-7 gap-1.5" role="radiogroup" aria-label="Players">
        {[2, 3, 4, 5, 6, 7, 8].map((k) => (
          <button key={k} role="radio" aria-checked={n === k} onClick={() => setN(k)} className={`aspect-square min-h-11 rounded-full border-2 ${f.sc} text-[19px] font-bold ${n === k ? "border-[var(--gold)] bg-[var(--gold)] text-[var(--gold-ink)]" : "border-[var(--line)]"}`}>{k}</button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Chip caret>Time</Chip>
        <Chip caret on={heavy}>{heavy ? "Medium–Heavy" : "Weight"}</Chip>
        <Chip caret>Modes</Chip>
      </div>
      <p className={`mt-4 ${f.serif} italic text-[16px] text-[var(--muted)]`}>{n ? `${count} of ${library.length} fit${heavy ? " · Codenames is too light" : ""}` : "The whole Library, until you set a count"}</p>
      <div className="mt-3"><Grid>{library.map((g) => <Card key={g.id} g={g} state={fits(g) ? "plain" : "dim"} />)}</Grid></div>
    </Shell>
  );
}

/* Dan's Pick tab while Maya's Pick is open */
function Join() {
  return (
    <Shell tab="pick" title="Pick" action={<Action>Join Maya&apos;s Pick</Action>}>
      <Stages at="shortlist" />
      <div className="rounded-xl border border-[var(--gold)]/50 p-4" style={{ background: "var(--bg-2)" }}>
        <div className="flex items-center gap-3"><Avatar name="Maya" size={40} /><div><div className={`${f.serif} text-[19px] font-bold`}>Maya started a Pick</div><div className={`${f.sans} text-[14px] text-[var(--muted)]`}>4 playing · medium or heavy · 3 nominated so far</div></div></div>
      </div>
      <Note>On Dan&apos;s phone. Opening the Pick tab joins it; there&apos;s only ever one Pick open.</Note>
      <div className="mt-3"><Grid>{fitting.map((g) => <Card key={g.id} g={g} state={["root", "slay-the-spire", "wingspan"].includes(g.id) ? "nominated" : "plain"} by={{ root: "Dan", "slay-the-spire": "Maya", wingspan: "Noa" }[g.id]} />)}</Grid></div>
    </Shell>
  );
}

/* 3 · Nominate: tap a card to pull it forward */
function Nominate() {
  const { by, toggle, count } = useNoms();
  return (
    <Shell tab="pick" title="Pick" action={<Action>Choose how · {count} Games</Action>}>
      <Stages at="shortlist" />
      <div className="flex items-baseline justify-between"><div className={`${f.sc} text-[19px] tracking-wide text-[var(--gold)]`}>Tap a card to nominate it</div><span role="status" className={`${f.sans} text-[14px] text-[var(--muted)]`}>{count} of 6</span></div>
      <div className="mt-3"><Grid>{fitting.map((g) => <Card key={g.id} g={g} state={by(g.id) ? "nominated" : "plain"} by={by(g.id)} onTap={() => toggle(g.id)} label={`${g.name}${by(g.id) ? `, nominated by ${by(g.id)}` : ""}`} />)}</Grid></div>
      <button className={`mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-md border border-dashed border-[var(--line)] ${f.sc} text-[16px] text-[var(--muted)]`}><Sparkles size={17} /> Let the app nominate</button>
      <Note>Everyone sees cards move as they&apos;re nominated. Only {starter} moves the Pick on.</Note>
    </Shell>
  );
}

/* 4 · Choose how: a segmented switch in the action area */
function Way() {
  const [w, setW] = useState("ranked");
  const opts = [{ k: "wheel", t: "Wheel", i: <Dices size={18} /> }, { k: "ranked", t: "Ranked", i: <ListOrdered size={18} /> }, { k: "unranked", t: "Vote", i: <Vote size={18} /> }];
  const desc = { wheel: "One spin, every Game the same chance.", ranked: "Each of you places 3, 2 and 1 point tokens.", unranked: "Each of you places one token." }[w];
  return (
    <Shell tab="pick" title="Pick" action={
      <div className="rounded-xl border border-[var(--line)] p-2 shadow-[0_-4px_20px_rgba(0,0,0,.5)]" style={{ background: "var(--bg-2)" }}>
        <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="How to choose">
          {opts.map((o) => <button key={o.k} role="radio" aria-checked={w === o.k} onClick={() => setW(o.k)} className={`flex h-11 items-center justify-center gap-1.5 rounded-lg ${f.sc} text-[16px] ${w === o.k ? "bg-[var(--bg)] text-[var(--gold)] ring-1 ring-[var(--gold)]" : "text-[var(--muted)]"}`}>{o.i}{o.t}</button>)}
        </div>
        <div className={`px-1 pt-2 pb-2 text-center ${f.sans} text-[13px] text-[var(--muted)]`}>{desc}</div>
        <Action>Start</Action>
      </div>}>
      <Stages at="vote" />
      <div className={`${f.sc} text-[19px] tracking-wide text-[var(--gold)]`}>Four Games on the table</div>
      <div className="mt-3"><Grid>{shortlist.map((g, i) => <Card key={g.id} g={g} by={["Dan", "Maya", "Noa", "Shahaf"][i]} state="nominated" />)}</Grid></div>
      <Note>Only {starter} chooses how. A tie in a Vote is settled by the Wheel.</Note>
    </Shell>
  );
}

/* 5 / 11 · The Wheel as a chasing light */
function Chase({ items = shortlist, land = 1, tie }: { items?: LibGame[]; land?: number; tie?: boolean }) {
  const [state, setState] = useState<"idle" | "spinning" | "done">("idle");
  const at = useChase(items.length, land, state !== "idle", () => setState("done"));
  return (
    <Shell tab="pick" title="Pick" action={state === "done" ? <Action><Swords size={18} /> See the winner</Action> : <Action on={state === "idle"} onClick={() => setState("spinning")}><Dices size={20} /> {state === "spinning" ? "Spinning…" : tie ? "Spin for the tie" : "Spin the Wheel"}</Action>}>
      <Stages at={tie ? "result" : "vote"} />
      <div className={`${f.sc} text-[19px] tracking-wide text-[var(--gold)]`}>{tie ? "Root and Slay the Spire tie on 9" : "The Wheel"}</div>
      <p className={`${f.serif} italic text-[16px] text-[var(--muted)]`}>{state === "done" ? "" : `${starter} spins; the light runs on every phone at once.`}</p>
      <div className={`mt-4 ${tie ? "mx-auto max-w-md" : ""}`}><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{items.map((g, i) => <Card key={g.id} g={g} lit={at === i} state={state === "done" && i !== land ? "dim" : "plain"} />)}</div></div>
      <div className="mt-4 h-10 text-center" role="status">{state === "done" && <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`${f.sc} text-[26px] font-bold text-[var(--gold)]`}>{items[land].name}</motion.div>}</div>
    </Shell>
  );
}

/* 6 / 8 · Ranked: place tokens 3, 2, 1 */
function Ranked({ lockedStart }: { lockedStart?: boolean }) {
  const b = useBallot(lockedStart ? ["root", "slay-the-spire", "wingspan"] : ["root"]);
  const locked = b.locked || !!lockedStart;
  const next = 3 - b.ranks.length;
  return (
    <Shell tab="pick" title="Pick" action={locked
      ? <div className="rounded-xl border border-[var(--line)] p-2 shadow-[0_-4px_20px_rgba(0,0,0,.5)]" style={{ background: "var(--bg-2)" }}><div className="px-2 pb-2"><LockedCount n={3} /></div><Action tone="blood"><Eye size={19} /> Show results to everyone</Action></div>
      : <div className="rounded-xl border border-[var(--line)] p-2 shadow-[0_-4px_20px_rgba(0,0,0,.5)]" style={{ background: "var(--bg-2)" }}>
          <div className="flex items-center gap-3 px-2 pb-2">
            <span className={`${f.sc} text-[14px] text-[var(--muted)]`}>Your tokens</span>
            <div className="flex gap-2">{[3, 2, 1].map((t) => <span key={t} className={`grid h-9 w-9 place-items-center rounded-full ${f.sc} text-[17px] font-bold ${3 - t < b.ranks.length ? "border border-dashed border-[var(--line)] text-[var(--muted)]" : "text-[var(--gold-ink)]"}`} style={3 - t < b.ranks.length ? undefined : { background: "radial-gradient(circle at 35% 30%, #f3d78e, var(--gold) 60%, #8a6420)" }}>{3 - t < b.ranks.length ? "" : t}</span>)}</div>
          </div>
          <Action on={b.full} onClick={b.lock}><Lock size={18} /> {b.full ? "Lock my vote" : `Place your ${next === 3 ? "3" : next === 2 ? "2" : "1"}`}</Action>
        </div>}>
      <Stages at="vote" />
      <div className={`${f.sc} text-[19px] tracking-wide text-[var(--gold)]`}>{locked ? "Your tokens are down" : "Tap a card to place your next token"}</div>
      <p className={`${f.serif} italic text-[16px] text-[var(--muted)]`}>{locked ? "Locked. Nobody sees anyone's tokens until Maya shows the results." : "Highest first. Tap a card again to pick its token back up."}</p>
      <div className="mt-4"><Grid>{shortlist.map((g) => { const i = b.ranks.indexOf(g.id); return <Card key={g.id} g={g} token={i >= 0 ? 3 - i : undefined} onTap={() => b.tap(g.id)} state={locked && i < 0 ? "dim" : "plain"} label={`${g.name}${i >= 0 ? `, your ${3 - i} point token` : ""}`} />; })}</Grid></div>
      {locked && <Note>Only {starter} sees the red button. The others see &ldquo;Waiting for Maya&rdquo;.</Note>}
    </Shell>
  );
}

/* 7 · Unranked: one token */
function Unranked() {
  const [pick, setPick] = useState<string | null>("slay-the-spire");
  const [locked, setLocked] = useState(false);
  return (
    <Shell tab="pick" title="Pick" action={<div className="rounded-xl border border-[var(--line)] p-2 shadow-[0_-4px_20px_rgba(0,0,0,.5)]" style={{ background: "var(--bg-2)" }}><div className="px-2 pb-2"><LockedCount n={locked ? 2 : 1} /></div><Action on={!!pick && !locked} onClick={() => setLocked(true)}><Lock size={18} /> {locked ? "Locked" : "Lock my vote"}</Action></div>}>
      <Stages at="vote" />
      <div className={`${f.sc} text-[19px] tracking-wide text-[var(--gold)]`}>Place your one token</div>
      <p className={`${f.serif} italic text-[16px] text-[var(--muted)]`}>Most tokens wins.</p>
      <div className="mt-4"><Grid>{shortlist.map((g) => <Card key={g.id} g={g} token={pick === g.id ? 1 : undefined} onTap={() => !locked && setPick(pick === g.id ? null : g.id)} state={locked && pick !== g.id ? "dim" : "plain"} />)}</Grid></div>
    </Shell>
  );
}

/* 9 · Dan's phone, locked, waiting */
function Waiting() {
  const mine = ["root", "blood-rage", "slay-the-spire"];
  return (
    <Shell tab="pick" title="Pick" action={<div className="rounded-xl border border-[var(--line)] p-3 shadow-[0_-4px_20px_rgba(0,0,0,.5)]" style={{ background: "var(--bg-2)" }}><LockedCount n={3} /><div className={`mt-2 flex h-12 items-center justify-center gap-2 rounded-lg border border-[var(--line)] ${f.sc} text-[17px] text-[var(--muted)]`}><Lock size={16} /> Waiting for Maya to show results</div></div>}>
      <Stages at="vote" />
      <div className={`${f.sc} text-[19px] tracking-wide text-[var(--gold)]`}>Your tokens are down</div>
      <Note>On Dan&apos;s phone.</Note>
      <div className="mt-3"><Grid>{shortlist.map((g) => { const i = mine.indexOf(g.id); return <Card key={g.id} g={g} token={i >= 0 ? 3 - i : undefined} state={i < 0 ? "dim" : "plain"} />; })}</Grid></div>
    </Shell>
  );
}

/* 10 · Results: the cards turn over */
function Results() {
  const rows = tally();
  return (
    <Shell tab="pick" title="Pick" action={<Action><Dices size={20} /> Spin for the tie</Action>}>
      <Stages at="result" />
      <div className={`${f.sc} text-[19px] tracking-wide text-[var(--gold)]`}>The cards turn over</div>
      <p className={`${f.serif} italic text-[16px] text-[var(--muted)]`}>4 ballots · Root and Slay the Spire tie on 9.</p>
      <div className="mt-4"><Grid>{rows.map((r, i) => <Card key={r.g.id} g={r.g} pts={r.pts} rank={i} />)}</Grid></div>
      <details className="mt-4"><summary className={`flex min-h-11 cursor-pointer items-center ${f.sc} text-[16px] text-[var(--gold)]`}>Who placed what</summary>
        <ul className={`mt-1 space-y-1 ${f.sans} text-[14px]`}>
          {[["Maya", "Root 3 · Slay the Spire 2 · Wingspan 1"], ["Noa", "Slay the Spire 3 · Root 2 · Blood Rage 1"], ["Dan", "Root 3 · Blood Rage 2 · Slay the Spire 1"], ["Shahaf", "Slay the Spire 3 · Wingspan 2 · Root 1"]].map(([w, t]) => <li key={w} className="flex gap-2"><b className="w-16 shrink-0">{w}</b><span className="text-[var(--muted)]">{t}</span></li>)}
        </ul>
      </details>
    </Shell>
  );
}

/* 12 · Winner: the card comes to the middle and onto the table */
function Winner() {
  return (
    <Shell tab="pick" title="Pick" onTable={{ g: sts, fresh: true }} action={<Action><Swords size={18} /> Open Slay the Spire</Action>}>
      <Stages at="result" />
      <div className="flex flex-col items-center pt-4">
        <motion.div initial={{ y: 40, rotate: -8, scale: 0.8 }} animate={{ y: 0, rotate: 0, scale: 1 }} transition={{ type: "spring", damping: 14, stiffness: 160 }} className="w-[170px]"><Card g={sts} state="nominated" by="Maya" /></motion.div>
        <div className={`mt-5 ${f.sc} text-[13px] tracking-[.2em] text-[var(--muted)]`}>Tonight we play</div>
        <h1 className={`${f.sc} text-[36px] font-bold leading-tight text-[var(--gold)]`}>Slay the Spire</h1>
        <p className={`${f.serif} italic text-[16px] text-[var(--muted)]`}>9 points, then the Wheel · no Expansions needed</p>
        <p className={`mt-3 flex items-center gap-1.5 ${f.sans} text-[14px] text-[var(--muted)]`}><Check size={15} className="text-[var(--gold)]" /> Now on the table for everyone, in place of Root</p>
      </div>
    </Shell>
  );
}

export function Option2({ screen }: { screen: string }) {
  switch (screen) {
    case "start": return <Setup />;
    case "filters": return <Setup filtersOpen />;
    case "join": return <Join />;
    case "shortlist": return <Nominate />;
    case "way": return <Way />;
    case "wheel": return <Chase land={1} />;
    case "ranked": return <Ranked />;
    case "unranked": return <Unranked />;
    case "locked": return <Ranked lockedStart />;
    case "waiting": return <Waiting />;
    case "results": return <Results />;
    case "tie": return <Chase items={tied} land={1} tie />;
    case "winner": return <Winner />;
  }
  return null;
}
