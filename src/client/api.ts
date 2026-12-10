// What screens use to call the server API. Errors carry the server's `{ error }`
// message and any other fields it sent (e.g. the existing Game for a duplicate).

import type { SketchContent, SketchKindName } from "@/sketch/kinds";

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
  /** Rule search and Questions are on: the Rulebook's outline has been accepted. */
  rulesFeatures: boolean;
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
  /** The Expansion's Rulebook has been accepted, so it can be in play for search and Questions. */
  rulesFeatures: boolean;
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
  /** When nothing fits: the filter that removed the most, and the filters with it loosened (`to`). */
  loosen: { filter: keyof Filters; removed: number; to: Filters } | null;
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
  kind: "heading" | "clause" | "table" | "entry" | "faq" | "errata";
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
  /** Milliseconds each step of the last import took; `embed` is null until embedded. */
  timing: { extract: number; build: number; link: number; embed: number | null } | null;
};

/** A Rule as an answer shows it: label + pages (each opens its page image), with errata that win over it. */
export type AnswerRule = {
  id: number;
  label: string;
  citation: string;
  pages: { page: number; image: string }[];
  from: { gameId: number | null; expansionId: number | null; name: string };
  errata: (RuleRef & { text: string })[];
};

export type Question = {
  id: number;
  /** The Thread it opened or follows up in. */
  threadId: number;
  gameId: number;
  expansions: { id: number; name: string }[];
  member: { id: number | null; name: string };
  question: string;
  askedAt: string;
  status: "waiting" | "searching" | "answering" | "answered" | "failed";
  /** While waiting: how many Questions are answered first. */
  waitingBehind: number | null;
  problem: string | null;
  /** The quote and answer so far, while it streams in. */
  partial: { quote: string; answer: string } | null;
  rules: AnswerRule[] | null;
  answer: {
    quote: string;
    answer: string;
    /** The Rules it rests on; for a decline, the closest Rules. */
    cited: AnswerRule[];
    answerable: boolean;
    askBack: string;
    /** Shown as "Not from the Rulebook". */
    suggestion: string;
    visual: { kind: "none" | "flowchart" | "scene" | "anatomy" | "grid"; brief: string };
    quoteFound: boolean | null;
    rejectedCitations: unknown[];
  } | null;
  /** The Sketch under the answer, shown after it; null when none was chosen or asked for. */
  sketch: Sketch | null;
  /** Set while a Member says the answer is wrong: show it with a warning. */
  flag: { member: { id: number | null; name: string }; flaggedAt: string; note: string | null } | null;
  /** "May be out of date": cited Rules that changed or were removed since it was asked; the answer is kept as it was. */
  outOfDate: {
    rules: { id: number; label: string; citation: string; change: "changed" | "removed"; at: string }[];
    /** The Question asked again later in the Thread, once answered. */
    reasked: number | null;
  } | null;
};

/** An earlier exchange suggested while typing (`GET /api/games/:id/earlier-exchanges?q=`); opens in its Thread. */
export type EarlierExchange = {
  threadId: number;
  questionId: number;
  question: string;
  answer: string;
  expansions: { id: number; name: string }[];
  member: string;
  askedAt: string;
};

/** A Sketch: the model's fill (game objects); phones lay it out with layoutSketch (src/sketch/kinds.ts). */
export type Sketch = {
  [K in SketchKindName]: {
    kind: K;
    brief: string;
    status: "waiting" | "drawing" | "drawn" | "failed";
    problem: string | null;
    content: SketchContent[K] | null;
  };
}[SketchKindName];

/** Ask for a Sketch of an answered Question; without `kind`, the kind its answer chose. Its Thread is pushed as it is drawn. */
export function askForSketch(questionId: number, kind?: SketchKindName): Promise<{ question: Question }> {
  return call("POST", `/api/questions/${questionId}/sketch`, kind ? { kind } : {});
}

/** The model queue, pushed live as `queue`: whose Question is being answered (or Sketch drawn), whose are waiting. */
export type ModelQueue = { running: QueueItem | null; waiting: QueueItem[] };
export type QueueItem = { work: "answer" | "sketch"; question: number; gameId: number; game: string; member: string; text: string };

/**
 * A Thread: its Questions oldest first; the first is the opening Question
 * (the headline), the rest are follow-ups. Pushed live as `thread` → `{ thread }`.
 */
export type Thread = {
  id: number;
  gameId: number;
  startedAt: string;
  lastAskedAt: string;
  /** An answer in it may be out of date and hasn't been asked again since. */
  outOfDate: boolean;
  questions: Question[];
};

/**
 * Ask a Question about a Game: a new Thread, or with `to.thread` a follow-up
 * in that Thread, or with `to.reask` that Question again in its Thread (the
 * text and Expansions are its own). `onChange` gets the whole Question each
 * time it changes (waiting, searching, the answer streaming in), until it is
 * answered or failed. Resolves to the finished Question.
 */
export async function ask(
  to: { game: number | string } | { thread: number } | { reask: number },
  question: string,
  expansions: number[],
  onChange: (q: Question) => void,
): Promise<Question> {
  const path =
    "reask" in to
      ? `/api/questions/${to.reask}/reask`
      : "thread" in to
        ? `/api/threads/${to.thread}/questions`
        : `/api/games/${to.game}/questions`;
  const response = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "reask" in to ? undefined : JSON.stringify({ question, expansions }),
  });
  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => ({}));
    throw new CallError(data.error ?? `Request failed (${response.status})`, response.status, data);
  }
  let last: Question | null = null;
  let buffer = "";
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let end;
    while ((end = buffer.indexOf("\n\n")) >= 0) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      const data = /^data: (.*)$/m.exec(block)?.[1];
      if (data === undefined || !/^event: question$/m.test(block)) continue;
      last = (JSON.parse(data) as { question: Question }).question;
      onChange(last);
    }
  }
  if (!last) throw new CallError("The answer stopped before it started", 502, {});
  return last;
}

/** Upload files as a browser form (multipart), e.g. Rulebook PDFs. */
export async function upload<T>(path: string, field: string, files: File[], method = "POST"): Promise<T> {
  const form = new FormData();
  for (const file of files) form.append(field, file);
  const response = await fetch(path, { method, body: form });
  const data = await response.json();
  if (!response.ok) throw new CallError(data.error ?? `Request failed (${response.status})`, response.status, data);
  return data as T;
}
