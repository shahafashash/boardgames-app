"use client";
// The documents on a Game's About section: each can be marked, replaced or removed, and another added.
import Link from "next/link";
import { useState } from "react";
import { ChevronRight, ScrollText } from "lucide-react";
import type { Expansion } from "@/shared/expansions";
import type { RulebookDocument } from "@/shared/rules";
import { call, CANT_REACH } from "../api";
import { Sheet } from "../sheet";
import { useSignIn } from "../signed-in";
import { ExpansionSelect, KindSelect } from "./kinds";
import { DocRow, Reading } from "./reading";

const quiet = "flex h-11 items-center justify-center rounded-md border px-3 font-sc text-[15px]";

export function Documents({ documents, expansions }: { documents: RulebookDocument[]; expansions: Expansion[] }) {
  if (documents.length === 0) return null;
  return (
    <section>
      <h2 className="font-sc text-[19px] tracking-wide text-gold">Documents</h2>
      <div className="mt-2 space-y-2">
        {documents.map((document) => (
          <Document key={document.id} document={document} expansions={expansions} />
        ))}
      </div>
    </section>
  );
}

function Document({ document, expansions }: { document: RulebookDocument; expansions: Expansion[] }) {
  const { say } = useSignIn();
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string>();
  const { id, name, kind, expansionId, gameId, state } = document;

  /** Whether the laptop did it. */
  async function change(path: string, body: object) {
    setProblem(undefined);
    try {
      const { status } = await call("POST", path, body);
      // Gone already is as good as done. A 401 has raised the sign-in sheet, which says why.
      if (status === 200 || status === 404) return true;
      if (status !== 401) setProblem("The laptop didn't take that. Try again.");
    } catch {
      setProblem(CANT_REACH);
    }
    return false;
  }

  const actions = (
    <>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="mr-auto">
          <KindSelect label={`${name} is marked`} value={kind} onChange={(next) => void change("/api/rulebooks/kind", { id, kind: next })} />
        </span>
        {expansions.length > 0 && (
          // Its own line, so a long name has room.
          <span className="order-first w-full">
            <ExpansionSelect label={`${name} belongs to`} expansions={expansions} value={expansionId} onChange={(next) => void change("/api/rulebooks/expansion", { id, expansionId: next })} />
          </span>
        )}
        <Link href={`/library/${gameId}/rulebook?replace=${id}`} aria-label={`Replace ${name}`} className={`${quiet} border-line`}>
          Replace
        </Link>
        <button type="button" aria-label={`Remove ${name}`} onClick={() => setAsking(true)} className={`${quiet} border-blood text-blood`}>
          Remove
        </button>
      </div>
      {problem && !asking && (
        <p role="alert" className="mt-2 font-sans text-[14px] text-blood">
          {problem}
        </p>
      )}
    </>
  );

  return (
    <>
      {state === "reading" ? <Reading document={document} /> : <DocRow document={document}>{actions}</DocRow>}
      {asking && (
        <Sheet
          title={`Remove ${name}?`}
          sub="Its Rules leave the Library on every phone."
          onClose={() => setAsking(false)}
          footer={
            <>
              <div role="alert" className="font-sans text-[15px] text-blood not-empty:pb-2.5">
                {problem}
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setAsking(false)} className="h-12 flex-1 rounded-md border border-line font-sc text-[16px]">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!(await change("/api/rulebooks/remove", { id }))) return;
                    setAsking(false);
                    say(`${name} is no longer in the Library`);
                  }}
                  className="h-12 flex-[2] rounded-md bg-blood font-sc text-[17px] font-bold text-on-seal"
                >
                  Remove for everyone
                </button>
              </div>
            </>
          }
        >
          <p className="font-sans text-[15px] text-muted">The other documents stay.</p>
        </Sheet>
      )}
    </>
  );
}

export function AddDocumentCard({ gameId }: { gameId: number }) {
  return (
    <Link href={`/library/${gameId}/rulebook`} className="flex min-h-16 items-center gap-3 rounded-lg border border-line bg-bg-2 px-3.5 py-2.5 hover:border-gold/60">
      <ScrollText size={18} className="text-gold" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-sc text-[16px] font-bold">Add a document</span>
        <span className="block font-sans text-[13px] text-muted">Rulebook, Learn to play or Errata</span>
      </span>
      <ChevronRight size={18} className="text-muted lg:hidden" aria-hidden />
    </Link>
  );
}
