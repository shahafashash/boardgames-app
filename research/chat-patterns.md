# How rules-assistant Chats usually work, and what fits a friends' Game Night

Research for [#76](https://github.com/shahafashash/boardgames-app/issues/76). Builds on the resolution of [#9](https://github.com/shahafashash/boardgames-app/issues/9) (retrieval per message, last 2–3 exchanges as context, "asked before" suggestions, "may be out of date" marks, wrong-answer flags) and the restart in [#75](https://github.com/shahafashash/boardgames-app/issues/75). It does not repeat them.

Scale assumed throughout: one group of friends, one Host's MacBook Air (M3, 16 GB), Gemma 4 12B through Ollama, about 30 s per answer (about 7 s of search, first words at about 22 s), fully offline, one model running at a time.

Terms follow `GLOSSARY.md`: **Chat**, **Question**, **Rule**, **Rulebook**, **Game**, **Expansion**, **Member**. **Verdict** = the few-word ruling shown before an answer's explanation.

Legend: **Keep** = build it as products do. **Simple version** = build a cut-down form. **Skip** = don't build it. **[decide]** = needs the user's decision in the Chat prototype.

## Summary

- **Search fresh for every Question; don't detect topics.** RAG chat frameworks either search on each message as typed, or first have the model rewrite it into a standalone question ([LlamaIndex chat modes](#sources), [LangChain history-aware retriever](#sources)). Rewriting costs a second model call, which here means several more seconds on top of 30. The simple version needs no model call: when a message is a follow-up, add the previous Question's text to the search, and carry the history only then.
- **Show the follow-up link, and let the Member break it** **[decide]**. In a shared Chat, two Members can interleave topics, so "the last 2–3 exchanges" may be someone else's topic. Long multi-turn context also makes models measurably less reliable (39% average drop, [Laban et al. 2025](#sources)). Show a dismissible "Following up on: *‹Verdict›*" chip above the input, and send history only when it's there.
- **Treat repeated Questions as suggestions, never silent cache hits.** Keep the "asked before" list, and make the Expansions in play part of the match. Semantic-cache libraries admit false positives ([GPTCache](#sources)), so an earlier answer is always offered, never auto-served. Store answers in the app's own database. Don't adopt a cache library.
- **Keep a Verdict, but only for rulings** **[decide]**. Official rules FAQs open with the ruling: D&D's Sage Advice answers begin "No." or "They aren't." and only then explain. Answers that are discussion, a question back, or "the Rulebook doesn't cover this" open with a statement instead. So `verdict` should be optional, and when it's absent the screen shows another header, not an empty slot. Whether the model writes the Verdict before or after its reasoning changes accuracy and speed, so measure both orders on the test set **[decide]**.
- **Queue, don't block.** Two Members asking at once already queue (#9). A Question typed while an answer streams should also queue in the Chat, as Open WebUI and the Vercel AI SDK do, and be sent after the current answer.
- **The cheap speed wins are in the prompt, not the model.** Keep the model loaded all evening (`keep_alive`), put the fixed instructions first so Ollama can reuse that prefix, set `num_ctx` explicitly (Ollama's default on a machine with under 24 GiB of memory is 4k tokens, possibly too small for 6–8 Rules plus history), and show the retrieved Rules at about 7 s, before the model's words arrive at about 22 s **[decide]**.

---

## 1. Several topics in one Chat

### What products do

- **Search per message on the raw text.** LlamaIndex's `context` mode: "Retrieve nodes from the index using every user message", with the retrieved text put in the system prompt ([LlamaIndex](#sources)). It's simple, but a follow-up like "and if it's a tie?" searches for "tie", not for the topic.
- **Rewrite the question to stand alone, then search.** LlamaIndex `condense_question` / `condense_plus_context`: "Look at the chat history and re-write the user message to be a … query for the index" ([LlamaIndex](#sources)). LangChain's `create_history_aware_retriever` does the same, but only when there is history: "If there is no `chat_history`, then the `input` is just passed directly to the retriever. If there is `chat_history`, then the prompt and LLM will be used to generate a search query" ([LangChain source](#sources)). Research names this *question-in-context rewriting*: turning a context-dependent question into a self-contained one with the same answer (CANARD, [Elgohary et al., EMNLP 2019](#sources)).
- **What goes wrong.** Multi-turn context lowers quality. Across 200,000+ simulated conversations, every top open- and closed-weight model did worse multi-turn than single-turn (average −39%), mostly from *unreliability*: models "make assumptions early … and rely heavily on those answers", and "when LLMs take a wrong turn in a conversation, they get lost and do not recover" ([Laban et al. 2025](#sources)). The authors advise users to start a fresh conversation with the information consolidated. In a rules Chat, that is old context leaking: an answer about combat colours a later Question about scoring.
- **Topic detection / "start a new chat" suggestions.** I found no primary documentation of a RAG framework that detects a topic switch automatically. Products leave it to the user (new chat button). *Not verified first-hand:* whether consumer assistants do this internally.

### Recommendations

| Pattern | Call | Reason |
|---|---|---|
| Fresh search for every Question | **Keep** | Already decided in #9, and confirmed as the norm. It makes a topic switch safe on the search side. |
| Model rewrites a follow-up into a standalone question before search | **Simple version** | A second Gemma 4 12B call costs several seconds on a ~30 s answer. Instead, when (and only when) the message is a follow-up, search on *previous Question + this message* and merge with the Rules cited last turn. No model call. Upgrade to a real rewrite only if the test set shows follow-ups missing Rules. |
| Send the last 2–3 exchanges as history | **Simple version** **[decide]** | Send them only when the message is a follow-up of a specific earlier exchange. Show the link as a chip, "Following up on: *Can I attack on my first turn?* — No", which the Member can dismiss before sending. Default on when the previous answer in the Chat is a few minutes old, off otherwise. That keeps both search and model free of unrelated history, and it handles two Members interleaving topics in one Chat. The user decides whether the chip is automatic, or whether follow-ups are explicit only (a "Follow up" button on each answer). |
| Cheap topic-shift check | **Simple version** | If the follow-up's search shares no Rules with the previous exchange's cited Rules, drop the history (it's a new topic). This uses data the app already has. |
| Automatic topic detection by the model | **Skip** | Another model call, and unreliable. The chip plus the Rule-overlap check cover it. |
| Suggest "start a new Chat" | **Skip** **[decide]** | A Chat is defined as holding any number of Questions on any topics. Since history is scoped per Question, a new Chat buys nothing for answer quality. It's only a filing choice, so offer it in the prototype only if long Chats feel messy (see §4). |

---

## 2. The same Question asked again

### What products do

- **Suggest duplicates while typing.** Q&A communities show similar earlier posts as the title is typed (Discourse's "Your topic is similar to…" panel, Stack Overflow Enterprise's duplicate check ([sources](#sources))). The asker chooses whether to open one. The suggestion never replaces their post. This is what #9 already chose.
- **Semantic caching for LLM answers.** GPTCache embeds the incoming request, compares it with cached requests ("vector store distance", exact match, or an ONNX duplicate-detection model) and returns the stored answer on a hit. Its README admits "you may encounter false positives during cache hits and false negatives during cache misses", evicts only by row count (LRU/FIFO/LFU/RR), says nothing about staleness, and has stopped adding support for new APIs and models ([GPTCache](#sources)).
- **Exact vs. semantic.** Exact match is safe but rarely fires in natural speech. Semantic match fires often, but can merge two Questions that differ in one deciding word ("before" vs. "after" combat). For rules, that one word often *is* the ruling.

### Recommendations

| Pattern | Call | Reason |
|---|---|---|
| "Asked before" suggestions while typing (semantic, top 1–3 above a threshold, using the embedding model already used for search) | **Keep** | Already decided. It saves a whole ~30 s model run when a Member taps one. Tune the threshold on the Question test set. |
| Auto-serve a cached answer without asking the model | **Skip** | False positives are the documented failure of semantic caches, and a wrong ruling at the table costs more than 30 s. Always *offer* the earlier answer, and let the Member open it or ask anyway. |
| Exact match (same normalised text, same Game, same Expansions) | **Simple version** **[decide]** | Even on an exact match, show the earlier answer at the top of the suggestions with "Asked by *‹Member›* on *‹date›*", and an "Ask again" button. Whether an exact match opens the earlier answer immediately (one tap fewer) is a prototype choice. |
| Match only within the same Game **and the same Expansions in play** | **Keep** | An answer given with Root's *Riverfolk* Expansion in play can be wrong without it. Store the Expansion set on each Question. Suggest across sets only when the earlier answer cited no Expansion Rule, and label it. |
| Same Question again in the *same* Chat | **Simple version** | Scroll to and highlight the earlier exchange instead of re-asking. Keep "Ask again" available. |
| Match follow-ups | **Simple version** | A follow-up ("and if it's a tie?") means nothing on its own. Match only opening Questions, or a follow-up together with the Question it follows. |
| Staleness | **Keep** (as decided) **+ one addition** | #9 already marks an answer "may be out of date" when a cited Rule changes. Add: the Expansion set mismatch above, and a wrong-answer flag stops suggestions (already decided). No time-based expiry, since rules don't age. |
| A cache library (GPTCache, Redis semantic cache) | **Skip** | One SQLite table of Questions with their embedding, Game, Expansion set and cited Rule ids does everything above for this scale. |

---

## 3. The short ruling (Verdict)

### What products do

- **Official rules FAQs lead with the ruling.** In Wizards of the Coast's Sage Advice Compendium, answers open with the ruling and then explain: "They aren't.", "Ability checks don't score Critical Hits.", "No." Entries that aren't yes/no rulings (design intent, "the rule for scrolls is for scrolls in general", descriptions of what a feature does) open with an explanatory sentence, not a forced verdict ([Sage Advice Compendium](#sources)).
- **Writing for screens.** Nielsen Norman Group's inverted pyramid: "the most important information (or what might even be considered the conclusion) is presented first", so readers who stop early still get the point ([NN/g](#sources)). At a table, Members read one line and go back to playing.
- *Not verified first-hand:* the commercial board-game rules apps found (BG Rules, Table Token, Geek AI, BoardWiz, Board Game Copilot, RuleBot) describe answers drawn from the rulebook in their store listings. Whether they show a separate short ruling couldn't be checked without installing them.

### Recommendations

| Pattern | Call | Reason |
|---|---|---|
| Verdict before the explanation | **Keep** **[decide]** | Matches the official FAQ convention and how people read at a table. The answer shape gains an optional `verdict` (a few words: "No.", "Yes — once per turn.", "Only if adjacent."). The prototype decides its look. |
| Verdict only when the reply is a ruling | **Keep** **[decide]** | Sage Advice doesn't force one on non-rulings. With no `verdict`, the header shows what the reply *is*: "Not in the Rulebook" (the "doesn't cover this" path), "Question back" (the one clarifying question #9 allows), or nothing for discussion. The *Not from the Rulebook* suggestion never gets a Verdict, since it isn't a ruling. |
| "Depends" Verdicts | **Simple version** | Allow "Depends — see below" rather than forcing yes/no. A wrong confident Verdict is worse than a hedge. |
| Order inside the model's output | **[decide]** **measure** | #9 already makes the answer start with the word-for-word quote of the deciding Rule. Putting `quote → verdict → explanation` lets the Verdict rest on the quote and still appear early in the stream. Producing the Verdict *after* the explanation is probably more accurate, since the model reasons first, but it means the Verdict appears only at ~30 s. Laban et al. report that models committing to answers early "rely heavily on those answers". Run both orders on the Question test set and let the user weigh accuracy against seconds. |
| Verdict in long-Chat overviews and "asked before" suggestions | **Keep** | It's the cheapest summary of an exchange: use Question + Verdict as the one-line row (see §4 and the follow-up chip in §1). |

---

## 4. Edge cases worth designing for at a table

| Case | What products do | Call | Recommendation |
|---|---|---|---|
| **Two Members ask at once** (same or different Chats) | Ollama processes queued requests in order (default max queue 512). `OLLAMA_NUM_PARALLEL` runs several at once at the cost of more memory, and on MLX/Metal it is picked automatically from free memory when unset ([Ollama FAQ](#sources)). | **Keep** (as decided) | Set `OLLAMA_NUM_PARALLEL=1` explicitly on the 16 GB Air, so each answer gets full speed and memory stays predictable. Show "Waiting — 1 Question ahead" to the asker, and the answering state to everyone in that Chat. |
| **Question sent while an answer is still streaming** in the same Chat | The Vercel AI SDK disables input by default while a response is in progress, and offers an experimental queue: queued messages "are sent one at a time after each response finishes", with a "Send now" option. Open WebUI has a Message Queue setting that does the same, and when it's off a new message interrupts the current one ([sources](#sources)). | **Keep** | Never block typing at a table. Show the new Question in the Chat as *queued*, with cancel. Build its follow-up context when it starts, so it sees the answer before it. Don't interrupt the running answer. |
| **Stop an answer** | `stop()` aborts the request in the AI SDK ([AI SDK](#sources)). | **Keep** | A Member who sees it misread the Question frees the model for the queue. |
| **Asker closes their phone mid-answer** | (design consequence of shared Chats) | **Keep** | Generate on the server and save there, not in the asking phone. Other Members see the answer arrive. |
| **Follow-ups that need context** ("and if it's a tie?") | Rewrite to standalone (CANARD; LangChain/LlamaIndex) | **Simple version** | See §1: follow-up chip + previous Question added to the search, no extra model call. Save the Question as typed. |
| **Question about a different Game** | Search is scoped to one Game, so it falls into "the Rulebook doesn't cover this". | **Simple version** **[decide]** | If the Question names another Game in the Library (plain name match, no model), offer "Ask in a *Wingspan* Chat?" above the answer. Otherwise let the normal not-covered path handle it. |
| **Expansions in play change mid-Chat** | (follows from the Chat definition) | **Keep** | Record the Expansion set on each Question, and show a divider in the Chat when it changes. Suggestions and staleness use the per-Question set (§2). |
| **Very long Chats** | Long contexts degrade models: performance is "often highest when relevant information occurs at the beginning or end" ([Liu et al. 2023](#sources)), plus Laban et al.'s multi-turn drop. | **Keep** the context cap, **simple version** of the UI **[decide]** | The model never sees more than the linked follow-up exchanges, so long Chats don't hurt answers. For reading, collapse older exchanges to *Question + Verdict* rows that expand on tap, and offer a jump list. The layout is a prototype choice. |
| **Summarising old history for the model** | Some products compress history into a running summary | **Skip** | An extra model call, and unnecessary because history is capped and per-follow-up. |

---

## 5. Cheap optimisations for a ~30 s local model

Where the time goes: #9's amendments say the Air reads prompts at about **140 tokens/s**, search takes about 7 s, and first words arrive at about 22 s. Most of the wait is the model *reading* 6–8 Rules plus instructions, not writing. So the wins are reading less, reusing what was already read, and giving Members something useful during the wait.

| Pattern | Call | Reason |
|---|---|---|
| Keep the model loaded all evening | **Keep** | Ollama unloads a model after 5 minutes idle by default. `keep_alive` (per request) or `OLLAMA_KEEP_ALIVE` (server) with a negative value keeps it loaded ([Ollama FAQ](#sources)). Set it when the Host starts the app for Game Night, so a quiet lull doesn't add a reload to the next Question. |
| Fixed prompt prefix first (instructions, answer shape, then Rules, then history, then the Question) | **Keep** | Prompt caches reuse only an exact matching prefix: "Cache reuse requires the entire rendered prefix to match", so "put stable developer instructions and shared reference material first" and dynamic content at the end ([OpenAI prompt caching](#sources), the same principle any KV-cache reuse follows). Ollama's MLX runner on Apple silicon keeps "cache state shared across conversations using a compressed prefix trie" and caches conversation state to make returning to long conversations faster, tunable with `OLLAMA_KV_CACHE_POLICY` ([Ollama source and FAQ](#sources)). At 140 tok/s, every 1,000 reused tokens saves about 7 s. |
| For a follow-up, put the previous turn's Rules first, in the same order | **Simple version** | That turn's prompt is then an exact prefix of the new one, so the cache can skip re-reading it. Add new Rules after. Measure with Ollama's `prompt_eval_count` / `prompt_eval_duration` before relying on it. |
| Set `num_ctx` explicitly | **Keep** | Ollama's default context is 4k tokens below 24 GiB of memory ([Ollama context length](#sources)). Instructions + 6–8 Rules + history + a JSON answer can exceed that. *Not verified:* exactly how Ollama truncates an overlong prompt. Set the context (e.g. 8k), check `ollama ps`, and watch memory on the 16 GB Air. |
| Show the retrieved Rules as soon as search finishes (~7 s), before the answer streams | **Keep** **[decide]** | Members can start reading the likely deciding Rule ~15 s before the model's first words. Mark them as "Rules found" until the answer cites them. The look is a prototype choice. |
| Show "asked before" answers while the new one is generated | **Keep** **[decide]** | It reuses the suggestion search at no model cost. If one is right, the Member can stop the new answer and free the queue. |
| Cap answer length (short explanation, `num_predict` limit) | **Simple version** | Writing is the smaller share of the time, but a short explanation after the Verdict is also what the table wants. Cap generously so citations are never cut off. |
| Quantised KV cache (`OLLAMA_KV_CACHE_TYPE=q8_0`) | **Simple version** | Ollama says q8_0 uses about half the memory of f16 with "a very small loss in precision" ([Ollama FAQ](#sources)). Try it only if a larger `num_ctx` strains 16 GB, and re-run the test set if so. |
| Pre-generate answers to likely Questions overnight | **Skip** | FAQ answers are already Rules and get retrieved directly. Guessing Questions in advance isn't worth the build. |
| Semantic cache auto-serving answers | **Skip** | See §2. |
| Parallel generation (`OLLAMA_NUM_PARALLEL` > 1) | **Skip** | One GPU shares its throughput, so each answer gets slower and memory grows ("Parallel request processing … increasing the context size by the number of parallel requests"). |

---

## Decisions for the Chat prototype (**[decide]**)

1. Follow-up linkage: an automatic dismissible "Following up on…" chip, or explicit "Follow up" buttons only (§1).
2. Whether to offer "start a new Chat" at all (§1).
3. What an exact repeat does: suggest, or open the earlier answer straight away (§2).
4. Verdict look, plus the headers for non-rulings: "Not in the Rulebook", "Question back", none (§3).
5. Verdict order in the model output: early (quote → verdict → explanation) vs. last-but-shown-first. Measure on the test set, then the user weighs accuracy against seconds (§3).
6. Cross-Game Question nudge (§4).
7. Long-Chat layout: collapsed Question + Verdict rows, jump list (§4).
8. What fills the wait: retrieved Rules at ~7 s, earlier answers, or both (§5).

## Could not verify first-hand

- How the commercial board-game rules apps format answers (Verdict or not), handle repeats, or switch topics. Only App Store descriptions were read.
- Open WebUI's Message Queue page (fetch returned 404). Its behaviour is taken from search-result excerpts of its docs.
- Stack Overflow's public ask-flow duplicate suggestion: no official help-centre page found. Only the Enterprise duplicate check and Discourse's similar-topics panel are cited.
- Whether Gemma 4 12B on the Host's Ollama install runs on the MLX runner (with the prefix-trie cache) or the other backend, and how much prefix reuse actually saves there. Measure `prompt_eval_duration` on repeat prompts.
- How Ollama truncates a prompt longer than `num_ctx`.
- The cost of a rewrite call on this machine is estimated from the 140 tok/s figure in #9, not measured.

## Sources

- LlamaIndex, *Chat Engine usage pattern* (chat modes `context`, `condense_question`, `condense_plus_context`): https://developers.llamaindex.ai/python/framework/module_guides/deploying/chat_engines/usage_pattern/
- LangChain, `create_history_aware_retriever` source and docstring: https://github.com/langchain-ai/langchain/blob/master/libs/langchain/langchain_classic/chains/history_aware_retriever.py
- Elgohary, Peskov, Boyd-Graber, *Can You Unpack That? Learning to Rewrite Questions-in-Context* (CANARD), EMNLP-IJCNLP 2019: https://aclanthology.org/D19-1605/
- Laban, Hayashi, Zhou, Neville, *LLMs Get Lost In Multi-Turn Conversation*, arXiv:2505.06120 (2025): https://arxiv.org/abs/2505.06120
- Liu et al., *Lost in the Middle: How Language Models Use Long Contexts*, TACL 2023: https://arxiv.org/abs/2307.03172
- GPTCache README (zilliztech): https://github.com/zilliztech/GPTCache
- Discourse Meta, "Your topic is similar to" panel: https://meta.discourse.org/t/improving-discovery-of-your-topic-is-similar-to-relevance-search/35220
- Stack Overflow for Teams Enterprise, *Question quality and duplicate checks*: https://support.stackenterprise.co/support/solutions/articles/22000294373-question-quality-and-duplicate-checks
- Wizards of the Coast, *Sage Advice Compendium* (D&D Beyond): https://www.dndbeyond.com/sources/dnd/sae/sage-advice-compendium
- Nielsen Norman Group, *Inverted Pyramid: Writing for Comprehension*: https://www.nngroup.com/articles/inverted-pyramid/
- Vercel AI SDK, *Chatbot* (`useChat` status, stop, regenerate, experimental queue): https://ai-sdk.dev/docs/ai-sdk-ui/chatbot
- Open WebUI docs, *Message Queue*: https://docs.openwebui.com/features/chat-conversations/chat-features/message-queue
- Ollama FAQ (keep_alive, `OLLAMA_NUM_PARALLEL`, `OLLAMA_MAX_QUEUE`, MLX conversation cache, KV cache quantisation): https://github.com/ollama/ollama/blob/main/docs/faq.mdx
- Ollama, *Context length*: https://github.com/ollama/ollama/blob/main/docs/context-length.mdx
- Ollama source, MLX runner prefix cache: https://github.com/ollama/ollama/blob/main/mlxrunner/prefix_cache.go
- OpenAI, *Prompt caching* guide (prefix-match principle): https://developers.openai.com/api/docs/guides/prompt-caching
- App Store listings (marketing copy only): BG Rules (https://apps.apple.com/app/id6761693004), Table Token (https://apps.apple.com/al/app/table-token/id6473704666), Geek AI (https://apps.apple.com/us/app/geek-ai-board-game-assistant/id6740344365), BoardWiz (https://apps.apple.com/app/id6449507114), Board Game Copilot (https://apps.apple.com/us/app/id6463020566), RuleBot (https://apps.apple.com/app/id6756893934)
