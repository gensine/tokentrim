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

## Day 2 — 2026-12-18

**Hours worked:** 2.5

**Shipped today:**

- Built the single-source-of-truth typed pricing and capability tier catalog in `src/lib/pricing/models.ts` (20 models across 7 providers: OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Groq, and Together AI) matching `PRICING_SOURCES.md` 1:1.
- Added Zod workload validation schemas in `src/lib/schemas/workload.ts`.
- Documented task-specific model capability tiers and benchmark/doc sources (Artificial Analysis, LMArena, SWE-bench, and official provider docs) in `MODEL_TIERS.md`.
- Implemented the deterministic cost engine in `src/lib/engine/cost-engine.ts` with ordered levers (`downgrade -> routing -> caching -> batch -> committed 20%`), task-dependent routing splits, provider-specific cache thresholds/write multipliers/storage fees, non-stacking batch guardrails, top-3 model options per line, and efficiency band classification (`high_savings` > $1,000/mo, `already_efficient` < $50/mo).
- Added 8 unit tests in `src/lib/__tests__/cost-engine.test.ts` verifying base cost, quality tier enforcement, cache min-token thresholds, batch splits, task routing, no-double-counting (`combined < sum(independent)` and `sum(levers) === monthlySavings`), and edge cases.

**Learned:**

- Computing caching and batch inside each sub-stream (primary vs. routed small model) makes marginal lever attribution exact so `sum(levers)` always reconciles to `currentMonthlyCost - optimisedMonthlyCost` to the cent.

**Stuck on:**

- Still need to connect live Supabase/Resend/Gemini env vars on Vercel and complete customer outreach.

**Tomorrow:**

- Build the Day 3 multi-line workload form (`localStorage` persistence, field-level accessible errors) and results dashboard with lever contribution chart, per-line table, top-3 options, and honest high/low-savings states.

## Day 3 — 2026-12-18

**Hours worked:** 2.5

**Shipped today:**

- Built `src/lib/storage/workload-storage.ts` using `useSyncExternalStore` + Zod validation so multi-line form state persists across reloads and recovers safely from empty or corrupt `localStorage` data.
- Built the accessible multi-line workload form (`src/components/WorkloadForm.tsx`) with linked Provider/Model selectors (7 providers, 20 models), task type, quality requirement, token/request counts, cache/batch percentages, quick sample loaders (high-spend and lean stack), and inline `aria-describedby` field errors.
- Built the results dashboard (`src/components/ResultsDashboard.tsx` & `src/components/LeverChart.tsx`) displaying headline monthly/annual savings, sequential lever contribution chart (explicitly stating the 20% committed capacity and task-routing assumptions), per-line recommendations with expandable top-3 model comparisons, high-savings (>$1,000/mo) Meterline CTA, and honest low-savings (<$50/mo) price-drop alert UI.
- Added 2 persistence unit tests in `src/lib/__tests__/workload-storage.test.ts`; all 11 tests, lint, formatting, type-check, and production build pass.

**Learned:**

- React 19's `eslint-plugin-react-hooks` (`react-hooks/set-state-in-effect`) flags hydrating `localStorage` via `useEffect` + `setState`; switching to `useSyncExternalStore` with a cached client snapshot avoids cascading renders and keeps SSR/CSR hydration clean.

**Stuck on:**

- Still need live Supabase, Resend, and Gemini credentials configured for Day 4 & Day 5 backend routes, plus the 3 customer conversations.

**Tomorrow:**

- Build Day 4 plain-English intake endpoint (Gemini Flash + Zod validation + timeout + manual fallback + kill switch), review/edit step with `inferred` badges, rate limiting, $5/day spend cap, and `PROMPTS.md`.

## Day 4 — 2026-12-18

**Hours worked:** 2.5

**Shipped today:**

- Built `src/lib/intake/intake-schema.ts` with strict Zod validation, `isWorkloadDescription` gate, `1,500`-char cap, and `resolveAmbiguousModel` mapping legacy/vague names (`GPT-4-class`, `Claude Sonnet`, `Llama 70B`) to concrete catalog models while forcing `"inferred"` markers.
- Built `src/lib/security/guardrails.ts` and `supabase/schema.sql` (`daily_spend` table) implementing per-IP sliding-window rate limiting and a hard `$5.00/day` + `500 req/day` LLM spend cap (`$0.0075` worst-case bound per call).
- Built server-side Gemini intake client (`src/lib/intake/gemini-intake.ts`) and `/api/intake` route (`src/app/api/intake/route.ts`) with `10s` timeout, `AI_INTAKE_ENABLED` kill switch, JSON fence stripping, and deterministic manual fallback responses.
- Built `src/components/PlainEnglishIntake.tsx` with the editable review-before-calculation step, `inferred` badges, and manual fallback focus handling.
- Added 7 unit tests in `src/lib/__tests__/intake.test.ts` (valid JSON, ambiguous model mapping, invalid/out-of-range rejection, garbage text, kill switch, daily spend cap, malformed upstream JSON + rate limit) and documented prompts + failure cases in `PROMPTS.md`.

**Learned:**

- Without an explicit `isWorkloadDescription` boolean gate in the structured schema, JSON mode nudges the LLM to hallucinate fake token volumes for gibberish or off-topic prompts; validating both the boolean flag and strict numeric bounds in Zod prevents silent junk drafts.

**Stuck on:**

- Need live `GEMINI_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `RESEND_API_KEY` env vars plus the 3 customer conversations for Day 5.

**Tomorrow:**

- Build Day 5 lead capture + Supabase persistence, Resend transactional report email, PII-stripped public share URL (`/r/[id]`), dynamic OG image (`/r/[id]/opengraph-image`), and price-drop alert endpoint.
