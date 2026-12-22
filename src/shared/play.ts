// Playing a Tutorial together: what the laptop tells every phone about the table's first round,
// as the live topics "play" (a short line, for any page) and "play:<gameId>" (all of it).
import type { Member } from "./members.ts";
import type { Lesson } from "./tutorials.ts";

/** How long "tonight" lasts: a round left open longer than this is forgotten. */
export const TONIGHT_MS = 8 * 60 * 60 * 1000;

/** The lessons of the first round: setting up, then each turn. The rest wait until they come up. */
export const inFirstRound = (lesson: Lesson) =>
  lesson.kind === "setup" || lesson.kind === "turn";

/** `lesson` is the index in the Tutorial's lessons. `checking`: the check after it is on every screen. */
export type Position = { lesson: number; checking: boolean };

export type TutorialRound = {
  id: number;
  leader: Member;
  startedAt: string;
  /** Null while the table is still playing it. */
  endedAt: string | null;
  at: Position;
  /** The lessons of the first round, in order. */
  round: number[];
  /** Everyone signed in, and whoever has ticked or leads. */
  table: Member[];
  /** Only steps somebody has ticked. `by` are Member ids. */
  ticks: { lesson: number; step: number; by: number[] }[];
};

export type Cite = { id: number; title: string; page: number };

/** `by` are the names of those who flagged the step as wrong. */
export type Flag = {
  lesson: number;
  step: number;
  by: string[];
  mine: boolean;
};

/** "play:<gameId>": the open round of that Game, else the last one played. */
export type PlayState = {
  current: TutorialRound | null;
  cites: Record<number, Cite>;
  flags: Flag[];
};

/** "play": the round being played now, wherever it is, for a card on any screen. */
export type PlayingNow = {
  id: number;
  gameId: number;
  game: string;
  leader: Member;
  lesson: string;
  number: number;
  of: number;
};

export type PlayProblem = {
  problem:
    | "tutorial-open"
    | "tutorial-gone"
    | "not-the-leader"
    | "tutorial-moved"
    | "no-round"
    | "no-such-step";
};
