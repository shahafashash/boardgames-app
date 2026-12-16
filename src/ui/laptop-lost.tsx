"use client";
// The laptop isn't answering. The page stays as it was; this says so, and what to look at.
import { Laptop, LoaderCircle, RotateCcw, Wifi } from "lucide-react";
import { motion } from "motion/react";
import { useLaptop } from "./live";
import { Candle } from "./plates";

/** `atTop`: nothing is above it on a phone, so it stays clear of the notch. */
export function LaptopLost({ atTop }: { atTop?: boolean }) {
  const { lost, trying, retry } = useLaptop();
  if (!lost) return null;
  return (
    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} role="status" className={`border-b-2 border-blood bg-bg-2 px-4 pb-4 lg:px-8 lg:pt-4 ${atTop ? "pt-[calc(env(safe-area-inset-top)+16px)]" : "pt-4"}`}>
      <div className="mx-auto flex max-w-5xl gap-4">
        <div className="shrink-0">
          <Candle lit={false} size={60} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-sc text-[22px] font-bold leading-tight">Can&apos;t reach the laptop</h2>
          <p className="mt-1 font-sans text-[15px] leading-snug">You can still read this page. Asking and changes wait until it&apos;s back.</p>
          <ul className="mt-2.5 space-y-1.5 font-sans text-[15px] leading-snug text-muted">
            <li className="flex gap-2">
              <Wifi size={17} className="mt-0.5 shrink-0 text-gold" aria-hidden /> Are you on the house Wi-Fi?
            </li>
            <li className="flex gap-2">
              <Laptop size={17} className="mt-0.5 shrink-0 text-gold" aria-hidden /> Is the Host&apos;s laptop open and awake?
            </li>
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <button type="button" onClick={retry} disabled={trying} className="flex h-11 items-center gap-2 rounded-md border border-gold px-4 font-sc text-[16px] font-bold text-gold">
              {trying ? <LoaderCircle size={17} className="animate-spin" aria-hidden /> : <RotateCcw size={17} aria-hidden />}
              {trying ? "Trying…" : "Try again"}
            </button>
            <span className="font-sans text-[14px] text-muted">It also keeps trying by itself.</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
