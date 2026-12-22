# Setting up a Mac for Game Night

Needs an Apple silicon Mac with 16 GB of memory and about 20 GB free. The internet is needed for this once, not at the table.

## Once

1. Install [Node](https://nodejs.org) 24 or later and [Ollama](https://ollama.com/download).
2. Open the Ollama app once, then download the two models (about 9 GB):

   ```sh
   ollama pull gemma4:12b
   ollama pull qwen3-embedding:0.6b
   ```

3. Get the app and build it:

   ```sh
   git clone https://github.com/shahafashash/boardgames-app.git
   cd boardgames-app
   npm ci
   npm run build
   npm link        # puts the `gamenight` command on your PATH
   ```

4. Make the offline game list, which is what "Add a Game" searches (a download of about 110 MB; BoardGameGeek's data, for non-commercial use):

   ```sh
   npm run game-list
   ```

5. To read Rulebooks, install [uv](https://docs.astral.sh/uv/), then (about 2 GB):

   ```sh
   npm run setup:docling
   ```

6. To answer Questions, install the reranker, which picks the Rules an answer is written from (a download of about 1.2 GB):

   ```sh
   npm run setup:reranker
   ```

   Without it Questions are still answered, from less well chosen Rules.

Keep the folder where it is: `gamenight` runs from it.

## Each Game Night

Type `gamenight` in Terminal. It starts the app and the model and opens the laptop's page, which has the codes friends scan. Friends scan the first one, the laptop's number address (`http://192.168.1.20`, say, which changes with the Wi-Fi). The second is the name, `gamenight.local`, which not every phone can open. Plug the laptop in and leave the lid open. Press Ctrl+C to end the night.

If the model stops, Game Night starts it again by itself and asks the Question once more. If Questions still end in "No answer came", press Ctrl+C in Terminal and type `gamenight` again. Your Chats are kept.

The first time, macOS may ask whether `node` may accept incoming connections. Allow it, or no phone can join.

## Updating

Only when you want to: nothing updates by itself. With Game Night stopped and the laptop online, type:

```sh
gamenight update
```

It gets the newest release, tries it on a copy of your data, switches to it and starts it. If anything goes wrong, or you press Ctrl+C partway, the version and data you had are as they were, and it says so. Don't update the folder by hand (`git pull`).

Your data as it was before each update stays beside the data folder, as `gamenight-before-<version>`. Delete these yourself if you want the space. The updated app lives in `gamenight-app`, also beside it; the folder you cloned is still needed, as `gamenight` starts from there.

## If it won't start

`gamenight` says what to do when it is already running, when another app has port 80, and when Ollama or a model is missing.

## Where things are, and what can be changed

All saved data is in `~/Library/Application Support/gamenight`. There are no backups.

| Variable | What it changes | Default |
|---|---|---|
| `GAMENIGHT_DATA_DIR` | the folder for saved data | the one above |
| `GAMENIGHT_PORT` | the port | 80 |
| `GAMENIGHT_NAME` | the second code's address, `<name>.local` | `gamenight` |
| `GAMENIGHT_MODEL`, `GAMENIGHT_EMBED_MODEL` | the Ollama models | the two above |
| `OLLAMA_HOST` | where Ollama listens | `127.0.0.1:11434` |
| `GAMENIGHT_RELEASES` | where `gamenight update` looks | this app's latest GitHub release |

If Ollama is already running (the Ollama app keeps it running), `gamenight` uses it, and leaves it running afterwards with the models unloaded.

## Testing

`npm test` runs the unit and API tests, and `npm run test:browser` the browser flows. `npm run test:mutation` runs Stryker over `src/server` and `src/shared` and fails below 80%.

Stryker leaves out four files: `src/server/main.ts`, `src/server/gamenight/cli.ts`, `src/server/update/launch.ts` and `src/server/library/list/setup.ts`. They are thin entry points that only start things (the server, the `gamenight` command, the update, the Game list setup), so a mutant there says nothing the browser flows don't already show.

`scripts/guard-score.mjs` runs after Stryker and holds only the files in `src/server/guards` (the checks on what the model says) to 90%. Everything else needs 80%.
