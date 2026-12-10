import { flaggedAnswers, flaggedAnswersMarkdown } from "@/server/flags";
import { handle } from "@/server/http";

export const dynamic = "force-dynamic";

/**
 * Every answer flagged as wrong, for the Question test set: `{ flagged: [{
 * game, question, earlier }] }`, or with `?format=markdown` a download of
 * draft test-set rows (`flagged-answers.md`) the Host pastes into
 * evals/question-test-set.md. Any phone may read it.
 */
export function GET(request: Request) {
  return handle(() => {
    if (new URL(request.url).searchParams.get("format") !== "markdown") return Response.json({ flagged: flaggedAnswers() });
    return new Response(flaggedAnswersMarkdown(), {
      headers: {
        "content-type": "text/markdown; charset=utf-8",
        "content-disposition": 'attachment; filename="flagged-answers.md"',
      },
    });
  });
}
