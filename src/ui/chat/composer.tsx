"use client";
// Where a Question is typed. What is typed is kept while the Chat is closed or the sign-in renewed.
import { useState } from "react";
import { Feather, Send } from "lucide-react";
import { QUESTION_MAX } from "@/shared/chats";
import { CANT_REACH } from "../api";
import { useLaptop } from "../live";
import { setDraft, useDraft } from "./open";

type Props = {
  gameId: number;
  placeholder: string;
  /** Sends it; gives what went wrong, if anything did. */
  send: (text: string) => Promise<number | undefined>;
};

export function Composer({ gameId, placeholder, send }: Props) {
  const { lost } = useLaptop();
  const text = useDraft(gameId);
  const [problem, setProblem] = useState("");
  const [sending, setSending] = useState(false);

  const type = (next: string) => {
    setDraft(gameId, next);
    setProblem("");
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!text.trim() || sending || lost) return;
    setSending(true);
    const status = await send(text.trim());
    setSending(false);
    if (status === 201) return type("");
    // A sign-in that ended is asked for over the screen; the Question stays.
    if (status !== 401) setProblem(status === undefined ? CANT_REACH : "The laptop didn't take that. Try again.");
  }

  return (
    <form onSubmit={submit}>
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
