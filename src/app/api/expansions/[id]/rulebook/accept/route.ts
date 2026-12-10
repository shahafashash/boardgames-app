import { rulebookRoutes } from "@/server/rulebook-routes";

/** Accept an Expansion's Rule outline; its Rules join the rules features. Any Member may. */
export const { POST } = rulebookRoutes("expansion").accept;
