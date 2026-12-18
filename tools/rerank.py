"""Scores how well rulebook passages answer a Question, with Qwen3-Reranker-0.6B. A long-lived process.

    python rerank.py            read requests from stdin, one JSON object a line
    python rerank.py --download fetch the model into tools/models/reranker

It prints {"ready": true} once the model is loaded, then one answer a request:
    in   {"id": 1, "query": "...", "docs": ["...", ...]}
    out  {"id": 1, "scores": [0.91, ...]}   each from 0 to 1, in the order given
The app (src/server/reranker) reads those lines.
"""

import json
import os
import sys
from pathlib import Path

REPO = "Qwen/Qwen3-Reranker-0.6B"
MODEL_DIR = Path(__file__).resolve().parent / "models" / "reranker"

# The yes/no prompt the model was trained with.
PREFIX = (
    "<|im_start|>system\nJudge whether the Document meets the requirements based on the Query and the Instruct provided. "
    'Note that the answer can only be "yes" or "no".<|im_end|>\n<|im_start|>user\n'
)
SUFFIX = "<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n"
INSTRUCT = "Given a question asked while playing a board game, judge whether this rulebook passage helps answer it"
BATCH, MAX_TOKENS, DOC_CHARS = 5, 700, 1500


def say(**message):
    print(json.dumps(message), flush=True)


def download():
    from huggingface_hub import snapshot_download

    snapshot_download(REPO, local_dir=MODEL_DIR)


def main():
    # Nothing is fetched at the table.
    os.environ.setdefault("HF_HUB_OFFLINE", "1")

    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    device = "mps" if torch.backends.mps.is_available() else "cpu"
    source = MODEL_DIR if MODEL_DIR.is_dir() else REPO
    tokenizer = AutoTokenizer.from_pretrained(source, padding_side="left")
    model = AutoModelForCausalLM.from_pretrained(source, dtype=torch.float16).to(device).eval()
    yes, no = tokenizer.convert_tokens_to_ids("yes"), tokenizer.convert_tokens_to_ids("no")
    prefix = tokenizer.encode(PREFIX, add_special_tokens=False)
    suffix = tokenizer.encode(SUFFIX, add_special_tokens=False)

    @torch.no_grad()
    def score(query, docs):
        pairs = [f"<Instruct>: {INSTRUCT}\n<Query>: {query}\n<Document>: {doc[:DOC_CHARS]}" for doc in docs]
        out = []
        for start in range(0, len(pairs), BATCH):
            encoded = tokenizer(
                pairs[start : start + BATCH], padding=False, truncation="longest_first", return_attention_mask=False, max_length=MAX_TOKENS
            )
            encoded["input_ids"] = [prefix + ids + suffix for ids in encoded["input_ids"]]
            batch = tokenizer.pad(encoded, padding=True, return_tensors="pt").to(device)
            logits = model(**batch, logits_to_keep=1).logits[:, -1, :]
            both = torch.stack([logits[:, no], logits[:, yes]], 1).float()
            out += torch.log_softmax(both, 1)[:, 1].exp().tolist()
        return out

    say(ready=True)
    for line in sys.stdin:
        request = json.loads(line)
        say(id=request["id"], scores=score(request["query"], request["docs"]))


if __name__ == "__main__":
    download() if "--download" in sys.argv else main()
