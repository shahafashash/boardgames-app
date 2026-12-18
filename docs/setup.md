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

Type `gamenight` in Terminal. It starts the app and the model and opens the laptop's page, which has the codes friends scan. Plug the laptop in and leave the lid open. Press Ctrl+C to end the night.

The first time, macOS may ask whether `node` may accept incoming connections. Allow it, or no phone can join.

## If it won't start

`gamenight` says what to do when it is already running, when another app has port 80, and when Ollama or a model is missing.

## Where things are, and what can be changed

All saved data is in `~/Library/Application Support/gamenight`. There are no backups.

| Variable | What it changes | Default |
|---|---|---|
| `GAMENIGHT_DATA_DIR` | the folder for saved data | the one above |
| `GAMENIGHT_PORT` | the port | 80 |
| `GAMENIGHT_NAME` | phones open `<name>.local` | `gamenight` |
| `GAMENIGHT_MODEL`, `GAMENIGHT_EMBED_MODEL` | the Ollama models | the two above |
| `OLLAMA_HOST` | where Ollama listens | `127.0.0.1:11434` |

If Ollama is already running (the Ollama app keeps it running), `gamenight` uses it, and leaves it running afterwards with the models unloaded.
