// Pick: the one open Pick, from Players to Result. The starter moves it on; anyone nominates; the
// laptop draws the Wheel's winner and puts it on the table once every phone has seen the spin, or
// the Vote's winner as soon as the results are shown.
//
// `state(me)` is what the live topic "pick" says to one Member. No ballot is in it, their own
// included, until the starter has shown the results.
import { randomInt } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { combine } from "../../shared/expansions.ts";
import { fit, find, NOTHING } from "../../shared/find.ts";
import type { Member } from "../../shared/members.ts";
import {
  ballotSize,
  SHORTLIST_MAX,
  SPIN_MS,
  whyNot,
  type Ballot,
  type EndedPick,
  type OnWheel,
  type OpenPick,
  type PickFilters,
  type PickProblem,
  type PickState,
  type Results,
  type Spin,
  type Step,
  type Way,
} from "../../shared/pick.ts";
import type { Migration } from "../db.ts";
import type { openLibrary } from "../library/index.ts";
import type { openNowPlaying } from "../now-playing/index.ts";

export const pickMigrations: Migration[] = [
  // At most one row: the open Pick and the last one. No other history is kept.
  { id: "pick-1", sql: "CREATE TABLE pick (id INTEGER PRIMARY KEY CHECK (id = 1), state TEXT NOT NULL)" },
  { id: "pick-no-weight", sql: "UPDATE pick SET state = json_remove(state, '$.open.weight', '$.last.played.weight')" },
];

/** How long "tonight" lasts: an older Pick, open or ended, is forgotten. */
const TONIGHT_MS = 8 * 60 * 60 * 1000;
/** The Game goes on the table a moment after the Wheel has stopped, not while it turns. */
const SETTLE_MS = SPIN_MS + 500;
/** How many Games the app suggests when nobody nominates. */
const SUGGESTIONS = 4;

type Open = PickFilters & {
  id: number;
  starter: Member;
  startedAt: number;
  players: number;
  step: Step;
  way: Way | null;
  nominations: { gameId: number; by: Member | null }[];
  spin: (Spin & { at: number }) | null;
  /** In the order they were locked. Leaves this module only as `results`. */
  ballots: Ballot[];
  results: Results | null;
};

/** `count` is how many Picks there have been, so that no two share an id. */
type Stored = { count: number; open: Open | null; last: EndedPick | null };

export type Refusal = PickProblem["problem"];

export type PickOptions = {
  library: ReturnType<typeof openLibrary>;
  nowPlaying: ReturnType<typeof openNowPlaying>;
  /** Draws one of `candidates`, each as likely as the others. */
  draw?: (candidates: number) => number;
  spinMs?: number;
  /** Called when the Pick moves on by itself. */
  changed: () => void;
};

export function openPick(db: DatabaseSync, now: () => Date, { library, nowPlaying, draw = randomInt, spinMs = SETTLE_MS, changed }: PickOptions) {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const tonight = (at: number) => now().getTime() - at < TONIGHT_MS;

  function read(): Stored {
    const row = db.prepare("SELECT state FROM pick").get();
    const stored: Stored = row ? JSON.parse(String(row.state)) : { count: 0, open: null, last: null };
    return {
      count: stored.count,
      open: stored.open && tonight(stored.open.startedAt) ? stored.open : null,
      last: stored.last && tonight(Date.parse(stored.last.endedAt)) ? stored.last : null,
    };
  }

  const write = (stored: Stored) =>
    void db.prepare("INSERT INTO pick (id, state) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET state = excluded.state").run(JSON.stringify(stored));

  const wanted = (open: Open) => ({ ...NOTHING, players: open.players, time: open.time, modes: open.modes });
  const fitting = (open: Open) => find(library.list(), wanted(open), new Set());

  const ended = (open: Open) => ({
    id: open.id,
    startedBy: open.starter.name,
    startedAt: new Date(open.startedAt).toISOString(),
    endedAt: now().toISOString(),
  });

  /** The nominated Games, as named now. */
  function nominated(open: Open): OnWheel[] {
    const games = library.list();
    return open.nominations.map(({ gameId }) => ({ id: gameId, name: games.find((one) => one.id === gameId)!.name }));
  }

  function count(open: Open): Results {
    const way = open.way as Results["way"];
    // The favourite of a ranked ballot gets 3, the next 2, the next 1.
    const worth = (place: number) => (way === "ranked" ? 3 - place : 1);
    const score = (gameId: number) =>
      open.ballots.reduce((sum, { picks }) => sum + (picks.includes(gameId) ? worth(picks.indexOf(gameId)) : 0), 0);
    const rows = nominated(open)
      .map((game) => ({ ...game, score: score(game.id) }))
      .sort((a, b) => b.score - a.score);
    const top = rows.filter((row) => row.score === rows[0]!.score).map((row) => row.id);
    return { way, rows, ballots: open.ballots, tied: top.length > 1 ? top : [] };
  }

  /** The spin is over. */
  function settle() {
    const stored = read();
    const open = stored.open;
    if (!open?.spin) return;
    win(stored, open, open.spin.wheel[open.spin.land]!);
    write(stored);
  }

  /** The winner goes on the table and the Pick is done. The caller saves `stored`. */
  function win(stored: Stored, open: Open, winner: OnWheel) {
    // It is shortlisted, so it can't have been removed.
    const game = library.find(winner.id)!;
    const needs = fit(game, wanted(open))?.needs ?? [];
    const before = nowPlaying.get()?.game;
    nowPlaying.put(
      game.id,
      needs.map((expansion) => expansion.id),
    );
    stored.open = null;
    stored.last = {
      ...ended(open),
      outcome: "won",
      way: open.way!,
      spin: open.spin && { wheel: open.spin.wheel, land: open.spin.land },
      results: open.results,
      winner,
      played: combine(game, needs),
      needs: needs.map((expansion) => expansion.name),
      replaced: before && before.id !== game.id ? before.name : null,
    };
  }

  function settleIn(ms: number) {
    timer = setTimeout(() => {
      settle();
      changed();
    }, ms);
  }

  // The app stopped while the Wheel was turning: the draw stands.
  if (read().open?.spin) settle();

  /**
   * One change to the open Pick `id`, or why not. `as` is the Member when only the starter may
   * make it; `at` is the step it belongs to.
   */
  function move(id: number, { as, at }: { as?: Member; at?: Step }, change: (open: Open, stored: Stored) => Refusal | void): Refusal | null {
    const stored = read();
    const open = stored.open;
    if (!open || open.id !== id) return "pick-gone";
    if (as && as.id !== open.starter.id) return "not-the-starter";
    if (at && open.step !== at) return "pick-moved";
    const refused = change(open, stored);
    if (refused) return refused;
    write(stored);
    return null;
  }

  function view(open: Open, me: Member): OpenPick {
    const games = library.list();
    const found = find(games, wanted(open), new Set());
    const offered = new Set(found.map((one) => one.game.id));
    const { nominations, ballots, spin, startedAt: _, ...rest } = open;
    return {
      ...rest,
      vote: { locked: ballots.length, mine: ballots.some(({ by }) => by.id === me.id) },
      fitting: found,
      leftOut: games.filter((game) => !offered.has(game.id)).map((game) => ({ name: game.name, why: whyNot(game, wanted(open)) })),
      // A Game that changed since it was nominated stays, fitting or not.
      shortlist: nominations.map(({ gameId, by }) => {
        const game = games.find((one) => one.id === gameId)!;
        return { game, ...(fit(game, wanted(open)) ?? { needs: [], unsure: [] }), by };
      }),
      spin: spin && { wheel: spin.wheel, land: spin.land },
    };
  }

  return {
    state(me: Member): PickState {
      const { open, last } = read();
      return { open: open && view(open, me), last, games: library.list().length };
    },

    start(starter: Member, players: number): Refusal | null {
      const stored = read();
      if (stored.open) return "pick-open";
      const id = stored.count + 1;
      const open: Open = { id, starter, startedAt: now().getTime(), players, time: null, modes: [], step: "filters", way: null, nominations: [], spin: null, ballots: [], results: null };
      write({ ...stored, count: id, open });
      return null;
    },

    filter: (id: number, as: Member, filters: PickFilters) => move(id, { as, at: "filters" }, (open) => void Object.assign(open, filters)),

    /** From the step the starter saw, so that a second tap doesn't skip one. */
    next: (id: number, as: Member, from: "filters" | "shortlist") =>
      move(id, { as, at: from }, (open) => {
        if (from === "shortlist" && !open.nominations.length) return "nothing-shortlisted";
        open.step = from === "filters" ? "shortlist" : "way";
      }),

    nominate: (id: number, by: Member, gameId: number) =>
      move(id, { at: "shortlist" }, (open) => {
        // Somebody was quicker: it is on the list, which is what was asked.
        if (open.nominations.some((one) => one.gameId === gameId)) return;
        if (open.nominations.length >= SHORTLIST_MAX) return "shortlist-full";
        if (!fitting(open).some((one) => one.game.id === gameId)) return "does-not-fit";
        open.nominations.push({ gameId, by });
      }),

    /** A Member takes back their own; a suggestion is nobody's, so the starter may. */
    withdraw: (id: number, by: Member, gameId: number) =>
      move(id, { at: "shortlist" }, (open) => {
        const nomination = open.nominations.find((one) => one.gameId === gameId);
        if (!nomination) return;
        if ((nomination.by ?? open.starter).id !== by.id) return "not-yours";
        open.nominations.splice(open.nominations.indexOf(nomination), 1);
      }),

    /** Only while nobody has nominated: some of the Games that fit, drawn from all of them. */
    suggest: (id: number) =>
      move(id, { at: "shortlist" }, (open) => {
        if (open.nominations.length) return;
        const left = fitting(open).map((one) => one.game.id);
        while (left.length && open.nominations.length < SUGGESTIONS) open.nominations.push({ gameId: left.splice(draw(left.length), 1)[0]!, by: null });
      }),

    choose: (id: number, as: Member, way: Way) =>
      move(id, { as, at: "way" }, (open) => {
        open.way = way;
        open.step = way === "wheel" ? "wheel" : "vote";
      }),

    /** One ballot each, and it stays as it is. */
    vote: (id: number, by: Member, picks: number[]) =>
      move(id, { at: "vote" }, (open) => {
        if (open.ballots.some((one) => one.by.id === by.id)) return "already-voted";
        const listed = new Set(open.nominations.map((one) => one.gameId));
        const size = ballotSize(open.way!, listed.size);
        if (picks.length !== size || new Set(picks).size !== size || !picks.every((gameId) => listed.has(gameId))) return "not-a-ballot";
        open.ballots.push({ by, picks });
      }),

    /** The starter's word: every ballot is shown, and one winner goes straight on the table. */
    reveal: (id: number, as: Member) =>
      move(id, { as, at: "vote" }, (open, stored) => {
        if (!open.ballots.length) return "no-votes";
        open.results = count(open);
        const { rows, tied } = open.results;
        if (tied.length) open.step = "results";
        else win(stored, open, { id: rows[0]!.id, name: rows[0]!.name });
      }),

    spin(id: number, as: Member) {
      const refused = move(id, { as }, (open) => {
        // The Wheel way's one spin, or the tie of a Vote.
        const tied = open.step === "results" ? open.results!.tied : null;
        if (!tied && (open.step !== "wheel" || open.spin)) return "pick-moved";
        const wheel = nominated(open).filter((game) => !tied || tied.includes(game.id));
        open.step = "wheel";
        open.spin = { wheel, land: draw(wheel.length), at: now().getTime() };
      });
      if (!refused) settleIn(spinMs);
      return refused;
    },

    /** Ends it with nothing chosen. Once the Wheel is turning there is a winner. */
    end: (id: number, as: Member) =>
      move(id, { as }, (open, stored) => {
        if (open.spin) return "pick-moved";
        stored.last = { ...ended(open), outcome: "closed" };
        stored.open = null;
      }),

    /** Whether the open Pick has nominated this Game. */
    shortlisted: (gameId: number) => !!read().open?.nominations.some((one) => one.gameId === gameId),

    close: () => clearTimeout(timer),
  };
}
