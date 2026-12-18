# Pricing Sources

All model prices in TokenTrim are verified from official provider pricing pages (checked **2026-12-16**) and mirrored 1:1 in the cost engine's single source of truth (`src/lib/pricing/models.ts`). All rates are USD per 1 million tokens unless noted otherwise.

---

## OpenAI

- `gpt-6.3-astra` (Flagship, <=272k context): input $8.00 / output $40.00 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-16
- `gpt-6.2-sol` (Mid-tier): input $2.00 / output $10.00 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-16
- `gpt-6-luna` (Smallest): input $0.10 / output $0.50 per 1M tokens — https://platform.openai.com/docs/pricing — checked 2026-12-16
- Prompt caching: `gpt-6.3-astra` read $0.40 (write ~$10.00 for 30m TTL); `gpt-6.2-sol` read $0.10; `gpt-6-luna` read $0.01 per 1M tokens (automatic for prompts >= 1,024 tokens) — https://platform.openai.com/docs/pricing — checked 2026-12-16
- Batch API: 50% discount on standard input and output token rates (24h asynchronous completion window) — https://platform.openai.com/docs/pricing — checked 2026-12-16

## Anthropic

- `claude-opus-5-5` (Flagship): input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- `claude-sonnet-5-5` (Mid-tier): input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- `claude-haiku-5-5` (Smallest, <=100k tokens): input $0.10 / output $0.50 per 1M tokens (>100k tokens: $0.50 / $2.50) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Prompt caching:
  - `claude-opus-5-5`: write (5m TTL) $5.00 / write (1h TTL) $8.00 / read $0.20 (0.05x base) per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
  - `claude-sonnet-5-5`: write (5m TTL) $2.50 / write (1h TTL) $4.00 / read $0.10 (0.05x base) per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
  - `claude-haiku-5-5` (<=100k): write (5m TTL) $0.125 / read $0.01 (0.10x base) per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Batch API: 50% discount on input, output, and cached token rates (up to 24h); stacks orthogonally with prompt caching — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16

## Google Gemini

- `gemini-4-carbon` (Flagship): input $4.00 / output $20.00 per 1M tokens (output includes thinking tokens) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- `gemini-4-hydrogen` (Mid-tier): input $1.50 / output $7.50 per 1M tokens (output includes thinking tokens) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- `gemini-3.5-flash-lite` (Smallest): input $0.30 / output $2.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- Context caching:
  - `gemini-4-carbon`: implicit caching read $0.20 per 1M tokens (95% discount off input) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
  - `gemini-4-hydrogen`: implicit caching read $0.075 per 1M tokens (95% discount off input) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
  - `gemini-3.5-flash-lite`: explicit caching read $0.03 per 1M tokens, storage $1.00 per 1M tokens/hour — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- Batch API: 50% discount on standard input and output token rates (up to 24h) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16

## Mistral

- `mistral-large-4` (Flagship): input $0.70 / output $2.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-16
- `mistral-small-4` (Mid-tier): input $0.15 / output $0.60 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-16
- `ministral-3-3b` (Smallest): input $0.10 / output $0.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-16
- Prompt caching: `mistral-large-4` cached input $0.07 per 1M tokens (90% off); `mistral-small-4` and `ministral-3-3b` do not list cached input rates — https://mistral.ai/pricing — checked 2026-12-16
- Batch API: 50% discount on asynchronous batch workloads — https://mistral.ai/pricing — checked 2026-12-16

## DeepSeek

> Note: DeepSeek consolidated its active API lineup into two models (`deepseek-v4-pro` and `deepseek-flash`; legacy `deepseek-chat` and `deepseek-reasoner` are retired) and charges Peak (01:00–04:00 & 06:00–10:00 UTC Mon–Fri) vs Off-Peak (50% off) rates. TokenTrim uses conservative **Peak** rates as the default list price so savings are never overstated.

- `deepseek-v4-pro` (Flagship): input (cache miss) $1.32 / output $3.96 per 1M tokens (Off-Peak: $0.66 / $1.98) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- `deepseek-flash` (Mid/Smallest): input (cache miss) $0.30 / output $1.20 per 1M tokens (Off-Peak: $0.15 / $0.60) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- Context caching (automatic KV cache):
  - `deepseek-v4-pro`: cache hit $0.044 per 1M tokens Peak ($0.022 Off-Peak) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
  - `deepseek-flash`: cache hit $0.006 per 1M tokens Peak ($0.003 Off-Peak) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- Batch / Off-Peak: No separate Batch API endpoint discount; scheduling async 24h-tolerant jobs into Off-Peak hours yields a 50% discount — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16

## Groq (Open-Weight Llama)

- `llama-3.3-70b-versatile` (Mid/Large open-weight): input $0.59 / output $0.79 per 1M tokens — https://groq.com/pricing — checked 2026-12-16
- `llama-4-maverick-17b-128e` (MoE mid-tier): input $0.20 / output $0.60 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-16
- `llama-3.1-8b-instant` (Smallest): input $0.05 / output $0.08 per 1M tokens — https://groq.com/pricing — checked 2026-12-16
- Prompt caching: Automatic on supported models (50% input discount, 2h inactivity TTL); does not stack with Batch API — https://groq.com/pricing — checked 2026-12-16
- Batch API: 50% discount on standard token pricing (24h–7d async window); does not stack with prompt caching — https://groq.com/pricing — checked 2026-12-16

## Together AI (Open-Weight Llama)

- `meta-llama/Llama-3.1-405B-Instruct` (Flagship open-weight): input $3.50 / output $3.50 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-16
- `meta-llama/Llama-3.3-70B-Instruct-Turbo` (Mid-tier): input $0.88 / output $0.88 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-16
- `meta-llama/Llama-3.1-8B-Instruct` (Smallest): input $0.18 / output $0.18 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-16
- Prompt caching: Not modeled as a general serverless discount on Together AI.
- Batch API: Up to 50% discount on selected serverless models (24h JSONL batch window) — https://docs.together.ai — checked 2026-12-16
