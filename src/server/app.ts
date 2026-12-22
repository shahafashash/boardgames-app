// The app as one HTTP server: `/api` is ours, and everything else is handed to the pages.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { networkInterfaces } from "node:os";
import { openAnswers } from "./answers/index.ts";
import { chatsMigrations, openChats } from "./chats/index.ts";
import { chatRoutes } from "./chats/routes.ts";
import { openDatabase } from "./db.ts";
import { api } from "./http.ts";
import { LIVE_PATH } from "../shared/live.ts";
import type { Interfaces } from "./join-codes/index.ts";
import { joinCodeRoutes } from "./join-codes/routes.ts";
import { libraryMigrations, openLibrary } from "./library/index.ts";
import { libraryRoutes } from "./library/routes.ts";
import { openGameList } from "./library/list/index.ts";
import { connectionIsFrom, laptopAddresses as ownAddresses } from "./laptop.ts";
import { openLive, type Topic } from "./live/index.ts";
import { membersMigrations, openMembers } from "./members/index.ts";
import { modelsFrom, ollamaUrl, openOllama, type Models } from "./model/index.ts";
import { openKeeper } from "./model/keeper.ts";
import { memberRoutes, whoIs } from "./members/routes.ts";
import { nowPlayingMigrations, openNowPlaying } from "./now-playing/index.ts";
import { nowPlayingRoutes } from "./now-playing/routes.ts";
import { openPick, pickMigrations, type PickOptions } from "./pick/index.ts";
import { pickRoutes } from "./pick/routes.ts";
import { openModelQueue } from "./queue/index.ts";
import { openReranker, projectReranker } from "./reranker/index.ts";
import { projectDocling } from "./rulebooks/converter.ts";
import { openRulebooks, rulebooksMigrations } from "./rulebooks/index.ts";
import { rulebookRoutes } from "./rulebooks/routes.ts";
import { openRuleSearch } from "./search/index.ts";
import { openModelSearch, type Limits } from "./search/model-search.ts";
import { searchRoutes } from "./search/routes.ts";
import { openSketches, sketchesMigrations } from "./sketches/index.ts";
import { openTutorials, tutorialsMigrations } from "./tutorials/index.ts";
import { openPlay, playMigrations } from "./tutorials/play.ts";
import { tutorialRoutes } from "./tutorials/routes.ts";
import { openVectors, searchMigrations } from "./search/vectors.ts";

export type ServerOptions = {
  /** Where all saved data lives, apart from the app's code. */
  dataDir: string;
  /** The clock. Tests set their own. */
  now?: () => Date;
  host?: string;
  port?: number;
  /** The name phones can open the laptop by, without ".local". Left out, only the number is offered. */
  name?: string;
  /** The laptop's network interfaces. Tests set their own. */
  interfaces?: Interfaces;
  /** The addresses that are this laptop. Tests set their own, to be another device. */
  laptopAddresses?: () => string[];
  /** Serves the pages. Left out, only the API is there. */
  pages?: (req: IncomingMessage, res: ServerResponse) => void;
  /** The command that turns a PDF into Docling's JSON. Tests set a fake one. */
  docling?: string[];
  /** Where Ollama is and which models to use. Left out, as the environment says. */
  ollama?: { url: string; models: Models };
  /** Brings back what loading the model needs, such as Ollama itself, when the model has stopped. */
  relaunch?: (signal: AbortSignal) => Promise<void>;
  /** The command that scores passages. Tests set a fake one. */
  reranker?: string[];
  /** The model writes its Verdict after the explanation, not before. */
  verdictLast?: boolean;
  /** The numbers of the model's search. */
  limits?: Partial<Limits>;
  /** The largest PDF taken. */
  pdfMaxBytes?: number;
  /** How often open pages are looked after. Tests hurry it. */
  liveEveryMs?: number;
  /** False writes no Tutorials, as when the update only tries whether this version starts. */
  writeTutorials?: boolean;
  /** How long a Tutorial waits for a model that can't be reached. Tests hurry it. */
  tutorialAwayMs?: number;
  /** A Pick's random draw. Tests set their own. */
  draw?: PickOptions["draw"];
  /** How long a Wheel's spin takes before its winner is on the table. Tests hurry it. */
  spinMs?: number;
};

/** Every module's steps, in the order a database takes them. */
export const appMigrations = [...membersMigrations, ...libraryMigrations, ...rulebooksMigrations, ...nowPlayingMigrations, ...pickMigrations, ...searchMigrations, ...chatsMigrations, ...sketchesMigrations, ...tutorialsMigrations, ...playMigrations];

export async function startServer({
  dataDir,
  now = () => new Date(),
  host = "0.0.0.0",
  port = 0,
  name,
  interfaces = networkInterfaces,
  pages,
  laptopAddresses = ownAddresses,
  docling = projectDocling,
  pdfMaxBytes,
  liveEveryMs,
  draw,
  spinMs,
  ollama = { url: ollamaUrl(process.env.OLLAMA_HOST), models: modelsFrom(process.env) },
  relaunch,
  reranker = projectReranker,
  limits,
  verdictLast,
  writeTutorials = true,
  tutorialAwayMs,
}: ServerOptions) {
  const db = openDatabase(dataDir, appMigrations);
  const members = openMembers(db, now);
  const library = openLibrary(db, openGameList(dataDir));
  const model = openOllama(ollama.url, ollama.models);
  const scorer = openReranker(reranker);
  const stopping = new AbortController();
  const queue = openModelQueue();
  // `prepare` is made below, and is only called once something has been read.
  const read = () => {
    prepare();
    if (writeTutorials) tutorials.look();
  };
  const rulebooks = openRulebooks(db, now, { dataDir, docling, ready: () => read(), yieldTo: { busy: () => queue.has("question"), watch: queue.watch } });
  const search = openModelSearch({ rulebooks, vectors: openVectors(db, ollama.models.embedModel, model.embed), rerank: scorer.score, limits });
  /** Embeds what has been read ahead of the first Question; without a model now, it is done then. One waiting is enough. */
  let preparing = false;
  const prepare = () => {
    if (preparing) return;
    preparing = true;
    queue.add(
      async (signal) => {
        preparing = false;
        await search.prepare(signal).catch(() => {});
      },
      { kind: "background" },
    );
  };
  const keeper = openKeeper({ ollama: model, relaunch });
  const nameOf = (gameId: number) => library.find(gameId)?.name;
  // `live` is made below; this is only called once something is written.
  const tutorials = openTutorials(db, now, { queue, ollama: model, rulebooks, nameOf, changed: () => live.changed(), awayMs: tutorialAwayMs });
  const play = openPlay(db, now, {
    tutorials,
    roster: members.roster,
    nameOf,
    rulesOf: (gameId) =>
      rulebooks.searchable(gameId).flatMap((book) => book.rules.map((rule) => ({ id: rule.id, title: [rule.number, rule.title].filter(Boolean).join(" "), page: rule.page }))),
    changed: () => live.changed(),
  });
  const hasGame = (id: number) => library.list().some((game) => game.id === id);
  const nowPlaying = openNowPlaying(db, now, {
    find: library.find,
    hasRulebook: (gameId) => rulebooks.list(gameId).some((document) => document.state !== "failed"),
  });
  // `live` is made below; the Pick only calls this later, when a Wheel has stopped.
  const pick = openPick(db, now, { library, nowPlaying, draw, spinMs, changed: () => live.changed() });
  const chats = openChats(db, now, {
    answers: openAnswers({ search, ollama: model, verdictLast }),
    queue,
    keeper,
    sketches: openSketches(db, now, { queue, ollama: model, rulebooks, changed: () => live.changed() }),
    nameOf,
    changed: () => live.changed(),
    changes: rulebooks.changes,
    vectors: openVectors(db, ollama.models.embedModel, model.embed, { table: "question_vectors", key: "question_id", of: "questions" }),
  });
  /** Whether a Question with these Expansions in play has a document to be answered from. */
  const readable = (gameId: number, inPlay: number[]) =>
    rulebooks.list(gameId).some(({ state, expansionId }) => state === "ready" && (expansionId === null || inPlay.includes(expansionId)));
  const fromLaptop = connectionIsFrom(laptopAddresses);
  const routes = [
    ...memberRoutes(members, fromLaptop),
    ...libraryRoutes(library, { removed: rulebooks.sweep, inPick: pick.shortlisted }),
    ...rulebookRoutes(rulebooks, hasGame, pdfMaxBytes),
    ...searchRoutes(openRuleSearch(rulebooks)),
    ...chatRoutes(chats, { find: library.find, table: nowPlaying.get, readable, fromLaptop, stopping: stopping.signal }),
    ...joinCodeRoutes({ name, interfaces, fromLaptop }),
    ...nowPlayingRoutes(nowPlaying),
    ...pickRoutes(pick),
    ...tutorialRoutes(tutorials, play),
  ];
  const serveApi = api(routes, whoIs(members));
  // What an open page can hear. A module with news for phones adds its topic here.
  const topics = new Map<string, Topic>([
    ["now-playing", () => nowPlaying.get()],
    ["pick", (_, me) => pick.state(me.member)],
    ["documents", (gameId) => rulebooks.list(Number(gameId))],
    ["tutorial", (gameId) => tutorials.of(Number(gameId))],
    ["play", (gameId, me) => (gameId === undefined ? play.now() : play.state(Number(gameId), me.member))],
    ["chat", (id) => chats.get(Number(id))],
    ["chats", (gameId) => chats.of(Number(gameId))],
    ["all-chats", () => chats.all()],
  ]);
  const live = openLive(whoIs(members), topics, liveEveryMs);

  const server = createServer((req, res) => {
    const path = req.url!.split("?")[0]!;
    if (path === LIVE_PATH && req.method === "GET") live.serve(req, res);
    // Anything a phone sends may change what the others should see.
    else if (path.startsWith("/api/")) void serveApi(req, res, path).then(() => req.method === "POST" && live.changed());
    else if (pages) pages(req, res);
    else res.writeHead(404).end();
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.off("error", reject);
      resolve();
    });
  }).catch((error: unknown) => {
    live.close();
    pick.close();
    rulebooks.close();
    closeModel();
    db.close();
    throw error;
  });
  // Only for a laptop that has read something: the reranker loads while nobody is waiting.
  if (rulebooks.gamesWithOne().length) {
    scorer.warm();
    prepare();
    // Goes on with a Tutorial the last run didn't finish, and writes those never started.
    if (writeTutorials) tutorials.look();
  }
  const listening = (server.address() as AddressInfo).port;
  let closed: Promise<void> | undefined;

  /** Ends what is being asked of the models. */
  function closeModel() {
    stopping.abort();
    tutorials.close();
    queue.close();
    chats.close();
    scorer.close();
  }

  async function stop() {
    live.close();
    pick.close();
    rulebooks.close();
    closeModel();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    db.close();
  }

  return {
    server,
    port: listening,
    url: `http://127.0.0.1:${listening}`,
    /** Safe to call more than once. */
    close: () => (closed ??= stop()),
  };
}
