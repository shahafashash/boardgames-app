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

---

# Rerun after search and prompt fixes ([Do search and prompt fixes bring Qwen3.5-9B over the bars?](https://github.com/shahafashash/boardgames-app/issues/18))

Same laptop (mains power, `caffeinate`), Ollama 0.40.21, Qwen3.5-9B and Gemma 4 12B, all 64 Questions with RU2 back in. The previous run's results are in this branch's history (`b059a8d`); the files above are now the rerun's.

## What changed
- **Rule split** (`build_rules.py`): Rules follow the Docling body's reading order. There is one Rule per glossary or keyword entry ("Term - …") where the section is a glossary (its heading says so, or it has ≥4 entries in alphabetical order) or too long to search as one (>1,200 chars), plus one Rule per FAQ answer and per table (contents tables skipped). Procedure steps ("Reset - …", "Draw - …") stay in their section. Slay the Spire went from 95 to 165 Rules; *p24 Abilities & Keywords* is now 16 Rules.
- **Exception Rules** (`run.py`): faction Rules in the *Law* (N.2.x, N≥6) are linked to the general clause they change (nearest by embedding, ≥0.6). Any clause that references a candidate (e.g. 9.2.3 → "(4.2.1)", 7.7 → "(7.5.2)") joins the rerank pool, and naming a faction (cats/Marquise, Eyrie, Alliance, Vagabond) adds that faction's Rules. Up to 2 extra slots go to linked or exception Rules the reranker scores ≥0.5, so the context is 6 to 8 Rules. Law clauses are searched with their chapter title, and keywords are plural-stemmed.
- **Prompt**: a `quote` field comes first in the answer shape (the deciding sentence, word for word, or "" when the Rules are silent). The prompt says "silence is not a rule", with two examples from another game, and asks the model to keep every condition, to let a specific faction Rule win over a general one, and to cite every Rule used. `quote_found` records whether the quote is really in the context.
- **Test set**: RU2 is now a partial decline: it must say what *Law* A.3 says (bots are a setup option, played by the Law of Rootbotics) and cite A.3 (C.6/C.7 also count). S06 also accepts the new p24 *Strength* Rule, which the split created and which states the same rule as p16.

## Results (agent's grades in `grades.py`; `python score.py`)
| Model | Correct | Correct + cites right Rule (bar 80%) | Correctly declined (bar 80%) | Gap rows without a ruling | Answerable wrongly declined | Cut off at 700 tokens | First words (median) | Full answer (median, bar ~15 s) | Search (median) |
|---|---|---|---|---|---|---|---|---|---|
| Qwen3.5-9B | 33/43 | 27/43 = 63% | 13/21 = 62% | 3/6 | 0 | 4 | 13.2 s | 21.2 s | 6.8 s |
| **Gemma 4 12B** | 37/43 | **33/43 = 77%** | **18/21 = 86%** | 4/6 | 1 | 0 | 22.0 s | 29.7 s | 6.9 s |

The search check (`RETRIEVE_ONLY=1 python run.py x`) found the right Rule for 38/43 Questions (36 before). Still missed: W07 (Wingspan's play-a-bird section), R10 (Turmoil 7.7), R14 (Recruit 6.5.3, ranked 14th by the reranker) and K3 (card anatomy, p7). Qwen3.5-9B got worse with the quote field. It still turns silence into "no, you can't" (SU1, WU4b), and 4 answers ran to the 700-token limit after the suggestion and never closed the JSON. Gemma 4 12B declines cleanly and asks back when it helps (WU4). It misses mostly on citations: it uses an exception Rule without citing it (K2), or cites the LtP Rule where the test set wants the *Law* clause. Sketches: Gemma chose flowchart and anatomy right (+20–23 s) but no Sketch for the scene (K2). Qwen chose anatomy for the scene again (+19–36 s).

**Decision (Host): Gemma 4 12B, quality first**, accepting about 30 s per answer for now. Speed is to be improved later.
