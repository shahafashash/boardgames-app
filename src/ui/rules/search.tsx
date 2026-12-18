"use client";
// Looking up a word or a number, over the contents: the index's terms, then the Rules, as you type.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Feather, Search as Glass, X } from "lucide-react";
import type { Search, IndexTerm, RuleHit } from "@/shared/search";
import { marked } from "@/shared/words";
import { call, CANT_REACH } from "../api";
import { AskedRows, useAsked } from "../chat/asked-before";
import { openChat } from "../chat/open";

/** What was being looked up, so coming back from a Rule finds the results as they were left. */
const left = new Map<number, string>();

const onPhone = () => window.matchMedia("(max-width: 1023px)").matches;

/** `ready` names the documents there are to search. The contents show until something is typed. */
export function RuleSearch({ gameId, ready, children }: { gameId: number; ready: string; children: React.ReactNode }) {
  const [query, setQuery] = useState(() => left.get(gameId) ?? "");
  const [found, setFound] = useState<Search & { query: string }>();
  const [lost, setLost] = useState(false);
  const [lifted, setLifted] = useState(false);
  const field = useRef<HTMLLabelElement>(null);
  const input = useRef<HTMLInputElement>(null);
  // One letter says too little; one digit is a section.
  const typing = query.trim().length > 1 || /\d/.test(query);
  const asked = typing ? query : "";

  useEffect(() => {
    let stale = false;
    call<Search>("GET", `/api/rules/search?game=${gameId}&q=${encodeURIComponent(asked)}`).then(
      ({ status, body }) => {
        if (stale || status !== 200) return;
        setLost(false);
        setFound({ ...body, query: asked });
      },
      () => !stale && setLost(true),
    );
    return () => void (stale = true);
  }, [gameId, ready, asked]);

  const before = useAsked({ gameId, text: asked });

  const type = (next: string) => {
    left.set(gameId, next);
    setQuery(next);
  };
  /** On a phone the field goes to the top, so the results get the screen above the keyboard. */
  const lift = () => {
    if (!onPhone()) return;
    setLifted(true);
    requestAnimationFrame(() => field.current?.scrollIntoView({ block: "start", behavior: "smooth" }));
  };

  return (
    // Room to scroll the field up into, however few the results.
    <div className={`mx-auto max-w-2xl ${lifted || typing ? "max-lg:min-h-[100dvh]" : ""}`}>
      <label
        ref={field}
        className="flex h-14 scroll-mt-[calc(env(safe-area-inset-top)+128px)] items-center gap-3 rounded-xl border-2 border-gold/60 bg-bg-2 px-4 focus-within:border-gold lg:scroll-mt-[72px]"
      >
        <Glass size={20} aria-hidden className="shrink-0 text-gold" />
        <input
          ref={input}
          aria-label="Look up a Rule"
          value={query}
          onChange={(event) => type(event.target.value)}
          onFocus={lift}
          onBlur={() => !typing && setLifted(false)}
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          onKeyDown={(event) => event.key === "Enter" && input.current?.blur()}
          placeholder={found?.numbered ? "Look up a word or a number" : "Look up a word"}
          className="min-w-0 flex-1 bg-transparent font-serif text-[19px] outline-none placeholder:text-muted"
        />
        {query && (
          <button type="button" aria-label="Clear" onClick={() => (type(""), input.current?.focus())} className="-mr-2 grid h-11 w-11 place-items-center text-muted">
            <X size={18} aria-hidden />
          </button>
        )}
      </label>

      <div className="mt-5">
        {!typing ? (
          children
        ) : lost ? (
          <p role="alert" className="text-center font-serif text-[18px]">
            {CANT_REACH}
          </p>
        ) : (
          found?.query && (
            <>
              <Results gameId={gameId} found={found} />
              {before.length > 0 && (
                <section aria-label="Asked before" className="mt-6">
                  <div className={label}>Asked before</div>
                  <AskedRows gameId={gameId} asked={before} />
                </section>
              )}
              <button
                type="button"
                onClick={() => openChat(gameId, "tonight", found.query.trim())}
                className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-md border border-gold font-sc text-[16px] font-bold text-gold"
              >
                <Feather size={17} aria-hidden /> Ask it as a Question
              </button>
            </>
          )
        )}
      </div>
    </div>
  );
}

const label = "font-sc text-[13px] tracking-[.14em] text-muted";

function Marked({ text, query }: { text: string; query: string }) {
  return marked(text, query).map((piece, i) =>
    piece.found ? (
      <mark key={i} className="rounded-[2px] bg-gold/30 px-0.5 text-inherit">
        {piece.text}
      </mark>
    ) : (
      piece.text
    ),
  );
}

const crumbs = (hit: RuleHit) => hit.path.map((h) => (h.number ? `${h.number} ${h.title}` : h.title)).join(" › ") || hit.book.name;

function Results({ gameId, found }: { gameId: number; found: Search & { query: string } }) {
  const { terms, rules, total, partial, query, byNumber } = found;
  const words = byNumber ? "" : query;
  if (rules.length === 0)
    return (
      <p role="status" className="break-words font-serif text-[19px] leading-snug">
        No Rule has <i>&ldquo;{query.trim()}&rdquo;</i>.
      </p>
    );
  return (
    <div className="space-y-6">
      {partial && (
        <div role="status">
          <p className="break-words font-serif text-[19px] leading-snug">
            No Rule has all of <i>&ldquo;{query.trim()}&rdquo;</i>.
          </p>
          <p className="mt-1 font-sans text-[14px] text-muted">Search matches words in the Rules.</p>
        </div>
      )}
      {terms.length > 0 && <Terms gameId={gameId} terms={terms} query={query} />}
      <section aria-label={partial ? "Rules with some of the words" : "Rules"}>
        <div className={label}>{partial ? "Rules with some of the words" : `${total} ${total === 1 ? "Rule" : "Rules"}`}</div>
        <ul className="mt-1.5 space-y-2">
          {rules.map((hit) => (
            <li key={hit.id}>
              <Link href={`/library/${gameId}/rules/${hit.id}`} className="block rounded-md border border-line bg-bg-2 px-3.5 py-3 hover:border-gold/60">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 break-words font-serif text-[18px] font-bold leading-snug">
                    {hit.number && <span className="mr-1.5 font-sc tabular-nums text-gold">{hit.number}</span>}
                    <Marked text={hit.title} query={words} />
                  </span>
                  <span className="shrink-0 font-sans text-[12px] text-muted">p.{hit.page}</span>
                </span>
                <span className="mt-0.5 block truncate font-sans text-[13px] text-muted">{crumbs(hit)}</span>
                {hit.correctedBy && <span className="mt-1.5 block font-sc text-[14px] font-bold text-blood">Corrected by {hit.correctedBy}</span>}
                {hit.snippet && (
                  <span className="mt-1.5 line-clamp-2 break-words font-serif text-[16px] leading-snug">
                    <Marked text={hit.snippet} query={words} />
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
        {total > rules.length && <p className="mt-2 font-sans text-[13px] text-muted">The first {rules.length} are shown. Another word narrows them.</p>}
      </section>
    </div>
  );
}

function Terms({ gameId, terms, query }: { gameId: number; terms: IndexTerm[]; query: string }) {
  return (
    <section aria-label="In the index">
      <div className={label}>In the index</div>
      <ul className="mt-1 divide-y divide-line border-y border-line">
        {terms.map((term, i) => (
          <li key={i} className="flex flex-wrap items-center gap-x-2 gap-y-1 py-1">
            <span className="min-w-[8rem] flex-1 break-words font-serif text-[17px]">
              <Marked text={term.term} query={query} />
            </span>
            {term.refs.map((ref) => (
              <Link
                key={ref.number}
                href={`/library/${gameId}/rules/${ref.id}`}
                aria-label={`${term.term}: ${ref.number} ${ref.title}`}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-sm border border-line px-2 font-sc text-[14px] font-bold tabular-nums text-gold"
              >
                {ref.number}
              </Link>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
