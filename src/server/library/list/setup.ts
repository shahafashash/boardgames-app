// The setup step: `npm run game-list` downloads the BoardGameGeek dump once and makes the offline list
// from it; `npm run game-list -- path/to/games_detailed_info2025.csv` uses a copy already here.
// The dump's terms are non-commercial: neither it nor the list belongs in the repo.
import { createWriteStream } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";
import { buildGameList } from "./build.ts";

const DUMP = "https://huggingface.co/datasets/mmpa/board_game_analysis/resolve/main/games_detailed_info2025.csv";

const dataDir = process.env.GAMENIGHT_DATA_DIR || join(homedir(), "Library", "Application Support", "gamenight");

async function download() {
  const dir = await mkdtemp(join(tmpdir(), "gamenight-dump-"));
  console.log("Downloading the game list (about 110 MB)...");
  const response = await fetch(DUMP);
  if (!response.ok || !response.body) throw new Error(`The download failed with ${response.status}.`);
  const file = join(dir, "games.csv");
  await pipeline(Readable.fromWeb(response.body as ReadableStream), createWriteStream(file));
  return { file, forget: () => rm(dir, { recursive: true, force: true }) };
}

try {
  const given = process.argv[2];
  const dump = given ? { file: given, forget: async () => {} } : await download();
  try {
    console.log(`The game list has ${(await buildGameList(dump.file, dataDir)).toLocaleString("en")} Games.`);
  } finally {
    await dump.forget();
  }
} catch (error) {
  console.error(`The game list wasn't made. ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}
