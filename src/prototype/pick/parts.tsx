"use client";
// PROTOTYPE — shared pieces for "How does a Pick look on every phone?" (#82). Throwaway.
// The story on every screen: Maya starts a Pick for 4 players (Maya, Noa, Dan, Shahaf) and leaves out light Games.
// The four nominate Root, Slay the Spire, Wingspan and Blood Rage. In the ranked Vote, Root and Slay the Spire tie
// on 9 points, the Wheel breaks the tie, Slay the Spire wins and goes on the table.
// Game details come from navigation/data.ts (BGG data). The ballots are made up for the story.
import { useEffect, useRef, useState } from "react";
import { motion, animate, useMotionValue, useReducedMotion } from "motion/react";
import { library, byId, type LibGame } from "../navigation/data";
import { f, Crest } from "../navigation/kit";

export { f, Crest };
export type { LibGame };

export const me = "Maya";
export const starter = "Maya";
export const playing = 4;
export const players = ["Maya", "Noa", "Dan", "Shahaf"];

/* Filters: 4 players, weight medium or heavier. Codenames (1.3) drops out. */
export const fitting = library.filter((g) => g.weight >= 2 && g.players[0] <= playing && playing <= g.players[1]);
export const leftOut = library.filter((g) => !fitting.includes(g));

export const nominations: { g: LibGame; by: string }[] = [
  { g: byId("root"), by: "Dan" },
  { g: byId("slay-the-spire"), by: "Maya" },
  { g: byId("wingspan"), by: "Noa" },
  { g: byId("blood-rage"), by: "Shahaf" },
];
export const shortlist = nominations.map((n) => n.g);
export const sts = byId("slay-the-spire");
export const rootG = byId("root");

/* Ranked ballots: top 3, scored 3/2/1. */
export const ranked: Record<string, string[]> = {
  Maya: ["root", "slay-the-spire", "wingspan"],
  Noa: ["slay-the-spire", "root", "blood-rage"],
  Dan: ["root", "blood-rage", "slay-the-spire"],
  Shahaf: ["slay-the-spire", "wingspan", "root"],
};
export function tally() {
  const pts: Record<string, number> = {};
  const firsts: Record<string, number> = {};
  for (const b of Object.values(ranked)) b.forEach((id, i) => { pts[id] = (pts[id] ?? 0) + 3 - i; if (i === 0) firsts[id] = (firsts[id] ?? 0) + 1; });
  return shortlist.map((g) => ({ g, pts: pts[g.id] ?? 0, firsts: firsts[g.id] ?? 0 })).sort((a, b) => b.pts - a.pts);
}
export const tied = [rootG, sts];

export const short = (g: LibGame) => g.name;
export const placeName = ["1st", "2nd", "3rd"];

/* A ranked ballot: tap to add in order, tap again to take it out (no dragging needed). */
export function useBallot(initial: string[] = [], max = 3) {
  const [ranks, setRanks] = useState<string[]>(initial);
  const [locked, setLocked] = useState(false);
  const tap = (id: string) => {
    if (locked) return;
    setRanks((r) => (r.includes(id) ? r.filter((x) => x !== id) : r.length < max ? [...r, id] : r));
  };
  return { ranks, tap, locked, lock: () => setLocked(true), full: ranks.length === max, setRanks };
}

/* Locked count, announced as one status line. */
export function LockedCount({ n, of = playing, tone = "dark" }: { n: number; of?: number; tone?: "dark" | "page" }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex gap-1" aria-hidden>
        {Array.from({ length: of }).map((_, i) => (
          <span key={i} className="h-2.5 w-6 rounded-full" style={{ background: i < n ? "var(--seal)" : tone === "page" ? "rgba(0,0,0,.12)" : "var(--line)" }} />
        ))}
      </div>
      <span role="status" aria-atomic="true" className={`${f.sans} text-[14px] ${tone === "page" ? "text-[var(--page-muted)]" : "text-[var(--muted)]"}`}>{n} of {of} have locked their vote</span>
    </div>
  );
}

/* Spin driver shared by the three devices: same result on every phone, decided by the server. */
export function useSpin(onDone?: () => void) {
  const [state, setState] = useState<"idle" | "spinning" | "done">("idle");
  const start = () => setState("spinning");
  const finish = () => { setState("done"); onDone?.(); };
  return { state, start, finish };
}

/* ── Option 1's device: a round wheel of crests with a pointer on top ── */
const jewel = ["#7a2a24", "#2f4a3a", "#2b3d5c", "#5a3a1c", "#4a2f52", "#3c4a2a"];
export function Wheel({ items, land, spinning, onDone, size = 300 }: { items: LibGame[]; land: number; spinning: boolean; onDone: () => void; size?: number }) {
  const reduce = useReducedMotion();
  const rot = useMotionValue(0);
  const n = items.length;
  const seg = 360 / n;
  const fired = useRef(false);
  useEffect(() => {
    if (!spinning || fired.current) return;
    fired.current = true;
    const target = 360 * 6 + (360 - (land * seg + seg / 2)); // land's centre under the pointer at 12 o'clock
    if (reduce) { rot.set(target); onDone(); return; }
    animate(rot, target, { duration: 4.6, ease: [0.12, 0.7, 0.18, 1], onComplete: onDone });
  }, [spinning, land, seg, rot, onDone, reduce]);
  const r = 100;
  const arc = (i: number) => {
    const a0 = ((i * seg - 90) * Math.PI) / 180, a1 = (((i + 1) * seg - 90) * Math.PI) / 180;
    return `M0 0 L${r * Math.cos(a0)} ${r * Math.sin(a0)} A${r} ${r} 0 ${seg > 180 ? 1 : 0} 1 ${r * Math.cos(a1)} ${r * Math.sin(a1)} Z`;
  };
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }} role="img" aria-label={`The Wheel with ${items.map((g) => g.name).join(", ")}`}>
      <motion.svg viewBox="-104 -104 208 208" className="h-full w-full drop-shadow-[0_14px_40px_rgba(0,0,0,.6)]" style={{ rotate: rot }}>
        <circle r="103" fill="var(--gold)" />
        {items.map((g, i) => (
          <g key={g.id}>
            <path d={arc(i)} fill={jewel[i % jewel.length]} stroke="var(--gold)" strokeWidth="1.2" />
            <g transform={`rotate(${i * seg + seg / 2}) translate(0 -62)`}>
              <text textAnchor="middle" className="font-[family-name:var(--font-tome-sc)]" fontSize={Math.min(n > 4 ? 10 : 13, 150 / g.name.length)} fontWeight="700" fill="#f1d68f">
                {g.name}
              </text>
              <text y="22" textAnchor="middle" className="font-[family-name:var(--font-tome-sc)]" fontSize="22" fontWeight="700" fill="#f1d68f" opacity=".55">{g.name[0]}</text>
            </g>
          </g>
        ))}
        <circle r="18" fill="var(--bg-2)" stroke="var(--gold)" strokeWidth="2" />
        <path d="M0 -8 L2.5 -2.5 L8 0 L2.5 2.5 L0 8 L-2.5 2.5 L-8 0 L-2.5 -2.5Z" fill="var(--gold)" />
      </motion.svg>
      <svg viewBox="0 0 40 44" className="absolute left-1/2 -top-3 w-10 -translate-x-1/2 drop-shadow-[0_3px_6px_rgba(0,0,0,.6)]" aria-hidden>
        <path d="M20 42 L4 6 Q20 -2 36 6Z" fill="var(--seal)" stroke="#f3c9a8" strokeOpacity=".6" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

/* ── Option 2's device: the light chases around the dealt cards and slows to a stop ── */
export function useChase(n: number, land: number, spinning: boolean, onDone: () => void) {
  const reduce = useReducedMotion();
  const [at, setAt] = useState(-1);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });
  useEffect(() => {
    if (!spinning) return;
    const steps = reduce ? 1 : n * 4 + land + 1;
    let i = reduce ? land : 0;
    let left = steps;
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      setAt(i % n);
      i++; left--;
      if (left <= 0) { done.current(); return; }
      t = setTimeout(tick, 60 + Math.max(0, 9 - left) ** 2 * 9);
    };
    t = setTimeout(tick, 0);
    return () => clearTimeout(t);
  }, [spinning, n, land, reduce]);
  return at;
}

/* ── Option 3's device: a reel of names rolling behind a window ── */
export function Reel({ items, land, spinning, onDone }: { items: LibGame[]; land: number; spinning: boolean; onDone: () => void }) {
  const reduce = useReducedMotion();
  const H = 64;
  const loops = 8;
  const strip = Array.from({ length: loops }).flatMap(() => items);
  const y = useMotionValue(0);
  const fired = useRef(false);
  useEffect(() => {
    if (!spinning || fired.current) return;
    fired.current = true;
    const target = -((loops - 1) * items.length + land) * H;
    if (reduce) { y.set(target); onDone(); return; }
    animate(y, target, { duration: 4.2, ease: [0.15, 0.75, 0.2, 1], onComplete: onDone });
  }, [spinning, land, items.length, y, onDone, reduce]);
  return (
    <div className="relative mx-auto h-[192px] w-full max-w-sm overflow-hidden rounded-md border-2 border-[var(--page-muted)]" style={{ background: "rgba(0,0,0,.05)" }} role="img" aria-label={`The Wheel, as a reel of ${items.map((g) => g.name).join(", ")}`}>
      <motion.ul style={{ y, top: H }} className="absolute inset-x-0 top-0">
        {strip.map((g, i) => (
          <li key={i} className="flex items-center gap-3 px-4" style={{ height: H }}>
            <Crest g={g} size={34} />
            <span className={`${f.serif} text-[22px] font-bold`}>{g.name}</span>
          </li>
        ))}
      </motion.ul>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-16" style={{ background: "linear-gradient(var(--page), transparent)" }} />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16" style={{ background: "linear-gradient(transparent, var(--page))" }} />
      <div className="pointer-events-none absolute inset-x-1 top-16 h-16 rounded border-y-2 border-[var(--blood)]" />
    </div>
  );
}

/* Nominations: anyone nominates, up to 6 in all; you can take back only your own. */
export function useNoms(initial = nominations) {
  const [noms, setNoms] = useState(initial.map((n) => ({ id: n.g.id, by: n.by })));
  const by = (id: string) => noms.find((n) => n.id === id)?.by;
  const toggle = (id: string) => setNoms((ns) => {
    const n = ns.find((x) => x.id === id);
    if (n) return n.by === me ? ns.filter((x) => x.id !== id) : ns;
    return ns.length < 6 ? [...ns, { id, by: me }] : ns;
  });
  return { noms, by, toggle, count: noms.length };
}
