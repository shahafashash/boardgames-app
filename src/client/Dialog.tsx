"use client";

// In-page dialogs in place of the browser's prompt() and confirm(), which are
// clumsy on phones. One <DialogProvider> (in the root layout) shows one dialog
// at a time; a screen calls `const ask = useDialog()` and awaits
// `ask({ title, fields, confirm })`: the typed values by field name, `{}` for
// a dialog without fields, or null if the Member cancelled.

import { createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

export type DialogField = {
  name: string;
  label: string;
  value?: string;
  type?: "text" | "number";
  min?: number;
  max?: number;
  required?: boolean;
  /** A few lines of text (a textarea). */
  multiline?: boolean;
};

export type DialogRequest = {
  title: string;
  message?: ReactNode;
  fields?: DialogField[];
  /** The confirming button's label, saying what it does ("Remove", "Save"). */
  confirm: string;
};

type Ask = (request: DialogRequest) => Promise<Record<string, string> | null>;

const DialogContext = createContext<Ask | null>(null);

export function useDialog(): Ask {
  const ask = useContext(DialogContext);
  if (!ask) throw new Error("useDialog needs a <DialogProvider> around the screen");
  return ask;
}

type Open = { request: DialogRequest; answer: (values: Record<string, string> | null) => void };

export function DialogProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Open | null>(null);

  const ask = useCallback<Ask>(
    (request) =>
      new Promise((resolve) => {
        setOpen((shown) => {
          shown?.answer(null); // a newer dialog replaces one left open
          return { request, answer: resolve };
        });
      }),
    [],
  );

  const close = (values: Record<string, string> | null) => {
    open?.answer(values);
    setOpen(null);
  };

  return (
    <DialogContext.Provider value={ask}>
      {children}
      {open && <DialogBox key={open.request.title} request={open.request} onClose={close} />}
    </DialogContext.Provider>
  );
}

function DialogBox({ request, onClose }: { request: DialogRequest; onClose: (values: Record<string, string> | null) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const fields = request.fields ?? [];
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.name, f.value ?? ""])));

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onClose(values);
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault(); // Escape: answer "cancelled" instead of closing behind React's back
        onClose(null);
      }}
      className="dialog"
    >
      <form onSubmit={submit}>
        <h2 id="dialog-title">{request.title}</h2>
        {request.message}
        {fields.map((f, i) => (
          <label key={f.name} className="dialog-field">
            {f.label}
            {f.multiline ? (
              <textarea
                rows={3}
                value={values[f.name]}
                required={f.required}
                autoFocus={i === 0}
                onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
              />
            ) : (
              <input
                type={f.type ?? "text"}
                min={f.min}
                max={f.max}
                value={values[f.name]}
                required={f.required}
                autoFocus={i === 0}
                autoComplete="off"
                onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
              />
            )}
          </label>
        ))}
        <p className="dialog-buttons">
          <button type="button" onClick={() => onClose(null)}>
            Cancel
          </button>
          <button type="submit" autoFocus={fields.length === 0}>
            {request.confirm}
          </button>
        </p>
      </form>
    </dialog>
  );
}
