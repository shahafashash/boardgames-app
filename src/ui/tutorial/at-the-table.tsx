"use client";
// The Tutorial at the table: full screen on every signed-in phone while a round is played, one
// Member leading. A card above the ribbon takes back a phone that stepped out.
import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronRight,
  GraduationCap,
  Hand,
  Workflow,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { PlayingNow, PlayState, TutorialRound } from "@/shared/play";
import type { Tutorial } from "@/shared/tutorials";
import { Avatar } from "../kit";
import { useLive } from "../live";
import { Sheet } from "../sheet";
import { useSignIn } from "../signed-in";
import { LaterLessons } from "./later";
import { Cites, CheckQ, FlagButton, RoundMap, RuleSheet } from "./parts";
import {
  leaveRound,
  useFlagging,
  useLeft,
  usePlay,
  usePlayingNow,
  usePlaySend,
} from "./state";

/** Goes in the frame of every tab. */
export function AtTheTable() {
  const playing = usePlayingNow();
  const left = useLeft();
  if (!playing || left === playing.id) return null;
  return <PlayRound key={playing.id} playing={playing} />;
}

/** Above the ribbon, for a phone that stepped out of the round. */
export function RejoinCard() {
  const playing = usePlayingNow();
  const left = useLeft();
  if (!playing || left !== playing.id) return null;
  return (
    <button
      type="button"
      onClick={() => leaveRound(null)}
      aria-label={`Rejoin ${playing.game}'s Tutorial`}
      className="pointer-events-auto mx-2 mb-2 flex w-[calc(100%-1rem)] items-center lg:mx-auto lg:w-full lg:max-w-md gap-3 rounded-xl border-2 border-gold bg-bg-2 p-3 text-left"
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gold/15 text-gold">
        <GraduationCap size={22} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-sc text-[12px] tracking-[.16em] text-gold">
          Learning together · led by {playing.leader.name}
        </span>
        <span className="block truncate font-serif text-[17px] font-bold leading-tight">
          Lesson {playing.number} of {playing.of}: {playing.lesson}
        </span>
      </span>
      <span className="flex h-11 items-center rounded-full bg-gold px-4 font-sc text-[15px] font-bold text-gold-ink">
        Rejoin
      </span>
    </button>
  );
}

function PlayRound({ playing }: { playing: PlayingNow }) {
  const play = usePlay(playing.gameId);
  const tutorial = useLive<Tutorial | null>(`tutorial:${playing.gameId}`);
  if (!play?.current || !tutorial || play.current.endedAt) return null;
  return (
    <Table
      playing={playing}
      play={play as PlayState & { current: TutorialRound }}
      tutorial={tutorial}
    />
  );
}

function Table({
  playing,
  play,
  tutorial,
}: {
  playing: PlayingNow;
  play: PlayState & { current: TutorialRound };
  tutorial: Tutorial;
}) {
  const { current, cites } = play;
  const { me } = useSignIn();
  const { send, problem, lost } = usePlaySend();
  const flagging = useFlagging(playing.gameId, play.flags);
  const [map, setMap] = useState(false);
  const [reading, setReading] = useState<number | null>(null);
  const [later, setLater] = useState(false);

  const leads = current.leader.id === me.member.id;
  const { lesson: at, checking } = current.at;
  const lesson = tutorial.lessons[at]!;
  const place = current.round.indexOf(at);
  const upNext = tutorial.lessons[current.round[place + 1] ?? -1];
  const ribbon = useRef<HTMLOListElement>(null);
  // The strip scrolls on a phone: keep the lesson the table is at in view.
  useEffect(() => {
    const chip = ribbon.current?.querySelector('[aria-current="step"]');
    if (chip instanceof HTMLElement && ribbon.current) ribbon.current.scrollTo({ left: Math.max(0, chip.offsetLeft - 16), behavior: "smooth" });
  }, [place]);
  const leave = () => leaveRound(current.id);
  const ticked = (step: number) =>
    current.ticks.find((tick) => tick.lesson === at && tick.step === step)
      ?.by ?? [];
  const everyone = lesson.steps.every(
    (_, i) => ticked(i).length >= current.table.length,
  );
  const names = (ids: number[]) =>
    current.table.filter((member) => ids.includes(member.id));
  const label = upNext ? `On to ${upNext.title}` : "Finish the round";
  const move = () => send("next", { id: current.id, lesson: at, checking });
  const leadOn = (
    <button
      type="button"
      onClick={() => void move()}
      aria-disabled={lost || undefined}
      className={`flex min-h-14 w-full items-center justify-center gap-2 rounded-md font-sc text-[19px] font-bold ${everyone || checking ? "bg-gold text-gold-ink" : "border border-gold text-gold"}`}
    >
      {label}{" "}
      {upNext ? (
        <ChevronRight size={20} aria-hidden />
      ) : (
        <Check size={20} aria-hidden />
      )}
    </button>
  );

  return (
    <Sheet full title="Tutorial" onClose={leave}>
      <div className="flex min-h-full w-full shrink-0 flex-col">
        <header className="sticky top-0 z-20 border-b border-line bg-bg px-4 pt-[calc(env(safe-area-inset-top)+8px)] pb-2">
          <div className="mx-auto flex max-w-xl items-center justify-between">
            <button
              type="button"
              onClick={leave}
              aria-label="Leave the Tutorial (the table carries on)"
              className="-ml-2 grid h-11 w-11 place-items-center text-muted"
            >
              <X size={22} aria-hidden />
            </button>
            <div className="min-w-0 text-center">
              <div className="truncate font-sc text-[18px] font-bold tracking-wide">
                Learning {playing.game}
              </div>
              <div className="font-sans text-[12px] text-muted">
                Led by {current.leader.name} · live on {current.table.length}{" "}
                {current.table.length === 1 ? "phone" : "phones"}
              </div>
            </div>
            {tutorial.round ? (
              <button
                type="button"
                onClick={() => setMap(!map)}
                aria-pressed={map}
                aria-label="The round at a glance"
                className={`-mr-2 grid h-11 w-11 place-items-center rounded-full ${map ? "text-gold" : "text-muted"}`}
              >
                <Workflow size={21} aria-hidden />
              </button>
            ) : (
              <span className="w-9" />
            )}
          </div>
          <ol
            ref={ribbon}
            className="relative mx-auto mt-1.5 flex max-w-xl gap-1.5 overflow-x-auto py-1 pr-8 pl-0.5 [mask-image:linear-gradient(to_right,#000_calc(100%-28px),transparent)] [scrollbar-width:none]"
            aria-label="Where the table is"
          >
            {current.round.map((index, i) => (
              <li
                key={index}
                aria-current={i === place ? "step" : undefined}
                className={`flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 font-sc text-[13px] tracking-wide ${i === place ? "bg-gold text-gold-ink" : i < place ? "text-gold ring-1 ring-gold/50" : "text-muted ring-1 ring-line"}`}
              >
                {i < place && <Check size={13} aria-hidden />}
                {tutorial.lessons[index]!.title}
              </li>
            ))}
            <li className="shrink-0">
              <button
                type="button"
                onClick={() => setLater(true)}
                className="flex h-8 items-center whitespace-nowrap rounded-full px-3 font-sc text-[13px] text-muted ring-1 ring-dashed ring-line"
              >
                Then as it comes up
              </button>
            </li>
          </ol>
        </header>

        <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-4 pb-6">
          <AnimatePresence mode="wait" initial={false}>
            {map && tutorial.round ? (
              <motion.div
                key="map"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <p className="mb-2 font-serif text-[16px] italic text-muted">
                  {lesson.kind === "turn"
                    ? "The table is at the gold phase. Tap a box to read it."
                    : "The table is setting up. Tap a box to read it."}
                </p>
                <div className="grain rounded-sm bg-page px-4 py-4 text-page-ink shadow-[0_14px_40px_rgba(0,0,0,.45)]">
                  <RoundMap
                    round={tutorial.round}
                    here={lesson.kind === "turn" ? lesson.title : null}
                    onBox={setReading}
                  />
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="list"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                {lesson.tryIt && (
                  <div
                    className="rounded-md border-2 border-blood p-4"
                    style={{
                      background:
                        "color-mix(in srgb, var(--blood) 9%, var(--bg-2))",
                    }}
                  >
                    <div className="flex items-center gap-2 font-sc text-[14px] font-bold tracking-[.12em] text-blood-ink">
                      <Hand size={16} aria-hidden /> <h2>Now, together</h2>
                    </div>
                    <p className="mt-1.5 font-serif text-[19px] leading-snug">
                      {lesson.tryIt}
                    </p>
                  </div>
                )}
                <h1 className="mt-5 font-sc text-[26px] font-bold leading-tight">
                  {lesson.title}
                </h1>
                <ol className="mt-3 space-y-2.5">
                  {lesson.steps.map((step, i) => {
                    const by = ticked(i);
                    const mine = by.includes(me.member.id);
                    const all = by.length >= current.table.length;
                    const flag = flagging.of(at, i);
                    return (
                      <li
                        key={i}
                        className={`rounded-md border p-3 ${all ? "border-gold/40 bg-gold/10" : "border-line bg-bg-2"}`}
                      >
                        <div className="flex gap-3">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.9 }}
                            role="checkbox"
                            aria-checked={mine}
                            aria-label={`I've done step ${i + 1}`}
                            onClick={() =>
                              void send("tick", {
                                id: current.id,
                                lesson: at,
                                step: i,
                                on: !mine,
                              })
                            }
                            className={`grid h-11 w-11 shrink-0 place-items-center rounded-md border-2 ${mine ? "border-gold bg-gold text-gold-ink" : "border-line"}`}
                          >
                            {mine && <Check size={22} aria-hidden />}
                          </motion.button>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`font-serif text-[18px] leading-snug ${all ? "text-muted" : ""}`}
                            >
                              {step.say}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5">
                              <span className="flex items-center gap-1.5">
                                <span className="flex -space-x-1.5">
                                  {names(by).map((member) => (
                                    <span
                                      key={member.id}
                                      className="rounded-full ring-2 ring-bg-2"
                                    >
                                      <Avatar {...member} size={22} />
                                    </span>
                                  ))}
                                </span>
                                <span className="font-sans text-[12px] text-muted">
                                  {all
                                    ? "everyone"
                                    : `${by.length} of ${current.table.length}`}
                                  {by.length > 0 && (
                                    <span className="sr-only">
                                      :{" "}
                                      {names(by)
                                        .map((member) => member.name)
                                        .join(", ")}
                                    </span>
                                  )}
                                </span>
                              </span>
                              <FlagButton
                                mine={flag.mine}
                                others={flag.others}
                                onToggle={() => void flagging.toggle(at, i)}
                              />
                            </div>
                            <div className="mt-1">
                              <Cites
                                ids={step.cites}
                                cites={cites}
                                gameId={playing.gameId}
                                onOpen={leave}
                              />
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
                {leads && (
                  <button
                    type="button"
                    onClick={() => void send("end", { id: current.id })}
                    className="mt-6 min-h-11 font-sans text-[14px] text-muted underline underline-offset-4"
                  >
                    End the Tutorial for everyone
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <footer className="sticky bottom-0 z-20 border-t border-line bg-bg-2 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
          <div className="mx-auto max-w-xl">
            <div
              role="alert"
              className="text-center font-sans text-[15px] leading-snug text-blood not-empty:pb-2.5"
            >
              {problem}
            </div>
            {leads ? (
              leadOn
            ) : (
              <div className="flex min-h-14 items-center justify-center rounded-md border border-line font-sc text-[17px] text-muted">
                {current.leader.name} moves the table on
              </div>
            )}
            <div className="mt-2 text-center font-sans text-[13px] text-muted">
              {everyone
                ? "Everyone's done."
                : "Not everyone has ticked yet; the leader can move on anyway."}{" "}
              {leads
                ? "Only you see this button."
                : `Only ${current.leader.name} sees this button.`}
            </div>
          </div>
        </footer>
      </div>

      {checking && lesson.check && (
        <Sheet
          title="Quick check before moving on"
          sub="Answer out loud, then tap. Nobody's scored."
          footer={
            leads ? (
              leadOn
            ) : (
              <p className="py-3 text-center font-sc text-[17px] text-muted">
                {current.leader.name} moves the table on
              </p>
            )
          }
        >
          <div className="pt-1 pb-3">
            <CheckQ
              key={at}
              check={lesson.check}
              gameId={playing.gameId}
              cites={cites}
            />
          </div>
        </Sheet>
      )}
      {reading !== null && (
        <RuleSheet
          id={reading}
          gameId={playing.gameId}
          onClose={() => setReading(null)}
        />
      )}
      {later && (
        <Sheet
          title="When it comes up"
          sub="Open one when the table gets there."
          onClose={() => setLater(false)}
        >
          <div className="pb-3">
            <LaterLessons
              gameId={playing.gameId}
              tutorial={tutorial}
              play={play}
            />
          </div>
        </Sheet>
      )}
    </Sheet>
  );
}
