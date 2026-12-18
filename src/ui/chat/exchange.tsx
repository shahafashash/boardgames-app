"use client";
// One Question and what came of it: the wait, with the Rules found to read ahead, then the answer.
import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { BookmarkCheck, Check, Clock, Feather, Flag, Square } from "lucide-react";
import { headline, type Answer, type FoundRule, type Question, type Unfinished } from "@/shared/chats";
import { call } from "../api";
import { Avatar } from "../kit";
import { Candle } from "../plates";
import { clockTime } from "../time";
import { Forms } from "./forms";
import { FollowsLine } from "./history";
import { BrokenSeal, EmptySeal, KindSeal, SHOWN } from "./seals";
import { SketchBlock } from "./sketch";

/** About how long an answer takes, for the line that fills while waiting. */
const USUAL_SECONDS = 30;
/** When this phone first saw each Question waiting: its own clock may not agree with the laptop's. */
const seen = new Map<number, number>();

/** "§ 4.3.5", or the page where the Rulebook numbers nothing. */
export const mark = (rule: FoundRule) => (rule.number ? `§ ${rule.number}` : `p. ${rule.page}`);

export type CiteHref = (rule: FoundRule) => string;

const smallCaps = "font-sc text-[13px] tracking-[.12em] text-page-muted";

function Divider() {
  return (
    <div className="my-3 flex items-center gap-2 text-blood" aria-hidden>
      <span className="h-px flex-1 bg-current opacity-30" />
      <span className="text-[11px]">✦</span>
      <span className="h-px flex-1 bg-current opacity-30" />
    </div>
  );
}

/** A small picture of the printed page, with the Rule marked. */
function Peek({ rule, width }: { rule: FoundRule; width: number }) {
  return (
    <span className="relative block shrink-0 self-start overflow-hidden rounded-[2px] bg-white shadow-[0_2px_8px_rgba(0,0,0,.35)]" style={{ width }} aria-hidden>
      {/* The laptop's own file. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/api/rules/page?document=${rule.book.id}&page=${rule.page}`} alt="" loading="lazy" className="block min-h-10 w-full" />
      {rule.areas
        .filter((area) => area.page === rule.page)
        .map((area, i) => (
          <span key={i} className="absolute bg-[#b23a2f]/40" style={{ left: `${area.x0 * 100}%`, top: `${area.y0 * 100}%`, width: `${(area.x1 - area.x0) * 100}%`, height: `${(area.y1 - area.y0) * 100}%` }} />
        ))}
    </span>
  );
}

/** The quote's last lines name the Rule it is from and show its page. */
function Quote({ quote, found, href }: { quote: NonNullable<Answer["quote"]>; found: FoundRule[]; href: CiteHref }) {
  const from = found.find((rule) => rule.id === quote.rule);
  return (
    <blockquote className="mb-3 flex gap-3 border-l-2 border-blood/60 pl-3">
      <div className="min-w-0 flex-1">
        <p className="break-words font-serif text-[17px] italic leading-snug">{quote.text}</p>
        {from && <div className="mt-1 font-sc text-[13px] font-bold tracking-wide text-[#8f241c]">{mark(from)}</div>}
        {!!from?.correctedBy?.length && <div className="mt-0.5 font-sans text-[13px] font-bold text-[#8f241c]">Errata corrects this Rule and wins over it.</div>}
      </div>
      {from && (
        <Link href={href(from)} aria-label={`Page ${from.page} of ${from.book.name}`} className="self-start">
          <Peek rule={from} width={44} />
        </Link>
      )}
    </blockquote>
  );
}

function RuleCards({ rules, href, title }: { rules: FoundRule[]; href: CiteHref; title: string }) {
  return (
    <section aria-label={title} className="mt-4">
      <div className={`flex items-center gap-1.5 ${smallCaps}`}>
        <BookmarkCheck size={14} aria-hidden /> {title}
      </div>
      <ul className="mt-2 grid gap-2 @lg:grid-cols-2">
        {rules.map((rule, i) => (
          <motion.li key={rule.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }}>
            <Link href={href(rule)} className="flex h-full items-center gap-3 rounded-sm border border-page-muted/30 bg-black/[.03] p-2">
              <Peek rule={rule} width={34} />
              <span className="min-w-0">
                <span className="block font-sc text-[15px] font-bold text-[#8f241c]">
                  {mark(rule)} <span className="font-sans text-[12px] font-normal text-page-muted">{rule.book.name}</span>
                </span>
                <span className="block break-words font-sans text-[13px] leading-tight">{rule.title}</span>
                {rule.correctedBy?.map((note) => (
                  <span key={note.id} className="mt-1 block whitespace-pre-line break-words font-serif text-[15px] leading-snug">
                    <b className="font-sc text-[#8f241c]">Corrected by {note.book}: </b>
                    {note.text}
                  </span>
                ))}
              </span>
            </Link>
          </motion.li>
        ))}
      </ul>
    </section>
  );
}

/** The model's start of the night: the Rules found, the model waking, then the answer. */
function Waking({ question, href, stop }: { question: Question; href: CiteHref; stop: () => void }) {
  const { found } = question;
  const steps = [
    { text: `${found.length} ${found.length === 1 ? "Rule" : "Rules"} found`, now: false, done: true },
    { text: "Waking the model", now: true, done: false },
    { text: "Writing the answer", now: false, done: false },
  ];
  return (
    <div aria-busy>
      <div role="status" className="mt-4 flex items-center gap-3">
        <div className="shrink-0">
          <Candle size={84} />
        </div>
        <div>
          <div className="font-sc text-[23px] font-bold leading-tight">Waking the model</div>
          <p className="mt-1 font-serif text-[16px] italic leading-snug text-page-muted">The first Question of the night takes longer. After this, about {USUAL_SECONDS} seconds each.</p>
        </div>
      </div>
      <Divider />
      <div className="flex items-start justify-between gap-3">
        <ol className="space-y-1.5 pt-1.5">
          {steps.map((step) => (
            <li key={step.text} className={`flex items-center gap-2 font-sans text-[15px] ${step.now ? "font-bold text-[#8f241c]" : step.done ? "" : "text-page-muted"}`}>
              <span className="grid h-5 w-5 place-items-center" aria-hidden>
                {step.done ? <Check size={16} /> : step.now ? <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.4 }} className="h-2.5 w-2.5 rounded-full bg-blood" /> : <span className="h-2 w-2 rounded-full bg-page-muted/40" />}
              </span>
              {step.text}
            </li>
          ))}
        </ol>
        <StopButton onClick={stop} />
      </div>
      <RuleCards rules={found} href={href} title="Read ahead while you wait" />
    </div>
  );
}

function StopButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-sm border border-page-muted/40 px-3 font-sans text-[14px] font-bold text-page-muted">
      <Square size={12} fill="currentColor" aria-hidden /> Stop
    </button>
  );
}

function Waiting({ question, href, stop }: { question: Question; href: CiteHref; stop: () => void }) {
  const [since] = useState(() => seen.get(question.id) ?? (seen.set(question.id, Date.now()), Date.now()));
  const [now, setNow] = useState(since);
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);
  const seconds = Math.max(Math.round((now - since) / 1000), 0);
  const { found, partial } = question;
  const stage = !found.length ? "Searching the Rulebook" : partial ? "Writing the answer" : `${found.length} ${found.length === 1 ? "Rule" : "Rules"} found · writing soon`;
  return (
    <div aria-busy>
      <div className="mt-4 flex items-center gap-3.5">
        <EmptySeal />
        <div className="font-sc text-[17px] tracking-wide text-page-muted">The ruling will be sealed here</div>
      </div>
      <Divider />
      <div className="flex items-center justify-between gap-3 font-sans text-[13px] text-page-muted">
        <span>
          {seconds} s · <span role="status">{stage}</span>
        </span>
        <StopButton onClick={stop} />
      </div>
      <div className="mt-1 h-[3px] w-full overflow-hidden rounded-full bg-page-muted/20" aria-hidden>
        <div className="h-full bg-blood transition-[width] duration-1000 ease-linear" style={{ width: `${Math.min((seconds / USUAL_SECONDS) * 100, 95)}%` }} />
      </div>
      <Words partial={partial} found={found} href={href} writing />
      {found.length ? (
        <RuleCards rules={found} href={href} title="Rules found · read ahead while it writes" />
      ) : (
        <div className="mt-4 space-y-2" aria-hidden>
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-sm bg-page-muted/15" />
          ))}
        </div>
      )}
    </div>
  );
}

function Words({ partial, found, href, writing }: { partial: Unfinished | null; found: FoundRule[]; href: CiteHref; writing?: boolean }) {
  if (!partial) return null;
  return (
    <div className="mt-3">
      {partial.quote && <Quote quote={partial.quote} found={found} href={href} />}
      {partial.text && <p className={`break-words font-serif text-[18px] leading-relaxed ${writing ? "after:ml-0.5 after:animate-pulse after:content-['▍']" : "opacity-60"}`}>{partial.text}</p>}
    </div>
  );
}

/** A headline where no answer is: what happened, in the words for it. */
function Trouble({ title, note }: { title: string; note?: string }) {
  return (
    <div className="mt-4 flex items-center gap-3.5" role="status">
      <BrokenSeal ch="!" />
      <div>
        <div className="font-sc text-[28px] font-extrabold leading-[0.95] text-page-muted">{title}</div>
        {note && <div className="mt-1 font-serif text-[16px] italic leading-snug text-page-muted">{note}</div>}
      </div>
    </div>
  );
}

function AskAgain({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="mt-3 h-11 rounded-full bg-blood px-5 font-sc text-[16px] font-bold text-on-seal">
      Ask again
    </button>
  );
}

/** Over an answer that isn't to be trusted as it stands. */
function Doubts({ question, again }: { question: Question; again: () => void }) {
  return (
    <>
      {question.flagged && (
        <div role="status" className="mt-3 flex items-start gap-2 rounded-sm bg-seal px-3 py-2 font-sans text-[14px] font-bold leading-snug text-on-seal">
          <Flag size={15} fill="currentColor" aria-hidden className="mt-0.5 shrink-0" /> Flagged by {question.flagged.by} · it may be wrong
        </div>
      )}
      {question.outdated && (
        <div role="status" className="mt-3 rounded-sm border-2 border-blood/60 px-3 py-2">
          <div className="flex items-center gap-1.5 font-sc text-[16px] font-bold text-[#8f241c]">
            <Clock size={16} aria-hidden /> May be out of date
          </div>
          <p className="font-serif text-[16px] leading-snug">A Rule it cites has changed or been removed since.</p>
          <AskAgain onClick={again} />
        </div>
      )}
    </>
  );
}

/** Any Member says an answer is wrong, or takes that back. */
function FlagButton({ question }: { question: Question }) {
  const [problem, setProblem] = useState(false);
  const on = !!question.flagged;
  async function flag() {
    const status = await call("POST", "/api/questions/flag", { questionId: question.id, flagged: !on }).then(
      (said) => said.status,
      () => undefined,
    );
    // The page hears what it now is.
    setProblem(status !== 200 && status !== 401);
  }
  return (
    <div className="mt-2 flex flex-wrap items-center justify-end gap-x-3 font-sans text-[13px] text-page-muted">
      {problem && (
        <span role="alert" className="text-[#8f241c]">
          The laptop didn&apos;t take that. Try again.
        </span>
      )}
      <button type="button" aria-pressed={on} onClick={() => void flag()} className="flex min-h-11 items-center gap-1.5 px-1 aria-pressed:font-bold aria-pressed:text-[#8f241c]">
        <Flag size={14} fill={on ? "currentColor" : "none"} aria-hidden /> {on ? "Flagged as wrong" : "Flag as wrong"}
      </button>
    </div>
  );
}

/** The line under a headline, where it has something to say. */
const note = (answer: Answer, by: string) =>
  answer.kind === "not-covered"
    ? answer.coverage === "part"
      ? "Only part of it is covered"
      : answer.suggestion
        ? "A suggestion follows"
        : "The table decides"
    : answer.kind === "ask-back"
      ? `Answer ${by} and the ruling follows`
      : null;

function Answered({ question, answer, href, again }: { question: Question; answer: Answer; href: CiteHref; again: () => void }) {
  const ruled = answer.kind === "verdict";
  const caption = answer.kind === "caption";
  const cited = answer.cites.flatMap((id) => question.found.filter((rule) => rule.id === id));
  // What was drawn, where the Member asked for more than the answer thought of.
  const shown = question.sketch?.drawing?.kind ?? answer.sketch.kind;
  const under = caption ? SHOWN[shown].name : note(answer, question.by.name);
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
      <div className="mt-4 flex items-center gap-3.5">
        <motion.div initial={{ scale: 1.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18 }}>
          <KindSeal kind={answer.kind} shown={shown} />
        </motion.div>
        <div className="min-w-0">
          <h3 className={`break-words font-sc leading-[0.95] ${caption ? "text-[25px] font-bold" : "text-[30px] font-extrabold"} ${ruled ? "text-[#8f241c]" : answer.kind === "ask-back" ? "text-[#8a5d0f]" : caption ? "text-page-ink" : "text-page-muted"}`}>
            {headline(answer)}
            {ruled && !/[.!?]$/.test(answer.verdict) ? "." : ""}
          </h3>
          {under && (
            <div className="mt-1 font-serif text-[16px] italic text-page-muted">
              {caption && <span className="mr-1.5 rounded-sm border border-page-muted/50 px-1.5 py-px font-sans text-[11px] font-semibold not-italic uppercase tracking-wider">No ruling</span>}
              {under}
            </div>
          )}
        </div>
      </div>
      <Doubts question={question} again={again} />
      <Divider />
      {answer.quote && <Quote quote={answer.quote} found={question.found} href={href} />}
      {/* With no ruling the picture is what was asked for, so it comes first. */}
      {caption && question.sketch && <SketchBlock sketch={question.sketch} />}
      <p className="whitespace-pre-line break-words font-serif text-[18px] leading-relaxed">{answer.text}</p>
      {answer.coverage === "gap" && answer.kind === "not-covered" && <p className="mt-2 font-serif text-[17px] italic leading-snug">Agree on a ruling as a table before it comes up.</p>}
      <Forms answer={answer} found={question.found} mark={mark} />
      {!caption && question.sketch && <SketchBlock sketch={question.sketch} />}
      {answer.suggestion && (
        <div className="mt-3 rounded-sm border border-dashed border-page-muted/70 px-3.5 py-3" style={{ background: "color-mix(in srgb, var(--page) 80%, #8a7a60)" }}>
          <div className="flex items-center gap-1.5 font-sc text-[14px] font-bold tracking-wider text-page-muted">
            <Feather size={14} aria-hidden /> Not from the Rulebook
          </div>
          <p className="mt-1 break-words font-serif text-[17px] leading-snug">{answer.suggestion}</p>
        </div>
      )}
      {cited.length > 0 && <RuleCards rules={cited} href={href} title={answer.kind === "not-covered" && answer.coverage !== "part" ? "Closest in the Rulebook" : "Cited"} />}
      <FlagButton question={question} />
    </motion.div>
  );
}

type ExchangeProps = {
  question: Question;
  /** The Question whose answer this one follows up on. */
  follows?: Question;
  href: CiteHref;
  again: () => void;
  /** Ends the answer being written. */
  stop: () => void;
  /** Takes the Question back from the line; only for the Member who asked. */
  cancel: (() => void) | null;
};

export function Exchange({ question, follows, href, again, stop, cancel }: ExchangeProps) {
  const { by, state, answer } = question;
  return (
    <article id={`q-${question.id}`} aria-label={`${by.name}'s Question`} className="scroll-mt-4">
      <div className="flex items-center gap-2">
        <Avatar {...by} size={22} />
        <span className="font-sc text-[14px] tracking-wider text-page-muted">
          {by.name} asks · {clockTime(question.askedAt)}
        </span>
      </div>
      {follows && <FollowsLine of={follows} />}
      <p className="mt-1.5 break-words font-serif text-[21px] italic leading-snug">&ldquo;{question.text}&rdquo;</p>

      {state === "queued" ? (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-sm border border-dashed border-page-muted/50 pl-3">
          <p role="status" className="py-3 font-sans text-[12px] font-bold uppercase tracking-wider text-page-muted">
            Queued · {question.ahead?.count === 1 && question.ahead.by ? `asks after ${question.ahead.by}'s answer` : `${question.ahead?.count ?? 0} ahead`}
          </p>
          {cancel && (
            <button type="button" onClick={cancel} className="min-h-11 px-3 font-sans text-[14px] font-bold text-blood">
              Cancel
            </button>
          )}
        </div>
      ) : state === "waking" ? (
        <Waking question={question} href={href} stop={stop} />
      ) : state === "searching" || state === "writing" ? (
        <Waiting question={question} href={href} stop={stop} />
      ) : answer ? (
        <Answered question={question} answer={answer} href={href} again={again} />
      ) : (
        <>
          <Trouble title={state === "stopped" ? "The answer stopped" : "No answer came"} note={state === "failed" ? "The model on the laptop didn't reply." : undefined} />
          <Divider />
          {state === "stopped" ? <Words partial={question.partial} found={question.found} href={href} /> : <p className="font-serif text-[18px] leading-snug">Your Question is kept. Ask it again, or read the Rules it found.</p>}
          <AskAgain onClick={again} />
          {question.found.length > 0 && <RuleCards rules={question.found} href={href} title="Rules found for it" />}
          {state === "failed" && <p className="mt-4 font-sans text-[14px] leading-snug text-page-muted">Still nothing the second time? Tell the Host: the model may need starting again on the laptop.</p>}
        </>
      )}
    </article>
  );
}
