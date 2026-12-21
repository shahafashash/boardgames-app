"use client";
// Pieces of a Tutorial being played: a step's Rules, flagging it, a lesson's check, and the round's map.
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDown, Check, Flag, Repeat, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { Cite } from "@/shared/play";
import type { RuleWithBook } from "@/shared/rules";
import type { Check as LessonCheck, Round } from "@/shared/tutorials";
import { call, CANT_REACH } from "../api";
import { Sheet } from "../sheet";

/** The Rules a step comes from, each a way to read it. A step with none shows none. */
export function Cites({
  ids,
  cites,
  gameId,
  onOpen,
}: {
  ids: number[];
  cites: Record<number, Cite>;
  gameId: number;
  onOpen?: () => void;
}) {
  const shown = [...new Set(ids)].flatMap((id) => cites[id] ?? []);
  if (!shown.length) return null;
  return (
    <span className="flex flex-wrap gap-1.5">
      {shown.map((cite) => (
        <Link
          key={cite.id}
          href={`/library/${gameId}/rules/${cite.id}`}
          onClick={onOpen}
          aria-label={`Rule: ${cite.title}, page ${cite.page}`}
          className="inline-flex min-h-8 max-w-full items-center gap-1 rounded-sm bg-bg px-1.5 font-sans text-[13px] leading-tight text-muted ring-1 ring-line"
        >
          <span className="font-sc tracking-wider text-gold">
            p.{cite.page}
          </span>
          <span className="truncate">{cite.title}</span>
        </Link>
      ))}
    </span>
  );
}

/** "Flag as wrong"; once others have, who did, for the next group to see. */
export function FlagButton({
  mine,
  others,
  onToggle,
}: {
  mine: boolean;
  others: string[];
  onToggle: () => void;
}) {
  return (
    <span className="flex flex-col items-end">
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={mine}
        className={`inline-flex min-h-9 items-center gap-1.5 px-1 font-sans text-[13px] ${mine ? "text-blood" : "text-muted"}`}
      >
        <Flag size={14} fill={mine ? "currentColor" : "none"} aria-hidden />{" "}
        {mine ? "Flagged as wrong" : "Flag as wrong"}
      </button>
      {others.length > 0 && (
        <span className="font-sans text-[12px] text-blood">
          Flagged as wrong by {others.join(", ")}
        </span>
      )}
    </span>
  );
}

/** A check: said out loud at the table, then a choice is tapped to see the answer. Nothing is kept. */
export function CheckQ({
  check,
  gameId,
  cites,
}: {
  check: LessonCheck;
  gameId: number;
  cites: Record<number, Cite>;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const right = check.choices.indexOf(check.answer);
  return (
    <div>
      <p className="font-serif text-[19px] font-bold leading-snug">
        {check.question}
      </p>
      <div className="mt-3 space-y-2" role="radiogroup" aria-label="Choices">
        {check.choices.map((choice, i) => {
          const state =
            picked === null
              ? ""
              : i === right
                ? "right"
                : picked === i
                  ? "wrong"
                  : "dim";
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={picked === i}
              disabled={picked !== null}
              onClick={() => setPicked(i)}
              className={`flex min-h-14 w-full items-center gap-3 rounded-md border-2 px-3 py-2 text-left font-serif text-[17px] leading-snug transition-opacity ${state === "dim" ? "opacity-45" : ""} ${state === "right" ? "border-[#3f7d4e] bg-[#3f7d4e]/15" : state === "wrong" ? "border-blood bg-blood/10" : "border-line"}`}
            >
              <span
                className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-[1.5px] font-sc text-[14px] font-bold ${state === "right" ? "border-[#3f7d4e]" : state === "wrong" ? "border-blood" : "border-line"}`}
              >
                {state === "right" ? (
                  <Check size={15} aria-hidden />
                ) : state === "wrong" ? (
                  <X size={15} aria-hidden />
                ) : (
                  "ABC"[i]
                )}
              </span>
              {choice}
            </button>
          );
        })}
      </div>
      <AnimatePresence>
        {picked !== null && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-3"
            aria-live="polite"
          >
            <p
              className={`font-sc text-[17px] font-bold tracking-wide ${picked === right ? "text-[#3f7d4e]" : "text-blood"}`}
            >
              {picked === right ? "Right" : `Not quite: it's ${"ABC"[right]}`}
            </p>
            <p className="mt-0.5 font-serif text-[17px] leading-snug">
              {check.why}
            </p>
            <div className="mt-2">
              <Cites ids={check.cites} cites={cites} gameId={gameId} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * The round as a map: a box for each step of each phase, in order, with where it goes round again.
 * `here` is the phase the table is at. A box is tapped to read the Rule it comes from.
 */
export function RoundMap({
  round,
  here,
  onBox,
}: {
  round: Round;
  here?: string | null;
  onBox: (rule: number) => void;
}) {
  return (
    <figure aria-label={`${round.title}. The round, phase by phase.`}>
      <figcaption className="text-center font-sc text-[17px] font-bold tracking-wide">
        {round.title}
      </figcaption>
      <ol className="mt-2">
        {round.phases.map((phase, i) => {
          const on = phase.name === here;
          return (
            <li key={phase.name} aria-current={on ? "step" : undefined}>
              {i > 0 && (
                <ArrowDown
                  size={14}
                  className="mx-auto my-1 block text-page-muted"
                  aria-hidden
                />
              )}
              <div
                className={`rounded-md p-2 ${on ? "bg-gold/20 ring-2 ring-gold" : ""}`}
              >
                <div className="mb-1 flex items-center justify-between font-sc text-[14px] font-bold tracking-wider text-[#8f241c]">
                  <span>{phase.name}</span>
                  {on && (
                    <span className="rounded-full bg-gold px-2 py-0.5 text-[12px] tracking-wide text-gold-ink">
                      The table is here
                    </span>
                  )}
                </div>
                <div className="space-y-1.5">
                  {phase.steps.map((step, j) => (
                    <button
                      key={j}
                      type="button"
                      onClick={() => onBox(step.rule)}
                      aria-label={`Read the Rule: ${step.label}, page ${step.page}`}
                      className="flex min-h-11 w-full items-center gap-2 rounded-sm border-[1.5px] border-page-ink/70 bg-white/35 px-2.5 py-1.5 text-left font-sans text-[15px] leading-snug"
                    >
                      <span className="flex-1 break-words">{step.label}</span>
                      <span className="shrink-0 font-sc text-[12px] tracking-wider text-page-muted">
                        p.{step.page}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {round.repeats && (
        <p className="mt-2 flex items-center justify-center gap-1.5 font-serif text-[14px] italic text-[#8f241c]">
          <Repeat size={14} aria-hidden /> Back to {round.repeats}
        </p>
      )}
      {round.endsWhen && (
        <p className="mt-1 text-center font-serif text-[15px] italic">
          Ends when {round.endsWhen}
        </p>
      )}
    </figure>
  );
}

/** A Rule read where the table is, without leaving the round. */
export function RuleSheet({
  id,
  gameId,
  onClose,
}: {
  id: number;
  gameId: number;
  onClose: () => void;
}) {
  const [found, setFound] = useState<RuleWithBook | "gone" | "unreachable">();
  useEffect(() => {
    call<RuleWithBook>("GET", `/api/rules/rule?id=${id}`).then(
      ({ status, body }) =>
        status !== 401 &&
        setFound(status === 200 && body.gameId === gameId ? body : "gone"),
      () => setFound("unreachable"),
    );
  }, [id, gameId]);
  const rule = typeof found === "object" ? found.rule : null;
  return (
    <Sheet
      title={
        rule ? [rule.number, rule.title].filter(Boolean).join(" ") : "The Rule"
      }
      sub={rule ? `Page ${rule.page}` : undefined}
      onClose={onClose}
    >
      {!found ? (
        <p className="py-4 font-serif text-[17px] italic text-muted">
          Opening the Rule…
        </p>
      ) : rule ? (
        <div className="space-y-2 pb-2 font-serif text-[18px] leading-snug">
          {rule.text && <p className="whitespace-pre-line">{rule.text}</p>}
          {rule.subs.map((sub) => (
            <p key={sub.mark} className="whitespace-pre-line pl-4">
              <span className="font-sc font-bold text-gold">{sub.mark}</span>{" "}
              {sub.text}
            </p>
          ))}
          <Link
            href={`/library/${gameId}/rules/${rule.id}`}
            className="flex min-h-11 items-center font-sans text-[14px] font-bold text-gold underline underline-offset-4"
          >
            Open the Rule
          </Link>
        </div>
      ) : (
        <p role="alert" className="py-4 font-serif text-[18px]">
          {found === "gone"
            ? "This Rule isn't in the Rulebook any more."
            : CANT_REACH}
        </p>
      )}
    </Sheet>
  );
}
