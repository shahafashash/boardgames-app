# Working on the code

For setting up a laptop for Game Night, see [setup.md](setup.md). The words used here are defined in [GLOSSARY.md](../GLOSSARY.md).

## Running and testing

Needs Node 24 or later. After `npm install`, the browser flow needs `npx playwright install webkit` once.

Reading Rulebooks needs Docling, which is Python: install [uv](https://docs.astral.sh/uv/) and run `npm run setup:docling` once, with internet (about 2 GB into `tools/.venv` and `tools/models`). Tests don't need it.

| To | Run |
|---|---|
| Work on it (port 3000, throwaway data) | `npm run dev` |
| Test the server API | `npm test` |
| Run the browser flows (builds first; needs a network connection) | `npm run test:browser` |
| Mutation test the server | `npm run test:mutation` |
| Check types | `npm run typecheck` |
| Build | `npm run build` |
| Make the offline game list (once; `-- path/to/the.csv` uses a copy already downloaded) | `npm run game-list` |
| Run the built app | `npm start` |
| Run it as on Game Night (port 80, loads the model) | `npm run build && node bin/gamenight.js` |

`GAMENIGHT_DATA_DIR` is the folder all saved data lives in (default `~/Library/Application Support/gamenight`; `npm run dev` uses a temporary one). `PORT` sets the port for `npm run dev` and `npm start`.

## Releasing

`gamenight update` takes the latest GitHub release. Set `version` in `package.json` (and the lock file: `npm version 0.2.0 --no-git-tag-version`), merge, then release that commit as `v0.2.0`.

Three things in a release are used by the version before it, so keep them as they are: `src/server/update/trial.ts` (run on a copy of the data: exit 0, or `trial: <why>` and exit 1), `src/server/gamenight/cli.ts` (what starts), and the `build` and `setup:docling` scripts. `launch.ts` and `installed.ts` run from the Host's first clone and never get newer there: don't change the shape of `current.json` or `switch.json`.

## How it fits together

```
src/server/app.ts      one HTTP server: /api is ours, the rest goes to the Next pages
src/server/main.ts     the entry point for development and tests
src/server/gamenight/  the `gamenight` command (bin/gamenight.js)
src/server/update/     `gamenight update`, and the launcher that picks which version runs
src/server/model/      the one way to Ollama
src/server/laptop.ts   tells the laptop's own connections from a phone's
src/server/<module>/   a module: index.ts is its interface, routes.ts puts it on the API
tools/                 the Python beside it: convert.py turns a PDF into Docling's JSON
src/shared/            types and rules both sides use
src/app/, src/ui/      pages and components; they reach the server only through /api
tests/api/             tests acting as phones
tests/browser/         whole flows in WebKit at iPhone size, over the network address
tests/fakes/           the fake model and fake Mac programs
```

- **A module** is deep: it owns its tables and rules, and `openX(db, now)` returns the few things others may do. Nothing outside reads its tables. To add one, list its migrations and routes in `app.ts`; every new migration also goes in `appMigrations` there, which `gamenight update`'s trial opens saved data with.
- **Routes** need a sign-in unless marked `open`. A handler gets `me` (the signed-in Member) and `req` (for the connection's real address).
- **Saved data** is one SQLite database, through Node's built-in `node:sqlite`. A migration that has been released is never edited; add another.
- **Server code** runs straight from TypeScript with no build step, so it imports with `.ts` extensions and relative paths, and uses no enums or parameter properties.
- **Testability:** the clock is passed in. Pass randomness in the same way, and fake Ollama, Docling and the reranker at their own process boundary. A fake process is a small script in `tests/fakes/`; the app is told its command (`startServer({ docling })`, or `GAMENIGHT_DOCLING` as a JSON array for the browser flows), and the test says what it should do through the input it gives.
- **Mutation targets:** 80% overall, and 90% for the guards that check the model's work, which live in `src/server/guards/`.
- **Looks:** colour and font tokens are in `src/app/globals.css` (`bg-bg-2`, `text-gold`, `font-sc`, ...). Vellum is the default; `data-theme="candlelit"` on `<html>` is the other. Wording follows the `states?screen=voice` screen of the `prototype/visual-direction` branch.
- **Decisions** are in [`docs/adr/`](adr/); the spec this was built from is issue #87.

## The README's pictures

The pictures in the README are drawn from HTML in `docs/readme/src/`, around the screenshots in `docs/screenshots/` (a made-up Game, *Moles of Hollowmere*, with a short Rulebook written for it, and made-up Members). To draw them again after changing either:

```sh
npx playwright install chromium   # once
node docs/readme/src/render.mjs
```
