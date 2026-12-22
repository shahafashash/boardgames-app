"use client";
// What a document is marked as, and why one couldn't be read.
import type { Expansion } from "@/shared/expansions";
import type { DocumentKind, ReadingProblem } from "@/shared/rules";
import { DOCUMENT_KINDS } from "@/shared/rules";

export const KIND_LABEL: Record<DocumentKind, string> = { rulebook: "Rulebook", "learn-to-play": "Learn to play", errata: "Errata / FAQ" };

/** A first guess from the file's name; the Member sees it and can change it. */
export const guessKind = (name: string): DocumentKind => (/errata|faq/i.test(name) ? "errata" : /learn/i.test(name) ? "learn-to-play" : "rulebook");

const select = "h-11 min-w-0 rounded-md border border-line bg-bg-2 px-2 font-sc text-[15px] text-ink";

/** Whose a document is: the base Game's own, or one of its Expansions'. */
export function ExpansionSelect({ label, expansions, value, onChange }: { label: string; expansions: Expansion[]; value: number | null; onChange: (expansionId: number | null) => void }) {
  return (
    <select aria-label={label} value={value ?? ""} onChange={(event) => onChange(Number(event.target.value) || null)} className={`${select} max-w-full`}>
      <option value="">Base game</option>
      {expansions.map((expansion) => (
        <option key={expansion.id} value={expansion.id}>
          {expansion.name}
        </option>
      ))}
    </select>
  );
}

export function KindSelect({ label, value, onChange }: { label: string; value: DocumentKind; onChange: (kind: DocumentKind) => void }) {
  return (
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value as DocumentKind)} className={select}>
      {DOCUMENT_KINDS.map((kind) => (
        <option key={kind} value={kind}>
          {KIND_LABEL[kind]}
        </option>
      ))}
    </select>
  );
}

export function ErrataNote() {
  return (
    <p className="font-sans text-[13px] leading-snug text-muted">
      Mark a document <b>Errata / FAQ</b> and its Rules win over the Rulebook&apos;s wherever they disagree.
    </p>
  );
}

export const PROBLEM: Record<ReadingProblem, { title: string; detail: string }> = {
  locked: { title: "It's locked with a password", detail: "Open the PDF where it was saved, save a copy without the password, and choose that copy." },
  damaged: { title: "The file is damaged", detail: "It won't open all the way through. Download or copy it again and choose the new one." },
  "no-rules": {
    title: "No Rules found in it",
    detail: "The pages opened, but the text on them couldn't be made out. Scanned or photographed pages often do this; a PDF from the publisher reads best.",
  },
  "no-reader": { title: "The laptop isn't set up to read Rulebooks", detail: "Set it up, then add it again." },
};

export function notAPdf(fileName: string) {
  const ending = /\.(\w+)$/.exec(fileName)?.[1]?.toLowerCase();
  const what = !ending ? "" : /^(jpe?g|png|heic|webp|gif)$/.test(ending) ? ` This one is a photo (.${ending}).` : ` This one is a .${ending} file.`;
  return { title: "That isn't a PDF", detail: `Rulebooks are read from PDF files.${what}` };
}

export function unreadLine(pages: number[]) {
  const one = pages.length === 1;
  const named = one ? `page ${pages[0]}` : `pages ${pages.slice(0, -1).join(", ")} and ${pages.at(-1)}`;
  return `Read, except ${named}. Questions about ${one ? "it" : "them"} may go unanswered.`;
}
