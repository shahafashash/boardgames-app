"use client";
// The lessons that wait until they come up, and one opened to read.
import { useState } from "react";
import { ChevronRight, HelpCircle } from "lucide-react";
import type { PlayState } from "@/shared/play";
import { inFirstRound } from "@/shared/play";
import type { Tutorial } from "@/shared/tutorials";
import { Sheet } from "../sheet";
import { Cites, CheckQ, FlagButton } from "./parts";
import { useFlagging } from "./state";

const aim = (teaches: string) =>
  teaches.replace(/^Players will (be able to )?/i, "");

/** Each lesson outside the first round, to open when the table gets there. */
export function LaterLessons({
  gameId,
  tutorial,
  play,
  onOpen,
}: {
  gameId: number;
  tutorial: Tutorial;
  play: PlayState | undefined;
  onOpen?: () => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const flagging = useFlagging(gameId, play?.flags);
  const lessons = tutorial.lessons.flatMap((lesson, index) =>
    inFirstRound(lesson) ? [] : [{ lesson, index }],
  );
  const reading = open === null ? null : tutorial.lessons[open];
  return (
    <>
      <ul className="space-y-2">
        {lessons.map(({ lesson, index }) => (
          <li key={index}>
            <button
              type="button"
              onClick={() => (onOpen?.(), setOpen(index))}
              className="flex min-h-16 w-full items-center gap-3 rounded-md border border-line bg-bg-2 px-3 py-2 text-left"
            >
              <HelpCircle
                size={20}
                className="shrink-0 text-gold"
                aria-hidden
              />
              <span className="min-w-0 flex-1">
                <span className="block font-serif text-[18px] font-bold">
                  {lesson.title}
                </span>
                <span className="block font-sans text-[13px] text-muted">
                  {lesson.steps.length} steps · {aim(lesson.teaches)}
                </span>
              </span>
              <ChevronRight size={18} className="text-muted" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {reading && open !== null && (
        <Sheet
          title={reading.title}
          sub={aim(reading.teaches)}
          onClose={() => setOpen(null)}
        >
          <ol className="space-y-2.5 pb-2">
            {reading.steps.map((step, i) => {
              const { mine, others } = flagging.of(open, i);
              return (
                <li key={i} className="rounded-md border border-line bg-bg p-3">
                  <p className="font-serif text-[18px] leading-snug">
                    {step.say}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-start justify-between gap-1.5">
                    <Cites
                      ids={step.cites}
                      cites={play?.cites ?? {}}
                      gameId={gameId}
                    />
                    <FlagButton
                      mine={mine}
                      others={others}
                      onToggle={() => void flagging.toggle(open, i)}
                    />
                  </div>
                </li>
              );
            })}
          </ol>
          {reading.check && (
            <div className="border-t border-line pt-3 pb-2">
              <CheckQ
                check={reading.check}
                gameId={gameId}
                cites={play?.cites ?? {}}
              />
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}
