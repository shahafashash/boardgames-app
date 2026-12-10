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

Import Rulebooks before Game Night, not while someone is asking a Question: a PDF with a text
layer takes about 20–45 seconds, a scanned one a minute or two (on a MacBook Air M3), with
about 3–4 GB of memory, and imports run one at a time. Only pages without a text layer are
read by OCR, which is most of a scanned PDF's time. The Rulebook page shows how long each step
of its last import took. If an import fails, the Game's Rulebook shows the reason and the PDFs
can be attached again.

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

## Quality check (for the Host, by hand, not in CI)

Checks how well Questions are answered with the real models: the 64 Questions of the signed-off
test set (`evals/question-test-set.md`) are asked through the app exactly as a phone asks them,
follow-ups in their Thread, and the answers are graded and scored against the bars: at least 80%
of answerable Questions correct **and** citing a right Rule, and at least 80% of unanswerable
Questions correctly declined.

**Before you start**

- Import and accept the Rulebooks of **Slay the Spire**, **Wingspan** and **Root** (one Root
  Game whose Rulebook holds both *Learning to Play* and *The Law of Root*).
- Ollama running with `gemma4:12b` and `qwen3-embedding:0.6b`, and the reranker set up (see above).
- Plug the laptop in and keep it awake (`caffeinate -i` in another terminal). The run takes
  about 40 minutes or more; don't use the app or Ollama for anything else meanwhile, or the
  times are off.

The run asks as a Member named "Quality check", and its Questions are kept as Threads on the
three Games like any others. To keep them out of Game Night, run it on a copy of the data
(stop the app first, so the copy is complete):

```sh
cp -R data /tmp/quality-data
BOARDGAMES_DB=/tmp/quality-data/boardgames.sqlite BOARDGAMES_FILES=/tmp/quality-data/files npm start -- -p 3001
```

**Run it** (in a second terminal, with the app running):

```sh
npm run quality -- run --app http://localhost:3001     # leave out --app for an app on port 3000
```

Each Game of the test set is found in the Library by its name (an exact name first, else the one
Game whose name starts with or contains it). If a name doesn't match, say which Library Game to
use: `--game "Slay the Spire=Slay the Spire: The Board Game"` (a name or an id; repeat for each).
It prints each Question's times as it goes. If it stops (the app or Ollama stopped, or 3
Questions failed in a row), fix that and run the same command again: Questions already answered
are kept, the rest are asked. `--only S03,K1` asks only those (and the Questions their Threads
start with).

Everything goes into `evals/runs/<date>/` (`--run <folder>` for another):

- `answers.jsonl`, `outline.json`, `review.md`: the answers, the Rule outline of each Rulebook and
  a page to grade from. They quote the Rulebooks, so git ignores them; don't commit them.
- `grades.md`: the grades, one row per Question (instructions at its top).
- `score.md`: the score.

**Grade, accept, score.** Whoever grades (usually the agent) fills `grades.md` from `review.md`:
`Y`/`N` for answerable rows, `P`/`F` for unanswerable ones (a `gap` row fails if it states a
ruling), and `H`/`N` for whether an unanswerable row's *Not from the Rulebook* suggestion is helpful
and labelled. Citations are checked automatically against the Rules the test set names; fill the
**Cite** column only where `review.md` shows "?" (a Rule the import names differently) or where
the check is wrong. Read the grades, change "Accepted by the Host: no" to "yes", then:

```sh
npm run quality -- score --run evals/runs/<date>
```

It reports correct and cited, correctly declined (and gap rows without a ruling), helpful and
labelled suggestions, the median search time, first words and full answer (both timed from when
the answer call starts, after search, as in the model comparison), and whether the Sketch kind
was chosen right (K1–K3). A bar stays "undecided" until every Question is run and graded.
`grades.md` and `score.md` hold no Rulebook text and can be committed.

## Development

```sh
npm test             # behaviour tests against the server API, in-process, fresh storage per test
npm run typecheck
npm run dev          # dev server on 0.0.0.0:3000
```
