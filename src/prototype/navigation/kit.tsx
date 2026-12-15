"use client";
// PROTOTYPE — pieces shared by the three navigation options (#80). Throwaway.
import { useRef, useState } from "react";
import { motion } from "motion/react";
import { ScrollText, Minus, Plus, Delete } from "lucide-react";
import { Crest as CrestA, Flourish, TaperRule, Seal } from "../visual-direction/VariantA";
import type { Game } from "../visual-direction/data";
import { f, Avatar } from "../chat/parts";
import { Page, AskBar, FollowChip, Index } from "../chat/Option1Chronicle";
import { rootChat, type Exchange } from "../chat/content";
import { type LibGame, playersText, timeText, rootChats } from "./data";

export { f, Avatar, Flourish, TaperRule, Seal, AskBar, Index };

export const bg = { background: "radial-gradient(ellipse at 50% -10%, var(--glow), transparent 60%), var(--bg)", color: "var(--ink)" } as const;

export function Crest({ g, size = 56 }: { g: LibGame; size?: number }) {
  return <CrestA g={g as unknown as Game} size={size} />;
}

export function Wordmark({ size = 22 }: { size?: number }) {
  return <span className={`${f.sc} font-bold tracking-wide text-[var(--gold)]`} style={{ fontSize: size }}>Game Night</span>;
}

export function Chip({ on, children, icon, onClick, caret }: { on?: boolean; children: React.ReactNode; icon?: React.ReactNode; onClick?: () => void; caret?: boolean }) {
  return (
    <button
      aria-pressed={!!on}
      onClick={onClick}
      className={`flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 ${f.sc} text-[15px] tracking-wide transition-colors ${on ? "border-[var(--gold)] bg-[var(--gold)] text-[var(--gold-ink)]" : "border-[var(--line)] text-[var(--ink)] hover:border-[var(--gold)]/60"}`}
    >
      {icon}
      {children}
      {caret && <span aria-hidden className="ml-0.5 text-[11px] opacity-70">▼</span>}
    </button>
  );
}

export function statsLine(g: LibGame) {
  return `${playersText(g)} players · ${timeText(g)} · weight ${g.weight.toFixed(1)}`;
}

export function RulebookTag({ g, short }: { g: LibGame; short?: boolean }) {
  if (!g.docs) return <span className={`${f.sans} text-[13px] text-[var(--muted)]`}>{short ? "" : "No Rulebook yet"}</span>;
  return (
    <span className={`inline-flex items-center gap-1 ${f.sc} text-[13px] tracking-wider text-[var(--gold)]`}>
      <ScrollText size={15} aria-hidden /> Rulebook
    </span>
  );
}

export function StatBlock({ g, playing }: { g: LibGame; playing?: string[] }) {
  const rows: [string, string][] = [
    ["Players", playersText(g) + (g.best ? ` (best ${g.best})` : "")],
    ["Time", timeText(g)],
    ["Weight", g.weight.toFixed(2) + " / 5"],
    ["Modes", g.modes.join(", ")],
  ];
  return (
    <div className="rounded-sm p-4 shadow-[0_10px_30px_rgba(0,0,0,.35)] grain" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
      <div className={`${f.sc} text-[24px] font-bold leading-none text-[var(--blood)]`}>{g.name}</div>
      {g.sub && <div className={`${f.serif} italic text-[15px] text-[var(--page-muted)]`}>{g.sub}</div>}
      <TaperRule />
      <dl className={`grid grid-cols-2 gap-x-4 gap-y-1.5 ${f.sans} text-[15px]`}>
        {rows.map(([k, v]) => (
          <div key={k}><dt className="inline font-bold text-[var(--blood)]">{k} </dt><dd className="inline">{v}</dd></div>
        ))}
      </dl>
      {g.expansions && (
        <>
          <TaperRule />
          <div className={`${f.sans} text-[15px]`}>
            <b className="text-[var(--blood)]">Expansions </b>
            {g.expansions.map((x, i) => (
              <span key={x}>{i > 0 && " · "}{x.replace("The ", "").replace(" Expansion", "")}{playing?.includes(x) && <i className={`${f.serif} text-[var(--page-muted)]`}> (in play)</i>}</span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* A Game's Chats: Verdict tag above the Question (#77). */
export function ChatRows({ limit = 4, dense }: { limit?: number; dense?: boolean }) {
  return (
    <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
      {rootChats.slice(0, limit).map((c) => (
        <li key={c.title}>
          <a className={`block ${dense ? "py-2.5" : "py-3.5"} hover:bg-[var(--bg-2)]`}>
            <div className="flex items-center justify-between gap-3">
              <span className={`rounded-sm bg-[var(--seal)] px-2 py-0.5 ${f.sc} text-[13px] font-bold tracking-wide text-[#f8e3cc]`}>{c.verdict}</span>
              <span className={`${f.sans} text-[13px] text-[var(--muted)]`}>
                {c.live && <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-[var(--gold)] align-middle" aria-label="Open tonight" />}
                {c.by} · {c.when}{c.count > 1 ? ` · ${c.count} Questions` : ""}
              </span>
            </div>
            <p className={`mt-1.5 ${f.serif} ${dense ? "text-[16px]" : "text-[17px]"} leading-snug`}>{c.title}</p>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function SectionTitle({ children, icon, right }: { children: React.ReactNode; icon?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className={`flex items-center gap-2 ${f.sc} text-[19px] tracking-wide text-[var(--gold)]`}>{icon}{children}</h2>
      {right}
    </div>
  );
}

export function Stepper({ value, label }: { value: number; label: string }) {
  const [v, setV] = useState(value);
  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <button aria-label="Fewer" onClick={() => setV(Math.max(1, v - 1))} className="grid h-11 w-11 place-items-center rounded-full border border-[var(--line)]"><Minus size={18} /></button>
      <span className={`w-10 text-center ${f.sc} text-[28px] font-bold text-[var(--gold)]`} aria-live="polite">{v}</span>
      <button aria-label="More" onClick={() => setV(v + 1)} className="grid h-11 w-11 place-items-center rounded-full border border-[var(--line)]"><Plus size={18} /></button>
    </div>
  );
}

/* PIN: a real numeric field (system keypad, password managers, paste) drawn as four boxes. */
export function PinBoxes({ initial = "", label, tone = "dark", autoFocus }: { initial?: string; label: string; tone?: "dark" | "page"; autoFocus?: boolean }) {
  const [v, setV] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  const line = tone === "page" ? "var(--page-muted)" : "var(--line)";
  const ink = tone === "page" ? "var(--page-ink)" : "var(--ink)";
  return (
    <label className="relative block w-fit" onClick={() => ref.current?.focus()}>
      <span className="sr-only">{label}</span>
      <input
        ref={ref}
        autoFocus={autoFocus}
        value={v}
        onChange={(e) => setV(e.target.value.replace(/\D/g, "").slice(0, 4))}
        inputMode="numeric"
        autoComplete="current-password"
        type="password"
        maxLength={4}
        className="peer absolute inset-0 h-full w-full opacity-0"
      />
      <span className="flex gap-2.5" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className="grid h-14 w-12 place-items-center rounded-md border-2 transition-colors peer-focus:border-[var(--gold)]"
            style={{ borderColor: i === v.length ? "var(--gold)" : line, background: tone === "page" ? "rgba(0,0,0,.03)" : "var(--bg-2)" }}
          >
            {i < v.length && <motion.span initial={{ scale: 0.3 }} animate={{ scale: 1 }} className="h-3.5 w-3.5 rounded-full" style={{ background: ink }} />}
          </span>
        ))}
      </span>
    </label>
  );
}

/* Big on-screen keypad (Option 3). */
export function Keypad({ onKey, compact }: { onKey: (k: string) => void; compact?: boolean }) {
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"];
  return (
    <div className={`grid grid-cols-3 ${compact ? "gap-2" : "gap-3"}`}>
      {keys.map((k, i) =>
        k === "" ? <span key={i} /> : (
          <motion.button
            key={i}
            whileTap={{ scale: 0.92 }}
            onClick={() => onKey(k)}
            aria-label={k === "del" ? "Delete a digit" : k}
            className={`grid ${compact ? "h-12" : "h-16"} place-items-center rounded-full border border-[var(--line)] ${f.sc} text-[30px] font-bold active:bg-[var(--gold)] active:text-[var(--gold-ink)]`}
            style={{ background: "var(--bg-2)" }}
          >
            {k === "del" ? <Delete size={24} /> : k}
          </motion.button>
        ),
      )}
    </div>
  );
}

export function Field({ label, children, hint, tone = "dark" }: { label: string; children: React.ReactNode; hint?: React.ReactNode; tone?: "dark" | "page" }) {
  return (
    <div>
      <div className={`${f.sc} text-[15px] font-bold tracking-wider ${tone === "page" ? "text-[var(--blood)]" : "text-[var(--gold)]"}`}>{label}</div>
      <div className="mt-1.5">{children}</div>
      {hint && <div className={`mt-1.5 ${f.sans} text-[14px] leading-snug ${tone === "page" ? "text-[var(--page-muted)]" : "text-[var(--muted)]"}`}>{hint}</div>}
    </div>
  );
}

export function TextInput({ value, placeholder, tone = "dark", label }: { value?: string; placeholder?: string; tone?: "dark" | "page"; label: string }) {
  return (
    <input
      aria-label={label}
      defaultValue={value}
      placeholder={placeholder}
      autoComplete="username"
      className={`h-12 w-full rounded-md border-2 px-3.5 ${f.serif} text-[19px] outline-none focus:border-[var(--gold)]`}
      style={tone === "page" ? { borderColor: "var(--page-muted)", background: "rgba(0,0,0,.03)", color: "var(--page-ink)" } : { borderColor: "var(--line)", background: "var(--bg-2)", color: "var(--ink)" }}
    />
  );
}

export function PrimaryButton({ children, className = "", tone = "gold" }: { children: React.ReactNode; className?: string; tone?: "gold" | "blood" }) {
  return (
    <button className={`flex h-12 items-center justify-center gap-2 rounded-md px-6 ${f.sc} text-[18px] font-bold tracking-wide ${tone === "gold" ? "bg-[var(--gold)] text-[var(--gold-ink)]" : "bg-[var(--blood)] text-[#fbe5cf]"} ${className}`}>
      {children}
    </button>
  );
}

/* Phone: bottom sheet. Laptop: centred dialog. */
export function Sheet({ title, children, footer, sub }: { title: string; sub?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end lg:items-center lg:justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 bg-black/60" />
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", damping: 30, stiffness: 320 }}
        className="relative flex max-h-[88dvh] w-full flex-col rounded-t-2xl border-t border-[var(--line)] lg:max-w-lg lg:rounded-2xl lg:border"
        style={{ background: "var(--bg-2)", color: "var(--ink)" }}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-[var(--line)] lg:hidden" aria-hidden />
        <div className="px-5 pt-3 pb-2 lg:pt-5">
          <div className={`${f.sc} text-[22px] font-bold tracking-wide`}>{title}</div>
          {sub && <div className={`${f.serif} italic text-[15px] text-[var(--muted)]`}>{sub}</div>}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">{children}</div>
        {footer && <div className="border-t border-[var(--line)] px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+14px)]">{footer}</div>}
      </motion.div>
    </div>
  );
}

/* Tonight's Root Chat, as chosen in #78 (Chronicle), for the "Chat open" screens. */
export function ChronicleExcerpt() {
  return <Page items={rootChat} openLast={2} />;
}
export function ChronicleDock() {
  const last = rootChat[rootChat.length - 1] as Exchange;
  return <AskBar chip={<FollowChip e={last} />} placeholder="Ask a follow-up…" />;
}

export function ExpansionToggles({ g, on = [] }: { g: LibGame; on?: string[] }) {
  const [set, setSet] = useState(new Set(on));
  return (
    <div className="space-y-2">
      {g.expansions?.map((x) => (
        <label key={x} className="flex min-h-12 items-center gap-3 rounded-md border border-[var(--line)] px-3" style={{ background: "var(--bg)" }}>
          <input type="checkbox" checked={set.has(x)} onChange={() => { const n = new Set(set); if (n.has(x)) n.delete(x); else n.add(x); setSet(n); }} className="h-5 w-5 accent-[var(--gold)]" />
          <span className={`${f.serif} text-[17px]`}>{x}</span>
        </label>
      ))}
    </div>
  );
}

export function HostNote({ tone = "dark" }: { tone?: "dark" | "page" }) {
  return (
    <p className={`${f.sans} text-[14px] leading-snug ${tone === "page" ? "text-[var(--page-muted)]" : "text-[var(--muted)]"}`}>
      Forgot your PIN? Shahaf, the Host, can reset it. You stay signed in for 8 hours.
    </p>
  );
}
