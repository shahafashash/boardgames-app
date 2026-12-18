"use client";
// On the table, on a phone: a strip of parchment above the tabs.
import Link from "next/link";
import { Feather, ScrollText } from "lucide-react";
import { motion } from "motion/react";
import type { NowPlaying } from "@/shared/now-playing";
import { openChat } from "../chat/open";
import { Crest } from "../library/crest";
import { useLaptop } from "../live";
import { inPlayText } from "./now-playing";

export function Ribbon({ table, fresh }: { table: NowPlaying; fresh: boolean }) {
  const { lost } = useLaptop();
  const { game, hasRulebook } = table;
  const played = inPlayText(table);
  return (
    <motion.aside
      key={game.id}
      aria-label={`On the table: ${game.name}${played ? ` with ${played}` : ""}`}
      initial={fresh ? { y: 30, opacity: 0 } : false}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: "spring", damping: 22, stiffness: 260 }}
      className="grain pointer-events-auto mx-2 mb-2 flex h-16 items-center gap-3 rounded-xl bg-page px-3 text-page-ink shadow-[0_-6px_24px_rgba(0,0,0,.35)]"
    >
      <Link href={`/library/${game.id}?tab=ask`} className="flex h-full min-w-0 flex-1 items-center gap-3">
        <Crest game={game} size={34} />
        <span className="min-w-0 flex-1">
          <span className="block font-sc text-[12px] tracking-[.16em] text-page-muted">{fresh ? "Just put on the table" : "On the table"}</span>
          <span className="block truncate font-serif text-[18px] font-bold leading-tight">
            {game.name}
            {played && <span className="font-normal italic text-page-muted"> · {played}</span>}
          </span>
        </span>
      </Link>
      {!hasRulebook ? (
        <Link href={`/library/${game.id}/rulebook`} className="flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-blood px-3.5 font-sc text-[14px] font-bold text-[#8f241c]">
          <ScrollText size={15} aria-hidden /> Add its Rulebook
        </Link>
      ) : lost ? (
        <span aria-disabled className="flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-dashed border-page-muted px-4 font-sc text-[15px] font-bold text-page-muted">
          <Feather size={16} aria-hidden /> Ask
        </span>
      ) : (
        <button type="button" onClick={() => openChat(game.id)} className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-blood px-4 font-sc text-[15px] font-bold text-on-seal">
          <Feather size={16} aria-hidden /> Ask
        </button>
      )}
    </motion.aside>
  );
}
