import { TIME_LIMITS, WEIGHT_BANDS, type TimeLimit, type WeightBand } from "../../shared/find.ts";
import { MODES, type Mode } from "../../shared/library.ts";
import type { Member } from "../../shared/members.ts";
import { PLAYERS_MAX, WAYS, type PickFilters, type PickProblem, type Way } from "../../shared/pick.ts";
import { refused, type Reply, type Route } from "../http.ts";
import type { openPick, Refusal } from "./index.ts";

type Body = Record<string, unknown>;

const STATUS: Record<Refusal, number> = {
  "pick-open": 409,
  "pick-gone": 404,
  "not-the-starter": 403,
  "pick-moved": 409,
  "shortlist-full": 409,
  "does-not-fit": 409,
  "not-yours": 403,
  "nothing-shortlisted": 409,
  "already-voted": 409,
  "not-a-ballot": 409,
  "no-votes": 409,
};

const whole = (value: unknown): value is number => Number.isSafeInteger(value);

function filters({ time, weight, modes }: Body): PickFilters | null {
  if (time !== null && !TIME_LIMITS.includes(time as TimeLimit)) return null;
  if (weight !== null && !WEIGHT_BANDS.includes(weight as WeightBand)) return null;
  if (!Array.isArray(modes) || !modes.every((mode) => MODES.includes(mode))) return null;
  return { time: time as TimeLimit | null, weight: weight as WeightBand | null, modes: MODES.filter((mode) => (modes as Mode[]).includes(mode)) };
}

/** No GET: phones hear the Pick over the live connection. */
export function pickRoutes(pick: ReturnType<typeof openPick>): Route[] {
  /** `apply` answers null when it was done, and undefined when it didn't understand the body. */
  const post = (path: string, apply: (body: Body, member: Member) => Refusal | null | undefined, done = 200): Route => ({
    method: "POST",
    path,
    handle: ({ body, me }): Reply => {
      const refusal = apply(body, me.member);
      if (refusal === undefined) return refused(400, { problem: "not-understood" });
      if (refusal === null) return { status: done };
      return { status: STATUS[refusal], body: { problem: refusal } satisfies PickProblem };
    },
  });
  /** A change to the open Pick, whose id comes with it. */
  const move = (path: string, apply: (id: number, member: Member, body: Body) => Refusal | null | undefined) =>
    post(`/api/pick/${path}`, (body, member) => (whole(body.id) ? apply(body.id, member, body) : undefined));
  const game = (apply: (id: number, member: Member, gameId: number) => Refusal | null) => (id: number, member: Member, body: Body) =>
    whole(body.gameId) ? apply(id, member, body.gameId) : undefined;

  return [
    post(
      "/api/pick",
      ({ players }, member) => (whole(players) && players >= 1 && players <= PLAYERS_MAX ? pick.start(member, players) : undefined),
      201,
    ),
    move("filters", (id, member, body) => {
      const read = filters(body);
      return read ? pick.filter(id, member, read) : undefined;
    }),
    move("next", (id, member, { from }) => (from === "filters" || from === "shortlist" ? pick.next(id, member, from) : undefined)),
    move("nominate", game(pick.nominate)),
    move("withdraw", game(pick.withdraw)),
    move("suggest", (id) => pick.suggest(id)),
    move("way", (id, member, { way }) => (WAYS.includes(way as Way) ? pick.choose(id, member, way as Way) : undefined)),
    move("vote", (id, member, { picks }) => (Array.isArray(picks) && picks.every(whole) ? pick.vote(id, member, picks) : undefined)),
    move("results", (id, member) => pick.reveal(id, member)),
    move("spin", (id, member) => pick.spin(id, member)),
    move("close", (id, member) => pick.end(id, member)),
  ];
}
