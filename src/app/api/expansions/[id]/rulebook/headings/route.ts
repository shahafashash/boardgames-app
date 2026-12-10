import { rulebookRoutes } from "@/server/rulebook-routes";

/** Rename (or remove) a heading everywhere in an Expansion's Rule outline. Any Member may. */
export const { PATCH } = rulebookRoutes("expansion").headings;
