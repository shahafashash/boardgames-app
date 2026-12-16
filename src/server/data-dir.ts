import { homedir } from "node:os";
import { join } from "node:path";

/** Environment variables. Looser than NodeJS.ProcessEnv, which Next insists has a NODE_ENV. */
export type Env = Record<string, string | undefined>;

/** Where all saved data lives: the Host's user Library, unless told otherwise. */
export const dataDirFrom = (env: Env) => env.GAMENIGHT_DATA_DIR || join(homedir(), "Library", "Application Support", "gamenight");
