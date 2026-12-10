import { rulebookRoutes } from "@/server/rulebook-routes";

/** An Expansion's own Rulebook, as for a Game (see rulebookRoutes in src/server/rulebook-routes.ts). */
export const { GET, POST } = rulebookRoutes("expansion").rulebook;
