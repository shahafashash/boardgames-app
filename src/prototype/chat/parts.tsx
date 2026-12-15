"use client";
// PROTOTYPE — pieces shared by the three Chat options (#78). Throwaway.
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, Library, Dices, Swords, Workflow, Map as MapIcon, LayoutTemplate, Columns3, BookOpen } from "lucide-react";
import { Crest } from "../visual-direction/VariantA";
import { games } from "../visual-direction/data";
import type { Cite, Exchange, Shape } from "./content";

export const root = games.find((g) => g.id === "root")!;
export const wingspan = games.find((g) => g.id === "wingspan")!;

export const f = {
  sc: "font-[family-name:var(--font-tome-sc)]",
  serif: "font-[family-name:var(--font-tome)]",
  sans: "font-[family-name:var(--font-tome-sans)]",
};

/* ── Page frame: laptop sidebar, phone header; the Chat is a pushed screen so phone tabs hide. ── */
export function ChatShell({
  title, sub, game, children, dock, right, wide, member = "Shahaf", backLabel,
}: {
  title: string; sub: string; game: typeof root; children: React.ReactNode; dock?: React.ReactNode; right?: React.ReactNode; wide?: boolean; member?: string; backLabel?: string;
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
          <Avatar name={member} size={36} />
          <div className={`${f.sans} text-sm`}>{member}<div className="text-[var(--muted)] text-xs">Signed in · 7 h left</div></div>
        </div>
      </aside>

      <div className="min-w-0 flex flex-col min-h-dvh">
        <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-[var(--line)] px-2 lg:px-8 pt-[calc(env(safe-area-inset-top)+8px)] pb-2 backdrop-blur" style={{ background: "color-mix(in srgb, var(--bg) 90%, transparent)" }}>
          <button aria-label={`Back to ${backLabel ?? "the Game"}`} className="grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] lg:hidden"><ChevronLeft size={22} /></button>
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

/* ── Headlines: one per answer, four kinds (+ "stopped"). ── */
export function headline(e: Exchange): { text: string; note?: string } {
  switch (e.kind) {
    case "ruling": return { text: e.verdict!, note: e.verdictNote };
    case "shown": return { text: e.title!, note: e.headNote ?? shapeName[e.shape ?? "flowchart"] };
    case "ask": return { text: "A question back", note: e.headNote ?? `Answer ${e.by} and the ruling follows` };
    case "gap": return { text: "Not in the Rulebook", note: e.headNote ?? "The table decides" };
    case "outside": return { text: "Not in the Rulebook", note: e.headNote ?? "A suggestion follows" };
    case "failed": return { text: "The answer stopped", note: e.headNote };
  }
}
export const shapeName: Record<Shape, string> = {
  flowchart: "A flowchart", scene: "A table scene", anatomy: "The parts of a component", comparison: "A comparison", term: "A term explained",
};
export function ShapeIcon({ shape, size = 18 }: { shape?: Shape; size?: number }) {
  const I = shape === "scene" ? MapIcon : shape === "anatomy" ? LayoutTemplate : shape === "comparison" ? Columns3 : shape === "term" ? BookOpen : Workflow;
  return <I size={size} strokeWidth={1.7} aria-hidden />;
}

/* ── Body forms beyond plain text: steps, a worked sum, branches, a table, base vs Expansion. ── */
export function Forms({ e, tone = "page" }: { e: Exchange; tone?: "page" | "dark" }) {
  const ink = tone === "page" ? "var(--page-ink)" : "var(--ink)";
  const muted = tone === "page" ? "var(--page-muted)" : "var(--muted)";
  const line = tone === "page" ? "color-mix(in srgb, var(--page-muted) 35%, transparent)" : "var(--line)";
  return (
    <>
      {e.steps && (
        <ol className="mt-3 space-y-2" style={{ color: ink }}>
          {e.steps.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${f.sc} text-[15px] font-bold`} style={{ border: `1.5px solid var(--blood)`, color: "var(--blood)" }}>{i + 1}</span>
              <span className={`${f.serif} pt-0.5 text-[17px] leading-snug`}>{s}</span>
            </li>
          ))}
        </ol>
      )}
      {e.sum && (
        <div className="mt-3 rounded-sm px-3 py-2" style={{ border: `1px solid ${line}`, color: ink }}>
          {e.sum.map((r, i) => (
            <div key={i} className="flex items-baseline gap-3 py-1" style={{ borderTop: i ? `1px dashed ${line}` : undefined }}>
              <span className={`${f.serif} flex-1 text-[17px] ${r.value ? "" : "italic"}`} style={{ color: r.value ? ink : muted }}>{r.line}</span>
              {r.value && <span className={`${f.sc} text-[18px] font-bold`} style={{ color: i === e.sum!.length - 2 || i === e.sum!.length - 1 ? "var(--blood)" : ink }}>= {r.value}</span>}
            </div>
          ))}
        </div>
      )}
      {e.branches && (
        <div className="mt-3 space-y-2">
          {e.branches.map((b, i) => (
            <div key={i} className="rounded-sm px-3 py-2" style={{ borderLeft: "3px solid var(--blood)", background: tone === "page" ? "rgba(0,0,0,.035)" : "var(--bg-2)", color: ink }}>
              <div className={`${f.sc} text-[15px] font-bold tracking-wide`} style={{ color: "var(--blood)" }}>{b.when}</div>
              <div className={`${f.serif} text-[17px] leading-snug`}>{b.then}</div>
            </div>
          ))}
        </div>
      )}
      {e.table && (
        <table className={`mt-3 w-full border-collapse ${f.serif} text-[17px]`} style={{ color: ink }}>
          <thead>
            <tr>{e.table.cols.map((c) => <th key={c} className={`${f.sc} py-1.5 text-left text-[14px] tracking-wider`} style={{ color: muted, borderBottom: `1.5px solid var(--blood)` }}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {e.table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={`py-1.5 ${j === 0 ? "pr-3" : ""}`} style={{ borderBottom: `1px solid ${line}` }}>{c}</td>)}</tr>)}
          </tbody>
        </table>
      )}
      {e.sides && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {([["Base game", e.sides.base, false], ["Expansion · applies now", e.sides.exp, true]] as const).map(([label, s, now]) => (
            <div key={label} className="rounded-sm px-3 py-2" style={{ border: now ? "1.5px solid var(--blood)" : `1px dashed ${line}`, color: ink, opacity: now ? 1 : 0.75 }}>
              <div className={`${f.sc} text-[13px] font-bold tracking-wider`} style={{ color: now ? "var(--blood)" : muted }}>{label}</div>
              <div className={`${f.serif} text-[16px] italic leading-snug ${now ? "" : "line-through decoration-1"}`}>{s.text}</div>
              <div className={`${f.sans} mt-1 text-[12px]`} style={{ color: muted }}>{s.cite}</div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export function Placeholder({ e, tone = "page" }: { e: Exchange; tone?: "page" | "dark" }) {
  if (!e.placeholder) return null;
  return (
    <div className={`mb-2 rounded-sm px-2.5 py-1.5 ${f.sans} text-[12px] leading-snug`} style={{ border: "1px dashed #b5893a", color: tone === "page" ? "#7a5410" : "#d9a441" }}>
      Prototype note: {e.placeholder}
    </div>
  );
}

export function SketchFor({ e }: { e: Exchange }) {
  if (e.sketch === "clearing") return <ClearingSketch />;
  if (e.sketch === "round") return <RoundSketch />;
  if (e.sketch === "card") return <CardSketch />;
  return null;
}

/* ── K1 Sketch: the combat round as a flowchart (Slay the Spire, p12–13). ── */
export function RoundSketch() {
  const ink = "var(--page-ink)", muted = "var(--page-muted)", blood = "#b23a2f";
  const you = ["Reset Energy to 3, Block to 0", "Draw 5 cards", "Roll the die", "Start-of-turn abilities", "Play cards", "End-of-turn abilities", "Discard your hand"];
  const them = ["Remove enemy Block", "Enemies act: top row first, left to right, Bosses last", "Move the cube"];
  const box = (x: number, y: number, w: number, t: string, k: string, c = ink) => (
    <g key={k}>
      <rect x={x} y={y} width={w} height="26" rx="3" fill="rgba(255,255,255,.35)" stroke={c} strokeWidth="1.3" />
      <text x={x + w / 2} y={y + 17} textAnchor="middle" fontSize="11.5" fill={ink} fontFamily="var(--font-alegreya-sans)">{t}</text>
    </g>
  );
  return (
    <figure className="w-full">
      <svg viewBox="0 0 330 420" className="w-full" role="img" aria-label="A combat round: your turn (reset energy and block, draw 5, roll the die, start-of-turn abilities, play cards, end-of-turn abilities, discard your hand), then the enemy turn (remove enemy block, enemies act, move the cube), then repeat.">
        <text x="10" y="16" fontSize="13" fontWeight="700" fill={blood} fontFamily="var(--font-alegreya-sc)">YOUR TURN</text>
        {you.map((t, i) => box(10, 24 + i * 34, 220, t, "y" + i, i === 4 ? blood : ink))}
        {you.slice(1).map((_, i) => <path key={"a" + i} d={`M120 ${50 + i * 34}v8`} stroke={muted} strokeWidth="1.3" markerEnd="url(#ar)" />)}
        <text x="10" y={24 + 7 * 34 + 20} fontSize="13" fontWeight="700" fill={blood} fontFamily="var(--font-alegreya-sc)">ENEMY TURN</text>
        {them.map((t, i) => box(10, 24 + 7 * 34 + 28 + i * 34, 300, t, "t" + i))}
        <path d={`M120 ${24 + 6 * 34 + 26}v24`} stroke={muted} strokeWidth="1.3" markerEnd="url(#ar)" />
        {them.slice(1).map((_, i) => <path key={"b" + i} d={`M160 ${24 + 7 * 34 + 54 + i * 34}v8`} stroke={muted} strokeWidth="1.3" markerEnd="url(#ar)" />)}
        <path d={`M310 ${24 + 7 * 34 + 28 + 2 * 34 + 13} h12 V37 H236`} fill="none" stroke={blood} strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#arB)" />
        <text x="318" y="200" fontSize="11" fill={blood} fontFamily="var(--font-alegreya)" fontStyle="italic" transform="rotate(90 318 200)" textAnchor="middle">repeat</text>
        <defs>
          <marker id="ar" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill={muted} /></marker>
          <marker id="arB" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill={blood} /></marker>
        </defs>
      </svg>
    </figure>
  );
}

/* ── K3 Sketch: a player card with its parts labelled (shapes only, no real card art). ── */
export function CardSketch() {
  const ink = "var(--page-ink)", muted = "var(--page-muted)", blood = "#b23a2f";
  const label = (x: number, y: number, tx: number, ty: number, t: string, sub: string, anchor: "start" | "end") => (
    <g>
      <path d={`M${x} ${y} L${tx} ${ty}`} stroke={blood} strokeWidth="1.2" />
      <circle cx={x} cy={y} r="3" fill={blood} />
      <text x={tx + (anchor === "start" ? 4 : -4)} y={ty - 2} textAnchor={anchor} fontSize="12.5" fontWeight="700" fill={ink} fontFamily="var(--font-alegreya-sans)">{t}</text>
      <text x={tx + (anchor === "start" ? 4 : -4)} y={ty + 12} textAnchor={anchor} fontSize="10.5" fill={muted} fontFamily="var(--font-alegreya-sans)">{sub}</text>
    </g>
  );
  return (
    <figure className="w-full">
      <svg viewBox="0 0 360 230" className="w-full" role="img" aria-label="A player card: energy cost at top left, the name on a banner whose colour shows rarity, the card type, and the effect text.">
        <rect x="115" y="15" width="110" height="160" rx="8" fill="#e9dcc0" stroke={ink} strokeWidth="1.5" />
        <rect x="123" y="58" width="94" height="52" rx="2" fill="rgba(60,40,20,.15)" />
        <path d="M108 42h124l-6 9 6 9H108l6-9z" fill="#8a8a8a" stroke={ink} strokeWidth="1" />
        <circle cx="118" cy="22" r="13" fill="#c9672a" stroke={ink} strokeWidth="1.3" />
        <text x="118" y="27" textAnchor="middle" fontSize="14" fontWeight="700" fill="#fff" fontFamily="var(--font-alegreya-sans)">1</text>
        <rect x="150" y="112" width="40" height="11" rx="2" fill="rgba(60,40,20,.25)" />
        {[0, 1, 2].map((i) => <rect key={i} x="128" y={132 + i * 11} width={i === 2 ? 50 : 84} height="5" rx="2" fill="rgba(60,40,20,.3)" />)}
        {label(108, 22, 70, 22, "Energy cost", "top left", "end")}
        {label(230, 51, 262, 44, "Name banner", "colour = rarity", "start")}
        {label(170, 117, 262, 110, "Card type", "Attack · Skill · Power", "start")}
        {label(130, 143, 112, 172, "Effect text", "green when upgraded", "end")}
        <g fontFamily="var(--font-alegreya-sans)" fontSize="11">
          {[["#8a8a8a", "Common"], ["#3d6fa8", "Uncommon"], ["#c99a2a", "Rare"]].map(([c, t], i) => (
            <g key={t} transform={`translate(${60 + i * 90} 205)`}><rect width="14" height="10" rx="2" fill={c} /><text x="18" y="9" fill={ink}>{t}</text></g>
          ))}
        </g>
      </svg>
    </figure>
  );
}

/* ── Small label above each catalogue case. ── */
export function CaseLabel({ n, name, row, tone = "dark" }: { n: string; name: string; row: string; tone?: "page" | "dark" }) {
  return (
    <div className={`mb-2 flex items-center gap-2 ${f.sans} text-[12px] font-semibold uppercase tracking-[.12em]`} style={{ color: tone === "page" ? "var(--page-muted)" : "var(--muted)" }}>
      <span className="shrink-0 whitespace-nowrap rounded-full px-2 py-0.5" style={{ background: "var(--gold)", color: "var(--gold-ink)" }}>Case {n}</span>
      <span className="truncate">{name}</span>
      <span className="ml-auto shrink-0 normal-case tracking-normal opacity-80">{row === "—" ? "no test-set row" : `test set ${row}`}</span>
    </div>
  );
}
