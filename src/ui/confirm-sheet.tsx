"use client";
// A question before something everyone sees: a bottom sheet on a phone, a dialog on a laptop.
import { motion } from "motion/react";
import { useModal } from "./modal";

export function ConfirmSheet({
  title,
  sub,
  children,
  confirm,
  onConfirm,
  onCancel,
  busy,
  problem,
}: {
  title: string;
  sub?: string;
  children: React.ReactNode;
  confirm: React.ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
  problem?: React.ReactNode;
}) {
  return (
    <dialog {...useModal(onCancel)} aria-label={title} className="mx-auto mt-auto mb-0 w-full max-w-none bg-transparent p-0 text-ink outline-none backdrop:bg-black/60 lg:my-auto lg:max-w-lg">
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", damping: 30, stiffness: 320 }}
        className="flex max-h-[88dvh] flex-col rounded-t-2xl border-t border-line bg-bg-2 lg:rounded-2xl lg:border"
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-line lg:hidden" aria-hidden />
        <div className="px-5 pt-3 pb-2 lg:pt-5">
          <h2 className="font-sc text-[22px] font-bold tracking-wide">{title}</h2>
          {sub && <p className="font-serif text-[15px] italic text-muted">{sub}</p>}
        </div>
        <div className="min-h-0 overflow-y-auto px-5 pb-4">{children}</div>
        <div className="border-t border-line px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+14px)]">
          <div role="alert" className="font-sans text-[15px] text-blood not-empty:pb-2.5">
            {problem}
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={onCancel} className="h-12 flex-1 rounded-md border border-line font-sc text-[16px]">
              Cancel
            </button>
            <button type="button" onClick={onConfirm} aria-disabled={busy || undefined} className="flex h-12 flex-[2] items-center justify-center gap-2 rounded-md bg-blood font-sc text-[17px] font-bold text-on-seal">
              {confirm}
            </button>
          </div>
        </div>
      </motion.div>
    </dialog>
  );
}
