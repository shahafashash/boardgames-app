"use client";
// The documents on a Game's About section, and the card that adds one.
import Link from "next/link";
import { ChevronRight, ScrollText } from "lucide-react";
import type { RulebookDocument } from "@/shared/rules";
import { Reading } from "./reading";

export function Documents({ documents }: { documents: RulebookDocument[] }) {
  if (documents.length === 0) return null;
  return (
    <section>
      <h2 className="font-sc text-[19px] tracking-wide text-gold">Documents</h2>
      <div className="mt-2 space-y-2">
        {documents.map((document) => (
          <Reading key={document.id} document={document} />
        ))}
      </div>
    </section>
  );
}

export function AddDocumentCard({ gameId }: { gameId: number }) {
  return (
    <Link href={`/library/${gameId}/rulebook`} className="flex min-h-16 items-center gap-3 rounded-lg border border-line bg-bg-2 px-3.5 py-2.5 hover:border-gold/60">
      <ScrollText size={18} className="text-gold" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-sc text-[16px] font-bold">Add a document</span>
        <span className="block font-sans text-[13px] text-muted">A Rulebook&apos;s PDF</span>
      </span>
      <ChevronRight size={18} className="text-muted lg:hidden" aria-hidden />
    </Link>
  );
}
