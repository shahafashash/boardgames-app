#!/bin/sh
# Sets up the app's local Python environment (python/.venv) with the exact
# versions pinned in python/uv.lock. The app runs Docling from it to import
# Rulebooks, and the reranker sidecar (python/reranker.py) for rule search. Needs uv (https://docs.astral.sh/uv/) and Python 3.12.
# Safe to run again, e.g. after updating the code.
set -eu
cd "$(dirname "$0")/../python"

if ! command -v uv >/dev/null 2>&1; then
  echo "uv is not installed. Install it with: brew install uv   (or see https://docs.astral.sh/uv/)" >&2
  exit 1
fi

uv sync --frozen --python 3.12
echo "Checking Docling…"
.venv/bin/python -c "import docling; from importlib.metadata import version; print('Docling', version('docling'), 'is ready')"
echo "The first Rulebook import downloads Docling's models once, unless they are already cached."
echo "Fetching the reranker model (Qwen3-Reranker-0.6B, about 1.2 GB) for rule search, unless it is already cached…"
.venv/bin/python -c "from huggingface_hub import snapshot_download; snapshot_download('Qwen/Qwen3-Reranker-0.6B'); print('The reranker is ready')"
