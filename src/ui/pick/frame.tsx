"use client";
// The Pick's full screen over the tabs: a progress line, one step, and its main button at the thumb.
import { motion } from "motion/react";
import { X } from "lucide-react";
import type { Member } from "@/shared/members";
import { Avatar } from "../kit";
import { Sheet } from "../sheet";

const STEPS = ["Players", "Filters", "Shortlist", "Way", "Vote", "Result"];

export type FrameProps = {
  /** Which of the six steps. */
  at: number;
  /** What the fifth step is called when it is not a Vote (the Wheel spins). */
  fifth?: string;
  /** Under the title: who started it. */
  about: string;
  people?: Member[];
  /** The starter's way to close the Pick, under the step. */
  closing?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  /** Above the button. */
  sub?: React.ReactNode;
  main?: React.ReactNode;
  hint?: string;
  /** Stays until the next try. */
  problem?: string;
};

export function PickFrame({ at, fifth = "Vote", about, people = [], onClose, closing, children, sub, main, hint, problem }: FrameProps) {
  const steps = STEPS.map((step, i) => (i === 4 ? fifth : step));
  return (
    <Sheet full title="Pick" onClose={onClose}>
      <div className="flex min-h-full w-full shrink-0 flex-col">
        <header className="sticky top-0 z-20 border-b border-line bg-bg px-4 pt-[calc(env(safe-area-inset-top)+8px)] pb-3">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-2">
            <button type="button" aria-label="Close this screen (the Pick stays open for the others)" onClick={onClose} className="-ml-2 grid h-11 w-11 shrink-0 place-items-center text-muted">
              <X size={22} aria-hidden />
            </button>
            <div className="min-w-0 text-center">
              <div className="font-sc text-[18px] font-bold tracking-wide">Pick</div>
              <div className="font-sans text-[12px] text-muted">{about}</div>
            </div>
            <div className="flex w-11 shrink-0 justify-end -space-x-2" role="img" aria-label={people.map((one) => one.name).join(", ") || undefined}>
              {people.slice(0, 3).map((one) => (
                <span key={one.id} className="rounded-full ring-2 ring-bg">
                  <Avatar {...one} size={24} />
                </span>
              ))}
            </div>
          </div>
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
        </header>
        <motion.div key={at} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }} className="mx-auto w-full max-w-xl flex-1 px-4 pt-5 pb-8">
          {children}
          {closing}
        </motion.div>
        {(main || hint || sub || problem) && (
          <footer className="sticky bottom-0 z-20 border-t border-line bg-bg-2 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
            <div className="mx-auto max-w-xl">
              <div role="alert" className="text-center font-sans text-[15px] leading-snug text-blood not-empty:pb-2.5">
                {problem}
              </div>
              {sub && <div className="mb-2.5">{sub}</div>}
              {main}
              {hint && <p className="mt-2 text-center font-sans text-[13px] text-muted first:mt-0">{hint}</p>}
            </div>
          </footer>
        )}
      </div>
    </Sheet>
  );
}

/** A step's question, and a line under it. */
export function Heading({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="mb-5">
      <h1 className="font-sc text-[30px] font-bold leading-tight">{children}</h1>
      {sub && <p className="mt-1 font-serif text-[17px] italic text-muted">{sub}</p>}
    </div>
  );
}

export function MainButton(props: React.ComponentProps<"button">) {
  return (
    <motion.button
      whileTap={props.disabled ? undefined : { scale: 0.97 }}
      type="button"
      {...(props as object)}
      className="flex min-h-14 w-full items-center justify-center gap-2 rounded-md bg-gold px-4 font-sc text-[19px] font-bold tracking-wide text-gold-ink disabled:opacity-40"
    />
  );
}
