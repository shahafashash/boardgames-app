import { rulebookRoutes } from "@/server/rulebook-routes";

/** Accept a Game's Rule outline; its rules features turn on. Any Member may. */
export const { POST } = rulebookRoutes("game").accept;
