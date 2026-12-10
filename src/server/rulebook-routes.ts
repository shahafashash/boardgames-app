import "server-only";
import { handle, idParam, readJson } from "./http";
import { requireMemberOnPhone } from "./phone";
import {
  acceptedRules,
  acceptRulebook,
  addDocuments,
  attachRulebook,
  gameOrExpansion,
  renameHeading,
  rulebookOf,
  uploadedDocuments,
  type GameOrExpansion,
} from "./rulebooks";

/**
 * The Rulebook routes, the same for a Game (`/api/games/:id/…`) and an
 * Expansion (`/api/expansions/:id/…`): each route file exports the handlers
 * for its kind. Reads are open; changes need a Member on the phone.
 */

type Context = { params: Promise<{ id: string }> };
type Handler = (request: Request, context: Context) => Promise<Response>;

export function rulebookRoutes(kind: "game" | "expansion"): {
  /** `…/rulebook`: GET the Rulebook (`rulebook: null` if none); POST attaches PDFs. */
  rulebook: { GET: Handler; POST: Handler };
  /** `…/rulebook/accept`: POST accepts the outline. */
  accept: { POST: Handler };
  /** `…/rulebook/documents`: POST adds documents. */
  documents: { POST: Handler };
  /** `…/rulebook/headings`: PATCH renames a heading everywhere in the outline. */
  headings: { PATCH: Handler };
  /** `…/rules`: GET the accepted Rules. */
  rules: { GET: Handler };
} {
  const whose = async ({ params }: Context): Promise<GameOrExpansion> => gameOrExpansion(kind, idParam((await params).id));
  return {
    rulebook: {
      /** Import status, documents and the Rule outline. */
      GET: (_request, context) => handle(async () => Response.json({ rulebook: rulebookOf(await whose(context)) })),
      /**
       * Attach a Rulebook: one or more PDFs as multipart form field `documents`.
       * Answers 202 at once; the import runs in the background, so phones poll GET
       * until `status` leaves "importing".
       */
      POST: (request, context) =>
        handle(async () => {
          requireMemberOnPhone(request);
          const rulebook = await attachRulebook(await whose(context), await uploadedDocuments(request));
          return Response.json({ rulebook }, { status: 202 });
        }),
    },
    accept: {
      /** Accept the Rule outline, reviewed or as the app guessed it; the rules features turn on. */
      POST: (request, context) =>
        handle(async () => {
          requireMemberOnPhone(request);
          return Response.json({ rulebook: acceptRulebook(await whose(context)) });
        }),
    },
    documents: {
      /**
       * Add documents (e.g. errata, a FAQ) to the Rulebook at any time: multipart
       * field `documents`. Answers 202 and re-imports in the background (poll the
       * Rulebook until `status` leaves "importing").
       */
      POST: (request, context) =>
        handle(async () => {
          requireMemberOnPhone(request);
          const rulebook = await addDocuments(await whose(context), await uploadedDocuments(request));
          return Response.json({ rulebook }, { status: 202 });
        }),
    },
    headings: {
      /**
       * Outline review: rename a heading in every Rule's heading path at once,
       * `{ heading: "lay pire", to: "Slay the Spire" }`; `to: ""` removes it.
       * Answers with the whole Rulebook.
       */
      PATCH: (request, context) =>
        handle(async () => {
          requireMemberOnPhone(request);
          const { heading, to } = await readJson(request);
          return Response.json({ rulebook: renameHeading(await whose(context), heading, to) });
        }),
    },
    rules: {
      /** Browse the Rules: 409 until the Rulebook's outline is accepted. */
      GET: (_request, context) => handle(async () => Response.json({ rules: acceptedRules(await whose(context)) })),
    },
  };
}
