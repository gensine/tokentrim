# Model Capability Tiers

TokenTrim classifies every model on a **1–3 capability scale** per task type so the deterministic cost engine never recommends an unsafe downgrade.

- **Tier 3 — Frontier (`frontier`):** Required when quality is marked _"Must stay frontier"_. Handles complex multi-step reasoning, ambiguous edge cases, architectural code synthesis, and high-stakes agentic tool loops.
- **Tier 2 — Good Enough (`good_enough`):** Solid production reliability for standard chat, RAG synthesis, extraction, summarization, and scoped code tasks.
- **Tier 1 — Cheapest That Works (`cheapest`):** Fast small/edge models suited to high-volume classification, routing, tagging, simple Q&A, and boilerplate generation.

---

## Primary Sources & Leaderboards

| Source                              | What it grounds                                                                                                   | URL                                                             |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Artificial Analysis LLM Leaderboard | Composite Intelligence Index, speed, and cost-per-task across OpenAI, Anthropic, Google, Mistral, DeepSeek, Llama | https://artificialanalysis.ai/leaderboards/models               |
| LMSYS Chatbot Arena (LMArena)       | Human-preference Elo rankings for general chat & instruction following                                            | https://lmarena.ai/                                             |
| SWE-bench Leaderboard               | Real-world repository-level software engineering & agentic code resolution                                        | https://www.swebench.com/                                       |
| OpenAI Model Docs                   | Capability & tier positioning for GPT-6 series                                                                    | https://platform.openai.com/docs/models                         |
| Anthropic Claude Docs               | Opus / Sonnet / Haiku task positioning                                                                            | https://docs.anthropic.com/en/docs/about-claude/models          |
| Google Gemini Docs                  | Gemini 4 Carbon / Hydrogen / 3.5 Flash-Lite positioning                                                           | https://ai.google.dev/gemini-api/docs/models                    |
| Mistral Model Overview              | Mistral Large 4, Small 4, and Ministral 3 (3B) positioning                                                        | https://docs.mistral.ai/getting-started/models/models_overview/ |
| DeepSeek API Docs                   | DeepSeek V4 Pro and V4.1 Flash specs & thinking-mode support                                                      | https://api-docs.deepseek.com/quick_start/pricing               |
| Groq Model Docs                     | Hosted Llama 3.3 70B, Llama 4 Maverick, Llama 3.1 8B specs                                                        | https://console.groq.com/docs/models                            |
| Together AI Serverless Models       | Hosted Llama 3.1 405B, Llama 3.3 70B Turbo, Llama 3.1 8B specs                                                    | https://docs.together.ai/docs/serverless-models                 |

---

## Tier Matrix by Task Type

| Model                                     | Provider  | Chat | Classification | Summarisation | Code | RAG / Q&A | Agentic |
| ----------------------------------------- | --------- | ---: | -------------: | ------------: | ---: | --------: | ------: |
| `gpt-6.3-astra`                           | OpenAI    |    3 |              3 |             3 |    3 |         3 |       3 |
| `gpt-6.2-sol`                             | OpenAI    |    3 |              3 |             3 |    2 |         3 |       2 |
| `gpt-6-luna`                              | OpenAI    |    2 |              2 |             2 |    1 |         2 |       1 |
| `claude-opus-5-5`                         | Anthropic |    3 |              3 |             3 |    3 |         3 |       3 |
| `claude-sonnet-5-5`                       | Anthropic |    3 |              3 |             3 |    3 |         3 |       2 |
| `claude-haiku-5-5`                        | Anthropic |    2 |              2 |             2 |    1 |         2 |       1 |
| `gemini-4-carbon`                         | Google    |    3 |              3 |             3 |    3 |         3 |       3 |
| `gemini-4-hydrogen`                       | Google    |    3 |              3 |             3 |    2 |         3 |       2 |
| `gemini-3.5-flash-lite`                   | Google    |    2 |              2 |             2 |    1 |         2 |       1 |
| `mistral-large-4`                         | Mistral   |    3 |              3 |             3 |    2 |         3 |       2 |
| `mistral-small-4`                         | Mistral   |    2 |              2 |             2 |    1 |         2 |       1 |
| `ministral-3-3b`                          | Mistral   |    1 |              2 |             1 |    1 |         1 |       1 |
| `deepseek-v4-pro`                         | DeepSeek  |    3 |              3 |             3 |    3 |         3 |       2 |
| `deepseek-flash`                          | DeepSeek  |    2 |              2 |             2 |    2 |         2 |       1 |
| `llama-3.3-70b-versatile`                 | Groq      |    2 |              3 |             3 |    2 |         2 |       2 |
| `llama-4-maverick-17b-128e`               | Groq      |    2 |              2 |             2 |    2 |         2 |       1 |
| `llama-3.1-8b-instant`                    | Groq      |    1 |              2 |             1 |    1 |         1 |       1 |
| `meta-llama/Llama-3.1-405B-Instruct`      | Together  |    3 |              3 |             3 |    2 |         3 |       2 |
| `meta-llama/Llama-3.3-70B-Instruct-Turbo` | Together  |    2 |              3 |             2 |    2 |         2 |       2 |
| `meta-llama/Llama-3.1-8B-Instruct`        | Together  |    1 |              2 |             1 |    1 |         1 |       1 |

---

## Where Engineering Judgment Was Applied

1. **Agentic tasks stay conservative (only flagships get Tier 3):** Multi-step tool use compounds small error rates across turns. While mid-tier models (`gpt-6.2-sol`, `claude-sonnet-5-5`, `gemini-4-hydrogen`, `deepseek-v4-pro`) reach Tier 3 on single-turn chat, RAG, and summarization, we cap them at Tier 2 for `agentic` so "must stay frontier" agentic pipelines are never degraded.
2. **Code generation differentiation:** `claude-sonnet-5-5` is placed at Tier 3 for `code` based on Anthropic's coding positioning and SWE-bench competitiveness alongside flagships, while `deepseek-flash` and `llama-4-maverick-17b-128e` sit at Tier 2 (`good_enough`) and tiny 3B–8B / Lite models stay at Tier 1 (`cheapest`).
3. **Classification uplift for 8B / 3B models:** Small models (`ministral-3-3b`, `llama-3.1-8b-instant`, `llama-3.1-8B-Instruct`) are placed at Tier 2 for `classification` because constrained-label taxonomy and entity tagging degrade far less with parameter reduction than open-ended chat or reasoning.
4. **Routing split assumptions:** The engine routes a task-specific percentage of requests (`classification` 75%, `summarisation` 55%, `rag` 50%, `chat` 45%, `code` 25%, `agentic` 15%) to the cheapest Tier 1+ model when `qualityRequirement !== "frontier"`. When quality is `"frontier"`, both downgrade and small-model routing are disabled.
