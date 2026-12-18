"use client";
// The Rules that tonight's answers rest on, to get back to them quickly.
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import type { CitedTonight as Cited } from "@/shared/chats";
import { call } from "../api";

/** The most shown: these are a shortcut, over the contents. */
const MOST = 4;

export function CitedTonight({ gameId }: { gameId: number }) {
  const [rules, setRules] = useState<Cited[]>([]);
  useEffect(() => {
    call<{ rules: Cited[] }>("GET", `/api/rules/cited?game=${gameId}`).then(
      ({ status, body }) => status === 200 && setRules(body.rules),
      () => {}, // The contents below say when the laptop is out of reach.
    );
  }, [gameId]);
  if (!rules.length) return null;
  return (
    <section aria-label="Cited at this table tonight" className="mb-7">
      <h2 className="font-sc text-[17px] tracking-wide text-gold">Cited at this table tonight</h2>
      <ul className="mt-1.5 divide-y divide-line border-y border-line">
        {rules.slice(0, MOST).map(({ rule, times, question }) => (
          <li key={rule.id}>
            <Link href={`/library/${gameId}/rules/${rule.id}`} className="flex min-h-14 items-center gap-3 py-2">
              <span className="w-[62px] shrink-0 font-sc text-[15px] font-bold tabular-nums text-gold">{rule.number ? `§ ${rule.number}` : "§"}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-serif text-[17px] leading-snug">{rule.title}</span>
                <span className="block truncate font-sans text-[13px] text-muted">
                  {times > 1 ? `${times} times · ` : ""}&ldquo;{question}&rdquo;
                </span>
              </span>
              <ChevronRight size={16} aria-hidden className="shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
