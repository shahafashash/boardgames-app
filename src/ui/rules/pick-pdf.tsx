"use client";
// Choosing a Rulebook's PDF on the phone.
import { FileText, Plus, X } from "lucide-react";

export function FileRow({ file, onTakeOut, children }: { file: File; onTakeOut: () => void; children?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-md border border-line bg-bg-2 py-1.5 pr-1 pl-3">
      <FileText size={22} className="shrink-0 text-gold" aria-hidden />
      <span className="min-w-0 flex-1 break-words font-serif text-[17px] font-bold leading-snug">
        {file.name}
        {children && <span className="mt-1 block">{children}</span>}
      </span>
      <button type="button" aria-label={`Take out ${file.name}`} onClick={onTakeOut} className="grid h-11 w-11 shrink-0 place-items-center text-muted">
        <X size={18} aria-hidden />
      </button>
    </div>
  );
}

export function PickPdf({ label, multiple, onPick }: { label: string; multiple?: boolean; onPick: (files: File[]) => void }) {
  return (
    <label className="mt-3 flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-md border-2 border-dashed border-gold/60 font-sc text-[16px] text-gold focus-within:border-gold">
      <input
        type="file"
        accept="application/pdf,.pdf"
        multiple={multiple}
        className="sr-only"
        onChange={(event) => {
          const picked = [...(event.target.files ?? [])];
          if (picked.length) onPick(picked);
          event.target.value = "";
        }}
      />
      <Plus size={18} aria-hidden /> {label}
    </label>
  );
}
