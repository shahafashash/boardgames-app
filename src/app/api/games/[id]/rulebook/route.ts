import { rulebookRoutes } from "@/server/rulebook-routes";

/** A Game's Rulebook (see rulebookRoutes in src/server/rulebook-routes.ts). */
export const { GET, POST } = rulebookRoutes("game").rulebook;
