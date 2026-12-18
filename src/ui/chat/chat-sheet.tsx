"use client";
// A Chat on a phone: it rises over the screen and its tabs, and pulls down to leave them as they were.
import { AnimatePresence, motion, useDragControls } from "motion/react";
import { ChevronDown } from "lucide-react";
import { useGames } from "../library/games";
import { Sheet } from "../sheet";
import { ChatView } from "./chat-view";
import { closeChat, openChat, useOpenChat, useWide, type OpenChat } from "./open";

/** A pull this far down, or this fast, closes it. */
const PULL = { distance: 120, speed: 600 };

export function ChatSheet() {
  const open = useOpenChat();
  const wide = useWide();
  return <AnimatePresence>{open && !wide && <Risen key="chat" open={open} />}</AnimatePresence>;
}

function Risen({ open }: { open: OpenChat }) {
  const { games } = useGames();
  const pull = useDragControls();
  const game = Array.isArray(games) ? games.find((one) => one.id === open.gameId) : undefined;
  return (
    <Sheet full title={game ? `${game.name}'s Chat` : "Chat"} onClose={closeChat}>
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 34, stiffness: 320 }}
        drag="y"
        dragControls={pull}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.8 }}
        onDragEnd={(_, { offset, velocity }) => (offset.y > PULL.distance || velocity.y > PULL.speed) && closeChat()}
        className="flex h-dvh w-full shrink-0 flex-col bg-bg"
      >
        {game && (
          <ChatView
            game={game}
            chat={open.chat}
            started={(chatId) => openChat(game.id, chatId)}
            header={{ onPointerDown: (event) => pull.start(event), className: "touch-none pt-[calc(env(safe-area-inset-top)+8px)]" }}
            before={
              <button type="button" onClick={closeChat} aria-label="Close the Chat" className="-ml-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted">
                <ChevronDown size={24} aria-hidden />
              </button>
            }
          />
        )}
      </motion.div>
    </Sheet>
  );
}
