import { rulebookRoutes } from "@/server/rulebook-routes";

/** Rename (or remove) a heading everywhere in a Game's Rule outline. Any Member may. */
export const { PATCH } = rulebookRoutes("game").headings;
