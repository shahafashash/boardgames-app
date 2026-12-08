# PROTOTYPE (throwaway): Sketches in a Thread

Answers **Can a local model draw useful Sketches?** for the Game Night Companion map.

A mock Thread screen for Slay the Spire. The local model (Ollama, Qwen3-8B) answers from
the Rules, decides from the conversation whether a picture helps and which kind
(flowchart / scene / anatomy / grid / none), then fills a kind-specific schema of game
objects. The app lays everything out and draws it inline with tldraw.

Run (needs the Slay the Spire Rulebook PDF at the repo root and Ollama with `qwen3:8b`):

    python3 -m venv .venv && .venv/bin/pip install pymupdf && .venv/bin/python extract_rules.py
    npm install && npm run dev

`src/rules.local.json` is generated and gitignored: the Rulebook is copyrighted.
`screenshots/` holds what the model drew on an M3 / 16 GB MacBook Air.
