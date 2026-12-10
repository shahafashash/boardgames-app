import { rulebookRoutes } from "@/server/rulebook-routes";

/** Browse a Game's Rules: 409 until its Rulebook's outline is accepted. */
export const { GET } = rulebookRoutes("game").rules;
