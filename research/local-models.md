# Local models for rules Questions with citations

Research for issue #2: *Which local models can answer rules Questions with citations on home hardware?*
Researched 2026-12-08. Sources are listed inline and at the end. Where I could not find a primary source, the claim is marked **(uncertain)** or **(my estimate)**.

## TL;DR

- **No open-weight model "does citations" by itself** when you run it in Ollama or llama.cpp. The app has to supply them. Split the Rulebook into numbered **Rules**, retrieve the top few with an embedding model, and ask the model for JSON that matches a schema (`answer`, `cited_rule_ids[]`, `answerable: bool`). Then check in code that every cited ID was one of the retrieved Rules. Both runtimes can force schema-shaped JSON (Ollama `format`, llama.cpp `json_schema` / GBNF grammars).
- **No benchmark found measures "says 'the rulebook doesn't say'"**. The closest public evidence is Vectara's hallucination leaderboard, which grades faithful summarisation, not abstention. In it, the locally runnable models with the lowest hallucination rates are Phi-4 (3.7%, but 80.7% answer rate), Gemma 3 12B (4.4%), Qwen3-8B (4.8%), Gemma 4 26B-A4B (5.2%) and Granite 4.0-H-Small (5.2%). We would have to measure abstention ourselves on a small Slay the Spire Question set.
- **Recommended shortlist** (all Apache 2.0, all on Ollama):
  1. **Gemma 4 26B-A4B** (`gemma4:26b`, ~16-19 GB, 256K context, 3.8B active params so it runs fast). Best balance of grounding (5.2% hallucination), long-context retrieval and document parsing. Needs about a 24 GB GPU or a 32 GB+ Apple Silicon Mac.
  2. **gpt-oss-20b** (`gpt-oss:20b`, 14 GB, 128K). Fits in 16 GB and has the most published llama.cpp speed data. Only the 120B sibling is on Vectara's board (14.2%), so grounding for 20B is **unmeasured**.
  3. **Small-machine fallback: Qwen3-8B** (`qwen3:8b`, 5.2 GB, 40K) or **Gemma 4 E4B / 12B** (6.6-8 GB). Qwen3-8B scores 4.8% on Vectara. The Gemma 4 small sizes are not on the board yet.
  4. **Dense heavyweight**, if the home machine is big (24 GB GPU or 48 GB+ Mac): Gemma 4 31B or Qwen3.6-27B / Qwen3.8-27B. These are slower per token because they are dense, and they score no better than the MoE options on Vectara (Qwen3.6-27B is at 9.9%).
- **Embeddings:** `qwen3-embedding:0.6b` (32K input, MTEB Eng v2 70.70, Apache 2.0) or `embeddinggemma` (300M, 2K input, MTEB Eng v2 69.67, Gemma licence). Either is plenty for one Rulebook. A reranker is optional: Qwen3-Reranker, which llama-server's `/v1/rerank` can serve.
- **Hardware floor:** a 16 GB Apple Silicon Mac or a 16 GB NVIDIA GPU runs gpt-oss-20b. A Raspberry Pi is not a realistic host for answering Questions. The AI HAT+ 2 only ships 1-1.5B models, and hands-on reviews found the Pi CPU often beats it.
- **Sketches:** no primary source shows a local model producing reliable rules diagrams. The plausible route is for the model to emit **text diagrams** (Mermaid or SVG) that the app renders. Treat this as **(uncertain)** until it has been prototyped.

## 1. How citations and "doesn't say" would work locally

Neither runtime has a "documents + citations" mode for these models. Granite's model card mentions RAG only as a capability bullet, with no citation API ([Granite 4.0-H-Small card](https://huggingface.co/ibm-granite/granite-4.0-h-small)). Citations therefore have to come from the pipeline:

1. **Chunk the Rulebook into Rules**, each with a stable ID (for example `stS-combat-3.2`). Chunking scans needs OCR first. Gemma 4 and Qwen3.x are vision models with published document-parsing scores (OmniDocBench 1.5: Gemma 4 31B edit distance 0.131, Gemma 4 26B-A4B 0.149; Qwen3.8-27B 91.1) ([Gemma 4 card](https://gemma.ai/models/gemma-4/model-card/), [Qwen3.8-27B card](https://huggingface.co/Qwen/Qwen3.8-27B)). This is relevant to scanned Rulebooks, but OCR quality on our PDFs is **untested**.
2. **Retrieve** the top-k Rules with a local embedding model. Ollama `/api/embed` returns L2-normalised vectors and takes a string or an array ([Ollama embeddings docs](https://docs.ollama.com/capabilities/embeddings)).
3. **Constrain the answer shape.** Ollama: "Provide a JSON schema to the `format` field." It works on `/api/chat`, in the JS client, and through the OpenAI-compatible `response_format`. The docs advise also putting the schema in the prompt and using temperature 0. Structured outputs are *not* supported on Ollama cloud, which doesn't matter for us ([Ollama structured outputs](https://docs.ollama.com/capabilities/structured-outputs)). llama.cpp's `llama-server` has `json_schema` ("Set a JSON schema for grammar-based sampling") and GBNF `grammar` ([llama-server README](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md)).
4. **Validate in code.** Reject or retry when a cited ID is not in the retrieved set. When `answerable` is false, show "the rulebook doesn't say" and list the closest Rules. A schema guarantees the *shape* of the answer, not that it is *faithful*. Faithfulness still depends on the model, hence the evaluation below. *(This pipeline is my design recommendation, not a sourced fact.)*

Context window: a short Rulebook might fit entirely in a 128-256K context. However, Ollama's default context is **4K under 24 GiB VRAM, 32K at 24-48 GiB, and 256K at 48 GiB or more**. It is raised with `OLLAMA_CONTEXT_LENGTH` ([Ollama context length](https://docs.ollama.com/context-length)). Long contexts also cost prefill time (see §4), and long-context recall is imperfect even in strong models: on MRCR v2 8-needle at 128K, Gemma 4 31B scores 66.4%, 26B-A4B 44.1%, 12B 43.4%, and E4B 25.4% ([Gemma 4 card](https://gemma.ai/models/gemma-4/model-card/)). **Retrieval of a few Rules is preferable to stuffing the whole Rulebook into the prompt.**

## 2. Candidate answer models

| Model (Ollama tag) | Type / params | Context | Ollama download | Licence | Vectara hallucination rate (answer rate) |
|---|---|---|---|---|---|
| Gemma 4 E4B (`gemma4:e4b`) | dense, 4.5B effective | 128K | 6.6-9.5 GB | Apache 2.0 | not listed |
| Gemma 4 12B (`gemma4:12b`) | dense, 11.95B | 256K | 7.7-8.0 GB | Apache 2.0 | not listed |
| **Gemma 4 26B-A4B** (`gemma4:26b`) | MoE, 25.2B total / 3.8B active | 256K | 16-19 GB | Apache 2.0 | **5.2% (99.8%)** |
| Gemma 4 31B (`gemma4:31b`) | dense, 30.7B | 256K | 19-20 GB | Apache 2.0 | 7.4% (100%) |
| Gemma 3 12B | dense | n/a | n/a | Gemma licence | 4.4% (97.4%) |
| **gpt-oss-20b** (`gpt-oss:20b`) | MoE, 21B / 3.6B active, MXFP4 | 128K | 14 GB | Apache 2.0 | not listed (120B: 14.2%) |
| **Qwen3-8B** (`qwen3:8b`) | dense | 40K | 5.2 GB | Apache 2.0 | **4.8% (99.9%)** |
| Qwen3-4B (`qwen3:4b`) | dense | 256K | 2.5 GB | Apache 2.0 | 5.7% (99.9%) |
| Qwen3-14B (`qwen3:14b`) | dense | 40K | 9.3 GB | Apache 2.0 | 5.4% (99.9%) |
| Qwen3.6-27B (`qwen3.6:27b`) | dense, 27B, vision | 256K (to ~1M) | 17-19 GB | Apache 2.0 | 9.9% (99.8%) |
| Qwen3.6-35B-A3B (`qwen3.6:35b`) | MoE | 256K | 23 GB | Apache 2.0 | not listed (Qwen3.5-35B-A3B: 10.5%) |
| Qwen3.8-27B | dense, hybrid DeltaNet/attention | 256K (to 1M) | not checked | Apache 2.0 | not listed |
| Phi-4 | dense, 14B | n/a | n/a | n/a | 3.7% (**80.7%**) |
| Granite 4.0-H-Small | MoE, 32B / 9B active | 128K | n/a | Apache 2.0 | 5.2% (100%) |
| Mistral Small 2501 | dense | n/a | n/a | n/a | 5.1% (97.9%) |

Sources: [Gemma 4 card](https://gemma.ai/models/gemma-4/model-card/), [gpt-oss-20b card](https://huggingface.co/openai/gpt-oss-20b) ("run within 16GB of memory", reasoning effort low/medium/high), [Qwen3.6-27B card](https://huggingface.co/Qwen/Qwen3.6-27B), [Qwen3.8-27B card](https://huggingface.co/Qwen/Qwen3.8-27B), [Granite 4.0-H-Small card](https://huggingface.co/ibm-granite/granite-4.0-h-small), Ollama tag pages ([gemma4](https://ollama.com/library/gemma4/tags), [qwen3](https://ollama.com/library/qwen3/tags), [qwen3.6](https://ollama.com/library/qwen3.6/tags), [gpt-oss](https://ollama.com/library/gpt-oss/tags)), and the [Vectara hallucination leaderboard](https://github.com/vectara/hallucination-leaderboard) (updated 2026-11-30). "n/a" means I did not check it.

Notes and caveats:
- **What Vectara measures:** summaries of 7,700+ articles, judged by HHEM-2.3 for factual consistency with the source, at temperature 0. That is a proxy for "stays grounded in the Rulebook". It is **not** a test of answering Questions or of abstaining. A low *answer rate* (Phi-4 80.7%, Gemma 3 4B 67.3%) means the model often refused or gave very short output. That could show up as useful caution or as annoying non-answers. **(uncertain how it transfers.)**
- **Newer is not more grounded here.** Qwen3.5/3.6-27B (9.9-12.1%) and Ministral 3 (19-24%) score worse than older, smaller Qwen3 and Gemma models on this board.
- **Thinking mode.** Qwen3.6 and 3.8 think by default (`enable_thinking: False` turns it off), and gpt-oss has reasoning effort levels. Thinking adds output tokens, and so latency, at the table. Whether it improves abstention is **untested**.
- The Gemma 4 card gives no release date (it says © 2026). The Qwen3.6 card says April 2026. Qwen3.8's date was not found.

## 3. Embedding models (retrieval over a Rulebook)

| Model (Ollama) | Params | Dims | Max input | MTEB Eng v2 (mean task) | Licence |
|---|---|---|---|---|---|
| `qwen3-embedding:0.6b` | 0.6B | 32-1024 (MRL) | 32K | 70.70 | Apache 2.0 |
| `qwen3-embedding:4b` / `:8b` | 4B / 8B | up to 2560 / 4096 | 32K | 74.60 / 75.22 | (licence not restated on card) |
| `embeddinggemma` | 300M | 768 (MRL 512/256/128) | **2,048** | 69.67 | Gemma licence (gated on HF) |

Sources: [Qwen3-Embedding-0.6B card](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B), [EmbeddingGemma card](https://huggingface.co/google/embeddinggemma-300m), [Ollama embedding models](https://ollama.com/search?c=embedding). Ollama also lists `bge-m3` (567M), `nomic-embed-text` (and v2-moe), `mxbai-embed-large`, `snowflake-arctic-embed2`, `granite-embedding`, and a newer `embeddinggemma-2` (270M-740M, Gemma 4 based). I did not verify those cards.

Recommendation: `qwen3-embedding:0.6b`. It has a permissive licence, its 32K input means no Rule needs truncating, it is small, and its scores are competitive. The Qwen3-Reranker 0.6B/4B/8B models exist (same card). llama-server exposes `/v1/rerank` behind the `--rerank` flag ([llama-server README](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md)). Whether Ollama serves rerankers was **not verified**. For a corpus the size of a single Rulebook, embeddings plus keyword search (BM25) are probably enough **(my estimate)**.

## 4. Hardware and latency at the table

Measured llama.cpp throughput for **gpt-oss-20b** (prompt processing at 2K tokens / generation), from the official llama.cpp gpt-oss guide ([ggml-org/llama.cpp#15396](https://github.com/ggml-org/llama.cpp/discussions/15396)):

| Hardware | pp2048 t/s | tg128 t/s |
|---|---|---|
| M1 Pro 32 GB | 516 | 45.7 |
| M1 Max 64 GB | 995 | 75.2 |
| M4 Max 36 GB | 1,277 | 92.4 |
| RTX 5060 Ti 16 GB | 3,839 | 111.5 |
| RTX 3090 24 GB | 5,171 | 161.8 |
| RTX 4090 24 GB | 8,022 | 222.0 |
| RX 7900 XT 20 GB (ROCm) | 4,252 | 101.9 |

The same guide says 8 GB Macs cannot run gpt-oss, and 16 GB Macs need `--n-cpu-moe 12 -c 32768 --no-mmap` (no benchmarks given). It has no CPU-only or mini-PC numbers, only a link to Radeon 890M iGPU results.

For older and smaller Macs, the long-running Apple Silicon thread ([llama.cpp#4167](https://github.com/ggml-org/llama.cpp/discussions/4167)) gives LLaMA-7B Q4_0 generation speeds: M1 about 14 t/s, M2 about 22, M3 about 21, M4 about 24, M4 Pro about 50, M4 Max 70-83, and on a newer build M5 about 32 and M5 Pro about 67 t/s.

**Latency at the table (my estimate, from the numbers above).** Assume a retrieval prompt of about 3K tokens and a 150-token answer with no thinking. On an M1 Pro running gpt-oss-20b that is about 6 s prefill plus 3.3 s generation, roughly **10 s**. On an M4 Max it is about 2.5 s + 1.6 s, roughly **4 s**. On an RTX 3090 it is about 0.6 s + 0.9 s, roughly **1.5 s**. Gemma 4 26B-A4B has a similar active-parameter count (3.8B vs 3.6B), so it should land in the same range, but I found no published benchmark for it. Thinking mode, or stuffing the whole Rulebook into context, multiplies these numbers. Streaming the answer hides part of the wait.

**Raspberry Pi.** The official AI HAT+ 2 (Hailo-10H, 8 GB on-board RAM, 40 TOPS INT4, $130, released 2026-01-15) ships only 1-1.5B models: Llama 3.2 1B, Qwen2.5 1.5B, DeepSeek-R1-Distill 1.5B ([Raspberry Pi announcement](https://www.raspberrypi.com/news/introducing-the-raspberry-pi-ai-hat-plus-2-generative-ai-on-raspberry-pi-5/)). Hands-on reviews (secondary) found the Pi 5 CPU often beats the HAT ([Jeff Geerling](https://jeffgeerling.com/blog/2026/raspberry-pi-ai-hat-2)) and measured about 6.5 t/s in one run ([CNX Software](https://www.cnx-software.com/2026/01/20/raspberry-pi-ai-hat-2-review-a-40-tops-ai-accelerator-tested-with-computer-vision-llm-and-vlm-workloads/)). Models that small have no grounding evidence in the sources above. **A Pi could host the Next.js app and the Library, but not the model.**

**Hardware tiers (my synthesis):**
- *Minimum:* 16 GB Apple Silicon Mac, or a PC with a 16 GB NVIDIA GPU. Runs gpt-oss-20b or Qwen3-8B / Gemma 4 12B with the default 4K context raised. Expect roughly 5-10 s answers on older Macs.
- *Comfortable:* a 32 GB+ M-series Pro/Max Mac or a 24 GB GPU (3090/4090). Runs Gemma 4 26B-A4B with headroom for a 32K context, at roughly 2-5 s answers.
- *Mini-PC (AMD iGPU or CPU only):* **no primary benchmark found**. Plausible for 4-8B models, but this is unverified.

## 5. Sketches (diagrams)

I found no model card or benchmark that measures generating rules diagrams. What the sources support:
- Gemma 4 and Qwen3.x take images as *input*, and Gemma 4 lists "pointing" and document parsing ([Gemma 4 card](https://gemma.ai/models/gemma-4/model-card/)). That helps with *reading* diagrams in Rulebooks, not with drawing new ones.
- None of the shortlisted models generate images.

The plausible path is for the model to write **text-based diagrams** (Mermaid flowcharts and sequence diagrams for turn structure, or small SVGs) that the app renders and checks for syntax errors, with retries. Quality on spatial or board-layout rules is **(uncertain)** and needs a prototype. A Slay the Spire combat-turn flowchart is a good first test.

## 6. Open items and next steps

- Build a 20-30 Question eval for Slay the Spire, including about 1/3 unanswerable Questions. Run Gemma 4 26B-A4B, gpt-oss-20b, Qwen3-8B and Gemma 4 12B through the same retrieve-then-JSON pipeline and score citation validity, correctness and correct abstention. No public benchmark answers this for us.
- Decide which home machine will host it. That decides the tier above.
- Check whether the Slay the Spire Rulebook PDF is digital or scanned, and test OCR with a vision model if it is scanned.

## Sources

- Vectara hallucination leaderboard: https://github.com/vectara/hallucination-leaderboard
- Gemma 4 model card: https://gemma.ai/models/gemma-4/model-card/
- Qwen3.6-27B: https://huggingface.co/Qwen/Qwen3.6-27B
- Qwen3.8-27B: https://huggingface.co/Qwen/Qwen3.8-27B
- gpt-oss-20b: https://huggingface.co/openai/gpt-oss-20b
- Granite 4.0-H-Small: https://huggingface.co/ibm-granite/granite-4.0-h-small
- Qwen3-Embedding-0.6B: https://huggingface.co/Qwen/Qwen3-Embedding-0.6B
- EmbeddingGemma: https://huggingface.co/google/embeddinggemma-300m
- Ollama docs (structured outputs, context length, embeddings): https://docs.ollama.com/capabilities/structured-outputs, https://docs.ollama.com/context-length, https://docs.ollama.com/capabilities/embeddings
- Ollama library tag pages: https://ollama.com/library/gemma4/tags, https://ollama.com/library/qwen3/tags, https://ollama.com/library/qwen3.6/tags, https://ollama.com/library/gpt-oss/tags, https://ollama.com/search?c=embedding
- llama-server README: https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md
- llama.cpp gpt-oss guide: https://github.com/ggml-org/llama.cpp/discussions/15396
- llama.cpp Apple Silicon benchmarks: https://github.com/ggml-org/llama.cpp/discussions/4167
- Raspberry Pi AI HAT+ 2: https://www.raspberrypi.com/news/introducing-the-raspberry-pi-ai-hat-plus-2-generative-ai-on-raspberry-pi-5/
- Secondary (Pi hands-on): https://jeffgeerling.com/blog/2026/raspberry-pi-ai-hat-2, https://www.cnx-software.com/2026/01/20/raspberry-pi-ai-hat-2-review-a-40-tops-ai-accelerator-tested-with-computer-vision-llm-and-vlm-workloads/
