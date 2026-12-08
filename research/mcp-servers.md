# MCP servers and skills that could help the local model

Research for [issue #5](https://github.com/shahafashash/boardgames-app/issues/5). Gathered 2026-12-08.

Star counts, last push dates and licences come from `gh api repos/<owner>/<repo>` on 2026-12-08. "Last push" is the repo's `pushed_at` date. Other claims link to the README or doc that makes them. Where something is my inference and not stated in a source, it says so.

## Answer in short

- **The useful parts are the engines behind the MCP servers, not the MCP layer.** For this app, the Next.js server should call Docling (or PaddleOCR), a local vector index and Mermaid directly, in a fixed pipeline, and hand the local model only the retrieved **Rules**. MCP adds a tool-calling step, and that step is exactly where small local models are weakest (see [Can small local models drive tools reliably?](#can-small-local-models-drive-tools-reliably)).
- **If we do use MCP**, the natural host is the Vercel AI SDK inside the Next.js app (`createMCPClient`), with Ollama or llama.cpp as the model. `llama-server` can also host stdio MCP servers itself.
- **The best offline candidates**:
  - **Rulebook** PDFs, digital and scanned: `docling-mcp` in local mode, or PaddleOCR's MCP server in local-inference mode.
  - Retrieval: `mcp-server-qdrant` with a local path and FastEmbed.
  - **Sketches**: `mcp-mermaid`, which renders locally.
- **Watch for servers that quietly call the internet.** `@antv/mcp-server-chart` sends charts to an Alipay service by default. `docling-mcp` defaults to *remote* mode. `markitdown-ocr` needs an LLM client. The hosted Excalidraw and draw.io MCP endpoints are cloud services.
- **There is one board-game server**, `kkjdaniel/bgg-mcp` (67 stars). It needs the internet and a BGG API key, so it can only help at the moment a **Game** is added to the **Library**, never at the table offline.

## How a local model drives an MCP server

MCP needs a *host*: something that lists the server's tools, passes them to the model as tool definitions, runs the tool calls the model emits, and feeds the results back. The model runtime only has to support tool or function calling.

| Host / runtime | Stars | Last push | Licence | What it does with MCP |
|---|---|---|---|---|
| [ollama/ollama](https://github.com/ollama/ollama) | 189,601 | 2026-12-08 | MIT | Supports tool calling in `/api/chat`, including parallel tool calls ([tool-calling docs](https://github.com/ollama/ollama/blob/main/docs/capabilities/tool-calling.mdx)). Its docs mention MCP only as a web-search MCP server for *other* clients such as Cline and Codex ([web-search docs](https://github.com/ollama/ollama/blob/main/docs/capabilities/web-search.mdx)). I found no MCP host built into Ollama, so another host has to run the loop. |
| [ggml-org/llama.cpp](https://github.com/ggml-org/llama.cpp) | 138,211 | 2026-12-08 | MIT | `llama-server --jinja` does OpenAI-style function calling for all models: native formats for Llama 3.x, Qwen 2.5, Hermes, Mistral Nemo, GPT-OSS and others, and a less efficient "Generic" fallback ([function-calling.md](https://github.com/ggml-org/llama.cpp/blob/master/docs/function-calling.md)). `--mcp-servers-config mcp.json` is marked *experimental*. It spawns **stdio** MCP servers and exposes their tools as `<server>_<tool>` ([server README](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md)). |
| [vercel/ai](https://github.com/vercel/ai) (AI SDK) | 28,442 | 2026-12-08 | Apache-2.0 | `createMCPClient` connects over HTTP (recommended), SSE or stdio and turns MCP tools into AI SDK tools ([MCP docs](https://github.com/vercel/ai/blob/main/content/docs/03-ai-sdk-core/16-mcp-tools.mdx)). Ollama works through community providers ([provider page](https://github.com/vercel/ai/blob/main/content/providers/05-community-providers/30-ollama.mdx)). The page says [`ai-sdk-ollama`](https://github.com/jagreehal/ai-sdk-ollama) (135 stars, MIT) is "recommended when you need reliable tool calling". The other option is [`ollama-ai-provider-v2`](https://github.com/opencomp-eu/ollama-ai-provider-v2) (106 stars, Apache-2.0). The in-process llama.cpp provider is macOS-only ([page](https://github.com/vercel/ai/blob/main/content/providers/05-community-providers/24-llama-cpp.mdx)). **This is the best fit for a Next.js app.** |
| [modelcontextprotocol/typescript-sdk](https://github.com/modelcontextprotocol/typescript-sdk) | 13,887 | 2026-12-08 | GitHub reports NOASSERTION. The MCP project is moving from MIT to Apache-2.0, per the [servers repo LICENSE](https://github.com/modelcontextprotocol/servers/blob/main/LICENSE). | The official SDK, for writing our own host or server. |
| [open-webui/open-webui](https://github.com/open-webui/open-webui) | 160,535 | 2026-12-08 | custom (NOASSERTION) | "Native MCP support in Open WebUI is Streamable HTTP only." stdio and SSE servers go through [mcpo](https://github.com/open-webui/mcpo) (4,441 stars, MIT), a MCP-to-OpenAPI proxy ([docs](https://docs.openwebui.com/features/extensibility/mcp/)). This is a separate chat UI, not part of our app. |
| LM Studio ([lmstudio-ai/lms](https://github.com/lmstudio-ai/lms) CLI) | 5,471 | 2026-12-03 | MIT (CLI) | An MCP host since 0.3.17, using Cursor's `mcp.json` format. Its docs warn that servers built for cloud models "may consume many tokens", which can overflow a local model's context ([docs](https://lmstudio.ai/docs/app/mcp)). |
| [jonigl/mcp-client-for-ollama](https://github.com/jonigl/mcp-client-for-ollama) | 844 | 2026-11-19 | MIT | A terminal MCP client for Ollama. Useful for trying servers by hand. |
| [aaif-goose/goose](https://github.com/aaif-goose/goose) | 57,440 | 2026-12-08 | Apache-2.0 | An agent that works "with any LLM" and has MCP extensions. Too general-purpose to embed. |
| [patruff/ollama-mcp-bridge](https://github.com/patruff/ollama-mcp-bridge) | 984 | 2025-04-20 | MIT | Stale: no push for over 18 months. |
| [mark3labs/mcphost](https://github.com/mark3labs/mcphost) | 1,587 | 2026-04-13 | MIT | **Archived.** |

## PDF and document parsing (for Rulebooks)

The **Rulebooks** are PDFs, some digital and some scanned, so OCR matters.

| Server | Stars (engine) | Last push | Licence | Fully offline? | Notes |
|---|---|---|---|---|---|
| [docling-project/docling-mcp](https://github.com/docling-project/docling-mcp) on [Docling](https://github.com/docling-project/docling) | 809 (Docling 71,628) | 2026-12-08 | MIT | **Yes, but only in local mode.** The default `DOCLING_MCP_CONVERSION_MODE` is `remote` (a Docling Serve URL). Local mode needs `pip install docling-mcp[local]` ([README](https://github.com/docling-project/docling-mcp)). | Converts PDFs to structured `DoclingDocument` JSON or Markdown. It also has RAG tools (Milvus, LlamaIndex, LlamaStack). Docling advertises "local execution … air-gapped environments" and "extensive OCR support for scanned PDFs" ([Docling README](https://github.com/docling-project/docling)). It is Python and runs alongside the app. |
| [PaddleOCR MCP server](https://github.com/PaddlePaddle/PaddleOCR/tree/main/mcp_server) | (PaddleOCR 94,008) | 2026-12-03 | Apache-2.0 | **Yes, in "Local Inference" mode.** It also offers an official API, Qianfan API and self-hosted modes ([docs](https://github.com/PaddlePaddle/PaddleOCR/blob/main/docs/version3.x/integrations/mcp_server.en.md)). | Tools: `ocr` (PP-OCRv5/v6), `pp_structurev3` (layout to Markdown) and `paddleocr_vl`. It is strong on scans and tables. |
| [markitdown-mcp](https://github.com/microsoft/markitdown/tree/main/packages/markitdown-mcp) on [MarkItDown](https://github.com/microsoft/markitdown) | (MarkItDown 200,385) | 2026-12-03 | MIT | **Text PDFs: yes. Scans: no, not by default.** OCR comes from the `markitdown-ocr` plugin, which uses "LLM Vision" through an OpenAI-compatible `llm_client`. Without a client, "OCR is silently skipped" ([README](https://github.com/microsoft/markitdown)). | It has one tool, `convert_to_markdown(uri)`, and binds to localhost by default. *Inference, untested:* pointing `llm_client` at Ollama's OpenAI-compatible endpoint with a local vision model could keep OCR offline. |
| [MinerU](https://github.com/opendatalab/MinerU) | 84,887 | 2026-12-08 | "MinerU Open Source License" (Apache 2.0 with added conditions) | The library can run locally. | I found no maintained MCP server in the main README. MCP shows up only in archived integration docs. |
| [marker](https://github.com/datalab-to/marker) | 41,208 | 2026-12-07 | Apache-2.0 code; model weights under a modified OpenRAIL-M licence, free for personal use | Library, local. | No MCP server. |
| [OCRmyPDF](https://github.com/ocrmypdf/OCRmyPDF) | 35,521 | 2026-12-06 | MPL-2.0 | Yes (Tesseract). | No MCP server. It adds a text layer to scanned PDFs as a preprocessing step. |

## Retrieval and vector search (over a Rulebook)

| Server | Stars | Last push | Licence | Fully offline? | Notes |
|---|---|---|---|---|---|
| [qdrant/mcp-server-qdrant](https://github.com/qdrant/mcp-server-qdrant) | 1,585 | 2026-12-04 | Apache-2.0 | **Yes.** `QDRANT_LOCAL_PATH` gives an embedded DB, and embeddings are local FastEmbed (default `sentence-transformers/all-MiniLM-L6-v2`) ([README](https://github.com/qdrant/mcp-server-qdrant)). *Not verified:* whether the embedding model has to be downloaded once first. | It has just two tools, `qdrant-store` and `qdrant-find`, and `QDRANT_READ_ONLY` removes the store tool. A small surface like this suits a small model. Tool descriptions can be overridden. |
| [chroma-core/chroma-mcp](https://github.com/chroma-core/chroma-mcp) | 605 | **2025-09-17** | Apache-2.0 | Yes, with the persistent (file) client and the `default` embedding function. The other embedding functions (Cohere, OpenAI, Jina and so on) are cloud APIs ([README](https://github.com/chroma-core/chroma-mcp)). | It exposes 12 tools, a large surface for a small model. No push for about 15 months. |
| [LightRAG](https://github.com/HKUDS/LightRAG) | 41,074 | 2026-12-08 | MIT | Yes, with Ollama as the LLM and embedder. | Graph-plus-vector RAG with an optional `lightrag-mcp` stdio adapter. It is a whole RAG server. The README warns that it "binds to all interfaces … with authentication off" by default. |
| [txtai](https://github.com/neuml/txtai) | 13,819 | 2026-12-08 | Apache-2.0 | Yes (llama.cpp and HF models). | Semantic search framework with "Web and MCP APIs". |
| [RAGFlow](https://github.com/infiniflow/ragflow) | 95,314 | 2026-12-08 | Apache-2.0 | Can use local models. | It is heavy: the recommended starting point is 4 cores, 16 GB RAM and 50 GB disk, and the README says Docker is not supported on **macOS** ([README](https://github.com/infiniflow/ragflow)). Too much for one home machine that also runs the model. |
| [zilliztech/mcp-server-milvus](https://github.com/zilliztech/mcp-server-milvus) | 245 | 2026-08-11 | Apache-2.0 | It needs a running Milvus. | Low adoption. |
| No-MCP alternatives: [sqlite-vec](https://github.com/asg017/sqlite-vec), [LanceDB](https://github.com/lancedb/lancedb) | 8,297 / 12,061 | 2026-05-18 / 2026-12-08 | Apache-2.0 | Yes. | Embedded vector search that the Next.js server could call directly. |

## Diagrams (for Sketches)

| Server | Stars | Last push | Licence | Fully offline? | Notes |
|---|---|---|---|---|---|
| [hustcc/mcp-mermaid](https://github.com/hustcc/mcp-mermaid) | 655 | 2026-05-15 | MIT | **Yes for `svg`, `base64` and `file` output.** It renders locally with `mermaid-isomorphic` and Playwright (see [package.json](https://github.com/hustcc/mcp-mermaid/blob/main/package.json)). The `svg_url` and `png_url` modes use public mermaid.ink. | It validates Mermaid syntax, which helps the model fix its output over several rounds ([README](https://github.com/hustcc/mcp-mermaid)). |
| [jgraph/drawio-mcp](https://github.com/jgraph/drawio-mcp) (official draw.io) | 5,960 | 2026-12-05 | Apache-2.0 | The App Server is hosted at `mcp.draw.io` but can be self-hosted (Node or Docker, loopback by default). The Tool Server opens the draw.io editor. | It takes Mermaid, PlantUML, CSV or XML and returns editable draw.io diagrams. Inline rendering needs an [MCP Apps](https://github.com/modelcontextprotocol/ext-apps) host ([README](https://github.com/jgraph/drawio-mcp)). |
| [excalidraw/excalidraw-mcp](https://github.com/excalidraw/excalidraw-mcp) | 5,740 | 2026-03-24 | **No licence file detected by GitHub** | It recommends the remote endpoint `https://mcp.excalidraw.com`. A local stdio build is possible ([README](https://github.com/excalidraw/excalidraw-mcp)). | It is an MCP *App* that streams hand-drawn diagrams into an MCP Apps host. Our Next.js app would have to act as that host. |
| [yctimlin/mcp_excalidraw](https://github.com/yctimlin/mcp_excalidraw) | 2,735 | 2026-11-28 | MIT | **Mostly.** "Core drawing runs locally … no API keys". The canvas page loads fonts from the esm.sh CDN, and `share` uploads to excalidraw.com ([README](https://github.com/yctimlin/mcp_excalidraw)). | It has 27 tools plus a CLI and agent skill, which is a large surface for a small model. |
| [lgazo/drawio-mcp-server](https://github.com/lgazo/drawio-mcp-server) | 1,507 | 2026-11-29 | MIT | Local, but it drives a draw.io editor through a browser extension. | Interactive editing. It does not fit server-side generation. |
| [antvis/mcp-server-chart](https://github.com/antvis/mcp-server-chart) | 4,434 | 2026-08-27 | MIT | **No by default.** `VIS_REQUEST_SERVER` defaults to `https://antv-studio.alipay.com/api/gpt-vis`, so offline use needs a self-hosted render service ([README](https://github.com/antvis/mcp-server-chart)). | It makes data charts, not rule diagrams. Low relevance. |

Inference, not tested: a **Sketch** does not need MCP at all. The model can write Mermaid text, the server can check it (as `mcp-mermaid` does), and the phone can render it with [mermaid](https://github.com/mermaid-js/mermaid) (91,389 stars, MIT). This avoids a tool-call round trip.

## Board game metadata (for the Library)

| Server | Stars | Last push | Licence | Fully offline? | Notes |
|---|---|---|---|---|---|
| [kkjdaniel/bgg-mcp](https://github.com/kkjdaniel/bgg-mcp) | **67** | 2026-10-15 | MIT | **No.** It calls the BGG API, and "most BGG MCP tools require authentication": a `BGG_API_KEY` from [boardgamegeek.com/applications](https://boardgamegeek.com/applications), or a cookie. Prices come from BoardGamePrices.co.uk and recommendations from Recommend.Games ([README](https://github.com/kkjdaniel/bgg-mcp)). | Written in Go and shipped on Docker. It is listed on the official MCP Registry (v1.9.2 is the newest listed). Tools include `bgg-search`, `bgg-details` (with best player counts), `bgg-collection` and `bgg-rules`, which searches BGG's rules *forum*. |
| `io.github.malamutemayhem/bgg` (MCP Registry) | n/a | n/a | n/a | n/a | It appears in the [registry search](https://registry.modelcontextprotocol.io/v0/servers?search=bgg) at version 0.1.0. I did not check it further. |
| [malte-b/board-game-mcp](https://github.com/malte-b/board-game-mcp) | 0 | 2025-06-09 | MIT | No. | Inactive. |

About BGG's terms: I could not read BGG's own API pages, because boardgamegeek.com returned HTTP 403 to automated fetches. A web search summary of the BGG [XML API Terms of Use](https://boardgamegeek.com/wiki/page/XML_API_Terms_of_Use) says the terms require non-commercial use and credit to BGG, and forbid using the data to train AI. **Someone should read the terms directly before relying on this.** Inference: because of the network dependency, any BGG lookup belongs in the deliberate "add a **Game**" step, and its results should be cached in our own **Library** store.

## General-purpose servers and skills

- The **official reference servers** in [modelcontextprotocol/servers](https://github.com/modelcontextprotocol/servers) (92,650 stars) are Everything, Fetch, Filesystem, Git, Memory, Sequential Thinking and Time. The README calls them "educational examples … not production-ready". The canonical list of servers is now the [MCP Registry](https://registry.modelcontextprotocol.io/) ([registry repo](https://github.com/modelcontextprotocol/registry), 7,545 stars). None of the reference servers is specifically useful for this app. Filesystem could expose a Rulebook folder, but our app can already read files.
- **Agent skills**: [anthropics/skills](https://github.com/anthropics/skills) (205,802 stars; its README says "many skills" are Apache-2.0, including `pdf` and `docx`) and the [agentskills](https://github.com/agentskills/agentskills) spec (27,994 stars) are `SKILL.md` instruction bundles that an agent harness loads. A local model in our own Next.js server would not load them on its own. At most, their text (for example the `pdf` skill) could be borrowed as prompt or recipe material. Inference: this has low value here.

## Can small local models drive tools reliably?

Partly. A single, simple tool call is mostly fine. Multi-step chains are not.

- **Benchmark evidence.** These figures are from the [Berkeley Function Calling Leaderboard](https://gorilla.cs.berkeley.edu/leaderboard.html) V4, last updated 2026-04-12. I read them from its [`data_overall.csv`](https://gorilla.cs.berkeley.edu/data_overall.csv) through a summarising fetch, not by hand, so treat them as approximate.

  | Model | Overall | Multi-turn | Single calls (non-live AST) |
  |---|---|---|---|
  | Claude Opus 4.5 (rank 1) | 77.5% | 68.4% | 88.6% |
  | Qwen3-8B (FC) | 42.6% | 41.8% | 87.6% |
  | Qwen3-4B-Instruct-2507 (FC) | 35.7% | 22.1% | 87.9% |
  | Llama-3.1-8B-Instruct | 25.8% | 11.1% | 84.0% |
  | Gemma-3-12b-it | 30.4% | 5.8% | 79.4% |
  | xLAM-2-8b-fc-r (tool-tuned 8B) | n/a | 70.0% | n/a |

  The pattern: 4–14B models make *single* calls about as well as frontier models, but fall off sharply on multi-turn agentic use. The exception is tool-tuned models such as xLAM-2-8b.
- **Runtime caveats from first-party docs.**
  - llama.cpp warns that "extreme KV quantizations (e.g. `-ctk q4_0`) … can substantially degrade the model's tool calling performance". It also says the Generic fallback "may consume more tokens and be less efficient", and that DeepSeek R1 "seems reluctant to call any tools" ([function-calling.md](https://github.com/ggml-org/llama.cpp/blob/master/docs/function-calling.md)).
  - Open WebUI says a model may "ignore tools, send incorrect arguments, or fail to complete a multi-step task" ([docs](https://docs.openwebui.com/features/extensibility/mcp/)).
  - LM Studio warns that MCP servers built for cloud models can overflow a local model's context ([docs](https://lmstudio.ai/docs/app/mcp)).
  - The AI SDK page singles out `ai-sdk-ollama` for "reliable tool calling … solves common empty response issues", which suggests the other path has known problems.
- **Implication (inference).** These are design choices, not findings:
  - Keep the at-the-table **Question** path tool-free. Retrieve **Rules** in code, then ask the model once.
  - Where a tool is used (say, Mermaid validation for **Sketches**), expose one or two narrowly described tools, not a 12–27-tool server.
  - Prefer a model with a native tool format in llama.cpp or Ollama (Qwen3, Llama 3.x, Hermes, GPT-OSS).

## Open points I did not verify

- Whether Docling local mode and FastEmbed download their models on first run. If they do, ingestion needs internet once, then runs offline.
- BGG's API terms and rate limits, from BGG's own pages (they were blocked to automated fetches).
- How well small models write *valid* Mermaid for rules diagrams. This needs a prototype.
