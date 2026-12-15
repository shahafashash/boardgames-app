import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

/** One step of a module's schema. Once released, never edit it: add another. */
export type Migration = { id: string; sql: string };

/** Opens the one database in the data folder, running any migration it hasn't had. */
export function openDatabase(dataDir: string, migrations: Migration[]) {
  mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(join(dataDir, "gamenight.db"));
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; CREATE TABLE IF NOT EXISTS migrations (id TEXT PRIMARY KEY)");
  const done = db.prepare("SELECT 1 FROM migrations WHERE id = ?");
  for (const { id, sql } of migrations) {
    if (done.get(id)) continue;
    db.exec("BEGIN");
    db.exec(sql);
    db.prepare("INSERT INTO migrations (id) VALUES (?)").run(id);
    db.exec("COMMIT");
  }
  return db;
}
