"use client";
// A Game's page: its crest and name, then Ask, Rules, Learn and About.
import { useSearchParams } from "next/navigation";
import { GraduationCap, BookOpen, Info, MessagesSquare } from "lucide-react";
import { motion } from "motion/react";
import type { Game } from "@/shared/library";
import { About } from "./about";
import { BackHeader } from "./back-header";
import { Crest } from "./crest";
import { RulebookSection } from "../rules/section";
import { TableBadge } from "../table/table-badge";

const sections = [
  { key: "ask", label: "Ask", icon: MessagesSquare },
  { key: "rules", label: "Rules", icon: BookOpen },
  { key: "learn", label: "Learn", icon: GraduationCap },
  { key: "about", label: "About", icon: Info },
] as const;

export function GamePage({ game }: { game: Game }) {
  const asked = useSearchParams().get("tab");
  const open = sections.find((section) => section.key === asked)?.key ?? "ask";

  return (
    <>
      <BackHeader title={game.name} />
      <div className="flex items-center gap-4">
        <Crest game={game} size={72} />
        <div className="min-w-0">
          <h1 className="break-words font-sc text-[36px] font-bold leading-none tracking-wide lg:text-[48px]">{game.name}</h1>
          <TableBadge game={game} />
        </div>
      </div>
      <div
        role="tablist"
        aria-label={`${game.name}'s sections`}
        className="sticky top-[calc(env(safe-area-inset-top)+56px)] z-10 -mx-4 mt-5 grid grid-cols-4 gap-1 border-b border-line bg-bg/92 px-4 py-2 backdrop-blur lg:top-0 lg:mx-0 lg:px-0"
      >
        {sections.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={open === key}
            // In the address, so coming back lands on the same section.
            onClick={() => window.history.replaceState(null, "", `?tab=${key}`)}
            className="relative flex h-11 items-center justify-center gap-1.5 rounded-md font-sc text-[15px] tracking-wide text-muted aria-selected:text-gold"
          >
            <Icon size={16} aria-hidden />
            {label}
            {open === key && <motion.span layoutId="section" className="absolute inset-x-2 -bottom-2 h-[3px] rounded-t bg-gold" />}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="mt-5">
        {open === "about" ? <About game={game} /> : <RulebookSection section={open} game={game} />}
      </div>
    </>
  );
}
