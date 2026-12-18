"use client";
// Ask on a Game's page: the way into tonight's Chat, the Chats before, or something to start with.
import { Feather, Plus } from "lucide-react";
import type { ChatSummary } from "@/shared/chats";
import type { Game } from "@/shared/library";
import { useLive } from "../live";
import { BlankPage } from "../plates";
import { clockTime } from "../time";
import { chatName } from "./chat-view";
import { Marks } from "./marks";
import { MiniSeal } from "./seals";
import { ask, openChat } from "./open";
import { Starters } from "./starters";

export function AskSection({ game }: { game: Game }) {
  const chats = useLive<ChatSummary[]>(`chats:${game.id}`);

  async function start(text: string) {
    const said = await ask({ gameId: game.id, text });
    if (said?.status === 201) openChat(game.id, said.chatId!);
    // Kept in the field, where asking it says what is wrong.
    else openChat(game.id, "tonight", text);
  }

  return (
    <div className="mx-auto max-w-xl">
      <button type="button" onClick={() => openChat(game.id)} className="flex h-14 w-full items-center gap-2 rounded-full border border-gold/60 bg-bg-2 px-5 font-serif text-[17px] italic text-muted">
        <Feather size={18} aria-hidden className="shrink-0 text-gold" />
        <span className="truncate">Ask about {game.name}…</span>
      </button>
      {chats?.length === 0 && (
        <>
          <div className="mt-4 flex items-center gap-3">
            <div className="shrink-0">
              <BlankPage size={62} />
            </div>
            <p className="font-serif text-[18px] leading-snug text-muted">Nobody has asked about it yet. Try one of these, or use your own words.</p>
          </div>
          <Starters onPick={start} tone="screen" />
        </>
      )}
      {!!chats?.length && (
        <div className="mt-4 flex items-center justify-between">
          <h3 className="font-sc text-[14px] tracking-[.16em] text-gold">Chats</h3>
          <button type="button" onClick={() => openChat(game.id, "new")} aria-label="New Chat" className="grid h-11 w-11 place-items-center rounded-full border border-gold/60 text-gold">
            <Plus size={20} aria-hidden />
          </button>
        </div>
      )}
      {!!chats?.length && (
        <ul aria-label="Chats" className="divide-y divide-line border-y border-line">
          {chats.map((chat) => (
            <li key={chat.id}>
              <button type="button" onClick={() => openChat(game.id, chat.id)} className="block min-h-16 w-full py-2.5 text-left">
                <span className="flex items-center justify-between gap-3">
                  <MiniSeal kind={chat.last.kind} shown={chat.last.sketch} />
                  <span className="min-w-0 flex-1 truncate font-sc text-[16px] font-bold text-gold">{chat.last.headline || chatName(chat.tonight, chat.lastAt)}</span>
                  <Marks flagged={chat.last.flagged} outdated={chat.last.outdated} />
                  <span className="shrink-0 font-sans text-[12px] text-muted">
                    {chat.last.by} · {chat.tonight ? clockTime(chat.lastAt) : new Date(chat.lastAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                  </span>
                </span>
                <span className="block truncate font-serif text-[17px] italic">{chat.last.text}</span>
                <span className="block font-sans text-[13px] text-muted">
                  {chatName(chat.tonight, chat.lastAt)} · {chat.questions} {chat.questions === 1 ? "Question" : "Questions"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
