// What screens use to call the server API. Errors carry the server's `{ error }`
// message and any other fields it sent (e.g. the existing Game for a duplicate).

export class CallError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: Record<string, unknown>,
  ) {
    super(message);
  }
}

export async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new CallError(data.error ?? `Request failed (${response.status})`, response.status, data);
  return data as T;
}

export type Member = { id: number; name: string; present: boolean };

export const MODES = ["competitive", "co-op", "solo"] as const;
export type Mode = (typeof MODES)[number];

export type Game = {
  id: number;
  name: string;
  minPlayers: number;
  maxPlayers: number;
  bestPlayers: number | null;
  playTime: number | null;
  complexity: number | null;
  modes: Mode[];
  /** Phone-ready strings, with a note per Expansion that changes a detail. */
  display: Display;
  expansions: Expansion[];
};

export type Display = Record<"players" | "bestPlayers" | "playTime" | "complexity" | "modes", string>;

/** Only what an Expansion changes when played with its base Game (`null` = no change), plus Modes it adds. */
export type Expansion = {
  id: number;
  gameId: number;
  name: string;
  minPlayers: number | null;
  maxPlayers: number | null;
  bestPlayers: number | null;
  playTime: number | null;
  complexity: number | null;
  modes: Mode[];
  display: Display;
};

/** Subscribe to a live-update event (server-sent events from /api/live). Returns an unsubscribe. */
export function onLive<T>(event: string, handler: (data: T) => void): () => void {
  const source = new EventSource("/api/live");
  source.addEventListener(event, (e) => handler(JSON.parse((e as MessageEvent).data)));
  return () => source.close();
}

export type Filters = {
  players: number;
  time: number | null;
  complexity: { min: number; max: number } | null;
  modes: Mode[];
};

export type Candidate = {
  game: { id: number; name: string };
  /** The Expansions the filters need ("with Homeland"). */
  expansions: { id: number; name: string }[];
  display: Display;
  notSet: ("players" | "playTime" | "complexity" | "modes")[];
};

export type Pick = {
  phase: "filtering" | "nominating" | "running" | "winner";
  starter: { id: number; name: string } | null;
  filters: Filters;
  candidates: Candidate[];
  loosen: { filter: keyof Filters; removed: number } | null;
  nominations: (Candidate & { by: { id: number; name: string } | null })[];
  way: "wheel" | "vote" | null;
  running: { candidates: Candidate[]; suggested: boolean } | null;
  wheel: { landing: number } | null;
  winner: (Candidate & { link: string }) | null;
  vote: Vote | null;
};

export type Ref = { id: number; name: string };

/** Who has voted shows live; the table, draw and rankings only once the Vote closes. */
export type Vote = {
  voted: Ref[];
  waitingFor: Ref[];
  timer: { endsAt: string } | null;
  table: { game: Ref; expansions: Ref[]; points: number }[] | null;
  draw: { between: Ref[]; drawn: Ref } | null;
  rankings: { member: Ref; games: Ref[] }[] | null;
};

export type Removal = {
  game: Game;
  goesWith: {
    expansions: { id: number; name: string }[];
    rulebooks: { id: number; name: string }[];
    threads: { id: number; question: string }[];
  };
};

export type Paragraph = { text: string; page: number; example?: boolean };

export type RuleRef = { id: number; label: string; citation: string };

export type Rule = {
  id: number;
  document: number;
  label: string;
  path: string[];
  kind: "section" | "clause" | "table" | "entry" | "faq" | "errata";
  clause: string | null;
  citation: string;
  text: string;
  examples: string[];
  paragraphs: Paragraph[];
  pages: { page: number; image: string }[];
  /** Ids of linked Rules: clause references, and faction Rules changing general ones. */
  links: { references: number[]; referencedBy: number[]; changes: number[]; changedBy: number[] };
  /** For an errata Rule: the Rule it corrects (and wins over). */
  corrects: RuleRef | null;
  /** Errata correcting this Rule; they win over its text. */
  errata: (RuleRef & { text: string })[];
};

/** A Rule found by rule search (`GET /api/games/:id/search`). */
export type FoundRule = Rule & {
  /** The reranker's score, 0–1. */
  score: number;
  from: { gameId: number | null; expansionId: number | null; name: string };
};

export type Rulebook = {
  id: number;
  gameId: number | null;
  expansionId: number | null;
  status: "importing" | "review" | "accepted" | "failed";
  problem: string | null;
  rulesFeatures: boolean;
  documents: { id: number; name: string; pages: number | null }[];
  rules: Rule[];
};

/** Upload files as a browser form (multipart), e.g. Rulebook PDFs. */
export async function upload<T>(path: string, field: string, files: File[], method = "POST"): Promise<T> {
  const form = new FormData();
  for (const file of files) form.append(field, file);
  const response = await fetch(path, { method, body: form });
  const data = await response.json();
  if (!response.ok) throw new CallError(data.error ?? `Request failed (${response.status})`, response.status, data);
  return data as T;
}
