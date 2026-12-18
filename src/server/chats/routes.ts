import { QUESTION_MAX, type ChatProblem } from "../../shared/chats.ts";
import type { Game } from "../../shared/library.ts";
import type { NowPlaying } from "../../shared/now-playing.ts";
import { refused, type Reply, type Route } from "../http.ts";
import type { openChats } from "./index.ts";

const turnedAway = (status: number, body: ChatProblem): Reply => ({ status, body });

type Parts = {
  find: (gameId: number) => Game | undefined;
  table: () => NowPlaying | null;
  /** Whether any of the Game's documents can be read. */
  readable: (gameId: number) => boolean;
};

/** No GET of a Chat: phones hear it over the live connection. */
export function chatRoutes(chats: ReturnType<typeof openChats>, { find, table, readable }: Parts): Route[] {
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
        if (!readable(game.id)) return turnedAway(409, { problem: "no-rulebook" });
        // Unless the phone says which, those in play on the table.
        const on = table();
        const inPlay = (expansions as number[] | undefined) ?? (on?.game.id === game.id ? on.inPlay : []);
        const asked = chats.ask(
          { gameId: game.id, chatId: chatId as number | undefined, follows: follows as number | undefined, fresh: fresh as boolean | undefined, text, expansions: game.expansions.filter((one) => inPlay.includes(one.id)).map(({ id, name }) => ({ id, name })) },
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
      method: "GET",
      path: "/api/rules/cited",
      handle: ({ req }) => ({ status: 200, body: { rules: chats.citedTonight(Number(new URL(req.url!, "http://laptop").searchParams.get("game"))) } }),
    },
  ];
}
