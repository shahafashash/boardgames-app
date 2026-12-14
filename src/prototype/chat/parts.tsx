"use client";
// PROTOTYPE — pieces shared by the three Chat options (#78). Throwaway.
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, Library, Dices, Swords } from "lucide-react";
import { Crest } from "../visual-direction/VariantA";
import { games } from "../visual-direction/data";
import type { Cite, Exchange } from "./content";

export const root = games.find((g) => g.id === "root")!;
export const wingspan = games.find((g) => g.id === "wingspan")!;

export const f = {
  sc: "font-[family-name:var(--font-tome-sc)]",
  serif: "font-[family-name:var(--font-tome)]",
  sans: "font-[family-name:var(--font-tome-sans)]",
};

/* ── Page frame: laptop sidebar, phone header; the Chat is a pushed screen so phone tabs hide. ── */
export function ChatShell({
  title, sub, game, children, dock, right, wide,
}: {
  title: string; sub: string; game: typeof root; children: React.ReactNode; dock?: React.ReactNode; right?: React.ReactNode; wide?: boolean;
}) {
  const nav = [
    { k: "library", label: "Library", icon: Library },
    { k: "pick", label: "Pick", icon: Dices },
    { k: "playing", label: "Now Playing", icon: Swords },
  ];
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_1fr]" style={{ background: "radial-gradient(ellipse at 50% -10%, var(--glow), transparent 60%), var(--bg)", color: "var(--ink)" }}>
      <aside className="hidden lg:flex flex-col gap-1 border-r border-[var(--line)] px-5 py-8 sticky top-0 h-dvh">
        <div className={`${f.sc} text-[26px] font-bold tracking-wide text-[var(--gold)]`}>Game Night</div>
        <div className={`mb-6 ${f.serif} italic text-[var(--muted)]`}>Tonight · 5 at the table</div>
        {nav.map((n) => (
          <a key={n.k} className={`flex items-center gap-3 rounded-md px-3 py-2.5 ${f.sc} text-[16px] tracking-wide ${n.k === "playing" ? "bg-[var(--bg-2)] text-[var(--gold)] ring-1 ring-[var(--line)]" : "text-[var(--muted)]"}`}>
            <n.icon size={18} strokeWidth={1.6} /> {n.label}
          </a>
        ))}
        <div className="mt-auto flex items-center gap-3 border-t border-[var(--line)] pt-4">
          <Avatar name="Shahaf" size={36} />
          <div className={`${f.sans} text-sm`}>Shahaf<div className="text-[var(--muted)] text-xs">Signed in · 7 h left</div></div>
        </div>
      </aside>

      <div className="min-w-0 flex flex-col min-h-dvh">
        <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-[var(--line)] px-2 lg:px-8 pt-[calc(env(safe-area-inset-top)+8px)] pb-2 backdrop-blur" style={{ background: "color-mix(in srgb, var(--bg) 90%, transparent)" }}>
          <button aria-label="Back to the Game" className="grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] lg:hidden"><ChevronLeft size={22} /></button>
          <Crest g={game} size={30} />
          <div className="min-w-0 flex-1 pl-1">
            <div className={`${f.sc} truncate text-[18px] font-bold leading-tight tracking-wide`}>{title}</div>
            <div className={`${f.sans} truncate text-[13px] text-[var(--muted)]`}>{sub}</div>
          </div>
          {right}
        </header>
        <main className={`flex-1 mx-auto w-full ${wide ? "max-w-6xl" : "max-w-3xl"} px-4 lg:px-8`}>{children}</main>
        {dock && (
          <div className="sticky bottom-0 z-20 pb-[calc(env(safe-area-inset-bottom)+10px)] pt-2" style={{ background: "linear-gradient(transparent, var(--bg) 22%)" }}>
            <div className={`mx-auto w-full ${wide ? "max-w-6xl" : "max-w-3xl"} px-3 lg:px-8`}>{dock}</div>
          </div>
        )}
      </div>
    </div>
  );
}

const avatarTint: Record<string, string> = { Noa: "#2b5a4a", Dan: "#5a3a6e", Maya: "#7a4a1c", Shahaf: "var(--seal)" };
export function Avatar({ name, size = 26 }: { name: string; size?: number }) {
  return (
    <span className={`inline-grid shrink-0 place-items-center rounded-full ${f.sc} font-bold text-[#f6e6cc]`} style={{ width: size, height: size, fontSize: size * 0.48, background: avatarTint[name] ?? "#444" }} aria-hidden>
      {name[0]}
    </span>
  );
}

/* ── A cited Rule's page, drawn as a stand-in for the real page image. ── */
export function PagePeek({ c, w = 64 }: { c: Cite; w?: number }) {
  const lines = [0.9, 0.7, 0.95, 0.85, 0.6, 0.9, 0.8, 0.92, 0.5];
  const hl = (c.label.charCodeAt(0) + c.label.length) % 5 + 2;
  return (
    <div className="relative shrink-0 rounded-[2px] shadow-[0_2px_8px_rgba(0,0,0,.35)] grain" style={{ width: w, height: w * 1.3, background: "#efe4c8" }} aria-hidden>
      <div className="absolute inset-x-[12%] top-[9%] h-[5%] rounded-sm bg-[#7a2a20]/70" />
      {lines.map((l, i) => (
        <div key={i} className="absolute left-[12%] h-[3%] rounded-full" style={{ top: `${20 + i * 8.5}%`, width: `${l * 76}%`, background: i === hl || i === hl + 1 ? "rgba(178,58,47,.55)" : "rgba(60,40,20,.28)" }} />
      ))}
      <div className="absolute left-[5%] w-[2%] rounded-full bg-[#b23a2f]" style={{ top: `${18 + hl * 8.5}%`, height: "16%" }} />
    </div>
  );
}

export function citeName(c: Cite) {
  return c.page ? `${c.book} · p${c.page}` : `${c.book} · ${c.label}`;
}

/* ── K2 Sketch: one clearing, both groups of pieces, the count, the ruling. ── */
export function ClearingSketch({ ink = "var(--page-ink)", muted = "var(--page-muted)" }: { ink?: string; muted?: string }) {
  const cat = "#c9672a", bird = "#3d6fa8";
  const warrior = (x: number, y: number, c: string, k: string) => (
    <g key={k} transform={`translate(${x} ${y})`}>
      <circle cx="0" cy="-9" r="5.5" fill={c} />
      <path d="M-8 9c0-9 3-13 8-13s8 4 8 13z" fill={c} />
    </g>
  );
  return (
    <figure className="w-full">
      <svg viewBox="0 0 320 170" className="w-full" role="img" aria-label="A clearing holding 2 Marquise warriors and a sawmill, and 3 Eyrie warriors. 3 against 3 is a tie; the Eyrie rule it.">
        <ellipse cx="160" cy="82" rx="150" ry="66" fill="none" stroke={muted} strokeWidth="1.5" strokeDasharray="4 4" />
        <circle cx="160" cy="82" r="54" fill="rgba(80,110,40,.16)" stroke={ink} strokeWidth="2" />
        {[0, 1].map((i) => warrior(130 + i * 16, 74, cat, "c" + i))}
        <rect x="124" y="92" width="22" height="18" rx="2" fill={cat} />
        <path d="M128 101h14M135 95v12" stroke="#fff3" strokeWidth="2" />
        {[0, 1, 2].map((i) => warrior(178 + (i % 2) * 16, 74 + Math.floor(i / 2) * 26, bird, "b" + i))}
        <text x="40" y="38" fontSize="13" fill={cat} fontWeight="700" fontFamily="var(--font-alegreya-sans)">Marquise 3</text>
        <text x="40" y="54" fontSize="11" fill={muted} fontFamily="var(--font-alegreya-sans)">2 warriors + sawmill</text>
        <text x="228" y="38" fontSize="13" fill={bird} fontWeight="700" fontFamily="var(--font-alegreya-sans)">Eyrie 3</text>
        <text x="228" y="54" fontSize="11" fill={muted} fontFamily="var(--font-alegreya-sans)">3 warriors</text>
        <text x="160" y="164" textAnchor="middle" fontSize="13" fill={ink} fontFamily="var(--font-alegreya)" fontStyle="italic">Tied 3–3 → the Eyrie rule (Lords of the Forest)</text>
      </svg>
    </figure>
  );
}

/* ── The ~30 s wait, compressed into a clock the switcher can freeze with ?t=. ── */
export type WaitView = {
  t: number;
  phase: "search" | "found" | "writing" | "done";
  quote: string;
  answer: string;
  verdict: boolean;
  late: boolean;
};

export function useWait(ex: Exchange): WaitView & { replay: () => void } {
  const p = useSearchParams();
  const fixed = p.get("t");
  const late = p.get("order") === "late";
  const [t, setT] = useState(fixed ? Number(fixed) : 0);
  const start = useRef(0);
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (fixed) { setT(Number(fixed)); return; }
    start.current = performance.now();
    let raf = 0;
    const tick = () => {
      const s = (performance.now() - start.current) / 1000;
      setT(Math.min(s, 32));
      if (s < 32) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [fixed, run]);

  const span = (a: number, b: number, text: string) => text.slice(0, Math.max(0, Math.round(((t - a) / (b - a)) * text.length)));
  const q = ex.quote?.text ?? "";
  const quote = t < 22 ? "" : span(22, 24.5, q);
  const answer = late ? (t < 24.5 ? "" : span(24.5, 30.5, ex.answer)) : t < 25 ? "" : span(25, 31, ex.answer);
  const verdict = late ? t >= 30.5 : t >= 24.5;
  const phase = t < 7 ? "search" : t < 22 ? "found" : t < 31 ? "writing" : "done";
  return { t, phase, quote, answer, verdict, late, replay: () => setRun((r) => r + 1) };
}

export function waitLabel(w: WaitView) {
  const s = Math.floor(w.t);
  if (w.phase === "search") return `${s} s · Searching both Rulebooks`;
  if (w.phase === "found") return `${s} s · 5 Rules found · writing in about ${Math.max(1, 22 - s)} s`;
  if (w.phase === "writing") return `${s} s · Writing the answer`;
  return `Answered in ${Math.round(Math.min(w.t, 31))} s`;
}

export function useStateParam() {
  const p = useSearchParams();
  return p.get("state") ?? "chat";
}

export function BackChevron() {
  return <ChevronLeft size={16} />;
}

/** How a citation is marked: § clause for numbered Rules, page for heading-scoped ones. */
export const mark = (c: { label: string; page?: number }) => (c.page ? `p. ${c.page}` : `§ ${c.label}`);
