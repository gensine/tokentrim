# Build Log

## Day 1 — 2026-12-18

**Hours worked:** 3.5

**Shipped today:**

- Named the product **TokenTrim** (by Meterline) — short, memorable, and communicates immediate LLM bill reduction.
- Read `MASTER_PLAN.md` twice and locked core architecture decisions & assumptions:
  - **Stack:** Next.js (App Router) + TypeScript + Tailwind CSS on Vercel; Supabase (Postgres) for reports/leads/spend cap; Resend for transactional email; Google Gemini API (`gemini-4-hydrogen`) for server-side plain-English intake only.
  - **Assumptions documented:**
    1. All cost math is 100% deterministic TypeScript; the LLM is used solely to parse unstructured plain-English workload descriptions into a Zod-validated JSON draft for user review.
    2. DeepSeek API consolidated to two active models (`deepseek-v4-pro`, `deepseek-flash`) with Peak/Off-Peak pricing; we use conservative Peak rates for list cost and model Off-Peak scheduling (50% off) for batch-tolerant DeepSeek workloads.
    3. Committed capacity is modeled as a flat 20% off remaining spend after downgrade/routing, caching, and batch levers, and displayed explicitly in the UI.
    4. Prompt caching and batch discounts do not multiply/stack unless officially supported by the provider (e.g., Anthropic stacks orthogonally; Groq explicitly does not stack).
    5. Daily visitor LLM spend is hard-capped at $5.00/day using server-side token/request accounting plus an `AI_INTAKE_ENABLED` kill switch that falls back cleanly to the manual form.
- Scaffolded the Next.js TypeScript project, configured ESLint, Prettier, Vitest, `.env.example`, `.gitignore` (preserving `!.env.example`), and GitHub Actions CI (`.github/workflows/ci.yml`) running format-check, lint, type-check, tests, and production build.
- Researched and documented current official pricing across 7 providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Groq, Together AI) in `PRICING_SOURCES.md`.
- Built the initial TokenTrim hello-world landing shell ready for Vercel deployment and initialized the git repository.

**Learned:**

- DeepSeek retired `deepseek-chat` and `deepseek-reasoner` in favor of `deepseek-v4-pro` and `deepseek-flash` with Peak/Off-Peak splits; Groq and Together AI complement each other cleanly to cover flagship (405B), mid-tier (70B / Maverick), and smallest (8B) open-weight Llama tiers.
- Caching rules differ significantly across providers (OpenAI/Gemini 4 implicit caching vs. Anthropic/Flash-Lite explicit TTL write multipliers & storage fees), so Day 2's cost engine needs provider-specific cache adapters rather than a single flat percentage.

**Stuck on:**

- Need to wire live Supabase, Resend, Gemini API keys, and Vercel deployment credentials, and send outreach messages today to schedule the 3 real customer conversations with engineers/founders paying for LLM APIs.

**Tomorrow:**

- Build the single-source-of-truth typed pricing & tier catalog (`src/lib/pricing/models.ts`), `MODEL_TIERS.md`, and the deterministic cost engine with unit tests proving lever ordering and no double-counting.
