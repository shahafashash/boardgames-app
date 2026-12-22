<h1 align="center">Game Night Companion</h1>

<p align="center">
  <em>A rulebook that answers back, for one group of friends and their weekly board game nights.</em>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/laptop-sketch-candlelit.webp">
    <img src="docs/screenshots/laptop-sketch-vellum.webp" alt="The Library on a laptop: the Games in a table on the left, and on the right the Chat of the Game being played, with a flowchart of a turn drawn into an answer." width="900">
  </picture>
</p>

<p align="center">
  <a href="#at-the-table">At the table</a> ·
  <a href="#two-looks">Two looks</a> ·
  <a href="#setting-up">Setting up</a> ·
  <a href="#each-game-night">Each Game Night</a> ·
  <a href="#for-developers">For developers</a>
</p>

---

Game Night Companion is a private app for one group's weekly board game nights. It runs on the **Host**'s laptop, and friends use it on their own phones over the home Wi-Fi. Nothing goes to the internet at the table: the Rulebooks are read on the laptop, and the model that answers Questions runs there too, through [Ollama](https://ollama.com).

It helps a group do four things without leaving the table: choose what to play, find a Rule, settle a Question about the rules, and learn a new Game by playing its first round together.

Each friend is a **Member**, joining with a name and a PIN from the code on the laptop's page. The words in this README and in the app are defined in [`GLOSSARY.md`](GLOSSARY.md).

> The screenshots use a made-up Game, *Moles of Hollowmere*, with a short Rulebook written for them, and made-up Member names.

## At the table

<table>
  <tr>
    <td width="33%" valign="top" align="center">
      <img src="docs/screenshots/phone-library-vellum.webp" alt="The Library on a phone: Games as crests with their player counts and times, filter chips above, and the Game being played in a ribbon above the tabs." width="260">
    </td>
    <td width="33%" valign="top" align="center">
      <img src="docs/screenshots/phone-wheel-candlelit.webp" alt="A Pick on a phone: the Wheel with four nominated Games, a Spin button, and the three Members taking part." width="260">
    </td>
    <td width="33%" valign="top" align="center">
      <img src="docs/screenshots/phone-search-vellum.webp" alt="A Game's Rules on a phone: a search for 'acorn' lists the Rules that hold it, each with its number, heading and page." width="260">
    </td>
  </tr>
  <tr>
    <td valign="top"><b>The Library</b><br>The Games the group has, held in common. Add one from an offline list of board games or by hand, with its Expansions. Filter by players, time, Mode and whether it has a Rulebook.</td>
    <td valign="top"><b>Pick</b><br>Decide what to play next. Say how many are playing, shortlist up to six Games, then spin the <b>Wheel</b> or hold a <b>Vote</b>, ranked or one vote each. It is live on every phone.</td>
    <td valign="top"><b>Rules and search</b><br>Attach a Game's Rulebook as PDFs: the rules, a learn-to-play booklet, errata and FAQ. The laptop reads them into numbered Rules you can browse, search, and open beside their printed page.</td>
  </tr>
</table>

<table>
  <tr>
    <td width="33%" valign="top" align="center">
      <img src="docs/screenshots/phone-answer-candlelit.webp" alt="An answer in a Chat on a phone: the Question, a Verdict 'No.', the quoted Rule with its number, the explanation, and the Rules it cites." width="260">
    </td>
    <td width="33%" valign="top" align="center">
      <img src="docs/screenshots/phone-sketch-vellum.webp" alt="A Sketch on a phone: a flowchart of a turn, in two phases, with a decision that loops back." width="260">
    </td>
    <td width="33%" valign="top" align="center">
      <img src="docs/screenshots/phone-tutorial-step-candlelit.webp" alt="A Tutorial being played on a phone: a 'Now, together' prompt, the setup steps with tick boxes, who has ticked, the Rule each step cites, and the leader's button to move on." width="260">
    </td>
  </tr>
  <tr>
    <td valign="top"><b>Questions</b><br>Ask about the Game on the table, the group's <b>Now Playing</b>, in your own words. The answer leads with a <b>Verdict</b> when the Rulebook settles it, quotes the Rule and cites it. When the Rulebook doesn't cover it, the answer says so. Every <b>Chat</b> is kept for the whole group.</td>
    <td valign="top"><b>Sketches</b><br>When a picture helps, the answer draws one: a flowchart of a turn, a comparison, a scene of the table, or the parts of a component, each from the Rules it cites.</td>
    <td valign="top"><b>Tutorials</b><br>Once a Rulebook is read, the app writes a Tutorial from it (a very short Rulebook gets none). One Member leads the table through setup and the first round, everyone ticks off steps on their own phone, and a quick check comes between lessons.</td>
  </tr>
</table>

Also there: follow-up Questions, suggestions of a Question already asked, **Flag as wrong** on any answer or Tutorial step, and a **Host** who can reset a Member's forgotten PIN.

## Two looks

Each phone keeps its own look, chosen in Settings: **Vellum**, a light page; **Candlelit**, a dark one for a dim room; or whichever of the two matches the device's light or dark setting.

<table>
  <tr>
    <th>Vellum</th>
    <th>Candlelit</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/laptop-search-vellum.webp" alt="Searching a Game's Rules on a laptop, in the light Vellum look: the sidebar, the search results, and the Chat of the Game being played." width="440"></td>
    <td><img src="docs/screenshots/laptop-search-candlelit.webp" alt="The same search on a laptop, in the dark Candlelit look." width="440"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/laptop-tutorial-step-vellum.webp" alt="A Tutorial on a laptop, in Vellum: the lessons as chips across the top, and the setup steps with the Rules they cite." width="440"></td>
    <td><img src="docs/screenshots/laptop-tutorial-step-candlelit.webp" alt="The same Tutorial step on a laptop, in Candlelit." width="440"></td>
  </tr>
</table>

<details>
<summary><b>Every phone screen above, in the other look</b></summary>
<br>
<table>
  <tr>
    <td align="center"><img src="docs/screenshots/phone-library-candlelit.webp" alt="The Library on a phone, in Candlelit." width="200"></td>
    <td align="center"><img src="docs/screenshots/phone-wheel-vellum.webp" alt="The Wheel on a phone, in Vellum." width="200"></td>
    <td align="center"><img src="docs/screenshots/phone-search-candlelit.webp" alt="A Rule search on a phone, in Candlelit." width="200"></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/phone-answer-vellum.webp" alt="An answer with a Verdict on a phone, in Vellum." width="200"></td>
    <td align="center"><img src="docs/screenshots/phone-sketch-candlelit.webp" alt="A flowchart Sketch on a phone, in Candlelit." width="200"></td>
    <td align="center"><img src="docs/screenshots/phone-tutorial-step-vellum.webp" alt="A Tutorial step on a phone, in Vellum." width="200"></td>
  </tr>
</table>
</details>

## Setting up

The full steps are in **[docs/setup.md](docs/setup.md)**. In short, the Host's laptop needs:

- **A Mac** with Apple silicon, 16 GB of memory and about 20 GB free (the figures [docs/setup.md](docs/setup.md) gives)
- **[Node](https://nodejs.org)** 24 or later
- **[Ollama](https://ollama.com/download)** with two models: `gemma4:12b` answers and writes, `qwen3-embedding:0.6b` finds Rules and Questions asked before
- **[uv](https://docs.astral.sh/uv/)**, to install Docling, which reads Rulebook PDFs
- **The internet** once, for setting up and for updates; never at the table

```sh
ollama pull gemma4:12b
ollama pull qwen3-embedding:0.6b

git clone https://github.com/shahafashash/boardgames-app.git
cd boardgames-app
npm ci
npm run build
npm link                 # puts the `gamenight` command on your PATH

npm run game-list        # the offline list "Add a Game" searches (about 110 MB)
npm run setup:docling    # reads Rulebooks (about 2 GB)
npm run setup:reranker   # optional: picks better Rules for each answer (about 1.2 GB)
```

The offline game list is made from BoardGameGeek's data, for non-commercial use; it stays on the laptop and is never part of this repository. Keep the folder where it is: `gamenight` runs from it.

## Each Game Night

```sh
gamenight
```

It starts the app and the model, and opens the laptop's page with the codes friends scan to join. The first code is the laptop's number address; the second opens `gamenight.local`, for if the first one won't open. Plug the laptop in, leave the lid open, and press <kbd>Ctrl</kbd>+<kbd>C</kbd> to end the night. If the model stops, the app starts it again and asks the Question once more. Chats are kept across nights.

The first time, macOS may ask whether `node` may accept incoming connections. Allow it, or no phone can join.

### Updating

Only when you want to. With Game Night stopped and the laptop online:

```sh
gamenight update
```

It gets the newest release, tries it on a copy of your data, then switches to it and starts it. If anything goes wrong, or you press <kbd>Ctrl</kbd>+<kbd>C</kbd> partway, the version and data you had stay as they were. Don't update the folder with `git pull`.

### Where things are

All saved data is in `~/Library/Application Support/gamenight`, and there are no backups. Before each update, a copy of the data is kept beside that folder as `gamenight-before-<version>`.

| Variable | What it changes | Default |
|---|---|---|
| `GAMENIGHT_DATA_DIR` | the folder for saved data | the one above |
| `GAMENIGHT_PORT` | the port | `80` |
| `GAMENIGHT_NAME` | the second code's address, `<name>.local` | `gamenight` |
| `GAMENIGHT_MODEL`, `GAMENIGHT_EMBED_MODEL` | the Ollama models | `gemma4:12b`, `qwen3-embedding:0.6b` |
| `OLLAMA_HOST` | where Ollama listens | `127.0.0.1:11434` |
| `GAMENIGHT_RELEASES` | where `gamenight update` looks | this repository's latest GitHub release |

`gamenight` explains what to do when it is already running, when another app has the port, and when Ollama or a model is missing. See [docs/setup.md](docs/setup.md#if-it-wont-start).

---

## For developers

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

### Releasing

`gamenight update` takes the latest GitHub release. Set `version` in `package.json` (and the lock file: `npm version 0.2.0 --no-git-tag-version`), merge, then release that commit as `v0.2.0`.

Three things in a release are used by the version before it, so keep them as they are: `src/server/update/trial.ts` (run on a copy of the data: exit 0, or `trial: <why>` and exit 1), `src/server/gamenight/cli.ts` (what starts), and the `build` and `setup:docling` scripts. `launch.ts` and `installed.ts` run from the Host's first clone and never get newer there: don't change the shape of `current.json` or `switch.json`.

### How it fits together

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
- **Decisions** are in [`docs/adr/`](docs/adr/); the spec this was built from is issue #87.
