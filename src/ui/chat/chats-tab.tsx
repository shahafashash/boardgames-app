"use client";
// The Chats tab: every Chat of every Game, tonight's first, to read or carry on.
import Link from "next/link";
import { useState } from "react";
import { Library, Search } from "lucide-react";
import type { ChatSummary } from "@/shared/chats";
import { bigButton, Empty, PageTitle } from "../kit";
import { Crest } from "../library/crest";
import { useGames } from "../library/games";
import { useLive } from "../live";
import { BlankPage } from "../plates";
import { useNowPlaying } from "../table/now-playing";
import { clockTime } from "../time";
import { Marks } from "./marks";
import { openChat } from "./open";

const DAY = 86_400_000;

/** Where a Chat sits in the list: tonight, within the last week, or before. */
export const groupOf = (chat: Pick<ChatSummary, "tonight" | "lastAt">, now: number) => (chat.tonight ? "Tonight" : now - Date.parse(chat.lastAt) <= 7 * DAY ? "Last week" : "Earlier");
const GROUPS = ["Tonight", "Last week", "Earlier"] as const;

const when = (chat: ChatSummary, group: string) =>
  group === "Tonight" ? clockTime(chat.lastAt) : group === "Last week" ? new Date(chat.lastAt).toLocaleDateString("en-GB", { weekday: "short" }) : new Date(chat.lastAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** Whether a Chat says what is searched for, in a Question, a headline or the Game's name. */
export const mentions = (chat: ChatSummary, game: string, search: string) => {
  const wanted = search.trim().toLowerCase();
  return !wanted || [game, ...chat.about].some((text) => text.toLowerCase().includes(wanted));
};

function Tag({ chat }: { chat: ChatSummary }) {
  const { kind, headline } = chat.last;
  if (!kind) return <span className="rounded-sm border border-dashed border-line px-2 py-0.5 font-sc text-[13px] tracking-wide text-muted">Waiting for an answer</span>;
  return kind === "verdict" ? (
    <span className="rounded-sm bg-seal px-2 py-0.5 font-sc text-[13px] font-bold tracking-wide text-on-seal">{headline}</span>
  ) : (
    <span className="rounded-sm border border-line px-2 py-0.5 font-sc text-[13px] tracking-wide text-muted">{headline}</span>
  );
}

export function ChatsTab() {
  const chats = useLive<ChatSummary[]>("all-chats");
  const { games } = useGames();
  const table = useNowPlaying();
  const [search, setSearch] = useState("");
  const [only, setOnly] = useState<number>();
  const [now] = useState(() => Date.now());
  if (!chats) return <PageTitle>Chats</PageTitle>;
  if (!chats.length)
    return (
      <>
        <PageTitle>Chats</PageTitle>
        <Empty
          plate={<BlankPage />}
          title="No Chats yet"
          action={
            <Link href="/library" className={bigButton}>
              <Library size={19} aria-hidden /> Choose a Game to ask about
            </Link>
          }
        >
          Ask about a rule and the answer is kept here, for everyone to read or pick up again next week.
        </Empty>
      </>
    );

  const all = Array.isArray(games) ? games : [];
  const game = (id: number) => all.find((one) => one.id === id) ?? { id, name: "" };
  const withChats = [...new Set(chats.map((chat) => chat.gameId))].map(game);
  const shown = chats.filter((chat) => (only === undefined || chat.gameId === only) && mentions(chat, game(chat.gameId).name, search));

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle>Chats</PageTitle>
      <label className="flex h-12 items-center gap-2.5 rounded-md border border-line bg-bg-2 px-3.5 lg:mt-5">
        <Search size={18} className="text-muted" aria-hidden />
        <input
          type="search"
          aria-label="Search every Chat"
          placeholder="Search every Chat"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="min-w-0 flex-1 bg-transparent font-serif text-[18px] outline-none placeholder:text-muted"
        />
      </label>
      <div role="group" aria-label="Show Chats for" className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0">
        {[{ id: undefined, name: "Every Game" }, ...withChats].map(({ id, name }) => (
          <button
            key={id ?? "all"}
            type="button"
            aria-pressed={only === id}
            onClick={() => setOnly(id)}
            className="flex h-11 shrink-0 items-center rounded-full border border-line px-4 font-sc text-[15px] tracking-wide aria-pressed:border-gold aria-pressed:bg-gold aria-pressed:text-gold-ink"
          >
            {name}
          </button>
        ))}
      </div>
      {shown.length === 0 && <p role="status" className="mt-6 font-serif text-[18px] italic text-muted">No Chat says that.</p>}
      <div className="mt-2 space-y-6">
        {GROUPS.map((group) => {
          const rows = shown.filter((chat) => groupOf(chat, now) === group);
          if (!rows.length) return null;
          return (
            <section key={group} aria-label={group}>
              <h2 className="sticky top-[calc(env(safe-area-inset-top)+56px)] z-10 bg-bg/90 py-2 font-sc text-[14px] tracking-[.16em] text-gold backdrop-blur lg:top-0">{group}</h2>
              <ul className="divide-y divide-line border-y border-line">
                {rows.map((chat) => {
                  const of = game(chat.gameId);
                  return (
                    <li key={chat.id}>
                      <button type="button" onClick={() => openChat(chat.gameId, chat.id)} className="flex min-h-16 w-full gap-3 py-3.5 text-left hover:bg-bg-2">
                        <Crest game={of} size={32} />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <Tag chat={chat} />
                            <Marks flagged={chat.last.flagged} outdated={chat.last.outdated} />
                            <span className="font-sans text-[13px] text-muted">{of.name}</span>
                          </span>
                          <span className="mt-1 block font-serif text-[17px] leading-snug">{chat.last.text}</span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-2 font-sans text-[13px] text-muted">
                            {table?.game.id === chat.gameId && group === "Tonight" && (
                              <span className="inline-flex items-center gap-1 text-gold">
                                <span className="h-2 w-2 rounded-full bg-gold" aria-hidden />
                                Open on the table
                              </span>
                            )}
                            <span>
                              {chat.last.by} · {when(chat, group)}
                              {chat.questions > 1 ? ` · ${chat.questions} Questions` : ""}
                            </span>
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      <p className="mt-6 font-serif text-[15px] italic text-muted">Every Chat is shared with the whole group. Open one to read it or ask a follow-up.</p>
    </div>
  );
}
