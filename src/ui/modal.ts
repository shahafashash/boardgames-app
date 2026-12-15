"use client";
import { useEffect, useRef } from "react";

/** Opens a `<dialog>` as a modal while it is on screen; Escape asks to close. */
export function useModal(onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    // Otherwise the first button is ringed as though someone had tabbed to it.
    dialog.focus();
    return () => dialog.close();
  }, []);
  return {
    ref,
    tabIndex: -1,
    onCancel: (event: React.SyntheticEvent) => {
      event.preventDefault();
      onClose();
    },
  };
}
