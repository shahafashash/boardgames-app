"use client";
// On the table, on a laptop: docked on the right, or collapsed to a slim bar.
import { useState } from "react";
import Link from "next/link";
import { Feather, MoreHorizontal, PanelRightClose, PanelRightOpen, ScrollText, X } from "lucide-react";
import type { NowPlaying } from "@/shared/now-playing";
import { ChatView } from "../chat/chat-view";
import { closeChat, openChat, useOpenChat } from "../chat/open";
import { Crest } from "../library/crest";
import { useGames } from "../library/games";
import { useLaptop } from "../live";
import { clockTime } from "../time";
import { inPlayText } from "./now-playing";
import { ChangeExpansions } from "./table-sheets";

/** Remembered on this device. */
const KEY = "dock-collapsed";
const iconButton = "grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:text-gold";

export function Dock({ table, fresh }: { table: NowPlaying | null; fresh: boolean }) {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(KEY) === "1");
  const [changing, setChanging] = useState(false);
  const { lost } = useLaptop();
  const open = useOpenChat();
  const { games } = useGames();
  const collapse = (now: boolean) => {
    setCollapsed(now);
    localStorage.setItem(KEY, now ? "1" : "0");
  };
  // A Chat that is opened shows, however the panel was left.
  const [shown, setShown] = useState<string>();
  const asking = open && `${open.gameId}/${open.chat}`;
  if (asking !== (shown ?? null)) {
    setShown(asking ?? undefined);
    if (asking) setCollapsed(false);
  }

  const chatted = open && Array.isArray(games) ? games.find((one) => one.id === open.gameId) : undefined;
  const game = chatted ?? table?.game;
  if (!game) return null;
  /** Whether the panel is about the Game on the table, and not another's Chat. */
  const onTable = table?.game.id === game.id;
  const chat = chatted ? open!.chat : "tonight";
  const readable = onTable ? table!.hasRulebook : true;
  const played = onTable ? inPlayText(table!) : "";

  if (collapsed)
    return (
      <aside aria-label={`On the table: ${game.name}`} className="sticky top-0 hidden h-dvh w-[76px] shrink-0 flex-col items-center gap-3 border-l border-line bg-bg-2 py-4 lg:flex">
        <button type="button" onClick={() => collapse(false)} aria-label="Open the panel" className={iconButton}>
          <PanelRightOpen size={20} aria-hidden />
        </button>
        <button type="button" onClick={() => collapse(false)} aria-label={`${game.name} is on the table. Open the panel`} className="mt-1">
          <Crest game={game} size={40} />
        </button>
        <span className="min-h-0 rotate-180 truncate font-sc text-[11px] tracking-[.14em] text-muted [writing-mode:vertical-rl]">On the table · {game.name}</span>
        {readable ? (
          <button type="button" onClick={() => (collapse(false), openChat(game.id))} aria-label={`Ask about ${game.name}`} className="mt-auto grid h-12 w-12 shrink-0 place-items-center rounded-full bg-blood text-on-seal">
            <Feather size={19} aria-hidden />
          </button>
        ) : (
          <Link href={`/library/${game.id}/rulebook`} aria-label="Add its Rulebook" className="mt-auto grid h-12 w-12 shrink-0 place-items-center rounded-full border border-gold text-gold">
            <ScrollText size={19} aria-hidden />
          </Link>
        )}
      </aside>
    );

  return (
    <aside aria-label={onTable ? `On the table: ${game.name}${played ? ` with ${played}` : ""}` : `${game.name}'s Chat`} className="sticky top-0 hidden h-dvh w-[320px] shrink-0 flex-col border-l border-line bg-bg-2 lg:flex xl:w-[380px] xl:has-[[data-index]]:w-[660px]">
      {onTable && (
        <div className="flex items-center gap-3 border-b border-line px-5 py-4">
          <Crest game={game} size={40} />
          <div className="min-w-0 flex-1">
            <div className="font-sc text-[12px] tracking-[.16em] text-muted">{fresh ? "Just put on the table" : `On the table · since ${clockTime(table!.since)}`}</div>
            <div className="break-words font-serif text-[22px] font-bold leading-tight">
              {game.name}
              {played && <span className="text-[16px] font-normal italic text-muted"> · {played}</span>}
            </div>
          </div>
          {game.expansions.length > 0 && (
            <button type="button" onClick={() => !lost && setChanging(true)} aria-disabled={lost || undefined} aria-label="Change what's on the table" className={iconButton}>
              <MoreHorizontal size={20} aria-hidden />
            </button>
          )}
          <button type="button" onClick={() => collapse(true)} aria-label="Collapse the panel" className={`${iconButton} -mr-2`}>
            <PanelRightClose size={20} aria-hidden />
          </button>
        </div>
      )}
      {readable ? (
        <div className="flex min-h-0 flex-1 flex-col bg-bg pt-2">
          <ChatView
            game={game}
            chat={chat}
            // Tonight's is found by itself; only another Chat asked for by name is followed.
            started={(chatId) => chatted && openChat(game.id, chatId)}
            crestless={onTable}
            after={
              chatted && (
                <button type="button" onClick={closeChat} aria-label="Close the Chat" className={iconButton}>
                  <X size={20} aria-hidden />
                </button>
              )
            }
          />
        </div>
      ) : (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 font-serif text-[16px] italic text-muted">{game.name} has no Rulebook yet, so it can&apos;t be asked about.</div>
          <div className="border-t border-line p-4">
            <Link href={`/library/${game.id}/rulebook`} className="flex h-12 w-full items-center justify-center gap-2 rounded-md border border-gold font-sc text-[16px] font-bold text-gold">
              <ScrollText size={17} aria-hidden /> Add its Rulebook
            </Link>
          </div>
        </>
      )}
      {changing && table && <ChangeExpansions table={table} onClose={() => setChanging(false)} />}
    </aside>
  );
}
