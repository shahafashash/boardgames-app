"use client";
// One Rule: its path, number, title and page, then its own words and sub-clauses.
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import type { Game } from "@/shared/library";
import type { Rule, RuleWithBook } from "@/shared/rules";
import { call, CANT_REACH } from "../api";
import { BackHeader } from "../library/back-header";

export function RuleScreen({ game }: { game: Game }) {
  const { rule } = useParams<{ rule: string }>();
  const [found, setFound] = useState<RuleWithBook | "gone" | "unreachable">();
  useEffect(() => {
    call<RuleWithBook>("GET", `/api/rules/rule?id=${encodeURIComponent(rule)}`).then(
      ({ status, body }) => status !== 401 && setFound(status === 200 && body.gameId === game.id ? body : "gone"),
      () => setFound("unreachable"),
    );
  }, [rule, game.id]);

  const back = { href: `/library/${game.id}?tab=rules`, label: game.name };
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
      <Parchment rule={found.rule} book={found.book.name} />
    </>
  );
}

const marked = /^[IVX]+$/;

/** Lines of the text, with a table's rows ("a | b") set as the table they were. */
function Words({ text }: { text: string }) {
  const blocks: (string | string[][])[] = [];
  for (const line of text ? text.split("\n") : []) {
    if (!line.includes(" | ")) blocks.push(line);
    else if (Array.isArray(blocks.at(-1))) (blocks.at(-1) as string[][]).push(line.split(" | "));
    else blocks.push([line.split(" | ")]);
  }
  return blocks.map((block, i) =>
    typeof block === "string" ? (
      <p key={i} className="mt-2 font-serif text-[19px] leading-relaxed first:mt-0">
        {block}
      </p>
    ) : (
      <table key={i} className="mt-3 w-full border-collapse font-sans text-[15px] first:mt-0">
        <tbody>
          {block.map((row, r) => (
            <tr key={r} className="border-b border-page-muted/30">
              {row.map((cell, c) => (
                <td key={c} className="py-1 pr-3 align-top">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    ),
  );
}

function Parchment({ rule, book }: { rule: Rule; book: string }) {
  return (
    <motion.article initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="grain mx-auto max-w-2xl rounded-sm bg-page px-4 py-4 text-page-ink shadow-[0_14px_40px_rgba(0,0,0,.35)] sm:px-6">
      <p className="font-sans text-[13px] leading-snug text-page-muted">{rule.path.map((h) => (h.number ? `${h.number} ${h.title}` : h.title)).join(" › ") || book}</p>
      <h1 className="mt-1 break-words font-sc text-[28px] font-bold leading-[1.1]">
        {rule.number && <span className="mr-1 tabular-nums text-[#8f241c]">{rule.number} </span>}
        {rule.title}
      </h1>
      <p className="mt-1 font-sc text-[13px] tracking-wider text-page-muted">
        {book} · {rule.pages.length > 1 ? `pages ${rule.pages[0]}–${rule.pages.at(-1)}` : `page ${rule.page}`}
      </p>
      {(rule.text || rule.subs.length > 0) && <div className="my-3 h-px bg-page-muted/30" />}
      <Words text={rule.text} />
      {rule.subs.length > 0 && (
        <ul aria-label="Sub-clauses" className="mt-3 space-y-2 border-l-2 border-[#8f241c]/30 pl-3">
          {rule.subs.map((sub, i) => (
            <li key={i} className={`font-serif text-[17px] leading-snug ${marked.test(sub.mark) ? "" : "ml-5"}`}>
              <b className={`mr-1.5 text-[#8f241c] ${marked.test(sub.mark) ? "font-sc" : "font-serif"}`}>{sub.mark}</b>
              {sub.text}
            </li>
          ))}
        </ul>
      )}
    </motion.article>
  );
}
