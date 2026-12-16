"use client";
// Ask, Rules and Learn for a Game without a Rulebook.
import Link from "next/link";
import { motion } from "motion/react";
import { ScrollText } from "lucide-react";
import { bigButton } from "../kit";

const line = { fill: "none", stroke: "var(--gold)", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const thin = { ...line, strokeWidth: 1, strokeOpacity: 0.6 } as const;

function ClosedTome({ size = 84 }: { size?: number }) {
  return (
    <svg viewBox="0 0 150 140" width={size} height={(size * 140) / 150} aria-hidden>
      <path d="M30 24c0-6 4-10 10-10h78v100H42c-7 0-12 4-12 10Z" fill="var(--bg-2)" stroke="var(--gold)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M30 124c0-6 5-10 12-10h76v16H42c-7 0-12-1-12-6Z" fill="var(--page)" stroke="var(--gold)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M40 119h76M40 124h76M44 14v100M56 26h50v76H56ZM56 36c6 0 10-4 10-10M106 36c-6 0-10-4-10-10M56 92c6 0 10 4 10 10M106 92c-6 0-10 4-10 10" {...thin} />
      <path d="M81 46l12 18-12 18-12-18Z" {...line} strokeDasharray="4 4" />
      <path d="M118 46h12v10h-12M118 78h12v10h-12" {...line} />
    </svg>
  );
}

const words = {
  ask: { title: "No Rulebook yet", body: (name: string) => `Answers come only from the Rulebook. Add its PDF to ask about ${name}.` },
  rules: { title: "No Rules to browse yet", body: () => "Add the Rulebook's PDF to search and read its Rules here." },
  learn: { title: "No Tutorial yet", body: () => "The Tutorial is written from the Rulebook. Add its PDF first." },
};

export function NoRulebook({ section, name, gameId }: { section: keyof typeof words; name: string; gameId: number }) {
  return (
    <motion.div key={section} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mx-auto flex max-w-md flex-col items-center text-center lg:py-8">
      <ClosedTome />
      <h2 className="mt-2 text-balance font-sc text-[27px] font-bold leading-tight tracking-wide">{words[section].title}</h2>
      <p className="mt-2 text-pretty font-serif text-[18px] leading-snug text-muted">{words[section].body(name)}</p>
      <Link href={`/library/${gameId}/rulebook`} className={`${bigButton} mt-4 sm:w-auto`}>
        <ScrollText size={19} aria-hidden /> Add its Rulebook
      </Link>
    </motion.div>
  );
}
