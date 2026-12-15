"use client";
// PROTOTYPE — Pick option 3 · The Scroll (#82). Throwaway.
// Like a Chat in Chronicle (#78): a Pick is one parchment page that grows as it goes, inside the Pick tab. Each
// settled step is written down as a line ("4 playing · medium or heavy", "Nominated: …"), and only the current step
// is open for input, right on the page. A ballot is a slip with three lines you fill by tapping names; locking it
// presses a wax seal on it. Show results breaks the seals and writes a tally. The Wheel is a reel of names rolling
// behind a window. The winner is written as a decree with a seal.
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Lock, Dices, Eye, Swords, Sparkles, Feather, Plus, Minus } from "lucide-react";
import { Shell } from "../navigation/Option3Ribbon";
import { Seal, TaperRule, Avatar } from "../navigation/kit";
import { library } from "../navigation/data";
import { f, Crest, me, starter, playing, fitting, leftOut, shortlist, sts, tally, tied, placeName, useBallot, useNoms, LockedCount, Reel, type LibGame } from "./parts";

export const name3 = "The Scroll";

function Page({ children }: { children: React.ReactNode }) {
  return (
    <article className="relative rounded-sm px-4 pt-5 pb-6 shadow-[0_14px_40px_rgba(0,0,0,.5)] grain sm:px-6" style={{ background: "var(--page)", color: "var(--page-ink)", colorScheme: "light" }}>
      <header className="text-center">
        <div className={`${f.sc} text-[13px] tracking-[.2em] text-[var(--page-muted)]`}>Thursday · Game Night</div>
        <h1 className={`${f.sc} text-[30px] font-bold leading-none text-[var(--blood)]`}>The Pick</h1>
        <div className={`mt-1 ${f.serif} italic text-[15px] text-[var(--page-muted)]`}>called by {starter} at 20:10</div>
      </header>
      <TaperRule />
      <div className="space-y-2.5">{children}</div>
    </article>
  );
}

/* A settled line on the page. */
function Line({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-3">
      <div className={`w-[78px] shrink-0 ${f.sc} text-[12px] tracking-[.12em] text-[var(--page-muted)]`}>{k}</div>
      <div className={`min-w-0 flex-1 truncate ${f.serif} text-[16px]`}>{children}</div>
    </div>
  );
}
/* The step that is open now. */
function Open({ title, children, sub }: { title: string; sub?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  // The page keeps growing; the open step is scrolled to, just under the header.
  useEffect(() => { const el = ref.current; if (el && el.getBoundingClientRect().top > 260) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80 }); }, []);
  return (
    <motion.section ref={ref} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-sm border-l-[3px] border-[var(--blood)] pl-3">
      <h2 className={`flex items-center gap-2 ${f.sc} text-[20px] font-bold text-[var(--blood)]`}><Feather size={17} /> {title}</h2>
      {sub && <p className={`${f.serif} italic text-[15px] text-[var(--page-muted)]`}>{sub}</p>}
      <div className="mt-3">{children}</div>
    </motion.section>
  );
}
const PageBtn = ({ children, on = true, onClick, tone = "blood" }: { children: React.ReactNode; on?: boolean; onClick?: () => void; tone?: "blood" | "ink" }) => (
  <motion.button whileTap={on ? { scale: 0.97 } : undefined} disabled={!on} onClick={onClick} className={`mt-4 flex h-13 min-h-12 w-full items-center justify-center gap-2 rounded-sm ${f.sc} text-[18px] font-bold tracking-wide disabled:opacity-40 ${tone === "blood" ? "bg-[var(--blood)] text-[#fbe5cf]" : "border-2 border-[var(--page-ink)]"}`}>{children}</motion.button>
);
const StarterNote = ({ children }: { children?: React.ReactNode }) => <p className={`mt-2 text-center ${f.sans} text-[13px] text-[var(--page-muted)]`}>{children ?? `Only ${starter}, who called the Pick, sees this button.`}</p>;

const L = {
  players: <Line k="Playing"><b>4</b> · medium or heavy · any time, any Mode</Line>,
  noms: <Line k="Nominated">Root <i className="text-[var(--page-muted)]">(Dan)</i>, Slay the Spire <i className="text-[var(--page-muted)]">(Maya)</i>, Wingspan <i className="text-[var(--page-muted)]">(Noa)</i>, Blood Rage <i className="text-[var(--page-muted)]">(Shahaf)</i></Line>,
  way: <Line k="By">Ranked Vote · top 3 for 3, 2 and 1 points</Line>,
};

/* 1 / 2 · Calling the Pick */
function Call({ withFilters }: { withFilters?: boolean }) {
  const [n, setN] = useState(withFilters ? playing : 4);
  const fits = library.filter((g) => g.players[0] <= n && n <= g.players[1] && (!withFilters || g.weight >= 2));
  return (
    <Shell tab="pick" title="Pick">
      <Page>
        <Open title={withFilters ? "Anything else?" : "How many are playing?"} sub={withFilters ? "Optional. Expansions count." : "Calling a Pick tells every phone."}>
          {!withFilters ? (
            <div className="flex items-center gap-4">
              <button aria-label="Fewer" onClick={() => setN(Math.max(1, n - 1))} className="grid h-12 w-12 place-items-center rounded-full border-2 border-[var(--page-muted)]"><Minus size={20} /></button>
              <span className={`w-14 text-center ${f.sc} text-[52px] font-bold leading-none text-[var(--blood)]`} aria-live="polite">{n}</span>
              <button aria-label="More" onClick={() => setN(n + 1)} className="grid h-12 w-12 place-items-center rounded-full border-2 border-[var(--page-muted)]"><Plus size={20} /></button>
              <span className={`${f.serif} italic text-[16px] text-[var(--page-muted)]`}>{fits.length} of {library.length} Games play {n}</span>
            </div>
          ) : (
            <div className="space-y-3">
              {[["Time", ["Any", "Under an hour", "Up to 2 h"], ["Any"]], ["Weight", ["Light", "Medium", "Heavy"], ["Medium", "Heavy"]], ["Modes", ["Any", "Competitive", "Co-op"], ["Any"]]].map(([k, opts, on]) => (
                <div key={k as string}>
                  <div className={`${f.sc} text-[14px] tracking-[.1em] text-[var(--page-muted)]`}>{k as string}</div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                    {(opts as string[]).map((o) => <label key={o} className={`flex min-h-11 items-center gap-2 ${f.serif} text-[17px]`}><input type="checkbox" defaultChecked={(on as string[]).includes(o)} className="h-5 w-5 accent-[var(--blood)]" />{o}</label>)}
                  </div>
                </div>
              ))}
              <p className={`${f.serif} italic text-[16px] text-[var(--page-muted)]`}>{fitting.length} Games fit · {leftOut.map((g) => g.name).join(", ")} is too light.</p>
            </div>
          )}
          <PageBtn>{withFilters ? "Open nominations" : "Next"}</PageBtn>
          {withFilters && <StarterNote />}
        </Open>
        {withFilters && <Line k="Playing"><b>4</b></Line>}
      </Page>
    </Shell>
  );
}

/* Dan's Pick tab while it's open */
function Join() {
  return (
    <Shell tab="pick" title="Pick">
      <p className={`mb-3 ${f.sans} text-[14px] text-[var(--muted)]`}>On Dan&apos;s phone: the Pick tab shows the open Pick.</p>
      <Page>
        {L.players}
        <Line k="Nominated">Root <i className="text-[var(--page-muted)]">(you)</i>, Slay the Spire <i className="text-[var(--page-muted)]">(Maya)</i>, Wingspan <i className="text-[var(--page-muted)]">(Noa)</i></Line>
        <Open title="Nominate" sub="Up to 6. Tap a name below to add it.">
          <Noms />
        </Open>
      </Page>
    </Shell>
  );
}

function Noms() {
  const { by, toggle, count } = useNoms();
  return (
    <>
      <ul className="divide-y divide-[var(--page-muted)]/30 border-y border-[var(--page-muted)]/30">
        {fitting.map((g) => {
          const who = by(g.id);
          return (
            <li key={g.id}>
              <button onClick={() => toggle(g.id)} aria-pressed={!!who} className="flex min-h-[60px] w-full items-center gap-3 text-left">
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-sm border-2 ${who ? "border-[var(--blood)] bg-[var(--blood)]" : "border-[var(--page-muted)]"}`}>{who && <span className="text-[#fbe5cf] text-[14px] font-bold">✓</span>}</span>
                <Crest g={g} size={30} />
                <span className={`min-w-0 flex-1 ${f.serif} text-[18px] ${who ? "font-bold" : ""}`}>{g.name}</span>
                {who && <span className={`${f.serif} italic text-[15px] text-[var(--page-muted)]`}>{who === me ? "you" : who}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <p role="status" className={`mt-2 ${f.sans} text-[14px] text-[var(--page-muted)]`}>{count} of 6 nominated</p>
    </>
  );
}

/* 3 · Nominations */
function Nominate() {
  return (
    <Shell tab="pick" title="Pick">
      <Page>
        {L.players}
        <Open title="Nominate" sub="Up to 6. Everyone's ticks appear as they're made.">
          <Noms />
          <button className={`mt-3 flex min-h-11 items-center gap-2 ${f.sc} text-[16px] text-[var(--blood)]`}><Sparkles size={16} /> Let the app nominate</button>
          <PageBtn>Close nominations</PageBtn>
          <StarterNote />
        </Open>
      </Page>
    </Shell>
  );
}

/* 4 · The way */
function Way() {
  const [w, setW] = useState("ranked");
  const ways = [["wheel", "By the Wheel", "one spin, every Game the same chance"], ["ranked", "By ranked Vote", "each ranks a top 3, for 3, 2 and 1 points"], ["unranked", "By Vote", "one vote each"]];
  return (
    <Shell tab="pick" title="Pick">
      <Page>
        {L.players}{L.noms}
        <Open title="How shall we choose?" sub="It can't change once it starts. A tie goes to the Wheel.">
          <div role="radiogroup" aria-label="How to choose" className="space-y-1">
            {ways.map(([k, t, d]) => (
              <label key={k} className="flex min-h-[56px] items-center gap-3">
                <input type="radio" name="way" checked={w === k} onChange={() => setW(k)} className="h-5 w-5 accent-[var(--blood)]" />
                <span><span className={`block ${f.serif} text-[19px] font-bold`}>{t}</span><span className={`${f.serif} italic text-[15px] text-[var(--page-muted)]`}>{d}</span></span>
              </label>
            ))}
          </div>
          <PageBtn>Begin</PageBtn>
          <StarterNote />
        </Open>
      </Page>
    </Shell>
  );
}

/* 5 / 11 · The reel */
function ReelStep({ items = shortlist, land = 1, tie }: { items?: LibGame[]; land?: number; tie?: boolean }) {
  const [state, setState] = useState<"idle" | "spinning" | "done">("idle");
  return (
    <Shell tab="pick" title="Pick">
      <Page>
        {L.players}{L.noms}
        {tie ? <><Line k="By">Ranked Vote</Line><Line k="Tally">Root <b>9</b> · Slay the Spire <b>9</b> · Wingspan 3 · Blood Rage 3</Line></> : <Line k="By">The Wheel</Line>}
        <Open title={tie ? "A tie: to the Wheel" : "The Wheel"} sub={tie ? "Between Root and Slay the Spire, even chances." : "Every Game the same chance. Every phone sees the same roll."}>
          <Reel items={items} land={land} spinning={state !== "idle"} onDone={() => setState("done")} />
          {state === "done" ? <PageBtn><Swords size={18} /> Write it down</PageBtn> : <PageBtn on={state === "idle"} onClick={() => setState("spinning")}><Dices size={19} /> {state === "spinning" ? "Rolling…" : "Roll"}</PageBtn>}
          {state === "idle" && <StarterNote />}
        </Open>
      </Page>
    </Shell>
  );
}

/* A ballot slip: three lines, filled by tapping names. */
function Slip({ ranks, locked, n = 3 }: { ranks: string[]; locked?: boolean; n?: number }) {
  return (
    <div className="relative rounded-sm border-2 border-dashed border-[var(--page-muted)] px-4 py-3" style={{ background: "rgba(255,255,255,.25)" }}>
      <div className={`${f.sc} text-[13px] tracking-[.16em] text-[var(--page-muted)]`}>Ballot · {me}</div>
      <ol className="mt-1">
        {Array.from({ length: n }).map((_, i) => {
          const g = shortlist.find((x) => x.id === ranks[i]);
          return (
            <li key={i} className="flex h-11 items-end gap-3 border-b border-[var(--page-muted)]/50 pb-1">
              <span className={`w-10 ${f.sc} text-[15px] text-[var(--page-muted)]`}>{n > 1 ? placeName[i] : "Vote"}</span>
              <AnimatePresence mode="wait">{g && <motion.span key={g.id} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className={`${f.serif} text-[20px] font-bold italic`}>{g.name}</motion.span>}</AnimatePresence>
              {n > 1 && <span className={`ml-auto ${f.sans} text-[13px] text-[var(--page-muted)]`}>{3 - i} pt{i < 2 ? "s" : ""}</span>}
            </li>
          );
        })}
      </ol>
      <AnimatePresence>
        {locked && (
          <motion.div initial={{ scale: 2.2, opacity: 0, rotate: 20 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: "spring", damping: 11, stiffness: 200 }} className="absolute -right-3 -bottom-5"><Seal text="M" /></motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* 6 / 8 · Ranked */
function Ranked({ lockedStart }: { lockedStart?: boolean }) {
  const b = useBallot(lockedStart ? ["root", "slay-the-spire", "wingspan"] : ["root"]);
  const locked = b.locked || !!lockedStart;
  return (
    <Shell tab="pick" title="Pick">
      <Page>
        {L.players}{L.noms}{L.way}
        <Open title="Your ballot" sub={locked ? "Sealed. Nobody reads it until the seals are broken." : "Tap names in order: your favourite first. Tap again to strike one out."}>
          <Slip ranks={b.ranks} locked={locked} />
          {!locked && (
            <div className="mt-4 flex flex-wrap gap-2">
              {shortlist.map((g) => { const i = b.ranks.indexOf(g.id); return (
                <button key={g.id} onClick={() => b.tap(g.id)} aria-pressed={i >= 0} className={`flex h-12 items-center gap-2 rounded-full border-2 pl-1.5 pr-4 ${f.serif} text-[17px] ${i >= 0 ? "border-[var(--blood)] text-[var(--page-muted)] line-through decoration-[var(--blood)]/60" : "border-[var(--page-muted)]"}`}><Crest g={g} size={26} />{g.name}</button>
              ); })}
            </div>
          )}
          <div className="mt-6"><LockedCount n={locked ? 3 : 2} tone="page" /></div>
          {locked ? <><PageBtn><Eye size={18} /> Break the seals: show results</PageBtn><StarterNote /></> : <PageBtn on={b.full} onClick={b.lock}><Lock size={17} /> Seal my ballot</PageBtn>}
        </Open>
      </Page>
    </Shell>
  );
}

/* 7 · Unranked */
function Unranked() {
  const [pick, setPick] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  return (
    <Shell tab="pick" title="Pick">
      <Page>
        {L.players}{L.noms}<Line k="By">Vote · one each</Line>
        <Open title="Your vote" sub="Tap one name.">
          <Slip ranks={pick ? [pick] : []} locked={locked} n={1} />
          {!locked && <div className="mt-4 flex flex-wrap gap-2">{shortlist.map((g) => <button key={g.id} onClick={() => setPick(g.id)} aria-pressed={pick === g.id} className={`flex h-12 items-center gap-2 rounded-full border-2 pl-1.5 pr-4 ${f.serif} text-[17px] ${pick === g.id ? "border-[var(--blood)] font-bold" : "border-[var(--page-muted)]"}`}><Crest g={g} size={26} />{g.name}</button>)}</div>}
          <div className="mt-6"><LockedCount n={locked ? 2 : 1} tone="page" /></div>
          <PageBtn on={!!pick && !locked} onClick={() => setLocked(true)}><Lock size={17} /> {locked ? "Sealed" : "Seal my vote"}</PageBtn>
        </Open>
      </Page>
    </Shell>
  );
}

/* 9 · Dan's phone */
function Waiting() {
  return (
    <Shell tab="pick" title="Pick">
      <p className={`mb-3 ${f.sans} text-[14px] text-[var(--muted)]`}>On Dan&apos;s phone.</p>
      <Page>
        {L.players}{L.noms}{L.way}
        <Open title="Your ballot is sealed" sub="Maya breaks the seals when she's ready.">
          <div className="relative rounded-sm border-2 border-dashed border-[var(--page-muted)] px-4 py-3">
            <div className={`${f.sc} text-[13px] tracking-[.16em] text-[var(--page-muted)]`}>Ballot · Dan</div>
            <p className={`mt-1 ${f.serif} text-[17px]`}>Root · Blood Rage · Slay the Spire</p>
            <div className="absolute -right-3 -bottom-5"><Seal text="D" /></div>
          </div>
          <div className="mt-8"><LockedCount n={3} tone="page" /></div>
        </Open>
      </Page>
    </Shell>
  );
}

/* 10 · Results: a tally with strokes */
function Strokes({ n }: { n: number }) {
  const groups = Array.from({ length: Math.ceil(n / 5) }).map((_, i) => Math.min(5, n - i * 5));
  return (
    <span className="inline-flex gap-2" aria-hidden>
      {groups.map((k, i) => (
        <motion.svg key={i} viewBox="0 0 34 26" className="h-6 w-[34px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 + i * 0.25 }}>
          {Array.from({ length: Math.min(k, 4) }).map((_, j) => <path key={j} d={`M${5 + j * 7} 3 L${4 + j * 7} 23`} stroke="var(--page-ink)" strokeWidth="2.4" strokeLinecap="round" />)}
          {k === 5 && <path d="M1 18 L30 6" stroke="var(--blood)" strokeWidth="2.4" strokeLinecap="round" />}
        </motion.svg>
      ))}
    </span>
  );
}
function Results() {
  const rows = tally();
  return (
    <Shell tab="pick" title="Pick">
      <Page>
        {L.players}{L.noms}{L.way}
        <Open title="The seals are broken" sub="Four ballots, read out on every phone.">
          <ul className="space-y-2">
            {rows.map((r) => (
              <li key={r.g.id} className="flex min-h-11 items-center gap-3">
                <span className={`w-[120px] shrink-0 ${f.serif} text-[18px] ${r.pts === 9 ? "font-bold" : ""}`}>{r.g.name}</span>
                <span className="flex-1"><Strokes n={r.pts} /></span>
                <span className={`${f.sc} text-[22px] font-bold ${r.pts === 9 ? "text-[var(--blood)]" : "text-[var(--page-muted)]"}`}>{r.pts}</span>
              </li>
            ))}
          </ul>
          <p className={`mt-3 ${f.serif} text-[17px]`}><b>A tie on 9.</b> Root and Slay the Spire go to the Wheel.</p>
          <details className="mt-2"><summary className={`flex min-h-11 cursor-pointer items-center ${f.sc} text-[15px] text-[var(--blood)]`}>Read every ballot</summary>
            <ul className={`space-y-1 ${f.serif} text-[16px]`}>
              {[["Maya", "Root · Slay the Spire · Wingspan"], ["Noa", "Slay the Spire · Root · Blood Rage"], ["Dan", "Root · Blood Rage · Slay the Spire"], ["Shahaf", "Slay the Spire · Wingspan · Root"]].map(([w, t]) => <li key={w}><b>{w}:</b> <i>{t}</i></li>)}
            </ul>
          </details>
          <PageBtn><Dices size={18} /> Roll for the tie</PageBtn>
          <StarterNote />
        </Open>
      </Page>
    </Shell>
  );
}

/* 12 · The decree */
function Winner() {
  return (
    <Shell tab="pick" title="Pick" onTable={{ g: sts, fresh: true }}>
      <Page>
        {L.players}{L.noms}{L.way}
        <Line k="Tally">Root 9 · Slay the Spire 9 · Wingspan 3 · Blood Rage 3</Line>
        <Line k="Tie">The Wheel chose Slay the Spire</Line>
        <TaperRule />
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-4 py-2">
          <Crest g={sts} size={70} />
          <div className="min-w-0 flex-1">
            <div className={`${f.sc} text-[13px] tracking-[.2em] text-[var(--page-muted)]`}>Be it known: tonight we play</div>
            <div className={`${f.sc} text-[32px] font-bold leading-none text-[var(--blood)]`}>Slay the Spire</div>
            <div className={`mt-1 ${f.serif} italic text-[15px] text-[var(--page-muted)]`}>no Expansions needed · now on the table</div>
          </div>
          <motion.div initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.4, type: "spring", damping: 11 }}><Seal text="S" /></motion.div>
        </motion.div>
        <PageBtn><Swords size={18} /> Open Slay the Spire</PageBtn>
        <p className={`text-center ${f.sans} text-[13px] text-[var(--page-muted)]`}>The Pick is closed. This page isn&apos;t kept after tonight.</p>
      </Page>
    </Shell>
  );
}

export function Option3({ screen }: { screen: string }) {
  switch (screen) {
    case "start": return <Call />;
    case "filters": return <Call withFilters />;
    case "join": return <Join />;
    case "shortlist": return <Nominate />;
    case "way": return <Way />;
    case "wheel": return <ReelStep land={1} />;
    case "ranked": return <Ranked />;
    case "unranked": return <Unranked />;
    case "locked": return <Ranked lockedStart />;
    case "waiting": return <Waiting />;
    case "results": return <Results />;
    case "tie": return <ReelStep items={tied} land={1} tie />;
    case "winner": return <Winner />;
  }
  return null;
}
