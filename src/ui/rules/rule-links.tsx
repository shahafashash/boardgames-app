"use client";
// A Rule's ties to others: references in its words, what corrects it, and what it changes.
import Link from "next/link";
import type { LinkedRule, RuleLinks } from "@/shared/rules";

const href = (gameId: number, rule: number, sub: number | null = null) => `/library/${gameId}/rules/${rule}${sub === null ? "" : `?sub=${sub}`}`;
const inText = "font-bold text-[#8f241c] underline decoration-[#8f241c]/50 underline-offset-2";

/** Words with their printed references as links. */
export function Linked({ text, gameId, refs }: { text: string; gameId: number; refs: RuleLinks["refs"] }) {
  if (refs.length === 0) return text;
  const longest = [...refs].sort((a, b) => b.text.length - a.text.length);
  const escaped = longest.map((ref) => ref.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  // Not part of a longer number or word.
  const parts = text.split(new RegExp(`(?<![\\w.])(${escaped.join("|")})(?!\\w|\\.\\w)`));
  return parts.map((part, i) => {
    const ref = i % 2 ? refs.find((one) => one.text === part)! : null;
    return ref ? (
      <Link key={i} href={href(gameId, ref.rule, ref.sub)} className={inText}>
        {part}
      </Link>
    ) : (
      part
    );
  });
}

const named = (rule: LinkedRule) => (rule.number ? `§ ${rule.number} ${rule.title}` : rule.title);

/** The notes that correct a Rule, above its words: they win. */
export function Corrected({ gameId, notes }: { gameId: number; notes: RuleLinks["correctedBy"] }) {
  return notes.map((note) => (
    <aside key={note.id} aria-label={`Corrected by ${note.book}`} className="my-3 rounded-sm border-2 border-[#8f241c] px-3 py-2">
      <p className="font-sc text-[15px] font-bold tracking-wide text-[#8f241c]">Corrected by {note.book}. This wins over the words below.</p>
      <p className="mt-1 whitespace-pre-line font-serif text-[18px] leading-snug">{note.text}</p>
      <Link href={href(gameId, note.id)} className={`${inText} flex min-h-11 items-center font-sans text-[14px]`}>
        {note.title}
      </Link>
    </aside>
  ));
}

const GROUPS = [
  ["corrects", "Corrects, and wins over"],
  ["changes", "Changes the general Rule"],
  ["changedBy", "Changed by"],
] as const;

export function Related({ gameId, links }: { gameId: number; links: RuleLinks }) {
  return GROUPS.map(
    ([key, title]) =>
      links[key].length > 0 && (
        <section key={key} aria-label={title} className="mt-3">
          <h2 className="font-sc text-[16px] tracking-wide text-gold">{title}</h2>
          <ul className="mt-1 divide-y divide-line border-y border-line">
            {links[key].map((rule) => (
              <li key={rule.id}>
                <Link href={href(gameId, rule.id)} className="flex min-h-12 items-center gap-3 py-1.5">
                  <span className="min-w-0 flex-1 break-words font-serif text-[17px] leading-snug">{named(rule)}</span>
                  <span className="shrink-0 font-sans text-[13px] text-muted">{rule.book}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ),
  );
}
