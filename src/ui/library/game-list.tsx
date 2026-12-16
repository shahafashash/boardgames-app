"use client";
// Finding a Game in the list stored on the laptop: the first step of adding one.
import { Check, ChevronRight, ScrollText, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { ListAnswer, ListedGame } from "@/shared/library";
import { call, CANT_REACH } from "../api";
import { bigButton } from "../kit";
import { useSignIn } from "../signed-in";
import { NOT_SET } from "./games";

/**
 * The list's answer to what is typed; undefined until the first one. A list that isn't there
 * answers with no total.
 */
export function useGameList(typed: string) {
  const { me } = useSignIn();
  const [answer, setAnswer] = useState<ListAnswer & { typed: string; unreachable?: boolean }>();
  useEffect(() => {
    let outdated = false;
    // A short wait, so one search goes out for a few quick letters.
    const wait = setTimeout(() => {
      call<ListAnswer>("GET", `/api/game-list?q=${encodeURIComponent(typed)}`).then(
        // A 401 raises the sign-in sheet; the screen underneath stays as it was.
        ({ status, body }) => !outdated && status === 200 && setAnswer({ ...body, typed }),
        () => !outdated && setAnswer((last) => ({ total: last?.total ?? null, games: [], typed, unreachable: true })),
      );
    }, 120);
    return () => {
      outdated = true;
      clearTimeout(wait);
    };
  }, [typed, me.until]);
  return answer;
}

const range = (min: number, max: number) => (min === max ? `${min}` : `${min}–${max}`);

/** "2018 · 2–4 players · 60–90 min · weight 3.8" */
const listLine = (game: ListedGame) =>
  [
    game.year,
    game.minPlayers === null || game.maxPlayers === null ? `players ${NOT_SET}` : `${range(game.minPlayers, game.maxPlayers)} players`,
    game.time ? `${range(game.time.min, game.time.max)} min` : `time ${NOT_SET}`,
    game.weight === null ? `weight ${NOT_SET}` : `weight ${game.weight.toFixed(1)}`,
  ]
    .filter((part) => part !== null)
    .join(" · ");

function Row({ game, picked, onPick }: { game: ListedGame; picked: boolean; onPick: () => void }) {
  const have = game.inLibrary !== null;
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={have}
      aria-pressed={picked}
      className="flex min-h-16 w-full items-center gap-3 border-b border-line px-2 py-2.5 text-left disabled:opacity-60 aria-pressed:bg-gold/10"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-serif text-[18px] font-bold leading-snug">{game.name}</span>
        <span className="block font-sans text-[13px] text-muted">{listLine(game)}</span>
      </span>
      {have ? (
        <span className="shrink-0 font-sc text-[13px] text-muted">In the Library</span>
      ) : picked ? (
        <Check size={20} className="shrink-0 text-gold" aria-hidden />
      ) : (
        <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
      )}
    </button>
  );
}

export function FindInList({
  typed,
  onType,
  answer,
  picked,
  onPick,
  onTypeDetails,
  onRulebook,
}: {
  typed: string;
  onType: (typed: string) => void;
  answer: ListAnswer & { typed: string; unreachable?: boolean };
  picked: ListedGame | undefined;
  onPick: (game: ListedGame) => void;
  onTypeDetails: () => void;
  onRulebook: () => void;
}) {
  // Only an answer to what is in the box says that nothing matched it.
  const answered = answer.typed === typed && typed.trim().length > 1;
  return (
    <>
      <label className="flex h-14 items-center gap-2.5 rounded-xl border-2 border-gold/60 bg-bg-2 px-3.5 focus-within:border-gold">
        <Search size={19} className="shrink-0 text-gold" aria-hidden />
        <input
          aria-label="Name of the Game"
          placeholder="Name of the Game"
          value={typed}
          onChange={(event) => onType(event.target.value)}
          // The keyboard's search key puts the keyboard away; it doesn't move on.
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            event.currentTarget.blur();
          }}
          enterKeyHint="search"
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent font-serif text-[19px] outline-none placeholder:text-muted"
        />
        {typed && (
          <button type="button" aria-label="Clear" onClick={() => onType("")} className="-mr-2 grid h-11 w-11 place-items-center text-muted">
            <X size={18} aria-hidden />
          </button>
        )}
      </label>
      <div className="mt-4">
        {answer.unreachable && answered ? (
          <p role="status" className="font-sans text-[15px] text-blood">
            {CANT_REACH}
          </p>
        ) : typed.trim().length <= 1 ? (
          <p className="font-sans text-[14px] text-muted">{answer.total!.toLocaleString("en")} Games, from BoardGameGeek&apos;s list.</p>
        ) : answer.games.length ? (
          <>
            <ul aria-label="Games in the list" className="-mx-2">
              {answer.games.map((game) => (
                <li key={game.id}>
                  <Row game={game} picked={game.id === picked?.id} onPick={() => onPick(game)} />
                </li>
              ))}
            </ul>
            <button type="button" onClick={onTypeDetails} className="mt-2 flex min-h-11 items-center font-sans text-[15px] text-gold">
              Not in the list? Type its details
            </button>
            <button type="button" onClick={onRulebook} className="flex min-h-11 items-center font-sans text-[15px] text-gold">
              Or start from the Rulebook
            </button>
          </>
        ) : (
          answered && (
            <div className="rounded-lg border border-dashed border-line p-4">
              <p role="status" className="font-serif text-[18px] leading-snug">
                No Game called <i>&ldquo;{typed.trim()}&rdquo;</i> in the list.
              </p>
              <p className="mt-1 font-sans text-[14px] text-muted">The list is offline, so a newer Game may be missing. Start from the Rulebook instead: give its PDF and type the details.</p>
              <button type="button" onClick={onRulebook} className={`${bigButton} mt-3`}>
                <ScrollText size={18} aria-hidden /> Start from the Rulebook
              </button>
            </div>
          )
        )}
      </div>
    </>
  );
}
