import type { IncomingMessage } from "node:http";
import { ASKED_FROM, QUESTION_MAX, type ChatProblem } from "../../shared/chats.ts";
import type { Game } from "../../shared/library.ts";
import type { NowPlaying } from "../../shared/now-playing.ts";
import { refused, type Reply, type Route } from "../http.ts";
import { asTestSet } from "./export.ts";
import type { openChats } from "./index.ts";

/** How long a suggestion waits for the embedding model; without it only the same words are matched. */
const EMBED_WITHIN_MS = 4000;

const turnedAway = (status: number, body: ChatProblem): Reply => ({ status, body });

type Parts = {
  find: (gameId: number) => Game | undefined;
  table: () => NowPlaying | null;
  /** Whether any document searched with these Expansions in play can be read. */
  readable: (gameId: number, inPlay: number[]) => boolean;
  fromLaptop: (req: IncomingMessage) => boolean;
  /** Aborted when the app stops. */
  stopping: AbortSignal;
};

/** No GET of a Chat: phones hear it over the live connection. */
export function chatRoutes(chats: ReturnType<typeof openChats>, { find, table, readable, fromLaptop, stopping }: Parts): Route[] {
  /** The Expansions a Question would be asked with: those the phone says, or those in play on the table. */
  const inPlay = (game: Game, said: number[] | undefined) => {
    const on = table();
    const ids = said ?? (on?.game.id === game.id ? on.inPlay : []);
    return game.expansions.filter((one) => ids.includes(one.id)).map(({ id, name }) => ({ id, name }));
  };
  return [
    {
      method: "POST",
      path: "/api/questions",
      handle: ({ body, me }) => {
        const { gameId, chatId, follows, fresh, expansions } = body;
        const text = typeof body.text === "string" ? body.text.replace(/\s+/g, " ").trim() : "";
        const whole = (value: unknown) => value === undefined || Number.isSafeInteger(value);
        const list = expansions === undefined || (Array.isArray(expansions) && expansions.every(Number.isSafeInteger));
        if (!Number.isSafeInteger(gameId) || !whole(chatId) || !whole(follows) || (fresh !== undefined && typeof fresh !== "boolean") || !list || !text) return refused(400, { problem: "not-understood" });
        if (text.length > QUESTION_MAX) return turnedAway(413, { problem: "too-long" });
        const game = find(gameId as number);
        if (!game) return turnedAway(404, { problem: "game-gone" });
        const playing = inPlay(game, expansions as number[] | undefined);
        if (!readable(game.id, playing.map((one) => one.id))) return turnedAway(409, { problem: "no-rulebook" });
        const asked = chats.ask(
          { gameId: game.id, chatId: chatId as number | undefined, follows: follows as number | undefined, fresh: fresh as boolean | undefined, text, expansions: playing },
          { id: me.member.id, name: me.member.name },
        );
        if (!("problem" in asked)) return { status: 201, body: asked };
        return turnedAway(404, asked);
      },
    },
    {
      // Anyone at the table can stop an answer that has gone wrong.
      method: "POST",
      path: "/api/questions/stop",
      handle: ({ body }) => (Number.isSafeInteger(body.questionId) && chats.stop(body.questionId as number) ? { status: 200 } : turnedAway(404, { problem: "question-gone" })),
    },
    {
      method: "POST",
      path: "/api/questions/cancel",
      handle: ({ body, me }) => {
        if (!Number.isSafeInteger(body.questionId)) return refused(400, { problem: "not-understood" });
        const result = chats.cancel(body.questionId as number, me.member.id);
        return result === "cancelled" ? { status: 200 } : result === "gone" ? turnedAway(404, { problem: "question-gone" }) : turnedAway(403, { problem: "not-yours" });
      },
    },
    {
      method: "POST",
      path: "/api/questions/flag",
      handle: ({ body, me }) => {
        const { questionId, flagged } = body;
        if (!Number.isSafeInteger(questionId) || typeof flagged !== "boolean") return refused(400, { problem: "not-understood" });
        return chats.flag(questionId as number, flagged ? me.member.name : null) ? { status: 200 } : turnedAway(404, { problem: "chat-gone" });
      },
    },
    {
      method: "GET",
      path: "/api/questions/asked-before",
      handle: async ({ req }) => {
        const query = new URL(req.url!, "http://laptop").searchParams;
        const game = find(Number(query.get("game")));
        const text = (query.get("q") ?? "").replace(/\s+/g, " ").trim().slice(0, QUESTION_MAX);
        // A few letters ask nothing yet.
        if (!game || text.length < ASKED_FROM) return { status: 200, body: { asked: [] } };
        const said = query.get("expansions");
        const expansions = inPlay(game, said === null ? undefined : said.split(",").map(Number)).map(({ id }) => id);
        const follows = Number(query.get("follows")) || undefined;
        const signal = AbortSignal.any([stopping, AbortSignal.timeout(EMBED_WITHIN_MS)]);
        return { status: 200, body: { asked: await chats.askedBefore({ gameId: game.id, text, follows, expansions }, signal) } };
      },
    },
    {
      method: "GET",
      path: "/api/questions/flagged",
      handle: ({ req }) => {
        if (!fromLaptop(req)) return refused(403, { problem: "not-the-laptop" });
        const headers = { "content-type": "text/markdown; charset=utf-8", "content-disposition": 'attachment; filename="flagged-answers.md"' };
        return { status: 200, text: asTestSet(chats.flagged()), headers };
      },
    },
    {
      method: "GET",
      path: "/api/rules/cited",
      handle: ({ req }) => ({ status: 200, body: { rules: chats.citedTonight(Number(new URL(req.url!, "http://laptop").searchParams.get("game"))) } }),
    },
  ];
}
