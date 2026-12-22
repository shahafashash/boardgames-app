"use client";
// Learn on a Game's page: the Tutorial as it is being written, and once it is ready.
import { useState } from "react";
import { BookOpen, Check, GraduationCap, Hand, Sparkles, Swords } from "lucide-react";
import { motion } from "motion/react";
import type { Flowchart } from "@/shared/sketches";
import type { Lesson, Round, Tutorial } from "@/shared/tutorials";
import { call, CANT_REACH } from "../api";
import { Picture } from "../chat/sketch";
import { BigButton } from "../kit";
import { useLaptop, useLive } from "../live";
import { LaterLessons } from "./later";
import { leaveRound, usePlay, usePlaySend } from "./state";

const left = (seconds: number) => `About ${Math.max(1, Math.round(seconds / 60))} min left`;

/** The round as a flowchart Sketch, to draw. */
const roundChart = ({ title, phases, repeats, endsWhen }: Round): Flowchart => ({
  kind: "flowchart",
  title,
  phases: phases.map(({ name, steps }) => ({ name, steps: steps.map(({ label, page }) => ({ label, decision: false, goTo: "", note: `p.${page}` })) })),
  repeats,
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

const playedOn = (iso: string) => new Date(iso).toLocaleDateString([], { weekday: "long" });

function Landing({ gameId, tutorial }: { gameId: number; tutorial: Tutorial }) {
  const { goal, lessons, round, seconds } = tutorial;
  const play = usePlay(gameId);
  const { send, problem, lost } = usePlaySend();
  const { lost: gone } = useLaptop();
  const current = play?.current;
  const open = current && !current.endedAt ? current : null;
  const played = current?.endedAt ? current : null;
  const later = lessons.some((lesson) => lesson.kind !== "setup" && lesson.kind !== "turn");
  const groups = [
    { title: "Set up together", icon: Hand, lessons: lessons.filter((lesson) => lesson.kind === "setup") },
    { title: "Play the first round, phase by phase", icon: Swords, lessons: lessons.filter((lesson) => lesson.kind === "turn") },
  ].filter((group) => group.lessons.length);
  const begin = () => !(lost || gone) && void send("start", { gameId }).then((took) => took && leaveRound(null));
  return (
    <div className="space-y-6">
      {played && (
        <p className="flex items-center gap-2 rounded-md border border-gold/50 bg-bg-2 px-3 py-2 font-sans text-[14px]">
          <Check size={16} className="shrink-0 text-gold" aria-hidden /> First round played on {playedOn(played.endedAt!)}, led by {played.leader.name}.
        </p>
      )}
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
      {open ? (
        <BigButton onClick={() => leaveRound(null)}>
          <Swords size={18} aria-hidden /> Rejoin the Tutorial
        </BigButton>
      ) : (
        !played && (
          <div>
            <BigButton aria-disabled={lost || gone || undefined} onClick={begin}>
              <Swords size={18} aria-hidden /> Start at the table
            </BigButton>
            <p className="mt-2 text-center font-sans text-[13px] text-muted">Opens on every phone signed in tonight. You lead; the others follow along.</p>
          </div>
        )
      )}
      {problem && (
        <p role="alert" className="text-center font-sans text-[14px] text-blood">
          {problem}
        </p>
      )}
      {later && (
        <section aria-label="When it comes up" className="space-y-3">
          <h2 className="font-sc text-[22px] font-bold">When it comes up</h2>
          <p className="-mt-2 font-serif text-[16px] italic text-muted">Open one when the table gets there.</p>
          <LaterLessons gameId={gameId} tutorial={tutorial} play={play} />
        </section>
      )}
      {played && (
        <button type="button" onClick={begin} aria-disabled={lost || gone || undefined} className="flex min-h-12 items-center gap-2 font-sc text-[16px] text-gold">
          <Swords size={16} aria-hidden /> Play the first round again
        </button>
      )}
      {round && (
        <div className="grain rounded-sm bg-page px-4 py-4 text-page-ink shadow-[0_14px_40px_rgba(0,0,0,.45)] sm:px-6">
          <Picture drawing={roundChart(round)} />
        </div>
      )}
      <p className="flex items-start gap-2 font-sans text-[13px] leading-snug text-muted">
        <Sparkles size={14} className="mt-0.5 shrink-0" aria-hidden />
        <span>
          Written by the app from the Rulebook ({Math.max(1, Math.round(seconds! / 60))} min on the laptop). Each step names the Rule it comes from; flag any step that&apos;s wrong.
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
        <Landing gameId={gameId} tutorial={tutorial} />
      )}
    </div>
  );
}
