// The Host's laptop for tests of `gamenight update`: a cloned app, real-shaped saved data, fakes.
import { readdir, readFile } from "node:fs/promises";
import { realpathSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { onTestFinished } from "vitest";
import { updateGamenight, type UpdateOptions } from "../../src/server/update/index.ts";
import { copyApp, fakeGitHub, fakeNpm, freePort, type Release } from "../fakes/releases.ts";
import { fakeTools } from "../fakes/tools.ts";
import { app, freshDataDir, phone } from "./phone.ts";
import { attach, fakeDocling, numbered, read, rulebook } from "./rulebook.ts";

export const APP = "src/server/app.ts";
/** A release whose saved data is stored differently: one more migration, after all of today's. */
export const migration = (sql: string): Release["edit"] => ({
  [APP]: (text) => text.replace(/^(export const appMigrations = \[.*)\];$/m, (_, all) => `${all}, { id: "later-1", sql: ${JSON.stringify(sql)} }];`),
});
export const converts = migration("ALTER TABLE games ADD COLUMN shelf TEXT; UPDATE games SET shelf = 'hall'");
/** Changes real rows and then fails, as a conversion with a mistake in it would. */
export const failsToConvert = migration("DELETE FROM games; ALTER TABLE nowhere ADD COLUMN x TEXT");
export const wontStart: Release["edit"] = { [APP]: (text) => text.replace("}: ServerOptions) {", '}: ServerOptions) {\n  throw new Error("broken");') };

/** The Host's laptop: the app as cloned, a Member's saved data, a fake GitHub and fake programs. */
export async function laptop({ saved = true } = {}) {
  const home = realpathSync(await freshDataDir());
  const appDir = join(home, "clone");
  const dataDir = join(home, "gamenight");
  await copyApp(appDir);
  const github = await fakeGitHub();
  onTestFinished(() => void github.close());
  const tools = await fakeTools();
  onTestFinished(tools.remove);
  await fakeNpm(tools.env.PATH);
  const said: string[] = [];
  const env = { ...tools.env, GAMENIGHT_RELEASES: github.url, OLLAMA_HOST: `127.0.0.1:${await freePort()}` };
  const options: UpdateOptions = { dataDir, appDir, env, port: await freePort(), say: (line) => void said.push(line) };
  if (saved) await save(dataDir);
  const update = (more: Partial<UpdateOptions> = {}) => updateGamenight({ ...options, ...more });
  const kept = async () => (await readdir(home)).filter((name) => name.startsWith("gamenight-before-"));
  const current = () => readFile(join(`${dataDir}-app`, "current.json"), "utf8").then((text) => JSON.parse(text).tag as string, () => undefined);
  return { home, appDir, dataDir, github, tools, said, env, options, update, kept, current };
}

/** Saved data as the app really makes it: a Member, a Game and a Rulebook read into Rules. */
export async function save(dataDir: string) {
  const server = await app({ dataDir, docling: fakeDocling });
  const maya = phone(server.url);
  await maya("POST", "/api/members", { name: "Maya", pin: "4711" });
  const { game } = (await maya("POST", "/api/games", { name: "Root", minPlayers: 2, maxPlayers: 4 })).body;
  await attach(maya, game.id, rulebook(numbered));
  await read(maya, game.id);
  await server.close();
}

/** Everything in the database, and the names of the files beside it. */
export async function everything(dataDir: string) {
  const db = new DatabaseSync(join(dataDir, "gamenight.db"));
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
  const rows = Object.fromEntries(tables.map(({ name }) => [String(name), db.prepare(`SELECT * FROM "${String(name)}"`).all()]));
  db.close();
  return { rows, documents: (await readdir(join(dataDir, "documents"))).sort() };
}

