import { rulebookRoutes } from "@/server/rulebook-routes";

/** Add documents (e.g. errata, a FAQ) to a Game's Rulebook. Any Member may. */
export const { POST } = rulebookRoutes("game").documents;
