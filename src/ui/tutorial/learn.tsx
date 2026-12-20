"use client";
// Learn on a Game's page: the Tutorial as it is being written, and once it is ready.
import { useState } from "react";
import { BookOpen, Check, GraduationCap, Hand, Map as MapIcon, Sparkles, Swords } from "lucide-react";
import { motion } from "motion/react";
import type { Flowchart } from "@/shared/sketches";
import type { Lesson, Round, Tutorial } from "@/shared/tutorials";
import { call, CANT_REACH } from "../api";
import { Picture } from "../chat/sketch";
import { BigButton } from "../kit";
import { useLive } from "../live";

const left = (seconds: number) => `About ${Math.max(1, Math.round(seconds / 60))} min left`;

/** The round as a flowchart Sketch, to draw. */
const roundChart = ({ title, phases, endsWhen }: Round): Flowchart => ({
  kind: "flowchart",
  title,
  phases: phases.map(({ name, steps }) => ({ name, steps: steps.map(({ label, page }) => ({ label, decision: false, goTo: "", note: `p.${page}` })) })),
  repeats: phases[0]?.name ?? "",
  endsWhen,
});

function Plain({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md text-center">
      <GraduationCap size={40} className="mx-auto text-gold" aria-hidden />
      <h2 className="mt-3 text-balance font-sc text-[27px] font-bold leading-tight tracking-wide">{title}</h2>
      <p className="mt-2 text-pretty font-serif text-[18px] leading-snug text-muted">{children}</p>
    </div>
  );
}

function Writing({ tutorial: { stages, done, working, secondsLeft } }: { tutorial: Tutorial }) {
  return (
    <div role="status" aria-label="Writing the Tutorial" className="rounded-md border border-line bg-bg-2 p-4">
      <div className="flex items-center gap-2">
        <BookOpen size={18} className="text-gold" aria-hidden />
        <h2 className="font-sc text-[19px] font-bold">Writing the Tutorial</h2>
      </div>
      <p className="mt-1 font-sans text-[14px] text-muted">
        Started when the Rulebook finished reading. {left(secondsLeft!)}; it pauses while a Question is answered.
      </p>
      <ol className="mt-3 space-y-1.5">
        {stages.map((stage, i) => (
          <li key={i} aria-current={i === done ? "step" : undefined} className={`flex items-center gap-2.5 font-serif text-[16px] ${i <= done ? "" : "text-muted"}`}>
            <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${i < done ? "bg-gold text-gold-ink" : "border border-line"}`}>
              {i < done ? (
                <Check size={14} aria-hidden />
              ) : i === done ? (
                <motion.span className="h-2 w-2 rounded-full bg-gold" animate={working ? { opacity: [1, 0.2, 1] } : { opacity: 0.5 }} transition={{ repeat: working ? Infinity : 0, duration: 1.2 }} />
              ) : null}
            </span>
            <span className="min-w-0 break-words">{stage}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Failed({ gameId }: { gameId: number }) {
  const [problem, setProblem] = useState("");
  const again = async () => {
    setProblem("");
    // A 409 means someone else already did; the live state shows it.
    await call("POST", "/api/tutorial/retry", { gameId }).catch(() => setProblem(CANT_REACH));
  };
  return (
    <div className="mx-auto max-w-md space-y-4">
      <Plain title="The Tutorial didn't get finished">The Rules are ready.</Plain>
      <BigButton onClick={again}>Try again</BigButton>
      {problem && (
        <p role="alert" className="text-center font-sans text-[14px] text-blood">
          {problem}
        </p>
      )}
    </div>
  );
}

const titles = (lessons: Lesson[]) => lessons.map((lesson) => lesson.title).join(" · ");

function Landing({ tutorial: { goal, lessons, round, seconds } }: { tutorial: Tutorial }) {
  const groups = [
    { title: "Set up together", icon: Hand, lessons: lessons.filter((lesson) => lesson.kind === "setup") },
    { title: "Play the first round, phase by phase", icon: Swords, lessons: lessons.filter((lesson) => lesson.kind === "turn") },
    { title: "The rest when it comes up", icon: MapIcon, lessons: lessons.filter((lesson) => lesson.kind !== "setup" && lesson.kind !== "turn") },
  ].filter((group) => group.lessons.length);
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-sc text-[26px] font-bold leading-tight">Learn it by playing</h2>
        {goal && <p className="mt-1 font-serif text-[18px] italic text-muted">{goal}</p>}
      </div>
      <ol className="space-y-2">
        {groups.map(({ title, icon: Icon, lessons }) => (
          <li key={title} className="flex gap-3 rounded-md border border-line bg-bg-2 p-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-gold text-gold">
              <Icon size={18} aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block font-serif text-[18px] font-bold">{title}</span>
              <span className="block break-words font-sans text-[14px] leading-snug text-muted">{titles(lessons)}</span>
            </span>
          </li>
        ))}
      </ol>
      {round && (
        <div className="grain rounded-sm bg-page px-4 py-4 text-page-ink shadow-[0_14px_40px_rgba(0,0,0,.45)] sm:px-6">
          <Picture drawing={roundChart(round)} />
        </div>
      )}
      <p className="flex items-start gap-2 font-sans text-[13px] leading-snug text-muted">
        <Sparkles size={14} className="mt-0.5 shrink-0" aria-hidden />
        <span>
          Written by the app from the Rulebook ({Math.max(1, Math.round(seconds! / 60))} min on the laptop). Each step names the Rule it comes from.
        </span>
      </p>
    </div>
  );
}

export function Learn({ gameId }: { gameId: number }) {
  const tutorial = useLive<Tutorial | null>(`tutorial:${gameId}`);
  if (tutorial === undefined) return null;
  return (
    <div className="mx-auto max-w-xl">
      {tutorial === null ? (
        <Plain title="No Tutorial yet">It is written from the Rulebook once every document is read. A very short Rulebook gets none.</Plain>
      ) : tutorial.state === "writing" ? (
        <Writing tutorial={tutorial} />
      ) : tutorial.state === "failed" ? (
        <Failed gameId={gameId} />
      ) : (
        <Landing tutorial={tutorial} />
      )}
    </div>
  );
}
