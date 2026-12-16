// The Pick: the group deciding which Game to play next. What the laptop tells every phone about it,
// as the live topic "pick".
import { ANY, fit, type DetailFilters, type Found } from "./find.ts";
import type { Game, GameDetails } from "./library.ts";
import type { Member } from "./members.ts";

/** The steps after Players, in order. A Pick moves forward only. */
export type Step = "filters" | "shortlist" | "way" | "wheel";

/** How the choice is made. */
export const WAYS = ["wheel"] as const;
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

/** A nomination. `by` is null when the app suggested it. */
export type Nomination = Found & { by: Member | null };

export type OnWheel = { id: number; name: string };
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
};

export type EndedPick = { id: number; startedBy: string; startedAt: string; endedAt: string } & (
  | { outcome: "closed" }
  | {
      outcome: "won";
      way: Way;
      spin: Spin;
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
  problem: "pick-open" | "pick-gone" | "not-the-starter" | "pick-moved" | "shortlist-full" | "does-not-fit" | "not-yours" | "nothing-shortlisted";
};
