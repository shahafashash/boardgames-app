import "server-only";
import { MODES, display, fittingCombination, type Display, type Mode, type Played } from "./combinations";
import { ApiError } from "./http";
import { listGames, type Game } from "./library";
import { publish } from "./live";
import { listMembers, tonight, type Member } from "./members";
import { runtime } from "./runtime";

// A Pick: the group deciding which Game to play next. At most one is open per
// Game Night; it goes filtering → nominating → running (Wheel | Vote) →
// winner, and is deleted once the group is done with the winner. Every
// change is pushed to every phone as a `pick` event with the whole Pick.

export type Phase = "filtering" | "nominating" | "running" | "winner";

/** What the group is in the mood for. `null` / no Modes = any. */
export type Filters = {
  players: number;
  time: number | null; // minutes available
  complexity: { min: number; max: number } | null;
  modes: Mode[];
};
type FilterName = keyof Filters;

/** A detail a filter checks, as Game details name it. */
type Detail = "players" | "playTime" | "complexity" | "modes";

/** A base Game that fits the filters, played with the Expansions it needs. */
export type Candidate = {
  game: { id: number; name: string };
  expansions: { id: number; name: string }[];
  /** The Game as played with those Expansions. */
  display: Display;
  /** Details a filter could not check because they are "not set". */
  notSet: Detail[];
};

export type Pick = {
  phase: Phase;
  starter: { id: number; name: string } | null;
  filters: Filters;
  /** Every base Game that fits the filters, by name. */
  candidates: Candidate[];
  /** When nothing fits: the filter that removed the most Games, to offer loosening it. */
  loosen: { filter: FilterName; removed: number } | null;
  /** The shortlist, in the order nominated (at most 6). */
  nominations: (Candidate & { by: { id: number; name: string } | null })[];
  /** How the Pick runs, fixed at Start. */
  way: Way | null;
  /** From Start: what the Wheel or Vote runs over, and whether the app suggested it (nobody nominated). */
  running: { candidates: Candidate[]; suggested: boolean } | null;
  /** The spin, decided on the server: where in [0, 1) the Wheel stops; candidate i owns [i/n, (i+1)/n). */
  wheel: { landing: number } | null;
  /** The chosen Game, with the Expansions it needs and a link to its page. */
  winner: (Candidate & { link: string }) | null;
};

export const MAX_NOMINATIONS = 6;

export const WAYS = ["wheel", "vote"] as const;
export type Way = (typeof WAYS)[number];

/** What a way decides, stored as the Pick's outcome. */
type Outcome = { winner: Candidate | null; wheel?: { landing: number } };

/**
 * How each way runs once Start has fixed the candidates: it returns the
 * phase the Pick moves to and the outcome so far. The Wheel decides at once.
 * The Vote (#25) goes here too: it moves to "running" with no winner yet,
 * and declares the winner when it closes.
 */
const runners: Partial<Record<Way, (candidates: Candidate[]) => { phase: Phase; outcome: Outcome }>> = {
  wheel(candidates) {
    const landing = runtime().random();
    return { phase: "winner", outcome: { winner: candidates[Math.floor(landing * candidates.length)], wheel: { landing } } };
  },
};

// ---- Filters ----

const ref = (x: { id: number; name: string }) => ({ id: x.id, name: x.name });

/** Each filter's check on a Game as played, or undefined if the filter is not in use. */
function checks(filters: Filters): { filter: FilterName; detail: Detail; fits: (p: Played) => boolean | "not set" }[] {
  const { players, time, complexity, modes } = filters;
  const all = [
    { filter: "players" as const, detail: "players" as const, fits: (p: Played) => p.minPlayers <= players && players <= p.maxPlayers },
    time === null
      ? undefined
      : { filter: "time" as const, detail: "playTime" as const, fits: (p: Played) => (p.playTime === null ? "not set" : p.playTime <= time) },
    complexity === null
      ? undefined
      : {
          filter: "complexity" as const,
          detail: "complexity" as const,
          fits: (p: Played) =>
            p.complexity === null ? "not set" : complexity.min <= p.complexity && p.complexity <= complexity.max,
        },
    modes.length === 0
      ? undefined
      : {
          filter: "modes" as const,
          detail: "modes" as const,
          fits: (p: Played) => (p.modes.length === 0 ? "not set" : p.modes.some((m) => modes.includes(m))),
        },
  ];
  return all.filter((c) => c !== undefined);
}

function candidateFor(game: Game, filters: Filters): Candidate | undefined {
  const used = checks(filters);
  const match = fittingCombination(game, game.expansions, (played) => used.every((c) => c.fits(played) !== false));
  if (!match) return undefined;
  return {
    game: ref(game),
    expansions: match.expansions.map(ref),
    display: display(match.played),
    notSet: used.filter((c) => c.fits(match.played) === "not set").map((c) => c.detail),
  };
}

function candidatesFor(filters: Filters, games = listGames()): Candidate[] {
  return games.map((g) => candidateFor(g, filters)).filter((c) => c !== undefined);
}

/** When no Game fits: the filter that, on its own, rules out the most Games. */
function loosenFor(filters: Filters, games: Game[]): Pick["loosen"] {
  let best: Pick["loosen"] = null;
  for (const check of checks(filters)) {
    const removed = games.filter((g) => !fittingCombination(g, g.expansions, (p) => check.fits(p) !== false)).length;
    if (removed > 0 && (best === null || removed > best.removed)) best = { filter: check.filter, removed };
  }
  return best;
}

function wholeNumber(value: unknown, what: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new ApiError(400, `${what} must be a whole number from ${min} to ${max}`);
  }
  return value;
}

function cleanFilters(input: Record<string, unknown>, defaults: Filters): Filters {
  const players = input.players === undefined ? defaults.players : wholeNumber(input.players, "Players", 1, 99);
  const time = input.time == null ? null : wholeNumber(input.time, "Time available in minutes", 1, 24 * 60);
  let complexity: Filters["complexity"] = null;
  if (input.complexity != null) {
    const range = input.complexity as { min?: unknown; max?: unknown };
    const min = wholeNumber(range.min ?? 1, "The lowest complexity", 1, 5);
    const max = wholeNumber(range.max ?? 5, "The highest complexity", 1, 5);
    if (max < min) throw new ApiError(400, "The highest complexity is below the lowest");
    complexity = { min, max };
  }
  const modes = input.modes ?? [];
  if (!Array.isArray(modes) || modes.some((m) => !MODES.includes(m))) {
    throw new ApiError(400, `Modes are ${MODES.join(", ")}`);
  }
  return { players, time, complexity, modes: MODES.filter((m) => modes.includes(m)) };
}

// ---- Storage ----

type PickRow = {
  id: number;
  phase: Phase;
  starter_id: number | null;
  starter_name: string | null;
  filters: string;
  way: Way | null;
  candidates: string | null;
  suggested: number;
  outcome: string | null;
};

function openRow(): PickRow | undefined {
  return runtime()
    .storage.prepare(
      `SELECT p.*, m.name AS starter_name
       FROM pick p LEFT JOIN member m ON m.id = p.starter_id WHERE p.game_night = ?`,
    )
    .get(tonight()) as PickRow | undefined;
}

function requireOpenRow(): PickRow {
  const row = openRow();
  if (!row) throw new ApiError(404, "No Pick is open; start one");
  return row;
}

function requireStarter(row: PickRow, member: Member) {
  if (row.starter_id !== member.id) throw new ApiError(403, "Only the Member who started the Pick can do that");
}

type NominationRow = { game_id: number; member_id: number | null; member_name: string | null };

function nominationRows(pickId: number): NominationRow[] {
  return runtime()
    .storage.prepare(
      `SELECT n.game_id, n.member_id, m.name AS member_name
       FROM nomination n LEFT JOIN member m ON m.id = n.member_id WHERE n.pick_id = ? ORDER BY n.rowid`,
    )
    .all(pickId) as NominationRow[];
}

function toPick(row: PickRow): Pick {
  const filters = JSON.parse(row.filters) as Filters;
  const games = listGames();
  const candidates = candidatesFor(filters, games);
  const nominations = nominationRows(row.id).flatMap((n) => {
    const candidate = candidates.find((c) => c.game.id === n.game_id);
    const by = n.member_id === null ? null : { id: n.member_id, name: n.member_name! };
    return candidate ? [{ ...candidate, by }] : [];
  });
  const outcome = row.outcome === null ? null : (JSON.parse(row.outcome) as Outcome);
  return {
    phase: row.phase,
    starter: row.starter_id === null ? null : { id: row.starter_id, name: row.starter_name! },
    filters,
    candidates,
    loosen: candidates.length === 0 ? loosenFor(filters, games) : null,
    nominations,
    way: row.way,
    running: row.candidates === null ? null : { candidates: JSON.parse(row.candidates), suggested: row.suggested === 1 },
    wheel: outcome?.wheel ?? null,
    winner: outcome?.winner ? { ...outcome.winner, link: `/library/${outcome.winner.game.id}` } : null,
  };
}

/** The open Pick, as every phone sees it, or null. */
export function currentPick(): Pick | null {
  const row = openRow();
  return row ? toPick(row) : null;
}

/** After every change: push the Pick to every phone, and return it. */
function changed(): Pick | null {
  const pick = currentPick();
  publish("pick", { pick });
  return pick;
}

// ---- Actions ----

/** Start a Pick, or join the one already open. */
export function startPick(starter: Member): { pick: Pick; started: boolean } {
  const open = openRow();
  if (open && open.phase !== "winner") return { pick: toPick(open), started: false };
  const storage = runtime().storage;
  // A finished Pick still on the winner screen, or one left open on an earlier Game Night, goes.
  storage.prepare("DELETE FROM pick").run();
  const filters: Filters = {
    players: listMembers().filter((m) => m.present).length,
    time: null,
    complexity: null,
    modes: [],
  };
  storage
    .prepare("INSERT INTO pick (game_night, starter_id, phase, filters) VALUES (?, ?, 'filtering', ?)")
    .run(tonight(), starter.id, JSON.stringify(filters));
  return { pick: changed()!, started: true };
}

/** The starter sets the filters; Members can then nominate from what fits. */
export function setFilters(member: Member, input: Record<string, unknown>): Pick {
  const row = requireOpenRow();
  requireStarter(row, member);
  if (row.phase !== "filtering" && row.phase !== "nominating") throw new ApiError(409, "The Pick has already started");
  const filters = cleanFilters(input, JSON.parse(row.filters));
  const fitting = new Set(candidatesFor(filters).map((c) => c.game.id));
  const storage = runtime().storage;
  storage.prepare("UPDATE pick SET filters = ?, phase = 'nominating' WHERE id = ?").run(JSON.stringify(filters), row.id);
  for (const n of nominationRows(row.id)) {
    if (!fitting.has(n.game_id)) {
      storage.prepare("DELETE FROM nomination WHERE pick_id = ? AND game_id = ?").run(row.id, n.game_id);
    }
  }
  return changed()!;
}

function requireNominating(): PickRow {
  const row = requireOpenRow();
  if (row.phase === "filtering") throw new ApiError(409, "Wait for the filters to be set");
  if (row.phase !== "nominating") throw new ApiError(409, "The Pick has already started");
  return row;
}

/** A present Member nominates a candidate that fits the filters. Nominating it again changes nothing. */
export function nominate(member: Member, gameId: unknown): Pick {
  const row = requireNominating();
  const pick = toPick(row);
  if (pick.nominations.some((n) => n.game.id === gameId)) return pick;
  if (!pick.candidates.some((c) => c.game.id === gameId)) {
    throw new ApiError(409, "Only a Game that fits the filters can be nominated");
  }
  if (pick.nominations.length >= MAX_NOMINATIONS) {
    throw new ApiError(409, `There are already ${MAX_NOMINATIONS} nominations`);
  }
  runtime()
    .storage.prepare("INSERT INTO nomination (pick_id, game_id, member_id) VALUES (?, ?, ?)")
    .run(row.id, gameId as number, member.id);
  return changed()!;
}

/**
 * The starter chooses Wheel or Vote and taps Start, fixing the way and the
 * candidates: the nominations, or if there are none, up to 6 the app
 * suggests at random from what fits.
 */
export function startRunning(member: Member, way: unknown): Pick {
  const row = requireOpenRow();
  requireStarter(row, member);
  if (!WAYS.includes(way as Way)) throw new ApiError(400, `Choose ${WAYS.join(" or ")}`);
  const run = runners[way as Way];
  if (!run) throw new ApiError(400, `The ${way} is not available yet`);
  if (row.phase === "filtering") throw new ApiError(409, "Set the filters first");
  if (row.phase !== "nominating") throw new ApiError(409, "The Pick has already started");

  const pick = toPick(row);
  const suggested = pick.nominations.length === 0;
  const candidates = suggested ? suggest(pick.candidates) : pick.nominations.map(({ by: _, ...candidate }) => candidate);
  if (candidates.length === 0) throw new ApiError(409, "No Game fits the filters; loosen them first");

  const { phase, outcome } = run(candidates);
  runtime()
    .storage.prepare("UPDATE pick SET way = ?, candidates = ?, suggested = ?, phase = ?, outcome = ? WHERE id = ?")
    .run(way as Way, JSON.stringify(candidates), suggested ? 1 : 0, phase, JSON.stringify(outcome), row.id);
  return changed()!;
}

/** Up to 6 of the candidates, drawn at random. */
function suggest(candidates: Candidate[]): Candidate[] {
  const left = [...candidates];
  const drawn: Candidate[] = [];
  while (drawn.length < MAX_NOMINATIONS && left.length > 0) {
    drawn.push(...left.splice(Math.floor(runtime().random() * left.length), 1));
  }
  return drawn;
}

/** Done with the winner (or giving up on the Pick): it is gone, nothing is kept. Any present Member may. */
export function closePick(): null {
  runtime().storage.prepare("DELETE FROM pick").run();
  publish("pick", { pick: null });
  return null;
}

/** Withdraw a nomination. Any present Member may. */
export function withdraw(gameId: number): Pick {
  const row = requireNominating();
  runtime().storage.prepare("DELETE FROM nomination WHERE pick_id = ? AND game_id = ?").run(row.id, gameId);
  return changed()!;
}
