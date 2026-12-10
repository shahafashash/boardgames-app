# boardgames-app

A private companion app for the group's Game Nights. See `PRODUCT.md` and `GLOSSARY.md`.

## Starting it on Game Night (for the Host)

Needs Node.js 24 or newer on the laptop.

```sh
npm install          # first time, and after updating the code
npm run build        # first time, and after updating the code
npm start            # starts the app on port 3000, reachable on the home Wi-Fi
```

Then find the laptop's address on the Wi-Fi (`ipconfig getifaddr en0` on macOS) and have
everyone open `http://<that address>:3000` on their phones. If macOS asks whether to accept
incoming connections for `node`, allow it. Stop the app with Ctrl-C when the evening is over.

Everything is kept in one file, `data/boardgames.sqlite` (set `BOARDGAMES_DB` to use another path),
plus Rulebook PDFs and page images in `data/files` (set `BOARDGAMES_FILES` to move them).
Stopping and starting the app keeps Members and who is present tonight.

### Importing Rulebooks (once per laptop)

Rulebook import runs Docling, which is Python, in the project's own environment (`python/.venv`).
It needs [uv](https://docs.astral.sh/uv/) (`brew install uv`) and Python 3.12. Set it up once,
and again after updating the code:

```sh
./scripts/setup-python.sh
```

Import Rulebooks before Game Night, not while someone is asking a Question: each PDF takes
about 1–2 minutes and about 3–4 GB of memory, and imports run one at a time. Pages without
a text layer are read by OCR automatically. If an import fails, the Game's Rulebook shows the
reason and the PDFs can be attached again.

### Rule search

Rule search uses two local models, both on the laptop:

- **Embeddings** come from [Ollama](https://ollama.com) with `qwen3-embedding:0.6b`. Install
  Ollama, keep it running, and pull the model once: `ollama pull qwen3-embedding:0.6b`. The app
  reaches it at `http://localhost:11434` (set `OLLAMA_URL` to change that). Each Rule is
  embedded once, when its Rulebook is accepted (or by the first search if Ollama wasn't running
  then), and kept in the database.
- **Reranking** uses Qwen3-Reranker-0.6B in the same Python environment as Docling.
  `./scripts/setup-python.sh` installs it and downloads the model once (about 1.2 GB). The app
  starts it by itself on the first search (`python/reranker.py`, about 1.2 GB of memory, a few
  seconds to load) and stops it when the app stops. To run it yourself instead, start
  `python/.venv/bin/python python/reranker.py --port 8765` and set `RERANKER_URL=http://127.0.0.1:8765`.

If either is missing, searching shows what to start. A Game's Rules can be searched once its
Rulebook is accepted: open the Game in the Library and choose **Search the Rules**.

### Questions

Questions are answered by **Gemma 4 12B** through the same Ollama: pull it once with
`ollama pull gemma4:12b` (about 8 GB). Open a Game and choose **Ask a Question**. Answers stream
in; a full answer takes about 30 seconds on the laptop, and the first Question after the model
was unloaded (30 minutes idle) waits a few seconds more while it loads. The laptop answers one
Question at a time: the others show "waiting…" until their turn.

## Development

```sh
npm test             # behaviour tests against the server API, in-process, fresh storage per test
npm run typecheck
npm run dev          # dev server on 0.0.0.0:3000
```
