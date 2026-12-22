"use client";
// Where a Question is typed. What is typed is kept while the Chat is closed or the sign-in renewed.
import { useState } from "react";
import { ArrowUpRight, Feather, Send } from "lucide-react";
import { QUESTION_MAX } from "@/shared/chats";
import type { Game } from "@/shared/library";
import { CANT_REACH } from "../api";
import { useLaptop } from "../live";
import { AskedPanel, useAsked } from "./asked-before";
import { setDraft, useDraft } from "./open";

type Props = {
  gameId: number;
  placeholder: string;
  /** Sends it; gives what went wrong, if anything did. `own`: it follows nothing. */
  send: (text: string, own?: boolean) => Promise<number | undefined>;
  /** What the Question follows up on, above the field. */
  chip?: React.ReactNode;
  /** The Game this Chat is about, and the other Game a typed Question names, if one. */
  gameName: string;
  other?: (text: string) => Game | undefined;
  /** Asks it in the other Game's Chat; gives what went wrong, if anything did. */
  askThere?: (game: Game, text: string) => Promise<number | undefined>;
  /** What is typed would follow this answer, and be asked with these Expansions; left out, those on the table. */
  follows?: number;
  expansions?: number[];
};

/** What went wrong, in words. A sign-in that ended is asked for over the screen instead. */
const trouble = (status: number | undefined) => (status === undefined ? CANT_REACH : status === 409 ? "There's no Rulebook to read for what's in play yet." : "The laptop didn't take that. Try again.");

export function Composer({ gameId, placeholder, send, chip, gameName, other, askThere, follows, expansions }: Props) {
  const { lost } = useLaptop();
  const text = useDraft(gameId);
  const [problem, setProblem] = useState("");
  const [sending, setSending] = useState(false);

  const type = (next: string) => {
    setDraft(gameId, next);
    setProblem("");
  };

  /** Another Game is named: the Member says where to ask before anything is sent. */
  const elsewhere = other?.(text);

  const asked = useAsked({ gameId, text, follows, expansions });

  /** A Question typed over again is not following up on the answer it got. */
  const own = !!asked[0]?.same && !asked[0].followed;

  async function go(sendIt: () => Promise<number | undefined>) {
    setSending(true);
    const status = await sendIt();
    setSending(false);
    if (status === 201) return type("");
    // The Question stays.
    if (status !== 401) setProblem(trouble(status));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!text.trim() || sending || lost || elsewhere) return;
    await go(() => send(text.trim(), own));
  }

  return (
    <form onSubmit={submit}>
      {!elsewhere && <AskedPanel gameId={gameId} asked={asked} busy={sending || lost} ask={() => void go(() => send(text.trim(), own))} />}
      {/* A Question typed over again follows nothing, so nothing says it does. */}
      {!own && chip}
      {elsewhere && (
        <div role="group" aria-label="This names another Game" className="mb-2 rounded-md border border-line bg-bg-2 p-3 shadow-[0_-10px_30px_rgba(0,0,0,.35)]">
          <div className="font-sc text-[13px] tracking-[.14em] text-gold">This names another Game</div>
          <p className="mt-1 font-serif text-[17px] leading-snug">
            {gameName}&apos;s Rulebooks can&apos;t answer for <b>{elsewhere.name}</b>. Ask in a {elsewhere.name} Chat instead?
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" disabled={sending || lost} onClick={() => void go(() => askThere!(elsewhere, text.trim()))} className="flex min-h-11 items-center justify-center gap-1.5 rounded-md bg-gold px-2 font-sc text-[15px] font-bold tracking-wide text-gold-ink disabled:opacity-50">
              Ask in {elsewhere.name} <ArrowUpRight size={16} aria-hidden />
            </button>
            <button type="button" disabled={sending || lost} onClick={() => void go(() => send(text.trim()))} className="min-h-11 rounded-md border border-line px-2 font-sc text-[15px] tracking-wide disabled:opacity-50">
              Ask here anyway
            </button>
          </div>
        </div>
      )}
      <div role="alert" className="px-4 font-sans text-[14px] text-blood not-empty:pb-1.5">
        {problem}
      </div>
      <div className="flex min-h-14 items-center gap-2 rounded-[28px] border border-gold/60 bg-bg-2 py-1.5 pr-1.5 pl-5 shadow-[0_0_0_4px_var(--glow)] focus-within:border-gold">
        <Feather size={18} aria-hidden className="shrink-0 text-gold" />
        <textarea
          data-question
          aria-label="Ask a Question"
          rows={1}
          maxLength={QUESTION_MAX}
          value={text}
          onChange={(event) => type(event.target.value.replace(/\n/g, " "))}
          onKeyDown={(event) => event.key === "Enter" && !event.nativeEvent.isComposing && void submit(event)}
          enterKeyHint="send"
          placeholder={lost ? "Asking waits for the laptop" : placeholder}
          className="max-h-32 min-w-0 flex-1 resize-none bg-transparent font-serif text-[17px] italic leading-snug outline-none [field-sizing:content] placeholder:text-muted"
        />
        <button type="submit" aria-label="Ask" aria-disabled={lost || sending || undefined} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gold text-gold-ink aria-disabled:opacity-50">
          <Send size={18} aria-hidden />
        </button>
      </div>
    </form>
  );
}
