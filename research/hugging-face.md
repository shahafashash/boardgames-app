# What on Hugging Face can help us?

Research for [issue #4](https://github.com/shahafashash/boardgames-app/issues/4), part of the MVP map ([#1](https://github.com/shahafashash/boardgames-app/issues/1)).
Surveyed 2026-12-08.

## Method and sources

- Primary sources only: Hugging Face model cards, dataset cards and Space READMEs, plus the public Hub API (`https://huggingface.co/api/models/<id>`, `/api/datasets/<id>`, `/api/spaces?search=`, `/api/models/<id>/tree/main`).
- **Licence** is the `license` field from the repo's card metadata, checked against the card text where the card says more.
- **Params** is the Hub API's `safetensors.total` unless the card states a different figure (noted when they differ).
- **Weights on disk** is the size of the actual file in the repo (from the tree API), not an estimate. For quantised builds the file named is the one measured.
- **Hardware notes** quote the card where it says something. Where it says nothing, the note is marked *(estimate)*: as a rule of thumb, a model needs roughly its weights file in RAM/VRAM plus headroom for context. We do not yet know the home machine's specs, so these are sizing guides, not guarantees.
- The Hub changes daily. Several candidates below were released in the last few weeks (noted with dates); expect newer ones by the time we build.

Domain terms (**Game**, **Rulebook**, **Rule**, **Question**, **Tutorial**, **Sketch**, **Library**, **Vote**) are as in `GLOSSARY.md`.

## Short answer

1. **Answering Questions / writing Tutorials**: a 4B to 12B open-weight instruction model, run quantised through llama.cpp/Ollama, is the practical tier for one home machine. The strongest Apache-2.0 candidates are **Qwen3.5-9B** and **Gemma 4 12B** (both also read images, which helps with scanned pages and rulebook diagrams). Smaller fallbacks: Qwen3.5-4B, Gemma 4 E4B. Bigger if there is a 16 GB+ GPU or a large-memory Mac: Gemma 4 26B A4B, gpt-oss-20b, Qwen4-35B-A3B.
2. **Search over Rules**: small, permissive embedding and reranker models are plentiful. **Qwen3-Embedding-0.6B + Qwen3-Reranker-0.6B** (Apache-2.0) is a solid default; **bge-small-en-v1.5 + a cross-encoder** is the lightest option and is what two existing rulebook-RAG Spaces use.
3. **Rulebook PDFs (digital and scanned)**: the **Docling** family (layout model `docling-layout-heron`, `granite-docling` 258M / v2 500M / v2 2B, all Apache-2.0) turns pages into structured text with element types and bounding boxes, which suits citeable **Rules**. For hard scans, **PaddleOCR-VL-1.8** (Apache-2.0, ~1B, page-deformation handling) and **GLM-OCR** (MIT, 0.9B) are the small, strong options.
4. **Sketches**: nothing on the Hub turns rule text into an accurate rules diagram. The realistic path is to have the main LLM emit a structured format (Mermaid, SVG or our own JSON) that the app renders. Image-to-SVG models (**Unlimited-SVG**, MIT; **StarVector**, Apache-2.0) could vectorise diagrams that are already in a Rulebook. Text-to-image models are a poor fit for precise diagrams.
5. **Board-game data**: there is **nothing for Slay the Spire: The Board Game**. What exists is for the *video game* (card data, CC-BY-4.0 curation, Mega Crit IP). The most useful board-game items are **BoardgameQA** (a reasoning-with-conflicting-rules benchmark that includes an "unknown" label) and the **boardgames-rag** Space as a reference architecture.

---

## 1. QA / instruction models (Questions, Tutorials)

What we need: follow instructions, answer only from retrieved **Rules** and cite them, say "unclear" when the Rulebook does not settle it, and run offline on one home machine. Vision input is a bonus (scanned pages, diagrams).

| Model | Licence | Params | Context | Weights on disk (quantised) | Notes |
|---|---|---|---|---|---|
| [Qwen/Qwen3.5-9B](https://huggingface.co/Qwen/Qwen3.5-9B) | Apache-2.0 | 9.65B ("9B" on card) | 262,144 native | Q4_K_M 5.68 GB, Q8_0 9.53 GB, + vision projector 0.92 GB ([unsloth GGUF](https://huggingface.co/unsloth/Qwen3.5-9B-GGUF)) | Card: "Causal Language Model with Vision Encoder"; 201 languages. Released 2026-02. |
| [Qwen/Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B) | Apache-2.0 | 4.66B | 262,144 native | Q4_K_M 2.74 GB, Q8_0 4.48 GB, + projector 0.68 GB ([unsloth GGUF](https://huggingface.co/unsloth/Qwen3.5-4B-GGUF)) | Same family, half the size. Also 2B and 0.8B siblings. |
| [google/gemma-4-12B-it](https://huggingface.co/google/gemma-4-12B-it) | Apache-2.0 | 11.95B | 256K | QAT q4_0 GGUF 6.98 GB + projector 0.18 GB ([google GGUF](https://huggingface.co/google/gemma-4-12B-it-qat-q4_0-gguf)) | Card: text, image, audio input; "encoder-free" unified model; configurable thinking; native system role. Google ships its own quantisation-aware-trained GGUF. Released 2026-05. |
| [google/gemma-4-E4B-it](https://huggingface.co/google/gemma-4-E4B-it) | Apache-2.0 | 4.5B effective (8B with embeddings) | 128K | QAT q4_0 GGUF 5.15 GB ([google GGUF](https://huggingface.co/google/gemma-4-E4B-it-qat-q4_0-gguf)) | Card: targeted at "mobile and edge devices"; text, image, audio. E2B sibling is smaller still. |
| [google/gemma-4-26B-A4B-it](https://huggingface.co/google/gemma-4-26B-A4B-it) | Apache-2.0 | 25.2B total, 3.8B active (MoE) | 256K | QAT q4_0 GGUF 14.44 GB ([google GGUF](https://huggingface.co/google/gemma-4-26B-A4B-it-qat-q4_0-gguf)) | Card: "runs almost as fast as a 4B-parameter model". Needs the memory of a 26B model, the speed of a 4B one. |
| [openai/gpt-oss-20b](https://huggingface.co/openai/gpt-oss-20b) | Apache-2.0 | 21B total, 3.6B active | (not stated in card text) | MXFP4 weights shipped | Card: "run within 16GB of memory"; Ollama instructions for consumer hardware. Text only. |
| [Qwen/Qwen4-35B-A3B](https://huggingface.co/Qwen/Qwen4-35B-A3B) | Apache-2.0 | 35B with 3B active, plus 20B n-gram embedding and 2B MTP (API reports 56.8B tensors) | 1,048,576 native | UD-Q4_K_M ≈ 35.2 GB (two shards, 23.66 + 11.52 GB) ([unsloth GGUF](https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF)) | Released 2026-12-03, very new. Card lists llama.cpp, Ollama, MLX support. Too big for a typical single consumer GPU; plausible on a large-memory Mac *(estimate)*. |

Also seen, not recommended for us:

- [meta-llama/Llama-3.1-8B-Instruct](https://huggingface.co/meta-llama/Llama-3.1-8B-Instruct): Llama 3.1 community licence and a manually gated repo; older (2024-07) than the options above.
- [microsoft/Aion-1.0-Instruct-2.3B](https://huggingface.co/microsoft/Aion-1.0-Instruct-2.3B) (MIT, 2.29B, released 2026-11-18) and [openbmb/MiniCPM5-15B-A2.5B](https://huggingface.co/openbmb/MiniCPM5-15B-A2.5B) (Apache-2.0, 15B) are new and permissive but less proven; worth a look only if the above disappoint.
- [Qwen/Qwen3.8-Flash-Next](https://huggingface.co/Qwen/Qwen3.8-Flash-Next) (180B, `qwen-community-1.0` licence) and [mistralai/Mistral-Small-4-119B-2603](https://huggingface.co/mistralai/Mistral-Small-4-119B-2603) (119B): far beyond one home machine.
- [nvidia/NVIDIA-Nemotron-3.5-Bolt-E2B-2GB](https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Bolt-E2B-2GB): custom `openmdw-1.1` licence; not reviewed further.
- The Hub's "trending" list is full of community fine-tunes ("abliterated", "uncensored") of these bases. We should use the official repos or well-known quantisers (Google's own GGUFs, unsloth), not those.

**Takeaway.** Start with Qwen3.5-9B or Gemma 4 12B at 4-bit (about 6 to 7 GB of weights); both are Apache-2.0 and read images. Drop to the 4B tier if the home machine is CPU-only or has under ~8 GB of free GPU memory *(estimate)*. Settle the choice once the home machine's specs are known (the "Running it" open question in the map).

## 2. Embeddings and rerankers (searching Rules)

Text embeddings:

| Model | Licence | Params | Max input | Notes |
|---|---|---|---|---|
| [Qwen/Qwen3-Embedding-0.6B](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B) | Apache-2.0 | 0.6B | 32k | 100+ languages; output dimension 32 to 1024 (MRL); instruction-aware. Official [GGUF](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B-GGUF). 4B and 8B siblings. |
| [BAAI/bge-small-en-v1.5](https://huggingface.co/BAAI/bge-small-en-v1.5) | MIT | 33M | (not checked) | English only. The most downloaded embedding model on the Hub. Used by the two rulebook-RAG Spaces below. Runs comfortably on CPU *(estimate)*. |
| [ibm-granite/granite-embedding-small-english-r2](https://huggingface.co/ibm-granite/granite-embedding-small-english-r2) | Apache-2.0 | 47M | 8192 | English; 384-dim; long context in a tiny model. |
| [BAAI/bge-m3](https://huggingface.co/BAAI/bge-m3) | MIT | (not in API metadata) | 8192 | Card: dense, sparse (BM25-like token weights) and multi-vector retrieval from one model; 100+ languages. |
| [google/embeddinggemma-2](https://huggingface.co/google/embeddinggemma-2) | Apache-2.0 | 740M | 8K | Multimodal: text, images, video, audio into one 768-dim space. Released 2026-09. |
| [jinaai/jina-embeddings-v3](https://huggingface.co/jinaai/jina-embeddings-v3) | CC-BY-NC-4.0 | 572M | | Non-commercial licence. Our use is private and non-commercial, so it would be allowed, but there is no reason to prefer it over the permissive options. |

Rerankers (re-score the top retrieved Rules before they go to the LLM):

| Model | Licence | Params | Notes |
|---|---|---|---|
| [Qwen/Qwen3-Reranker-0.6B](https://huggingface.co/Qwen/Qwen3-Reranker-0.6B) | Apache-2.0 | 0.6B | 32k context, 100+ languages. Pairs with Qwen3-Embedding. 4B/8B siblings. |
| [BAAI/bge-reranker-v2-m3](https://huggingface.co/BAAI/bge-reranker-v2-m3) | Apache-2.0 | 568M | Card: "lightweight ... strong multilingual capabilities, easy to deploy". |
| [Alibaba-NLP/gte-reranker-modernbert-base](https://huggingface.co/Alibaba-NLP/gte-reranker-modernbert-base) | Apache-2.0 | 150M | ModernBERT-based. |
| [cross-encoder/ms-marco-MiniLM-L6-v2](https://huggingface.co/cross-encoder/ms-marco-MiniLM-L6-v2) | Apache-2.0 | 22.7M | Tiny English cross-encoder; the most downloaded reranker on the Hub. |
| [jinaai/jina-reranker-v3](https://huggingface.co/jinaai/jina-reranker-v3) | CC-BY-NC-4.0 | 597M | Non-commercial; same caveat as above. |

Retrieval over **page images** instead of extracted text (an alternative for scanned Rulebooks, and a way to find diagrams):

| Model | Licence | Params | Notes |
|---|---|---|---|
| [Qwen/Qwen3-VL-Embedding-2B](https://huggingface.co/Qwen/Qwen3-VL-Embedding-2B) + [Qwen3-VL-Reranker-2B](https://huggingface.co/Qwen/Qwen3-VL-Reranker-2B) | Apache-2.0 | 2.1B each | Text and images in one space; 32k; 30+ languages. Used by the Slay the Spire card-embedding datasets below. |
| [ibm-granite/granite-embedding-748m-vision-r2](https://huggingface.co/ibm-granite/granite-embedding-748m-vision-r2) | Apache-2.0 | 748M | Tagged `visual-document-retrieval`. Released 2026-10. |
| [vidore/colqwen2.5-v0.2](https://huggingface.co/vidore/colqwen2.5-v0.2) | MIT (this repo) | small repo (~0.25 GB) | ColPali-style page retrieval. Built on `vidore/colqwen2.5-base`, whose licence we did not check. |

**Takeaway.** Search is the cheap part. A pair like Qwen3-Embedding-0.6B + Qwen3-Reranker-0.6B (about 1.2B params together) adds little load next to the LLM. Combining embeddings with keyword search (BM25) is what the reference Space below does, and suits rule terms with exact names (card names, game keywords).

## 3. Document layout and OCR (turning Rulebook PDFs into Rules)

What we need: digital PDFs with multi-column layouts, sidebars, icons and example boxes; scans (some skewed or photographed); and output that keeps headings, reading order and page positions, so each **Rule** can be cited back to its page.

| Model | Licence | Params | Notes |
|---|---|---|---|
| [docling-project/docling-layout-heron](https://huggingface.co/docling-project/docling-layout-heron) | Apache-2.0 | 43M | Card: "the default layout analysis model of the Docling project". RT-DETRv2 detector with classes such as Section-header, List-item, Picture, Table, Caption, Page-header/footer. Small enough for CPU *(estimate)*. |
| [ibm-granite/granite-docling-258M](https://huggingface.co/ibm-granite/granite-docling-258M) | Apache-2.0 | 258M | Page image to DocTags (structured markup). |
| [ibm-granite/granite-docling-v2-500m](https://huggingface.co/ibm-granite/granite-docling-v2-500m) | Apache-2.0 | 577M | v2 family, released 2026-07. MLX build exists for Apple Silicon. |
| [ibm-granite/granite-docling-v2-2b](https://huggingface.co/ibm-granite/granite-docling-v2-2b) | Apache-2.0 | 2.68B | Released 2026-11-23. Card: converts a page to **DocLang**, recording "each element's type, position and reading order", tables, formulas, and "pictures with their captions and the text printed inside them"; a `[<detailed>]` prompt adds a picture description. Exports to Markdown, HTML or JSON via `DoclingDocument`. Card says it is far better than 258M on handwriting and non-English text. MLX build exists. |
| [PaddlePaddle/PaddleOCR-VL-1.8](https://huggingface.co/PaddlePaddle/PaddleOCR-VL-1.8) | Apache-2.0 (metadata; the card itself carries a TODO to confirm the licence string) | 0.96B | Released 2026-12-03. Two-stage: layout model PP-DocLayoutV4 with a "deformation head" for roll, shear and perspective, then a 0.9B recogniser. Card: ranks first on skew, warping, scanning, illumination and screen-photo subsets of Real5-OmniDocBench. Card's Docker examples target an NVIDIA GPU (tested on A100 80 GB). Official [GGUF](https://huggingface.co/PaddlePaddle/PaddleOCR-VL-1.8-GGUF). |
| [zai-org/GLM-OCR](https://huggingface.co/zai-org/GLM-OCR) | MIT | 0.9B per card (1.33B in safetensors) | Card: 94.62 on OmniDocBench V1.5; deploys via vLLM, SGLang and **Ollama**. |
| [openbmb/MiniCPM-OCR-1.0](https://huggingface.co/openbmb/MiniCPM-OCR-1.0) | Apache-2.0 | 1.3B | Released 2026-10. Not reviewed in depth. |
| [baidu/Unlimited-OCR](https://huggingface.co/baidu/Unlimited-OCR) | MIT | 3.34B | Card: builds on DeepSeek-OCR for "one-shot long-horizon parsing"; transformers (with `trust_remote_code`) on NVIDIA GPUs, or vLLM. v2 released 2026-10. |
| [deepseek-ai/DeepSeek-OCR](https://huggingface.co/deepseek-ai/DeepSeek-OCR) | MIT | 3.34B | The base Unlimited-OCR builds on. |
| [dots-studio/dots.ocr](https://huggingface.co/dots-studio/dots.ocr) | MIT | 3.04B | GGUF builds exist (e.g. [ggml-org](https://huggingface.co/ggml-org/dots.ocr-GGUF)). |
| [allenai/olmOCR-2-7B-1025](https://huggingface.co/allenai/olmOCR-2-7B-1025) | Apache-2.0 | 8.29B | Fine-tune of Qwen2.5-VL-7B. Card recommends the FP8 build and the olmOCR toolkit (vLLM). Heaviest option here. |
| [datalab-to/surya-ocr-2.5](https://huggingface.co/datalab-to/surya-ocr-2.5) / [chandra-ocr-2](https://huggingface.co/datalab-to/chandra-ocr-2) | Modified OpenRAIL-M | 0.69B / 5.3B | Card: weights free for "research, personal use, and startups under $5M" (Surya) / "$2M" (Chandra). Our private use fits, but the licence is the most restrictive here. |
| [nanonets/Nanonets-OCR2-3B](https://huggingface.co/nanonets/Nanonets-OCR2-3B) | none in metadata | 3.75B | No licence declared; avoid. |

**Takeaway.** For digital PDFs, the Docling toolchain (heron layout + granite-docling) is the best fit: Apache-2.0, small, and its output keeps element types, bounding boxes and reading order, which is what citing a Rule needs. For scans, try PaddleOCR-VL-1.8 or GLM-OCR on a real scanned rulebook page before committing. Parsing is a one-off job per Rulebook, so a slower or GPU-heavier model is acceptable there in a way it is not for live Questions.

## 4. Diagram generation (Sketches)

What we need: from one or more Rules, a diagram that illustrates them (e.g. the order of a turn, or how one effect resolves against another). The diagram must be correct, not just plausible.

Findings:

- **No Hub model does "rule text to accurate rules diagram".** Searches for `mermaid`, `diagram`, `flowchart`, `svg`, `tikz` and `excalidraw` return either image-to-code converters, toy models, or text-to-image LoRAs.
- **Text-to-diagram-code, tiny and toy-grade**: [Houzeric/text-to-mermaid](https://huggingface.co/Houzeric/text-to-mermaid) ("mermaidGPT", MIT, 16.8M params, GPT-2-style, `block_size = 128`, English). Its card example is a two-node flowchart. Too limited for our use.
- **Image to SVG (vectorise an existing picture)**:
  - [baidu/Unlimited-SVG](https://huggingface.co/baidu/Unlimited-SVG): MIT, 3.34B total, card says ~0.5B active per token (MoE), built on DeepSeek-OCR. Card: "redraws any image as a structured, editable SVG"; recommends low temperature for "CAD, diagrams, charts". Needs an NVIDIA BF16-capable GPU per the card's inference section. Released 2026-11/12; community GGUFs appeared within days.
  - [starvector/starvector-8b-im2svg](https://huggingface.co/starvector/starvector-8b-im2svg) (7.5B) and [starvector-1b-im2svg](https://huggingface.co/starvector/starvector-1b-im2svg) (1.4B): Apache-2.0. Card: intended for "icons, logotypes, technical diagrams"; "will not work for natural images or illustrations". Also lists text-to-SVG as a use.
  - [OmniSVG/OmniSVG1.1_4B](https://huggingface.co/OmniSVG/OmniSVG1.1_4B) / [8B](https://huggingface.co/OmniSVG/OmniSVG1.1_8B): Apache-2.0, fine-tunes of Qwen2.5-VL-3B/7B; text-to-SVG and image-to-SVG, trained on icon and illustration sets.
- **Sketch or figure to TikZ**: [nllg/detikzify-v2.5-8b](https://huggingface.co/nllg/detikzify-v2.5-8b) (8.47B, no licence in metadata) converts "sketches and existing scientific figures into editable" TikZ; [nllg/TikZilla-8B](https://huggingface.co/nllg/TikZilla-8B) (Apache-2.0, Qwen3-8B base). TikZ would need a LaTeX toolchain on the server; a poor match for a Next.js app.
- **Text-to-image**: e.g. [Qwen/Qwen-Image-2.1](https://huggingface.co/Qwen/Qwen-Image-2.1) (7.1B params in its safetensors metadata, repo ~47 GB, Qwen Research License). Image generators do not guarantee correct labels, counts or arrows, which is exactly what a rules Sketch must get right; plus the research-only licence. Not a fit.
- **General LLMs that also read images** (Qwen3.5, Gemma 4, Qwen4; section 1) can describe or reason about a diagram already printed in a Rulebook, and granite-docling-v2 can describe pictures during parsing (section 3).

**Takeaway.** Plan Sketches as "LLM emits structured diagram code, the app renders it": Mermaid for flows and turn sequences, or a small JSON schema of our own rendered as SVG for board/card layouts. The same model that answers Questions can do this, so no extra model is required. Image-to-SVG models are an optional extra for cleaning up diagrams that already exist in a Rulebook. This feeds the map's open question "Generating Tutorials and Sketches".

## 5. Board-game datasets and Spaces

Slay the Spire:

- **Nothing for Slay the Spire: The Board Game** on the Hub (searched models, datasets and Spaces for "slay the spire", "slay", "spire").
- [t22000t/slay-the-spire-1-cards](https://huggingface.co/datasets/t22000t/slay-the-spire-1-cards): 360 cards from the **video game** (2019 release), parsed from game files. Card: "CC BY 4.0 (this dataset's structure and curation); game IP belongs to Mega Crit". Companion text and multimodal embedding datasets (made with Qwen3-Embedding-0.6B and Qwen3-VL-Embedding-2B) and three Gradio Spaces (e.g. [slaythespire-synergy-inspector](https://huggingface.co/spaces/t22000t/slaythespire-synergy-inspector)). The board game's cards are not guaranteed to match the video game's, so this is at most a reference, never a source of Rules.
- [datvo06/slay-the-spire-agent](https://huggingface.co/datasets/datvo06/slay-the-spire-agent): no card, no licence.

Rules reasoning and RAG:

- [tasksource/Boardgame-QA](https://huggingface.co/datasets/tasksource/Boardgame-QA) (CC-BY-4.0; 15,000 train / 7,500 valid / 15,000 test) and [sxiong/BoardgameQA-Hard](https://huggingface.co/datasets/sxiong/BoardgameQA-Hard) (CC-BY-4.0; 500-example hard test set): from the BoardgameQA paper ([arXiv 2306.07934](https://arxiv.org/abs/2306.07934)). Synthetic "board game" theories with facts, rules and rule preferences (conflicts), labelled proved / disproved / **unknown**. Not real games, but a ready-made check of whether a candidate model handles rules with exceptions and admits "unknown", which matches our "say when a rule is unclear" principle.
- [AndreiGheorghiu/rulebookbench-beam](https://huggingface.co/datasets/AndreiGheorghiu/rulebookbench-beam) (CC-BY-4.0): synthetic company-policy rulebooks with machine-checked proofs. Its card reports a model that answered correctly from a short rulebook but wrongly said "cannot be established" when the same rules were buried in a 1,000+ page document. A caution that retrieval quality matters as much as the model.
- [homerquan/boardgamebench-answer-only](https://huggingface.co/datasets/homerquan/boardgamebench-answer-only) and [nlp-and-reasoning/board_games](https://huggingface.co/datasets/nlp-and-reasoning/board_games): move choice in abstract games (Connect Four, Othello, chess, ...). Not relevant to rules help.
- [reapxdev/boardgamegeek-scraper](https://huggingface.co/datasets/reapxdev/boardgamegeek-scraper) (CC-BY-4.0, 437 rows of BoardGameGeek metadata: player counts, mechanics, designers). Too small to seed a Library; might help with filter fields, but entering a few Games by hand is simpler.
- [SII-lzz/bgg-bench-pdfs](https://huggingface.co/datasets/SII-lzz/bgg-bench-pdfs), [lucasmoresco/autotrain-data-boardgame-rulebook-qa](https://huggingface.co/datasets/lucasmoresco/autotrain-data-boardgame-rulebook-qa): no card, no licence; not usable.

Spaces worth reading as prior art:

- [Malvenoak/boardgames-rag](https://huggingface.co/spaces/Malvenoak/boardgames-rag) (MIT): rules Q&A over 10 rulebooks with cited passages. Hybrid retrieval (BM25 + `bge-small-en-v1.5`, fused with Reciprocal Rank Fusion), `bge-reranker-base` cross-encoder, Qdrant on disk, LangGraph plan/retrieve/critique/answer loop. Its generator is `gpt-oss-120b` on a cloud API, so it is not offline, but the retrieval half runs locally and is the closest reference design to ours.
- [prabhaspasupuleti/rulebook-ai](https://huggingface.co/spaces/prabhaspasupuleti/rulebook-ai): legal-rules assistant (not games) whose answers cite "the exact document, page and section"; PyMuPDF parsing, section-aware chunking, `bge-small` embeddings, Qdrant. Good pattern for citing Rules.
- [build-small-hackathon/board-game-genie](https://huggingface.co/spaces/build-small-hackathon/board-game-genie) (MIT): game recommender for an 800+ title café library, with Gemma 4 26B A4B re-ranking candidates. Relevant to choosing what to play, but calls the model through a hosted inference API, not locally.
- [ralucachintoanu/boardgame-llm-assistant](https://huggingface.co/spaces/ralucachintoanu/boardgame-llm-assistant), [stefanovannoni/mtg-rules-assistant](https://huggingface.co/spaces/stefanovannoni/mtg-rules-assistant): small rules assistants; the latter uses a paid cloud API.

**Takeaway.** We bring our own Rulebooks; the Hub offers no game content we can rely on. BoardgameQA is a cheap evaluation set for picking the QA model, and boardgames-rag is a design reference for retrieval.

## Licence summary

- **Apache-2.0 or MIT (no strings for us)**: Qwen3.5, Qwen4-35B-A3B, Gemma 4, gpt-oss, Qwen3 embedding/reranker, BGE, granite-embedding, EmbeddingGemma 2, Docling/granite-docling, PaddleOCR-VL, GLM-OCR, Unlimited-OCR/SVG, DeepSeek-OCR, dots.ocr, olmOCR, StarVector, OmniSVG.
- **Usable for private non-commercial use, but restricted**: jina v3 embeddings/reranker (CC-BY-NC-4.0), Surya/Chandra (modified OpenRAIL-M), Llama 3.1 (community licence, gated).
- **Avoid**: repos with no declared licence (Nanonets-OCR2-3B, DeTikZify v2.5, several datasets above); research-only licences (Qwen-Image-2.1).
- Rulebook text itself is the publishers' copyright; nothing here changes that question (see PRODUCT.md, "Undecided").

## Open questions this leaves

- The home machine's CPU, GPU and memory decide the model tier in section 1. Needed before choosing.
- Whether any Rulebook is non-English (affects English-only choices like bge-small).
- A hands-on trial on a real Slay the Spire board game Rulebook page (digital and scanned) to compare Docling vs PaddleOCR-VL vs GLM-OCR. This survey only reads cards; it ran no model.
