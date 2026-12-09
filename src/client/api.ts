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

export type Paragraph = { text: string; page: number; example?: boolean };

export type Rule = {
  id: number;
  document: number;
  label: string;
  path: string[];
  kind: "section" | "table" | "entry" | "faq";
  citation: string;
  text: string;
  examples: string[];
  paragraphs: Paragraph[];
  pages: { page: number; image: string }[];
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
export async function upload<T>(path: string, field: string, files: File[]): Promise<T> {
  const form = new FormData();
  for (const file of files) form.append(field, file);
  const response = await fetch(path, { method: "POST", body: form });
  const data = await response.json();
  if (!response.ok) throw new CallError(data.error ?? `Request failed (${response.status})`, response.status, data);
  return data as T;
}
