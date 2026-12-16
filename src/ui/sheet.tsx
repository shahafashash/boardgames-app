"use client";
// A sheet over the screen: from the bottom on a phone, in the middle on a laptop. It is a native
// modal dialog, so the screen underneath stays as it was and can't be reached meanwhile.
import { useEffect, useId, useRef } from "react";
import { motion } from "motion/react";

type Props = {
  children: React.ReactNode;
  /** Left out, the sheet stays until the app takes it away. */
  onClose?: () => void;
} & (
  | { full: true; title: string; sub?: never; footer?: never }
  | { full?: false; title: string; sub?: string; footer?: React.ReactNode }
);

export function Sheet({ title, sub, footer, children, onClose, full }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  function open() {
    if (!dialog.current || dialog.current.open) return;
    dialog.current.showModal();
    // Not the first button: it would wear a focus ring nobody asked for.
    dialog.current.focus();
  }
  useEffect(open, []);

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-label={full ? title : undefined}
      aria-labelledby={full ? undefined : titleId}
      // A sheet over a full screen: its cancelling and closing must not reach the one under it.
      onCancel={(event) => {
        event.stopPropagation();
        event.preventDefault();
        onClose?.();
      }}
      // A browser may close it anyway on a second Escape.
      onClose={(event) => {
        event.stopPropagation();
        if (onClose) onClose();
        else open();
      }}
      onClick={(event) => event.target === event.currentTarget && onClose?.()}
      className={`m-0 h-dvh max-h-none w-full max-w-none flex-col text-ink outline-none open:flex ${
        full ? "overflow-y-auto bg-bg p-0" : "justify-end overflow-hidden bg-transparent p-0 backdrop:bg-black/60 lg:items-center lg:justify-center"
      }`}
    >
      {full ? (
        children
      ) : (
        <motion.div
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: "spring", damping: 30, stiffness: 320 }}
          className="relative flex max-h-[92dvh] w-full flex-col rounded-t-2xl border-t border-line bg-bg-2 lg:max-w-lg lg:rounded-2xl lg:border"
        >
          <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line lg:hidden" aria-hidden />
          <div className="px-5 pt-3 pb-2 lg:pt-5">
            <h2 id={titleId} className="font-sc text-[22px] font-bold tracking-wide">
              {title}
            </h2>
            {sub && <p className="font-serif text-[15px] italic text-muted">{sub}</p>}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">{children}</div>
          {footer && <div className="border-t border-line px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+14px)]">{footer}</div>}
        </motion.div>
      )}
    </dialog>
  );
}
