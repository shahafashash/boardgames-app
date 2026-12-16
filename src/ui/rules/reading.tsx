"use client";
// How a document's reading is going, and how it ended.
import Link from "next/link";
import { motion } from "motion/react";
import { Check, FileText } from "lucide-react";
import { STAGES, type RulebookDocument, type Stage } from "@/shared/rules";
import { bigButton } from "../kit";
import { KIND_LABEL, PROBLEM, unreadLine } from "./kinds";

const STAGE_LABEL: Record<Stage, string> = { pages: "Reading the pages", clauses: "Finding the numbered clauses", rules: "Cutting it into Rules" };

const TAG: Record<RulebookDocument["state"], string> = {
  waiting: "Waiting",
  reading: "Reading…",
  ready: "Ready",
  check: "Outline needs a look",
  failed: "Not read",
};

const duration = (seconds: number) => (seconds < 60 ? `${seconds} s` : `${Math.ceil(seconds / 60)} min`);

export function DocRow({ document, children }: { document: RulebookDocument; children?: React.ReactNode }) {
  const { name, fileName, pages, state, rules, problem, unread, kind } = document;
  const wrong = state === "failed" || state === "check";
  return (
    <div className={`rounded-md border bg-bg-2 px-3 py-2.5 ${state === "failed" ? "border-blood" : "border-line"}`}>
      <div className="flex items-center gap-3">
        <FileText size={22} className="shrink-0 text-gold" aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="break-words font-serif text-[17px] font-bold leading-snug">{name}</div>
          <div className="truncate font-sans text-[12.5px] text-muted">
            {fileName}
            {pages ? ` · ${pages} pages` : ""}
          </div>
          {!children && <div className="font-sc text-[13px] text-muted">{KIND_LABEL[kind]}</div>}
        </div>
        <span className={`shrink-0 text-right font-sans text-[12.5px] ${wrong ? "text-blood" : "text-muted"}`}>
          {TAG[state]}
          {state === "ready" && <span className="block">{rules === 1 ? "1 Rule" : `${rules} Rules`}</span>}
        </span>
      </div>
      {problem && (
        <p className="mt-2 font-sans text-[14px] leading-snug">
          {PROBLEM[problem].title}. {PROBLEM[problem].detail}
        </p>
      )}
      {unread.length > 0 && (state === "ready" || state === "check") && <p className="mt-2 font-sans text-[14px] leading-snug">{unreadLine(unread)}</p>}
      {state === "check" && (
        <>
          <p className="mt-2 font-sans text-[14px] leading-snug">Its Rules open once the outline is saved or accepted.</p>
          <Link href={`/library/${document.gameId}/rulebook?check=${document.id}`} className={`${bigButton} mt-2`}>
            Check the outline
          </Link>
        </>
      )}
      {children}
    </div>
  );
}

function Progress({ document }: { document: RulebookDocument }) {
  const { name, stage, secondsLeft, progress, pages } = document;
  const at = STAGES.indexOf(stage!);
  return (
    <div className="rounded-lg border border-line bg-bg-2 p-4" role="status" aria-label={`Reading ${name}`}>
      <div className="flex items-baseline justify-between gap-3">
        <div className="min-w-0 break-words font-serif text-[18px] font-bold">{name}</div>
        <div className="shrink-0 font-sans text-[13px] text-muted">about {duration(secondsLeft!)} left</div>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
        <motion.div className="h-full rounded-full bg-gold" initial={false} animate={{ width: `${Math.round(progress! * 100)}%` }} transition={{ ease: "linear", duration: 2 }} />
      </div>
      <ol className="mt-3 space-y-1.5">
        {STAGES.map((one, i) => (
          <li key={one} aria-current={i === at ? "step" : undefined} className={`flex items-center gap-2 font-sans text-[14px] ${i < at ? "text-ink" : i === at ? "text-gold" : "text-muted"}`}>
            <span className="grid h-5 w-5 place-items-center">
              {i < at ? (
                <Check size={16} className="text-gold" aria-hidden />
              ) : i === at ? (
                <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.2 }} className="h-2.5 w-2.5 rounded-full bg-gold" />
              ) : (
                <span className="h-2 w-2 rounded-full bg-line" />
              )}
            </span>
            {STAGE_LABEL[one]}
            {i === 0 && i === at && pages ? ` · ${pages} pages` : ""}
          </li>
        ))}
      </ol>
      <p className="mt-3 font-sans text-[13px] leading-snug text-muted">
        You can leave this screen. It goes on reading.{document.replaces !== null && " The old copy stays until this one is read."}
      </p>
    </div>
  );
}

/** One document: its progress while it is read, otherwise its row. */
export function Reading({ document }: { document: RulebookDocument }) {
  return document.state === "reading" ? <Progress document={document} /> : <DocRow document={document} />;
}
