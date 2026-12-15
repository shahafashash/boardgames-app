"use client";
// Pieces every screen shares, in the Candlelit Tome style.
import { motion } from "motion/react";
import { Delete } from "lucide-react";

export function Wordmark({ size = 28 }: { size?: number }) {
  return (
    <span className="font-sc font-bold tracking-wide text-gold" style={{ fontSize: size }}>
      Game Night
    </span>
  );
}

export function Flourish() {
  return (
    <svg viewBox="0 0 240 12" className="h-3 w-48 text-gold" aria-hidden>
      <path d="M0 6h96M144 6h96" stroke="currentColor" strokeWidth="1" />
      <path d="M120 1l5 5-5 5-5-5z" fill="currentColor" />
      <circle cx="104" cy="6" r="1.6" fill="currentColor" />
      <circle cx="136" cy="6" r="1.6" fill="currentColor" />
    </svg>
  );
}

const jewels = ["#5b1f1c", "#1f3a33", "#2b2a52", "#4a3417", "#3b1f40", "#1e3346", "#7a3b12"];

/** A Member's initial on their own colour. */
export function Avatar({ id, name, size = 36 }: { id: number; name: string; size?: number }) {
  return (
    <span
      className="inline-grid shrink-0 place-items-center rounded-full font-sc font-bold text-on-seal"
      style={{ width: size, height: size, fontSize: size * 0.48, background: jewels[id % jewels.length] }}
      aria-hidden
    >
      {[...name][0]?.toUpperCase()}
    </span>
  );
}

export const bigButton =
  "flex h-14 w-full items-center justify-center gap-2 rounded-md bg-gold px-6 font-sc text-[18px] font-bold tracking-wide text-gold-ink sm:min-w-[260px]";

export function BigButton(props: React.ComponentProps<"button">) {
  return <button type="button" {...props} className={`${bigButton} ${props.className ?? ""}`} />;
}

export function PageTitle({ children }: { children: React.ReactNode }) {
  return <h1 className="hidden font-sc text-[42px] font-bold leading-none tracking-wide lg:block">{children}</h1>;
}

/** The one shape every empty place uses: a plate, what's missing, what will be here, one action. */
export function Empty({ plate, title, children, action }: { plate: React.ReactNode; title: string; children: React.ReactNode; action: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mx-auto flex max-w-md flex-col items-center py-6 text-center lg:py-12">
      {plate}
      <h2 className="mt-5 text-balance font-sc text-[27px] font-bold leading-tight tracking-wide">{title}</h2>
      <p className="mt-2 text-pretty font-serif text-[18px] leading-snug text-muted">{children}</p>
      <div className="mt-6 w-full sm:w-auto">{action}</div>
    </motion.div>
  );
}

/** The four seals that fill as a PIN is typed. */
export function PinSeals({ filled, wrong }: { filled: number; wrong?: boolean }) {
  return (
    <div className="mt-4 flex justify-center gap-4" role="img" aria-label={`${filled} of 4 digits`}>
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className={`grid h-7 w-7 place-items-center rounded-full border-2 ${i < filled ? "border-seal bg-seal" : wrong ? "border-blood" : "border-line"}`}
        >
          {i < filled && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="font-serif text-[13px] font-bold text-on-seal">
              §
            </motion.span>
          )}
        </span>
      ))}
    </div>
  );
}

const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"];

export function Keypad({ onKey, compact }: { onKey: (key: string) => void; compact?: boolean }) {
  return (
    <div className={`grid grid-cols-3 ${compact ? "gap-2" : "gap-3"}`}>
      {keys.map((key) =>
        key === "" ? (
          <span key="gap" />
        ) : (
          <motion.button
            key={key}
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => onKey(key)}
            aria-label={key === "del" ? "Delete a digit" : key}
            className={`grid place-items-center rounded-full border border-line bg-bg-2 font-sc text-[30px] font-bold active:bg-gold active:text-gold-ink ${compact ? "h-12" : "h-16"}`}
          >
            {key === "del" ? <Delete size={24} aria-hidden /> : key}
          </motion.button>
        ),
      )}
    </div>
  );
}
