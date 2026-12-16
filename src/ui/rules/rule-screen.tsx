"use client";
// One Rule: its path, number, title and page, then its own words and sub-clauses, and the printed
// page it came from: under them on a phone, beside them on a laptop.
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { ChevronLeft, ChevronRight, Feather } from "lucide-react";
import { headline, type Chat } from "@/shared/chats";
import type { Game } from "@/shared/library";
import type { Rule, RuleLinks, RuleStep, RuleWithBook } from "@/shared/rules";
import { call, CANT_REACH } from "../api";
import { BackHeader } from "../library/back-header";
import { useLive } from "../live";
import { PageBeside } from "./page";
import { Corrected, Linked, Related } from "./rule-links";

export function RuleScreen({ game }: { game: Game }) {
  const { rule } = useParams<{ rule: string }>();
  const [found, setFound] = useState<RuleWithBook | "gone" | "unreachable">();
  useEffect(() => {
    call<RuleWithBook>("GET", `/api/rules/rule?id=${encodeURIComponent(rule)}`).then(
      ({ status, body }) => status !== 401 && setFound(status === 200 && body.gameId === game.id ? body : "gone"),
      () => setFound("unreachable"),
    );
  }, [rule, game.id]);

  // Reached from a citation in a Chat: the way back goes there.
  const query = useSearchParams();
  const from = query.get("in");
  const back = { href: `/library/${game.id}?tab=rules`, label: game.name };
  if (from) Object.assign(back, { href: `/library/${game.id}?tab=ask&of=${game.id}&chat=${from}`, label: "Back to the Chat", back: true });
  /** Stepping on through the book keeps the way back, and a laptop's Chat. */
  const kept = query.size ? `?${query}` : "";
  if (!found) return <BackHeader title="" {...back} />;
  if (typeof found === "string")
    return (
      <>
        <BackHeader title="" {...back} />
        <p role="alert" className="py-8 text-center font-serif text-[18px]">
          {found === "gone" ? "This Rule isn't in the Rulebook any more." : CANT_REACH}
        </p>
      </>
    );
  return (
    <>
      <BackHeader title={found.rule.number ? `§ ${found.rule.number}` : found.rule.title} {...back} />
      {from && <CitedIn chatId={Number(from)} questionId={Number(query.get("cited"))} />}
      {/* By the room there is, not the screen's width: a laptop's dock takes some of it. */}
      <div className="@container">
        <div className="mx-auto max-w-2xl @xl:grid @xl:max-w-none @xl:grid-cols-[minmax(0,1fr)_min(22rem,40%)] @xl:items-start @xl:gap-6">
          <div>
            <Parchment key={found.rule.id} gameId={game.id} rule={found.rule} book={found.book.name} links={found.links} />
            <Related gameId={game.id} links={found.links} />
            <nav aria-label="Rules in book order" className="mt-3 grid grid-cols-2 gap-2">
              <Step gameId={game.id} to={found.prev} kept={kept} />
              <Step gameId={game.id} to={found.next} kept={kept} forward />
            </nav>
          </div>
          <div className="mt-6 space-y-4 @xl:sticky @xl:top-6 @xl:-mx-6 @xl:mt-0 @xl:max-h-[calc(100dvh-3rem)] @xl:overflow-y-auto @xl:px-6 @xl:pb-6">
            {found.sheets.map((sheet) => (
              <PageBeside key={sheet.page} gameId={game.id} book={found.book} sheet={sheet} rule={found.rule.id} />
            ))}
            {found.sheets.some((sheet) => sheet.rules.length > 1) && (
              <p className="font-sans text-[13px] text-muted">Tap another part of the page to read the Rule printed there.</p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

/** To the Rule before or after this one; an empty place at either end of the book. */
function Step({ gameId, to, kept, forward }: { gameId: number; to: RuleStep | null; kept: string; forward?: boolean }) {
  if (!to) return <span />;
  const Arrow = forward ? ChevronRight : ChevronLeft;
  return (
    <Link href={`/library/${gameId}/rules/${to.id}${kept}`} replace={kept !== ""} className={`flex min-h-14 items-center gap-2 rounded-md border border-line px-3 ${forward ? "flex-row-reverse text-right" : ""}`}>
      <Arrow size={18} aria-hidden className="shrink-0 text-gold" />
      <span className="min-w-0 flex-1">
        {to.number && <span className="block font-sc text-[14px] font-bold tabular-nums text-gold">§ {to.number}</span>}
        <span className="block truncate font-serif text-[15px]">{to.title}</span>
      </span>
    </Link>
  );
}

/** Whose answer cited it, and what it ruled. */
function CitedIn({ chatId, questionId }: { chatId: number; questionId: number }) {
  const question = useLive<Chat | null>(`chat:${chatId}`)?.questions.find((one) => one.id === questionId);
  if (!question?.answer) return null;
  return (
    <p className="mb-3 flex items-center gap-2 rounded-md border border-line bg-bg-2 px-3 py-2 font-sans text-[14px]">
      <Feather size={15} className="shrink-0 text-gold" aria-hidden />
      <span>
        Cited in {question.by.name}&apos;s answer: <i className="font-serif">{headline(question.answer)}</i>
      </span>
    </p>
  );
}

const marked = /^[IVX]+$/;

/** Lines of the text, with a table's rows ("a | b") set as the table they were. */
function Words({ text, gameId, refs }: { text: string; gameId: number; refs: RuleLinks["refs"] }) {
  const linked = (words: string) => <Linked text={words} gameId={gameId} refs={refs} />;
  const blocks: (string | string[][])[] = [];
  for (const line of text ? text.split("\n") : []) {
    if (!line.includes(" | ")) blocks.push(line);
    else if (Array.isArray(blocks.at(-1))) (blocks.at(-1) as string[][]).push(line.split(" | "));
    else blocks.push([line.split(" | ")]);
  }
  return blocks.map((block, i) =>
    typeof block === "string" ? (
      <p key={i} className="mt-2 font-serif text-[19px] leading-relaxed first:mt-0">
        {linked(block)}
      </p>
    ) : (
      <table key={i} className="mt-3 w-full border-collapse font-sans text-[15px] first:mt-0">
        <tbody>
          {block.map((row, r) => (
            <tr key={r} className="border-b border-page-muted/30">
              {row.map((cell, c) => (
                <td key={c} className="py-1 pr-3 align-top">
                  {linked(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    ),
  );
}

function Parchment({ gameId, rule, book, links }: { gameId: number; rule: Rule; book: string; links: RuleLinks }) {
  // A reference to a sub-clause opens its clause at it.
  const asked = useSearchParams().get("sub");
  const at = asked === null ? null : Number(asked);
  const sought = useRef<HTMLLIElement>(null);
  useEffect(() => sought.current?.scrollIntoView({ block: "center" }), [at]);
  return (
    <motion.article initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="grain rounded-sm bg-page px-4 py-4 text-page-ink shadow-[0_14px_40px_rgba(0,0,0,.35)] sm:px-6">
      <p className="font-sans text-[13px] leading-snug text-page-muted">{rule.path.map((h) => (h.number ? `${h.number} ${h.title}` : h.title)).join(" › ") || book}</p>
      <h1 className="mt-1 break-words font-sc text-[28px] font-bold leading-[1.1]">
        {rule.number && <span className="mr-1 tabular-nums text-[#8f241c]">{rule.number} </span>}
        {rule.title}
      </h1>
      <p className="mt-1 font-sc text-[13px] tracking-wider text-page-muted">
        {book} · {rule.pages.length > 1 ? `pages ${rule.pages[0]}–${rule.pages.at(-1)}` : `page ${rule.page}`}
      </p>
      {(rule.text || rule.subs.length > 0) && <div className="my-3 h-px bg-page-muted/30" />}
      <Corrected gameId={gameId} notes={links.correctedBy} />
      <Words text={rule.text} gameId={gameId} refs={links.refs} />
      {rule.subs.length > 0 && (
        <ul aria-label="Sub-clauses" className="mt-3 space-y-2 border-l-2 border-[#8f241c]/30 pl-3">
          {rule.subs.map((sub, i) => (
            <li
              key={i}
              ref={i === at ? sought : undefined}
              aria-current={i === at || undefined}
              className={`font-serif text-[17px] leading-snug ${marked.test(sub.mark) ? "" : "ml-5"} aria-current:rounded-sm aria-current:bg-[#d9a520]/25`}
            >
              <b className={`mr-1.5 text-[#8f241c] ${marked.test(sub.mark) ? "font-sc" : "font-serif"}`}>{sub.mark}</b>
              <Linked text={sub.text} gameId={gameId} refs={links.refs} />
            </li>
          ))}
        </ul>
      )}
    </motion.article>
  );
}
