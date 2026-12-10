"""The reranker sidecar: Qwen3-Reranker-0.6B scoring Rules for a Question.

    python reranker.py --port PORT      (PORT 0 picks a free port)

Loads the model once, then serves on 127.0.0.1:
  POST /rerank  {"query": str, "documents": [str]}  ->  {"scores": [float]}   each 0-1
  GET  /health  ->  {"ok": true}
Once the model is loaded and the server is listening it prints one line,
{"port": N}, to stdout; the app (src/server/search/models.ts) starts it and waits
for that line. Errors are answered as {"error": "..."} with status 400/500.
The behaviour tests replace this script with test/fake-reranker.mjs, which keeps
the same contract.

Scoring is the one validated in the model-comparison prototype: the
probability that the next token is "yes" rather than "no" after Qwen3's
reranker prompt, documents cut at 1,500 characters by the app and each pair at
700 tokens, batches of 5.
"""

import argparse
import json
import os
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer

# The model is fetched once by scripts/setup-python.sh; on Game Night it loads
# from the local cache without reaching the internet.
os.environ.setdefault("HF_HUB_OFFLINE", "1")

import torch  # noqa: E402
from transformers import AutoModelForCausalLM, AutoTokenizer  # noqa: E402

MODEL = "Qwen/Qwen3-Reranker-0.6B"
INSTRUCT = "Given a question asked while playing a board game, judge whether this rulebook passage helps answer it"
MAX_TOKENS = 700
BATCH = 5

PREFIX = (
    "<|im_start|>system\nJudge whether the Document meets the requirements based on the Query and the Instruct "
    'provided. Note that the answer can only be "yes" or "no".<|im_end|>\n<|im_start|>user\n'
)
SUFFIX = "<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n"


class Reranker:
    def __init__(self) -> None:
        self.device = "mps" if torch.backends.mps.is_available() else "cpu"
        dtype = torch.float16 if self.device == "mps" else torch.float32
        self.tok = AutoTokenizer.from_pretrained(MODEL, padding_side="left")
        self.model = AutoModelForCausalLM.from_pretrained(MODEL, dtype=dtype).to(self.device).eval()
        self.yes = self.tok.convert_tokens_to_ids("yes")
        self.no = self.tok.convert_tokens_to_ids("no")
        self.prefix = self.tok.encode(PREFIX, add_special_tokens=False)
        self.suffix = self.tok.encode(SUFFIX, add_special_tokens=False)

    @torch.no_grad()
    def scores(self, query: str, documents: list[str]) -> list[float]:
        pairs = [f"<Instruct>: {INSTRUCT}\n<Query>: {query}\n<Document>: {d}" for d in documents]
        out: list[float] = []
        for i in range(0, len(pairs), BATCH):
            enc = self.tok(
                pairs[i : i + BATCH],
                padding=False,
                truncation="longest_first",
                return_attention_mask=False,
                max_length=MAX_TOKENS,
            )
            enc["input_ids"] = [self.prefix + ids + self.suffix for ids in enc["input_ids"]]
            enc = self.tok.pad(enc, padding=True, return_tensors="pt").to(self.device)
            logits = self.model(**enc, logits_to_keep=1).logits[:, -1, :]
            pair = torch.stack([logits[:, self.no], logits[:, self.yes]], 1).float()
            out += torch.log_softmax(pair, 1)[:, 1].exp().tolist()
        return out


def serve(reranker: Reranker, port: int) -> None:
    class Handler(BaseHTTPRequestHandler):
        def answer(self, status: int, body: dict) -> None:
            data = json.dumps(body).encode()
            self.send_response(status)
            self.send_header("content-type", "application/json")
            self.send_header("content-length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self) -> None:
            if self.path == "/health":
                return self.answer(200, {"ok": True})
            self.answer(404, {"error": "not found"})

        def do_POST(self) -> None:
            if self.path != "/rerank":
                return self.answer(404, {"error": "not found"})
            try:
                body = json.loads(self.rfile.read(int(self.headers.get("content-length", 0))) or b"{}")
                query, documents = body["query"], body["documents"]
                if not isinstance(query, str) or not all(isinstance(d, str) for d in documents):
                    raise ValueError("query is a string and documents a list of strings")
            except (ValueError, KeyError, TypeError) as error:
                return self.answer(400, {"error": str(error)})
            try:
                self.answer(200, {"scores": reranker.scores(query, documents)})
            except Exception as error:  # a failed rerank must not stop the sidecar
                self.answer(500, {"error": str(error)})

        def log_message(self, *args) -> None:  # quiet: the app's own output stays readable
            pass

    # One request at a time: the model runs one batch at a time anyway.
    server = HTTPServer(("127.0.0.1", port), Handler)
    print(json.dumps({"port": server.server_address[1]}), flush=True)
    server.serve_forever()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--port", type=int, default=0)
    args = parser.parse_args()
    try:
        reranker = Reranker()
    except Exception as error:
        print(f"Could not load {MODEL}: {error}", file=sys.stderr)
        return 1
    try:
        serve(reranker, args.port)
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
