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

## Development

```sh
npm test             # behaviour tests against the server API, in-process, fresh storage per test
npm run typecheck
npm run dev          # dev server on 0.0.0.0:3000
```
