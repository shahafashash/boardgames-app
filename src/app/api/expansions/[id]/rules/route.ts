import { rulebookRoutes } from "@/server/rulebook-routes";

/** Browse an Expansion's Rules: 409 until its Rulebook's outline is accepted. */
export const { GET } = rulebookRoutes("expansion").rules;
