// The Pick: the group deciding which Game to play next. What the laptop tells every phone about it,
// as the live topic "pick".
import { ANY, fit, type DetailFilters, type Found } from "./find.ts";
import type { Game, GameDetails } from "./library.ts";
import type { Member } from "./members.ts";

/** The steps after Players, in order. A Pick moves forward only. */
/** A Vote goes on to "vote", and to "results" only when tied; the Wheel is "wheel". */
export type Step = "filters" | "shortlist" | "way" | "vote" | "results" | "wheel";

/** How the choice is made. */
export const WAYS = ["wheel", "ranked", "unranked"] as const;
export type Way = (typeof WAYS)[number];

export const SHORTLIST_MAX = 6;
export const PLAYERS_MAX = 99;
/** How long every phone's Wheel turns. */
export const SPIN_MS = 4600;

export type PickFilters = Omit<DetailFilters, "players">;

/** Why a Game was left out: the filters it fails by themselves, or only when taken "together". */
export type Why = "players" | "time" | "weight" | "modes" | "together";
export type LeftOut = { name: string; why: Why[] };

export function whyNot(game: Game, wanted: DetailFilters): Why[] {
  const alone = (["players", "time", "weight", "modes"] as const).filter((filter) => !fit(game, { ...ANY, [filter]: wanted[filter] }));
  return alone.length ? alone : ["together"];
}

export type OnWheel = { id: number; name: string };
/** How many Games a ballot names: the top three of a ranked Vote (or all of fewer), one otherwise. */
export const ballotSize = (way: Way, candidates: number) => (way === "ranked" ? Math.min(3, candidates) : 1);

/** `picks` are Game ids, the favourite first. */
export type Ballot = { by: Member; picks: number[] };

/** Shown to every phone once the starter says so, and never before. */
export type Results = {
  way: Exclude<Way, "wheel">;
  /** Points in a ranked Vote, votes in an unranked one. Most first. */
  rows: (OnWheel & { score: number })[];
  ballots: Ballot[];
  /** The Games level at the top, for the Wheel to decide between. Empty when one won. */
  tied: number[];
};

/** A nomination. `by` is null when the app suggested it. */
export type Nomination = Found & { by: Member | null };

/** One spin, the same on every phone: what was on the Wheel, and where it stops. */
export type Spin = { wheel: OnWheel[]; land: number };

export type OpenPick = PickFilters & {
  id: number;
  starter: Member;
  players: number;
  step: Step;
  way: Way | null;
  /** The Games that can be nominated, A to Z. */
  fitting: Found[];
  leftOut: LeftOut[];
  shortlist: Nomination[];
  spin: Spin | null;
  /** How many have locked their vote, and whether this phone's Member is one. */
  vote: { locked: number; mine: boolean };
  results: Results | null;
};

export type EndedPick = { id: number; startedBy: string; startedAt: string; endedAt: string } & (
  | { outcome: "closed" }
  | {
      outcome: "won";
      way: Way;
      /** Null when a Vote had one winner. */
      spin: Spin | null;
      /** Null after the Wheel alone. */
      results: Results | null;
      winner: OnWheel;
      /** The winner as it will be played, with the Expansions it needs. */
      played: GameDetails;
      /** The names of those Expansions. */
      needs: string[];
      /** The Game that was on the table before. */
      replaced: string | null;
    }
);

/** `last` is tonight's last Pick; `games` how many Games the Library has. */
export type PickState = { open: OpenPick | null; last: EndedPick | null; games: number };

export type PickProblem = {
  problem: "pick-open" | "pick-gone" | "not-the-starter" | "pick-moved" | "shortlist-full" | "does-not-fit" | "not-yours" | "nothing-shortlisted" | "already-voted" | "not-a-ballot" | "no-votes";
};
