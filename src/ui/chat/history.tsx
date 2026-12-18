"use client";
// How a long Chat reads: older answers folded to a line, a mark where the Expansions in play changed,
// an index in the margin, and the chip that says what a Question follows up on.
import { ChevronDown, CornerDownRight, X } from "lucide-react";
import { headline, type Question } from "@/shared/chats";
import { clockTime } from "../time";
import { Marks } from "./marks";
import { MiniSeal } from "./seals";

/** A Chat longer than this folds its older answers; the latest of them stay open. */
export const FOLD_OVER = 4;
export const KEEP_OPEN = 2;

/** One thing in a Chat's page, in order. */
export type Item = { divider: string; at: string; key: string } | { question: Question; folded: boolean };

/** "Riverfolk joined the table", "Riverfolk left the table", both when both happened. */
function change(before: Question["expansions"], now: Question["expansions"], short: (name: string) => string) {
  const had = (list: Question["expansions"], id: number) => list.some((one) => one.id === id);
  const names = (list: Question["expansions"]) => list.map((one) => short(one.name)).join(" and ");
  const joined = now.filter((one) => !had(before, one.id));
  const left = before.filter((one) => !had(now, one.id));
  return [joined.length && `${names(joined)} joined the table`, left.length && `${names(left)} left the table`].filter(Boolean).join("; ");
}

/** The page of a Chat: every Question, a divider where the Expansions in play changed, and which are folded. */
export function pageOf(questions: Question[], opened: Set<number>, short: (name: string) => string): Item[] {
  const foldBefore = questions.length > FOLD_OVER ? questions.length - KEEP_OPEN : 0;
  return questions.flatMap((question, i): Item[] => {
    const before = questions[i - 1];
    const moved = before ? change(before.expansions, question.expansions, short) : "";
    const folded = i < foldBefore && question.state === "answered" && !opened.has(question.id);
    return [...(moved ? [{ divider: moved, at: clockTime(question.askedAt), key: `d${question.id}` }] : []), { question, folded }];
  });
}

type Divider = Extract<Item, { divider: string }>;
/** The page in blocks: an Exchange open, a divider, or a run of folded rows with the dividers between them. */
export type Block = { open: Question } | { divider: Divider } | { folded: (Question | Divider)[] };

export function blocksOf(page: Item[]): Block[] {
  const out: Block[] = [];
  let pending: Divider | undefined;
  for (const item of page) {
    if ("divider" in item) {
      pending = item;
      continue;
    }
    const run = out.at(-1);
    if (item.folded && run && "folded" in run) run.folded.push(...(pending ? [pending] : []), item.question);
    else {
      if (pending) out.push({ divider: pending });
      out.push(item.folded ? { folded: [item.question] } : { open: item.question });
    }
    pending = undefined;
  }
  return out;
}

export function DividerRow({ text, at }: { text: string; at: string }) {
  return (
    <div className="my-2 flex items-center gap-3" role="separator" aria-label={`${text}, ${at}`}>
      <div className="h-px flex-1 bg-blood/40" aria-hidden />
      <span className="text-center font-sc text-[13px] tracking-wider text-blood" aria-hidden>
        ✦ {text} · {at} ✦
      </span>
      <div className="h-px flex-1 bg-blood/40" aria-hidden />
    </div>
  );
}

const tone = (question: Question) => (question.answer?.kind === "verdict" ? "text-[#8f241c]" : question.answer?.kind === "caption" ? "text-page-ink" : "text-page-muted");

/** An answer as one line: its mark, its headline and the Question, opened by a tap. */
export function FoldedRow({ question, open }: { question: Question; open: () => void }) {
  const { answer } = question;
  return (
    <button type="button" onClick={open} className="flex min-h-14 w-full items-center gap-3 border-b border-page-muted/25 py-2.5 text-left">
      <MiniSeal kind={answer?.kind ?? null} shown={answer?.sketch.kind} />
      <span className="min-w-0 flex-1">
        <span className={`block truncate font-sc text-[16px] font-bold leading-tight ${tone(question)}`}>{answer ? headline(answer) : ""}</span>
        <span className="block truncate font-serif text-[15px] italic">{question.text}</span>
      </span>
      <span className="shrink-0 text-right font-sans text-[12px] text-page-muted">
        {question.by.name}
        <br />
        {clockTime(question.askedAt)}
      </span>
      <Marks flagged={!!question.flagged} outdated={question.outdated} />
      <ChevronDown size={16} aria-hidden className="shrink-0 text-page-muted" />
    </button>
  );
}

/** In the margin of a wide Chat: every Question with its headline, to jump to. */
export function Index({ questions, jump }: { questions: Question[]; jump: (id: number) => void }) {
  return (
    <nav aria-label="Index of answers" data-index className="sticky top-0 hidden w-[200px] shrink-0 self-start @xl:block">
      <div className="font-sc text-[14px] tracking-[.14em] text-gold">Index</div>
      <ol className="mt-2 space-y-1">
        {questions.map((question, n) => (
          <li key={question.id}>
            <button type="button" onClick={() => jump(question.id)} className="flex w-full gap-2 rounded px-1.5 py-1 text-left hover:bg-bg-2">
              <span className="w-5 shrink-0 font-sc text-[13px] text-muted">{n + 1}</span>
              <span className="min-w-0">
                <span className={`block truncate font-sc text-[14px] font-bold ${question.answer?.kind === "verdict" ? "text-gold" : "text-muted"}`}>{question.answer ? headline(question.answer) : "Waiting"}</span>
                <span className="block truncate font-serif text-[13px] italic text-muted">{question.text}</span>
              </span>
              <Marks flagged={!!question.flagged} outdated={question.outdated} />
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Above the field: this Question carries on from the answer before it, unless the Member says it doesn't. */
export function FollowChip({ question, dismiss }: { question: Question; dismiss: () => void }) {
  return (
    <div className="mb-2 flex items-center gap-2 rounded-full border border-line bg-bg-2 pl-3 pr-1 font-sans text-[14px]">
      <CornerDownRight size={15} aria-hidden className="shrink-0 text-gold" />
      <span className="min-w-0 flex-1 truncate">
        Following up on <b className="font-sc text-gold">{question.answer ? headline(question.answer) : ""}</b> · <i className="font-serif">{question.text}</i>
      </span>
      <button type="button" onClick={dismiss} aria-label="Ask as a new topic instead" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted">
        <X size={16} aria-hidden />
      </button>
    </div>
  );
}

/** Under a Question's own line: which answer it follows up on. */
export function FollowsLine({ of }: { of: Question }) {
  return (
    <div className="mt-1 flex items-center gap-1.5 font-sans text-[13px] text-page-muted">
      <CornerDownRight size={14} aria-hidden /> following up on <i className="font-serif">{of.answer ? headline(of.answer) : of.text}</i>
    </div>
  );
}
