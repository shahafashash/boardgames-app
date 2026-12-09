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

export type Removal = {
  game: Game;
  goesWith: {
    expansions: { id: number; name: string }[];
    rulebooks: { id: number; name: string }[];
    threads: { id: number; question: string }[];
  };
};
