"use client";
// A Chat: its Questions and answers on one page of parchment, and the field to ask the next. A phone
// shows it over the screen (chat-sheet.tsx), a laptop in the dock.
import { useEffect, useRef, useState } from "react";
import { Feather } from "lucide-react";
import type { Chat, ChatSummary, FoundRule, Question } from "@/shared/chats";
import type { Game } from "@/shared/library";
import { Crest } from "../library/crest";
import { shortName } from "../library/expansion-text";
import { useLive } from "../live";
import { useNowPlaying } from "../table/now-playing";
import { useSignIn } from "../signed-in";
import { Composer } from "./composer";
import { Exchange } from "./exchange";
import { ask, places, stopQuestion, takeBack, useWide, type ChatRef } from "./open";
import { Starters } from "./starters";

type Props = {
  game: Game;
  chat: ChatRef;
  /** A new Chat has its first Question, so it has an id. */
  started: (chatId: number) => void;
  /** The buttons at the two ends of the header. */
  before?: React.ReactNode;
  after?: React.ReactNode;
  header?: React.HTMLAttributes<HTMLElement>;
  /** Under a header that names the Game already. */
  crestless?: boolean;
};

/** "Tonight's Chat", or the day it was on. */
export const chatName = (tonight: boolean, at: string) => (tonight ? "Tonight's Chat" : `${new Date(at).toLocaleDateString("en-GB", { weekday: "long" })}'s Chat`);

export function ChatView({ game, chat, ...rest }: Props) {
  const chats = useLive<ChatSummary[]>(`chats:${game.id}`);
  const id = chat === "tonight" ? chats?.find((one) => one.tonight)?.id : chat === "new" ? undefined : chat;
  if (chat === "tonight" && !chats) return null;
  return <Page key={`${game.id}/${id ?? "new"}`} game={game} id={id} {...rest} />;
}

/** The one Chat shown: `id` is undefined while it has no Question. */
function Page({ game, id, started, before, after, header, crestless }: Omit<Props, "chat"> & { id: number | undefined }) {
  const chat = useLive<Chat | null>(`chat:${id ?? 0}`);
  const table = useNowPlaying();
  const { me } = useSignIn();
  const wide = useWide();
  const [picked, setPicked] = useState<number[]>();
  const inPlay = picked ?? (table?.game.id === game.id ? table.inPlay : []);
  const questions = chat?.questions ?? [];
  const last = questions.at(-1);
  const scroller = useRef<HTMLDivElement>(null);
  const count = useRef<number>(undefined);

  // Where it was left, or at the latest Question; a new one is brought to the top.
  useEffect(() => {
    const at = scroller.current;
    if (!at || !questions.length || count.current === questions.length) return;
    const first = count.current === undefined;
    count.current = questions.length;
    const left = id === undefined ? undefined : places.get(id);
    if (first && left !== undefined) return void (at.scrollTop = left);
    const latest = at.querySelector<HTMLElement>("article:last-of-type");
    if (latest) at.scrollTo({ top: latest.offsetTop - 12, behavior: first ? "instant" : "smooth" });
  }, [questions.length, id]);

  async function send(text: string) {
    const said = await ask({ gameId: game.id, text, chatId: id, expansions: id === undefined ? inPlay : undefined });
    if (said?.status === 201 && id === undefined) started(said.chatId!);
    return said?.status;
  }

  /** A cited Rule, with the way back. On a laptop the Chat stays in the dock beside it. */
  const href = (question: Question) => (rule: FoundRule) =>
    `/library/${game.id}/rules/${rule.id}?in=${id}&cited=${question.id}${wide ? `&of=${game.id}&chat=${id}` : ""}`;

  /** Someone's answer is being written: a Question typed now waits its turn. */
  const busy = questions.some((question) => ["searching", "waking", "writing"].includes(question.state) || question.ahead);
  const played = game.expansions.filter((one) => (last ? last.expansions.some((e) => e.id === one.id) : inPlay.includes(one.id))).map((one) => shortName(one.name, game.name));
  const title = chat ? chatName(chat.tonight, chat.startedAt) : "A new Chat";
  const sub = [game.name, played.length ? `${played.join(" · ")} in play` : null, questions.length ? `${questions.length} ${questions.length === 1 ? "Question" : "Questions"}` : null].filter(Boolean).join(" · ");

  return (
    <section aria-label={title} className="@container flex min-h-0 flex-1 flex-col">
      <header {...header} className={`flex items-center gap-2 border-b border-line px-3 pb-2 ${header?.className ?? ""}`}>
        {before}
        {!crestless && <Crest game={game} size={30} />}
        <div className="min-w-0 flex-1 pl-1">
          <h2 className="truncate font-sc text-[18px] font-bold leading-tight tracking-wide">{title}</h2>
          <p className="truncate font-sans text-[13px] text-muted">{sub}</p>
        </div>
        {after}
      </header>
      <div ref={scroller} onScroll={(event) => id !== undefined && places.set(id, event.currentTarget.scrollTop)} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-4 pb-4">
        {id !== undefined && chat === null ? (
          <p role="alert" className="py-8 text-center font-serif text-[18px]">
            This Chat isn&apos;t there any more.
          </p>
        ) : id !== undefined && !chat ? null : (
          <div className="grain mx-auto max-w-[720px] rounded-sm bg-page px-4 pt-5 pb-6 text-page-ink shadow-[0_18px_50px_rgba(0,0,0,.35)] @lg:px-7">
            {questions.length === 0 ? (
              <Fresh game={game} inPlay={inPlay} pick={setPicked} send={send} />
            ) : (
              <div className="space-y-9">
                {questions.map((question) => (
                  <Exchange
                    key={question.id}
                    question={question}
                    href={href(question)}
                    again={() => void send(question.text)}
                    stop={() => void stopQuestion(question.id)}
                    cancel={question.by.id === me.member.id ? () => void takeBack(question.id) : null}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="px-3 pt-1 pb-[calc(env(safe-area-inset-bottom)+10px)]">
        <div className="mx-auto max-w-[720px]">
          <Composer gameId={game.id} placeholder={busy ? "Ask now · it queues" : `Ask about ${game.name}…`} send={send} />
        </div>
      </div>
    </section>
  );
}

function Fresh({ game, inPlay, pick, send }: { game: Game; inPlay: number[]; pick: (ids: number[]) => void; send: (text: string) => void }) {
  return (
    <>
      <div className="flex items-center gap-2 font-sc text-[26px] font-bold leading-none text-[#8f241c]">
        <Feather size={20} aria-hidden /> A fresh page
      </div>
      <p className="mt-2 font-serif text-[17px] italic text-page-muted">Everyone at the table sees this Chat. Ask in your own words; answers cite the Rulebook.</p>
      {game.expansions.length > 0 && (
        <>
          <div className="mt-4 font-sc text-[13px] tracking-[.14em] text-page-muted">Expansions in play</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {game.expansions.map(({ id, name }) => {
              const on = inPlay.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => pick(on ? inPlay.filter((one) => one !== id) : [...inPlay, id])}
                  className="min-h-11 rounded-full border border-page-muted/50 px-4 font-sans text-[15px] aria-pressed:border-blood aria-pressed:bg-blood aria-pressed:text-on-seal"
                >
                  {on ? "✓ " : ""}
                  {shortName(name, game.name)}
                </button>
              );
            })}
          </div>
        </>
      )}
      <Starters onPick={send} tone="page" />
    </>
  );
}
