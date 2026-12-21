import type { Member } from "../../shared/members.ts";
import type { PlayProblem } from "../../shared/play.ts";
import { refused, type Reply, type Route } from "../http.ts";
import type { openTutorials } from "./index.ts";
import type { openPlay, Refusal } from "./play.ts";

type Body = Record<string, unknown>;

const STATUS: Record<Refusal, number> = {
  "tutorial-open": 409,
  "tutorial-gone": 404,
  "not-the-leader": 403,
  "tutorial-moved": 409,
  "no-round": 409,
  "no-such-step": 400,
};

const whole = (value: unknown): value is number => Number.isSafeInteger(value);
const place = ({ lesson, step }: Body) => (whole(lesson) && whole(step) ? { lesson, step } : null);

export function tutorialRoutes(tutorials: ReturnType<typeof openTutorials>, play: ReturnType<typeof openPlay>): Route[] {
  /** `apply` answers undefined when it didn't understand the body. */
  const post = (path: string, apply: (body: Body, member: Member) => Refusal | null | undefined, done = 200): Route => ({
    method: "POST",
    path,
    handle: ({ body, me }): Reply => {
      const refusal = apply(body, me.member);
      if (refusal === undefined) return refused(400, { problem: "not-understood" });
      if (refusal === null) return { status: done };
      return { status: STATUS[refusal], body: { problem: refusal } satisfies PlayProblem };
    },
  });
  /** A change to the open round, whose id comes with it. */
  const move = (path: string, apply: (id: number, member: Member, body: Body) => Refusal | null | undefined) =>
    post(`/api/tutorial/${path}`, (body, member) => (whole(body.id) ? apply(body.id, member, body) : undefined));

  return [
    { method: "GET", path: "/api/tutorial", handle: ({ req }) => ({ status: 200, body: { tutorial: tutorials.of(Number(new URL(req.url!, "http://laptop").searchParams.get("game"))) } }) },
    { method: "POST", path: "/api/tutorial/retry", handle: ({ body }) => ({ status: tutorials.retry(Number(body.gameId)) ? 200 : 409 }) },
    post("/api/tutorial/start", ({ gameId }, member) => (whole(gameId) ? play.start(gameId, member) : undefined), 201),
    move("tick", (id, member, body) => {
      const at = place(body);
      return at && typeof body.on === "boolean" ? play.tick(id, member, at, body.on) : undefined;
    }),
    move("next", (id, member, { lesson, checking }) => (whole(lesson) && typeof checking === "boolean" ? play.next(id, member, { lesson, checking }) : undefined)),
    move("end", (id, member) => play.end(id, member)),
    post("/api/tutorial/flag", (body, member) => {
      const at = place(body);
      return at && whole(body.gameId) && typeof body.on === "boolean" ? play.flag(body.gameId, member, at, body.on) : undefined;
    }),
  ];
}
