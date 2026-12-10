import { rulebookRoutes } from "@/server/rulebook-routes";

/** Add documents (e.g. errata, a FAQ) to an Expansion's Rulebook. Any Member may. */
export const { POST } = rulebookRoutes("expansion").documents;
