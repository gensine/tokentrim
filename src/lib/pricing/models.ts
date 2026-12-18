import type { QualityRequirement, TaskType } from "@/lib/schemas/workload";

export type ProviderId =
  "openai" | "anthropic" | "google" | "mistral" | "deepseek" | "groq" | "together";

export type ModelTierClass = "flagship" | "mid" | "small";

/** 3 = frontier-grade, 2 = solid production/good-enough, 1 = budget/cheapest-that-works */
export type CapabilityTier = 1 | 2 | 3;

export interface ModelPricingSpec {
  id: string;
  provider: ProviderId;
  providerLabel: string;
  name: string;
  tierClass: ModelTierClass;
  inputPer1M: number;
  outputPer1M: number;
  caching: {
    supported: boolean;
    mode: "none" | "implicit" | "explicit";
    readPer1M: number | null;
    writePer1M: number | null;
    /** Approximate fraction of cached reads that trigger a cache write refresh (e.g. TTL expiry) */
    writeRefreshRatio: number;
    minTokens: number;
    storagePer1MPerHour: number | null;
    notes: string;
  };
  batch: {
    supported: boolean;
    discountPct: number;
    notes: string;
  };
  /** True only when provider docs explicitly verify cache + batch discounts stack orthogonally */
  stacksCacheAndBatch: boolean;
  taskTiers: Record<TaskType, CapabilityTier>;
  tradeoffNote: string;
  pricingUrl: string;
  checkedDate: string;
}

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  chat: "Chat / Support",
  classification: "Classification / Extraction",
  summarisation: "Summarisation",
  code: "Code Generation",
  rag: "RAG / Q&A",
  agentic: "Agentic / Multi-step",
};

export const QUALITY_REQUIREMENT_LABELS: Record<QualityRequirement, string> = {
  frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest: "Cheapest that works",
};

export const QUALITY_MIN_CAPABILITY_TIER: Record<QualityRequirement, CapabilityTier> = {
  frontier: 3,
  good_enough: 2,
  cheapest: 1,
};

/**
 * Task-dependent share of "easy" requests eligible to route to a small model.
 * Classification & extraction have high syntactic predictability (75%), whereas
 * multi-step agentic tool loops require frontier/mid planning on most turns (15%).
 */
export const ROUTING_SPLIT_BY_TASK: Record<TaskType, { easyShare: number; rationale: string }> = {
  classification: {
    easyShare: 0.75,
    rationale: "75% of classification/extraction payloads follow deterministic patterns.",
  },
  summarisation: {
    easyShare: 0.55,
    rationale: "55% of summaries are straightforward condensation; dense inputs stay primary.",
  },
  rag: {
    easyShare: 0.5,
    rationale: "50% of RAG queries are single-hop lookups suited to fast small models.",
  },
  chat: {
    easyShare: 0.45,
    rationale: "45% of chat turns are greetings, FAQs, or simple clarifications.",
  },
  code: {
    easyShare: 0.25,
    rationale: "25% of code requests are boilerplate/formatting; complex edits stay primary.",
  },
  agentic: {
    easyShare: 0.15,
    rationale: "15% of agentic turns are simple JSON formatting; planning stays primary.",
  },
};

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google Gemini",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  groq: "Groq (Llama)",
  together: "Together AI (Llama)",
};

export const MODELS: readonly ModelPricingSpec[] = [
  // ── OpenAI ──────────────────────────────────────────────────────────────────
  {
    id: "gpt-6.3-astra",
    provider: "openai",
    providerLabel: "OpenAI",
    name: "GPT-6.3 Astra",
    tierClass: "flagship",
    inputPer1M: 8.0,
    outputPer1M: 40.0,
    caching: {
      supported: true,
      mode: "implicit",
      readPer1M: 0.4,
      writePer1M: 10.0,
      writeRefreshRatio: 0.05,
      minTokens: 1024,
      storagePer1MPerHour: null,
      notes: "Automatic caching (>=1,024 tokens); $0.40 read, ~$10.00 30m cache write.",
    },
    batch: {
      supported: true,
      discountPct: 0.5,
      notes: "50% off via OpenAI Batch API (24h window).",
    },
    stacksCacheAndBatch: false,
    taskTiers: { chat: 3, classification: 3, summarisation: 3, code: 3, rag: 3, agentic: 3 },
    tradeoffNote: "Maximum frontier reasoning & coding depth at flagship token cost.",
    pricingUrl: "https://platform.openai.com/docs/pricing",
    checkedDate: "2026-12-16",
  },
  {
    id: "gpt-6.2-sol",
    provider: "openai",
    providerLabel: "OpenAI",
    name: "GPT-6.2 Sol",
    tierClass: "mid",
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    caching: {
      supported: true,
      mode: "implicit",
      readPer1M: 0.1,
      writePer1M: 2.5,
      writeRefreshRatio: 0.05,
      minTokens: 1024,
      storagePer1MPerHour: null,
      notes: "Automatic caching (>=1,024 tokens); $0.10/1M cached read.",
    },
    batch: {
      supported: true,
      discountPct: 0.5,
      notes: "50% off via OpenAI Batch API (24h window).",
    },
    stacksCacheAndBatch: false,
    taskTiers: { chat: 3, classification: 3, summarisation: 3, code: 2, rag: 3, agentic: 2 },
    tradeoffNote: "4x cheaper than Astra with strong chat, RAG, and production reliability.",
    pricingUrl: "https://platform.openai.com/docs/pricing",
    checkedDate: "2026-12-16",
  },
  {
    id: "gpt-6-luna",
    provider: "openai",
    providerLabel: "OpenAI",
    name: "GPT-6 Luna",
    tierClass: "small",
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    caching: {
      supported: true,
      mode: "implicit",
      readPer1M: 0.01,
      writePer1M: null,
      writeRefreshRatio: 0,
      minTokens: 1024,
      storagePer1MPerHour: null,
      notes: "Automatic caching (>=1,024 tokens); $0.01/1M cached read.",
    },
    batch: {
      supported: true,
      discountPct: 0.5,
      notes: "50% off via OpenAI Batch API (24h window).",
    },
    stacksCacheAndBatch: false,
    taskTiers: { chat: 2, classification: 2, summarisation: 2, code: 1, rag: 2, agentic: 1 },
    tradeoffNote: "High-volume OpenAI efficiency tier; weaker on complex multi-step code/agents.",
    pricingUrl: "https://platform.openai.com/docs/pricing",
    checkedDate: "2026-12-16",
  },

  // ── Anthropic ───────────────────────────────────────────────────────────────
  {
    id: "claude-opus-5-5",
    provider: "anthropic",
    providerLabel: "Anthropic",
    name: "Claude Opus 5.5",
    tierClass: "flagship",
    inputPer1M: 4.0,
    outputPer1M: 20.0,
    caching: {
      supported: true,
      mode: "explicit",
      readPer1M: 0.2,
      writePer1M: 5.0,
      writeRefreshRatio: 0.08,
      minTokens: 1024,
      storagePer1MPerHour: null,
      notes: "Explicit cache markers; 5m TTL write $5.00/1M, read $0.20/1M (0.05x).",
    },
    batch: {
      supported: true,
      discountPct: 0.5,
      notes: "50% off standard + cached prices via Message Batches (24h).",
    },
    stacksCacheAndBatch: true,
    taskTiers: { chat: 3, classification: 3, summarisation: 3, code: 3, rag: 3, agentic: 3 },
    tradeoffNote: "Top-tier agentic & coding quality; stacks Batch + Prompt Caching.",
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedDate: "2026-12-16",
  },
  {
    id: "claude-sonnet-5-5",
    provider: "anthropic",
    providerLabel: "Anthropic",
    name: "Claude Sonnet 5.5",
    tierClass: "mid",
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    caching: {
      supported: true,
      mode: "explicit",
      readPer1M: 0.1,
      writePer1M: 2.5,
      writeRefreshRatio: 0.08,
      minTokens: 1024,
      storagePer1MPerHour: null,
      notes: "Explicit cache markers; 5m TTL write $2.50/1M, read $0.10/1M (0.05x).",
    },
    batch: {
      supported: true,
      discountPct: 0.5,
      notes: "50% off standard + cached prices via Message Batches (24h).",
    },
    stacksCacheAndBatch: true,
    taskTiers: { chat: 3, classification: 3, summarisation: 3, code: 3, rag: 3, agentic: 2 },
    tradeoffNote: "Frontier-grade coding & speed at half Opus price.",
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedDate: "2026-12-16",
  },
  {
    id: "claude-haiku-5-5",
    provider: "anthropic",
    providerLabel: "Anthropic",
    name: "Claude Haiku 5.5",
    tierClass: "small",
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    caching: {
      supported: true,
      mode: "explicit",
      readPer1M: 0.01,
      writePer1M: 0.125,
      writeRefreshRatio: 0.08,
      minTokens: 1024,
      storagePer1MPerHour: null,
      notes: "Explicit cache markers (<=100k); 5m write $0.125/1M, read $0.01/1M.",
    },
    batch: {
      supported: true,
      discountPct: 0.5,
      notes: "50% off standard + cached prices via Message Batches (24h).",
    },
    stacksCacheAndBatch: true,
    taskTiers: { chat: 2, classification: 2, summarisation: 2, code: 1, rag: 2, agentic: 1 },
    tradeoffNote: "Ultra-low latency & cost for structured tasks; less suited to hard coding.",
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedDate: "2026-12-16",
  },

  // ── Google Gemini ───────────────────────────────────────────────────────────
  {
    id: "gemini-4-carbon",
    provider: "google",
    providerLabel: "Google Gemini",
    name: "Gemini 4 Carbon",
    tierClass: "flagship",
    inputPer1M: 4.0,
    outputPer1M: 20.0,
    caching: {
      supported: true,
      mode: "implicit",
      readPer1M: 0.2,
      writePer1M: null,
      writeRefreshRatio: 0,
      minTokens: 4096,
      storagePer1MPerHour: null,
      notes: "Implicit context caching (>=4,096 tokens); $0.20/1M cached read (95% off).",
    },
    batch: {
      supported: true,
      discountPct: 0.5,
      notes: "50% off via Gemini Batch API (24h window).",
    },
    stacksCacheAndBatch: false,
    taskTiers: { chat: 3, classification: 3, summarisation: 3, code: 3, rag: 3, agentic: 3 },
    tradeoffNote: "Deep frontier reasoning; output price includes thinking tokens.",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedDate: "2026-12-16",
  },
  {
    id: "gemini-4-hydrogen",
    provider: "google",
    providerLabel: "Google Gemini",
    name: "Gemini 4 Hydrogen",
    tierClass: "mid",
    inputPer1M: 1.5,
    outputPer1M: 7.5,
    caching: {
      supported: true,
      mode: "implicit",
      readPer1M: 0.075,
      writePer1M: null,
      writeRefreshRatio: 0,
      minTokens: 4096,
      storagePer1MPerHour: null,
      notes: "Implicit context caching (>=4,096 tokens); $0.075/1M cached read (95% off).",
    },
    batch: {
      supported: true,
      discountPct: 0.5,
      notes: "50% off via Gemini Batch API (24h window).",
    },
    stacksCacheAndBatch: false,
    taskTiers: { chat: 3, classification: 3, summarisation: 3, code: 2, rag: 3, agentic: 2 },
    tradeoffNote: "Strong mid-tier price/performance with automatic 95% cache read discount.",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedDate: "2026-12-16",
  },
  {
    id: "gemini-3.5-flash-lite",
    provider: "google",
    providerLabel: "Google Gemini",
    name: "Gemini 3.5 Flash-Lite",
    tierClass: "small",
    inputPer1M: 0.3,
    outputPer1M: 2.5,
    caching: {
      supported: true,
      mode: "explicit",
      readPer1M: 0.03,
      writePer1M: null,
      writeRefreshRatio: 0,
      minTokens: 4096,
      storagePer1MPerHour: 1.0,
      notes: "Explicit caching; $0.03/1M read + $1.00/1M/hr active storage.",
    },
    batch: {
      supported: true,
      discountPct: 0.5,
      notes: "50% off via Gemini Batch API (24h window).",
    },
    stacksCacheAndBatch: false,
    taskTiers: { chat: 2, classification: 2, summarisation: 2, code: 1, rag: 2, agentic: 1 },
    tradeoffNote: "Fast lightweight Gemini tier; explicit cache storage fee suits high QPS.",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedDate: "2026-12-16",
  },

  // ── Mistral ─────────────────────────────────────────────────────────────────
  {
    id: "mistral-large-4",
    provider: "mistral",
    providerLabel: "Mistral",
    name: "Mistral Large 4",
    tierClass: "flagship",
    inputPer1M: 0.7,
    outputPer1M: 2.1,
    caching: {
      supported: true,
      mode: "implicit",
      readPer1M: 0.07,
      writePer1M: null,
      writeRefreshRatio: 0,
      minTokens: 1024,
      storagePer1MPerHour: null,
      notes: "Cached input $0.07/1M (90% off list input).",
    },
    batch: {
      supported: true,
      discountPct: 0.5,
      notes: "50% off via Mistral Batch API.",
    },
    stacksCacheAndBatch: false,
    taskTiers: { chat: 3, classification: 3, summarisation: 3, code: 2, rag: 3, agentic: 2 },
    tradeoffNote: "Very aggressive flagship pricing with EU hosting option and caching.",
    pricingUrl: "https://mistral.ai/pricing",
    checkedDate: "2026-12-16",
  },
  {
    id: "mistral-small-4",
    provider: "mistral",
    providerLabel: "Mistral",
    name: "Mistral Small 4",
    tierClass: "mid",
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    caching: {
      supported: false,
      mode: "none",
      readPer1M: null,
      writePer1M: null,
      writeRefreshRatio: 0,
      minTokens: 0,
      storagePer1MPerHour: null,
      notes: "No cached input rate published on Mistral pricing page.",
    },
    batch: {
      supported: true,
      discountPct: 0.5,
      notes: "50% off via Mistral Batch API.",
    },
    stacksCacheAndBatch: false,
    taskTiers: { chat: 2, classification: 2, summarisation: 2, code: 1, rag: 2, agentic: 1 },
    tradeoffNote: "Strong cost/quality balance for chat, RAG, and batch extraction.",
    pricingUrl: "https://mistral.ai/pricing",
    checkedDate: "2026-12-16",
  },
  {
    id: "ministral-3-3b",
    provider: "mistral",
    providerLabel: "Mistral",
    name: "Ministral 3 (3B)",
    tierClass: "small",
    inputPer1M: 0.1,
    outputPer1M: 0.1,
    caching: {
      supported: false,
      mode: "none",
      readPer1M: null,
      writePer1M: null,
      writeRefreshRatio: 0,
      minTokens: 0,
      storagePer1MPerHour: null,
      notes: "No cached input rate published.",
    },
    batch: {
      supported: true,
      discountPct: 0.5,
      notes: "50% off via Mistral Batch API.",
    },
    stacksCacheAndBatch: false,
    taskTiers: { chat: 1, classification: 2, summarisation: 1, code: 1, rag: 1, agentic: 1 },
    tradeoffNote: "Tiny edge-class model; unmatched $0.10/1M output for short classification.",
    pricingUrl: "https://mistral.ai/pricing",
    checkedDate: "2026-12-16",
  },

  // ── DeepSeek ────────────────────────────────────────────────────────────────
  {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    providerLabel: "DeepSeek",
    name: "DeepSeek V4 Pro",
    tierClass: "flagship",
    inputPer1M: 1.32,
    outputPer1M: 3.96,
    caching: {
      supported: true,
      mode: "implicit",
      readPer1M: 0.044,
      writePer1M: null,
      writeRefreshRatio: 0,
      minTokens: 512,
      storagePer1MPerHour: null,
      notes: "Automatic KV cache; $0.044/1M Peak cache hit ($0.022 Off-Peak).",
    },
    batch: {
      supported: false,
      discountPct: 0,
      notes: "No dedicated Batch API (scheduling jobs Off-Peak saves 50%).",
    },
    stacksCacheAndBatch: false,
    taskTiers: { chat: 3, classification: 3, summarisation: 3, code: 3, rag: 3, agentic: 2 },
    tradeoffNote: "Conservative Peak rate modeled; strong coding & reasoning at low cost.",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    checkedDate: "2026-12-16",
  },
  {
    id: "deepseek-flash",
    provider: "deepseek",
    providerLabel: "DeepSeek",
    name: "DeepSeek V4.1 Flash",
    tierClass: "small",
    inputPer1M: 0.3,
    outputPer1M: 1.2,
    caching: {
      supported: true,
      mode: "implicit",
      readPer1M: 0.006,
      writePer1M: null,
      writeRefreshRatio: 0,
      minTokens: 512,
      storagePer1MPerHour: null,
      notes: "Automatic KV cache; $0.006/1M Peak cache hit ($0.003 Off-Peak).",
    },
    batch: {
      supported: false,
      discountPct: 0,
      notes: "No dedicated Batch API (scheduling jobs Off-Peak saves 50%).",
    },
    stacksCacheAndBatch: false,
    taskTiers: { chat: 2, classification: 2, summarisation: 2, code: 2, rag: 2, agentic: 1 },
    tradeoffNote: "Peak rates modeled; near-zero KV cache hit price ($0.006/1M).",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    checkedDate: "2026-12-16",
  },

  // ── Groq (Open-Weight Llama) ────────────────────────────────────────────────
  {
    id: "llama-3.3-70b-versatile",
    provider: "groq",
    providerLabel: "Groq (Llama)",
    name: "Llama 3.3 70B Versatile",
    tierClass: "flagship",
    inputPer1M: 0.59,
    outputPer1M: 0.79,
    caching: {
      supported: true,
      mode: "implicit",
      readPer1M: 0.295,
      writePer1M: null,
      writeRefreshRatio: 0,
      minTokens: 1024,
      storagePer1MPerHour: null,
      notes: "Automatic caching (50% input discount, 2h TTL). Does not stack with Batch.",
    },
    batch: {
      supported: true,
      discountPct: 0.5,
      notes: "50% off via Groq Batch API (does not stack with prompt caching).",
    },
    stacksCacheAndBatch: false,
    taskTiers: { chat: 2, classification: 3, summarisation: 3, code: 2, rag: 2, agentic: 2 },
    tradeoffNote: "Fastest 70B open-weight inference (~280 tps) with 50% batch discount.",
    pricingUrl: "https://groq.com/pricing",
    checkedDate: "2026-12-16",
  },
  {
    id: "llama-4-maverick-17b-128e",
    provider: "groq",
    providerLabel: "Groq (Llama)",
    name: "Llama 4 Maverick (17B-128E)",
    tierClass: "mid",
    inputPer1M: 0.2,
    outputPer1M: 0.6,
    caching: {
      supported: true,
      mode: "implicit",
      readPer1M: 0.1,
      writePer1M: null,
      writeRefreshRatio: 0,
      minTokens: 1024,
      storagePer1MPerHour: null,
      notes: "Automatic caching (50% input discount). Does not stack with Batch.",
    },
    batch: {
      supported: true,
      discountPct: 0.5,
      notes: "50% off via Groq Batch API (does not stack with prompt caching).",
    },
    stacksCacheAndBatch: false,
    taskTiers: { chat: 2, classification: 2, summarisation: 2, code: 2, rag: 2, agentic: 1 },
    tradeoffNote: "Open-weight MoE balancing solid coding/chat quality with low Groq latency.",
    pricingUrl: "https://console.groq.com/docs/models",
    checkedDate: "2026-12-16",
  },
  {
    id: "llama-3.1-8b-instant",
    provider: "groq",
    providerLabel: "Groq (Llama)",
    name: "Llama 3.1 8B Instant",
    tierClass: "small",
    inputPer1M: 0.05,
    outputPer1M: 0.08,
    caching: {
      supported: true,
      mode: "implicit",
      readPer1M: 0.025,
      writePer1M: null,
      writeRefreshRatio: 0,
      minTokens: 1024,
      storagePer1MPerHour: null,
      notes: "Automatic caching (50% input discount). Does not stack with Batch.",
    },
    batch: {
      supported: true,
      discountPct: 0.5,
      notes: "50% off via Groq Batch API (does not stack with prompt caching).",
    },
    stacksCacheAndBatch: false,
    taskTiers: { chat: 1, classification: 2, summarisation: 1, code: 1, rag: 1, agentic: 1 },
    tradeoffNote: "Lowest-cost hosted Llama (~560 tps); ideal for routing & tagging.",
    pricingUrl: "https://groq.com/pricing",
    checkedDate: "2026-12-16",
  },

  // ── Together AI (Open-Weight Llama) ─────────────────────────────────────────
  {
    id: "meta-llama/Llama-3.1-405B-Instruct",
    provider: "together",
    providerLabel: "Together AI (Llama)",
    name: "Llama 3.1 405B Instruct",
    tierClass: "flagship",
    inputPer1M: 3.5,
    outputPer1M: 3.5,
    caching: {
      supported: false,
      mode: "none",
      readPer1M: null,
      writePer1M: null,
      writeRefreshRatio: 0,
      minTokens: 0,
      storagePer1MPerHour: null,
      notes: "No general serverless prompt caching discount modeled.",
    },
    batch: {
      supported: true,
      discountPct: 0.5,
      notes: "Up to 50% off via Together Batch API (24h JSONL).",
    },
    stacksCacheAndBatch: false,
    taskTiers: { chat: 3, classification: 3, summarisation: 3, code: 2, rag: 3, agentic: 2 },
    tradeoffNote: "Open-weight flagship Llama with symmetric input/output pricing.",
    pricingUrl: "https://www.together.ai/pricing",
    checkedDate: "2026-12-16",
  },
  {
    id: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
    provider: "together",
    providerLabel: "Together AI (Llama)",
    name: "Llama 3.3 70B Instruct Turbo",
    tierClass: "mid",
    inputPer1M: 0.88,
    outputPer1M: 0.88,
    caching: {
      supported: false,
      mode: "none",
      readPer1M: null,
      writePer1M: null,
      writeRefreshRatio: 0,
      minTokens: 0,
      storagePer1MPerHour: null,
      notes: "No general serverless prompt caching discount modeled.",
    },
    batch: {
      supported: true,
      discountPct: 0.5,
      notes: "Up to 50% off via Together Batch API (24h JSONL).",
    },
    stacksCacheAndBatch: false,
    taskTiers: { chat: 2, classification: 3, summarisation: 2, code: 2, rag: 2, agentic: 2 },
    tradeoffNote: "Reliable open-weight 70B hosting with 50% batch support.",
    pricingUrl: "https://www.together.ai/pricing",
    checkedDate: "2026-12-16",
  },
  {
    id: "meta-llama/Llama-3.1-8B-Instruct",
    provider: "together",
    providerLabel: "Together AI (Llama)",
    name: "Llama 3.1 8B Instruct",
    tierClass: "small",
    inputPer1M: 0.18,
    outputPer1M: 0.18,
    caching: {
      supported: false,
      mode: "none",
      readPer1M: null,
      writePer1M: null,
      writeRefreshRatio: 0,
      minTokens: 0,
      storagePer1MPerHour: null,
      notes: "No general serverless prompt caching discount modeled.",
    },
    batch: {
      supported: true,
      discountPct: 0.5,
      notes: "Up to 50% off via Together Batch API (24h JSONL).",
    },
    stacksCacheAndBatch: false,
    taskTiers: { chat: 1, classification: 2, summarisation: 1, code: 1, rag: 1, agentic: 1 },
    tradeoffNote: "Open-weight 8B on Together AI; slightly higher list rate than Groq.",
    pricingUrl: "https://www.together.ai/pricing",
    checkedDate: "2026-12-16",
  },
];

export const MODEL_BY_ID: Record<string, ModelPricingSpec> = Object.fromEntries(
  MODELS.map((model) => [model.id, model])
);

export function getModelById(modelId: string): ModelPricingSpec | undefined {
  return MODEL_BY_ID[modelId];
}
