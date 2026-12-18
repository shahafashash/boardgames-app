"use client";
// Earlier answers to what is being typed: offered with who asked and when, opened or passed by, and
// never given unasked.
import { useEffect, useState } from "react";
import { ASKED_FROM, type AskedBefore } from "@/shared/chats";
import { call } from "../api";
import { clockTime } from "../time";
import { openChat, setDraft, showAnswer } from "./open";
import { MiniSeal } from "./seals";

/** How long typing rests before the laptop is asked. */
const REST_MS = 400;

type Typed = { gameId: number; text: string; follows?: number; expansions?: number[] };

export function useAsked({ gameId, text, follows, expansions }: Typed): AskedBefore[] {
  const [found, setFound] = useState<{ gameId: number; asked: AskedBefore[] }>();
  const words = text.trim();
  const long = words.length >= ASKED_FROM;
  const query = new URLSearchParams({
    game: String(gameId),
    q: words,
    ...(follows === undefined ? {} : { follows: String(follows) }),
    ...(expansions === undefined ? {} : { expansions: expansions.join() }),
  }).toString();

  useEffect(() => {
    if (!long) return setFound(undefined);
    let stale = false;
    const rested = setTimeout(() => {
      call<{ asked: AskedBefore[] }>("GET", `/api/questions/asked-before?${query}`).then(
        ({ status, body }) => !stale && status === 200 && setFound({ gameId, asked: body.asked }),
        // The laptop being out of reach is said elsewhere.
        () => {},
      );
    }, REST_MS);
    return () => {
      stale = true;
      clearTimeout(rested);
    };
  }, [gameId, long, query]);

  return long && found?.gameId === gameId ? found.asked : [];
}

/** "21:04" for tonight's, the date for an older one. */
export function askedWhen(at: string, now = Date.now()) {
  // A Game Night ends at six in the morning.
  const night = (time: number) => new Date(time - 6 * 3_600_000).toDateString();
  return night(Date.parse(at)) === night(now) ? clockTime(at) : new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** Goes to the earlier answer, in its Chat. What was typed has its answer, so the field is cleared. */
export function openAnswer(gameId: number, one: AskedBefore) {
  setDraft(gameId, "");
  showAnswer(one.questionId);
  openChat(gameId, one.chatId);
}

const gist = (one: AskedBefore) => (
  <>
    {one.text}
    {one.cite && <b className="ml-1.5 font-sc text-[#8f241c]">{one.cite.number ? `§ ${one.cite.number}` : `p. ${one.cite.page}`}</b>}
  </>
);

/** Over the field a Question is typed in: the closest earlier answer, and any others under it. */
export function AskedPanel({ gameId, asked, ask, busy }: { gameId: number; asked: AskedBefore[]; ask: () => void; busy: boolean }) {
  const [best, ...rest] = asked;
  if (!best) return null;
  return (
    <div role="group" aria-label="Asked before" className="mb-2 max-h-[45dvh] overflow-y-auto rounded-md border border-line bg-bg-2 p-3 shadow-[0_-10px_30px_rgba(0,0,0,.35)]">
      <div className="font-sc text-[13px] tracking-[.14em] text-gold">{best.same ? "Asked before · same Question" : "Asked before"}</div>
      <div className="grain mt-2 rounded-sm bg-page p-3 text-page-ink">
        <div className="flex items-center gap-2.5">
          <MiniSeal kind={best.kind} shown={best.sketch} />
          <span className="min-w-0 flex-1 break-words font-sc text-[20px] font-extrabold leading-tight text-[#8f241c]">{best.headline}</span>
          <span className="shrink-0 font-sans text-[12px] text-page-muted">
            {best.by} · {askedWhen(best.askedAt)}
          </span>
        </div>
        <p className="mt-1 break-words font-serif text-[16px] italic leading-snug">&ldquo;{best.question}&rdquo;</p>
        <p className="mt-1 line-clamp-3 break-words font-serif text-[16px] leading-snug">{gist(best)}</p>
        <div className="mt-1 font-sans text-[12px] text-page-muted">Same Game, same Expansions in play</div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => openAnswer(gameId, best)} className="min-h-11 rounded-md bg-gold px-2 font-sc text-[15px] font-bold tracking-wide text-gold-ink">
          Open that answer
        </button>
        <button type="button" disabled={busy} onClick={ask} className="min-h-11 rounded-md border border-line px-2 font-sc text-[15px] tracking-wide disabled:opacity-50">
          Ask anyway · ~30 s
        </button>
      </div>
      {rest.length > 0 && <AskedRows gameId={gameId} asked={rest} />}
    </div>
  );
}

/** Earlier answers as lines, each opened by a tap. */
export function AskedRows({ gameId, asked }: { gameId: number; asked: AskedBefore[] }) {
  return (
    <ul className="mt-2 divide-y divide-line border-y border-line">
      {asked.map((one) => (
        <li key={one.questionId}>
          <button type="button" onClick={() => openAnswer(gameId, one)} className="block min-h-14 w-full py-2.5 text-left">
            <span className={`rounded-sm px-2 py-0.5 font-sc text-[13px] font-bold ${one.kind === "verdict" ? "bg-seal text-on-seal" : "border border-line text-muted"}`}>{one.headline}</span>
            <span className="ml-2 font-sans text-[13px] text-muted">
              {one.by} · {askedWhen(one.askedAt)}
            </span>
            <span className="mt-1 block break-words font-serif text-[17px] leading-snug">{one.question}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
