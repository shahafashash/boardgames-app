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
  /**
   * When nothing fits: the filter that removed the most Games, and the filters
   * with it loosened (`to`, ready to set in one tap): cleared, or for players
   * the nearest count some Game fits.
   */
  loosen: { filter: FilterName; removed: number; to: Filters } | null;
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
  /** From Start, when the way is the Vote. */
  vote: Vote | null;
};

type Ref = { id: number; name: string };

/**
 * A Vote as every phone sees it. Who has voted shows live; how they voted
 * (the rankings and the points table) only once it closes.
 */
export type Vote = {
  /** Members who have voted, by name. */
  voted: Ref[];
  /** Present Members who have not voted yet; the Vote closes when nobody is left. Empty once closed. */
  waitingFor: Ref[];
  /** The starter's optional timer: the Vote closes when it ends. */
  timer: { endsAt: string } | null;
  /** Once closed: every candidate with its points (3/2/1 per ranking), most points first. */
  table: { game: Ref; expansions: Ref[]; points: number }[] | null;
  /** Once closed, if the most points were tied: the tied Games and the one drawn at random. */
  draw: { between: Ref[]; drawn: Ref } | null;
  /** Once closed: how each Member voted, first choice first. */
  rankings: { member: Ref; games: Ref[] }[] | null;
};

export const MAX_NOMINATIONS = 6;

export const WAYS = ["wheel", "vote"] as const;
export type Way = (typeof WAYS)[number];

/** What a way decides, stored as the Pick's outcome. */
type Outcome = {
  winner: Candidate | null;
  wheel?: { landing: number };
  /** The timer's end (ISO), and once closed, the result as phones see it. */
  vote?: { endsAt: string | null; closed?: Omit<Vote, "timer" | "waitingFor"> };
};

/**
 * How each way runs once Start has fixed the candidates (`input` is the rest
 * of what the starter sent with Start): it returns the phase the Pick moves
 * to and the outcome so far. The Wheel decides at once; the Vote runs until
 * it closes (see closeVote).
 */
const runners: Record<Way, (candidates: Candidate[], input: Record<string, unknown>) => { phase: Phase; outcome: Outcome }> = {
  wheel(candidates) {
    const landing = runtime().random();
    return { phase: "winner", outcome: { winner: candidates[Math.floor(landing * candidates.length)], wheel: { landing } } };
  },
  vote(_, input) {
    const seconds = input.timer == null ? null : wholeNumber(input.timer, "The timer in seconds", 1, MAX_TIMER_SECONDS);
    const endsAt = seconds === null ? null : new Date(runtime().now().getTime() + seconds * 1000);
    if (endsAt) runtime().at(endsAt, closeVoteIfDue);
    return { phase: "running", outcome: { winner: null, vote: { endsAt: endsAt?.toISOString() ?? null } } };
  },
};

/** The Vote's timer can be any length up to a whole evening. */
const MAX_TIMER_SECONDS = 24 * 60 * 60;

/** The most players a filter can ask for. */
const MAX_PLAYERS = 99;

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

/** When no Game fits: the filter that, on its own, rules out the most Games, and the filters with it loosened. */
function loosenFor(filters: Filters, games: Game[]): Pick["loosen"] {
  let best: { filter: FilterName; removed: number } | null = null;
  for (const check of checks(filters)) {
    const removed = games.filter((g) => !fittingCombination(g, g.expansions, (p) => check.fits(p) !== false)).length;
    if (removed > 0 && (best === null || removed > best.removed)) best = { filter: check.filter, removed };
  }
  if (best === null) return null;
  const to = best.filter === "players" ? { ...filters, players: nearestPlayers(filters, games) } : { ...filters, [best.filter]: CLEARED[best.filter] };
  return { ...best, to };
}

const CLEARED = { time: null, complexity: null, modes: [] } as const;

/**
 * The player count closest to the filter's (fewer first on a tie) at which some
 * Game passes every filter, or else at which some Game passes the players filter.
 */
function nearestPlayers(filters: Filters, games: Game[]): number {
  const counts = Array.from({ length: MAX_PLAYERS }, (_, i) => i + 1).sort(
    (a, b) => Math.abs(a - filters.players) - Math.abs(b - filters.players) || a - b,
  );
  const passesAll = counts.find((players) => candidatesFor({ ...filters, players }, games).length > 0);
  if (passesAll !== undefined) return passesAll;
  const fits = (players: number) => {
    const check = checks({ ...filters, players }).find((c) => c.filter === "players")!;
    return games.some((g) => fittingCombination(g, g.expansions, (p) => check.fits(p) !== false));
  };
  return counts.find(fits) ?? filters.players;
}


function wholeNumber(value: unknown, what: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new ApiError(400, `${what} must be a whole number from ${min} to ${max}`);
  }
  return value;
}

function cleanFilters(input: Record<string, unknown>, defaults: Filters): Filters {
  const players = input.players === undefined ? defaults.players : wholeNumber(input.players, "Players", 1, MAX_PLAYERS);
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

/** The open Pick's row; a Vote that is due to close closes first. */
function openRow(): PickRow | undefined {
  const row = readOpenRow();
  if (row && voteIsDue(row)) {
    closeVote(row);
    return readOpenRow();
  }
  return row;
}

function readOpenRow(): PickRow | undefined {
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
    vote: outcome?.vote ? toVote(row, outcome.vote) : null,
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
export function startRunning(member: Member, input: Record<string, unknown>): Pick {
  const row = requireOpenRow();
  requireStarter(row, member);
  const { way } = input;
  if (!WAYS.includes(way as Way)) throw new ApiError(400, `Choose ${WAYS.join(" or ")}`);
  const run = runners[way as Way];
  if (row.phase === "filtering") throw new ApiError(409, "Set the filters first");
  if (row.phase !== "nominating") throw new ApiError(409, "The Pick has already started");

  const pick = toPick(row);
  const suggested = pick.nominations.length === 0;
  const candidates = suggested ? suggest(pick.candidates) : pick.nominations.map(({ by: _, ...candidate }) => candidate);
  if (candidates.length === 0) throw new ApiError(409, "No Game fits the filters; loosen them first");

  const { phase, outcome } = run(candidates, input);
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

// ---- Vote ----

type RankingRow = { member_id: number; member_name: string; games: string };

function rankingRows(pickId: number): RankingRow[] {
  return runtime()
    .storage.prepare(
      `SELECT r.member_id, m.name AS member_name, r.games
       FROM ranking r JOIN member m ON m.id = r.member_id WHERE r.pick_id = ? ORDER BY m.name COLLATE NOCASE`,
    )
    .all(pickId) as RankingRow[];
}

function voteOf(row: PickRow): NonNullable<Outcome["vote"]> | undefined {
  return row.outcome === null ? undefined : (JSON.parse(row.outcome) as Outcome).vote;
}

function toVote(row: PickRow, vote: NonNullable<Outcome["vote"]>): Vote {
  const timer = vote.endsAt === null ? null : { endsAt: vote.endsAt };
  if (vote.closed) return { ...vote.closed, waitingFor: [], timer };
  const voted = rankingRows(row.id).map((r) => ({ id: r.member_id, name: r.member_name }));
  const waitingFor = listMembers()
    .filter((m) => m.present && !voted.some((v) => v.id === m.id))
    .map(ref);
  return { voted, waitingFor, timer, table: null, draw: null, rankings: null };
}

/** An open Vote closes once every present Member has voted, or its timer has ended. */
function voteIsDue(row: PickRow): boolean {
  const vote = row.phase === "running" ? voteOf(row) : undefined;
  if (!vote) return false;
  if (vote.endsAt !== null && runtime().now().getTime() >= Date.parse(vote.endsAt)) return true;
  const { voted, waitingFor } = toVote(row, vote);
  return voted.length > 0 && waitingFor.length === 0;
}

/** For the timer: close the Vote if it is due (reading the Pick does it), telling every phone. */
function closeVoteIfDue() {
  try {
    openRow();
  } catch (error) {
    console.error("Could not close the Vote", error);
  }
}

/** Points for a first, second and third choice. */
const POINTS = [3, 2, 1];

/**
 * Close the Vote: count 3/2/1 points per ranking (Members who did not vote
 * are left out), and declare the Game with the most points the winner. A tie
 * is broken by a random draw, kept for every phone to show.
 */
function closeVote(row: PickRow): void {
  const vote = voteOf(row)!;
  const candidates = JSON.parse(row.candidates!) as Candidate[];
  const rankings = rankingRows(row.id).map((r) => ({
    member: { id: r.member_id, name: r.member_name },
    games: JSON.parse(r.games) as number[],
  }));
  const points = new Map(candidates.map((c) => [c.game.id, 0]));
  for (const { games } of rankings) games.forEach((id, place) => points.set(id, points.get(id)! + POINTS[place]));
  const table = candidates
    .map((c) => ({ game: c.game, expansions: c.expansions, points: points.get(c.game.id)! }))
    .sort((a, b) => b.points - a.points);
  const tied = table.filter((t) => t.points === table[0].points);
  const drawn = tied.length === 1 ? tied[0] : tied[Math.floor(runtime().random() * tied.length)];
  const byId = (id: number) => candidates.find((c) => c.game.id === id)!.game;
  const outcome: Outcome = {
    winner: candidates.find((c) => c.game.id === drawn.game.id)!,
    vote: {
      endsAt: vote.endsAt,
      closed: {
        voted: rankings.map((r) => r.member),
        table,
        draw: tied.length === 1 ? null : { between: tied.map((t) => t.game), drawn: drawn.game },
        rankings: rankings.map((r) => ({ member: r.member, games: r.games.map(byId) })),
      },
    },
  };
  runtime()
    .storage.prepare("UPDATE pick SET phase = 'winner', outcome = ? WHERE id = ?")
    .run(JSON.stringify(outcome), row.id);
  changed();
}

function requireRunningVote(): PickRow {
  const row = requireOpenRow();
  if (row.way !== "vote") throw new ApiError(409, "No Vote is running");
  if (row.phase !== "running") throw new ApiError(409, "The Vote has closed");
  return row;
}

/**
 * A present Member ranks their top 3 candidates (all of them if there are
 * fewer), first choice first. Voting again before the Vote closes replaces
 * the earlier ranking. Every phone sees who has voted; nobody sees how.
 */
export function rank(member: Member, games: unknown): Pick {
  const row = requireRunningVote();
  const candidates = (JSON.parse(row.candidates!) as Candidate[]).map((c) => c.game.id);
  const needed = Math.min(POINTS.length, candidates.length);
  if (
    !Array.isArray(games) ||
    games.length !== needed ||
    new Set(games).size !== games.length ||
    games.some((g) => !candidates.includes(g))
  ) {
    throw new ApiError(400, `Rank ${needed} different candidates, first choice first`);
  }
  runtime()
    .storage.prepare(
      `INSERT INTO ranking (pick_id, member_id, games) VALUES (?, ?, ?)
       ON CONFLICT (pick_id, member_id) DO UPDATE SET games = excluded.games`,
    )
    .run(row.id, member.id, JSON.stringify(games));
  return changed()!;
}

/** The Member's own ranking in the open Pick's Vote, or null if they have not voted. */
export function myRanking(member: Member): Ref[] | null {
  const row = openRow();
  if (!row || row.way !== "vote" || !row.candidates) return null;
  const mine = rankingRows(row.id).find((r) => r.member_id === member.id);
  if (!mine) return null;
  const candidates = JSON.parse(row.candidates) as Candidate[];
  return (JSON.parse(mine.games) as number[]).map((id) => candidates.find((c) => c.game.id === id)!.game);
}

/** The starter closes the Vote before everyone has voted. */
export function closeVoteNow(member: Member): Pick {
  const row = requireRunningVote();
  requireStarter(row, member);
  closeVote(row);
  return currentPick()!;
}
