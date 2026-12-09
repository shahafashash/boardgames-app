# PROTOTYPE, throwaway: local model comparison for Questions

Answers [Which local model answers Questions well enough on the Host's laptop?](https://github.com/shahafashash/boardgames-app/issues/17). It ran on the Host's MacBook Air (M3, 16 GB, macOS 26.3, mains power, sleep prevented) with Ollama 0.40.21, against the signed-off [Question test set](https://github.com/shahafashash/boardgames-app/blob/task/question-test-set/evals/question-test-set.md).

The Rulebook text isn't committed (copyright). `build_rules.py` rebuilds `rules.json` from the local Docling JSON.

## Pipeline (as decided in [How are Questions answered?](https://github.com/shahafashash/boardgames-app/issues/9))
BM25 + `qwen3-embedding:0.6b` → reciprocal-rank fusion (top 20) → `Qwen3-Reranker-0.6B` (MPS, fp16) → top 6 Rules → one streamed answer call. Its schema-forced JSON is `{answer, cited, answerable, ask_back, suggestion, visual}`, and the code maps cited numbers to Rule ids. For Sketch rows, a second call fills the kind's schema (ported from `prototype/sketch-thread`). Thread follow-ups carry the previous exchange. Settings: `think:false`, temperature 0.2, `num_ctx` 8192.

## Results (64 Questions; RU2 excluded as a test-set error)
| Model | Correct | Correct + cites right Rule (bar 80%) | Correctly declined (bar 80%) | Gap rows without a ruling | Answerable wrongly declined | First words (median, bar ~3 s) | Full answer (median, bar ~10 s) | Search (median) |
|---|---|---|---|---|---|---|---|---|
| Qwen3-8B | 28/43 | 24/43 = 56% | 11/20 = 55% | 2/6 | 2 | 8.8 s | 13.6 s | 5.1 s |
| **Qwen3.5-9B** | 35/43 | **30/43 = 70%** | **15/20 = 75%** | 3/6 | 0 | 12.3 s | 19.8 s | 6.5 s |
| Gemma 4 12B | 27/43 | 24/43 = 56% | 15/20 = 75% | 1/6 | 11 | 19.3 s | 30.5 s | 6.9 s |

Search found the right Rule for 36/43 answerable Questions. When it did, Qwen3.5-9B was correct and cited the right Rule 30/36 = 83%.

**Sketches** (second call): Qwen3.5-9B chose flowchart, anatomy (should have been a scene) and anatomy, adding 21–33 s. Gemma 4 chose all three kinds right but added 21–57 s. Qwen3-8B chose none for the scene.

**Speed experiment** (Qwen3.5-9B, 15 answerable Questions, top 3 Rules, 10 rerank candidates, fixed instructions first): first words 8.1 s, full answer 13.2 s and search 3.5 s (medians), down from 13.0 / 19.0 / 6.9 s. The prompt shrank from about 1,800 to 1,100 tokens, but the laptop reads prompts at only about 140 tokens/s, so 3 s is out of reach this way.

## Files
`run.py` (harness), `build_rules.py`, `parse_testset.py` (cites → Rule ids), `grades.py` (the agent's grades), `score.py`, `side.py` / `sheet.py` (review views), `SPOTCHECK.md` (20 rows for the Host), `results-*.jsonl`, `exp-fast.jsonl`.
