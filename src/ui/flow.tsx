"use client";
// The full-screen step flow over the tabs: one question per screen, Back and Next at the thumb.
import { motion } from "motion/react";
import { ChevronLeft, X } from "lucide-react";
import { useModal } from "./modal";

const quiet = "flex h-12 flex-1 items-center justify-center gap-1 rounded-md border border-line font-sc text-[17px]";

export function Flow({
  title,
  steps,
  at,
  onClose,
  closeLabel,
  onBack,
  skip,
  next,
  onNext,
  busy,
  problem,
  children,
}: {
  title: string;
  /** The names of the steps; a progress line shows when there is more than one. */
  steps: string[];
  at: number;
  onClose: () => void;
  closeLabel: string;
  onBack?: () => void;
  /** A second way on, such as "None". */
  skip?: { label: string; onSkip: () => void };
  next: string;
  onNext: () => void;
  busy?: boolean;
  /** Stays until it is fixed. */
  problem?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <dialog {...useModal(onClose)} aria-label={title} className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto bg-bg p-0 text-ink outline-none">
      <form
        noValidate
        className="flex min-h-full flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) onNext();
        }}
      >
        <header className="sticky top-0 z-10 border-b border-line bg-bg/92 px-4 pt-[calc(env(safe-area-inset-top)+8px)] pb-3 backdrop-blur">
          <div className="mx-auto flex max-w-xl items-center justify-between">
            <button type="button" onClick={onClose} aria-label={closeLabel} className="-ml-2 grid h-11 w-11 place-items-center text-muted">
              <X size={22} aria-hidden />
            </button>
            <div className="font-sc text-[18px] font-bold tracking-wide">{title}</div>
            <span className="w-9" />
          </div>
          {steps.length > 1 && (
            <div className="mx-auto mt-2 flex max-w-xl gap-1.5" role="img" aria-label={`Step ${at + 1} of ${steps.length}: ${steps[at]}`}>
              {steps.map((step, i) => (
                <div key={step} className="min-w-0 flex-1">
                  <div className="h-1 overflow-hidden rounded-full bg-line">
                    {i <= at && <motion.div initial={{ width: i === at ? 0 : "100%" }} animate={{ width: "100%" }} transition={{ duration: 0.4 }} className="h-full bg-gold" />}
                  </div>
                  <div className={`mt-1 truncate font-sans text-[11px] ${i === at ? "text-gold" : "text-muted"}`}>{step}</div>
                </div>
              ))}
            </div>
          )}
        </header>
        <motion.div key={at} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }} className="mx-auto w-full max-w-xl flex-1 px-4 pt-5 pb-8">
          {children}
        </motion.div>
        <footer className="sticky bottom-0 z-10 border-t border-line bg-bg-2 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
          <div role="alert" className="mx-auto max-w-xl font-sans text-[15px] leading-snug text-blood not-empty:pb-2.5">
            {problem}
          </div>
          <div className="mx-auto flex max-w-xl gap-3">
            {onBack && (
              <button type="button" onClick={onBack} className={quiet}>
                <ChevronLeft size={18} aria-hidden /> Back
              </button>
            )}
            {skip && (
              <button type="button" onClick={skip.onSkip} className={`${quiet} text-muted`}>
                {skip.label}
              </button>
            )}
            <button type="submit" aria-disabled={busy || undefined} className="h-12 flex-[2] rounded-md bg-gold font-sc text-[18px] font-bold text-gold-ink aria-disabled:opacity-60">
              {next}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}

/** A step's question, and a line under it. */
export function StepHeading({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="mb-4">
      <h1 className="font-sc text-[28px] font-bold leading-tight">{children}</h1>
      {sub && <p className="mt-1 font-serif text-[17px] italic text-muted">{sub}</p>}
    </div>
  );
}
