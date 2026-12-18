import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runPlainEnglishIntake } from "@/lib/intake/gemini-intake";
import {
  resolveAmbiguousModel,
  validateAndNormalizeIntakePayload,
} from "@/lib/intake/intake-schema";
import { checkRateLimit, resetGuardrailsForTesting } from "@/lib/security/guardrails";

describe("Plain-English intake schema validation", () => {
  it("1. accepts valid structured LLM JSON and preserves fields", () => {
    const valid = {
      isWorkloadDescription: true,
      rejectionReason: "",
      lines: [
        {
          label: "Support bot",
          modelMention: "gpt-6.3-astra",
          modelId: "gpt-6.3-astra",
          requestsPerMonth: 40_000,
          avgInputTokens: 3_000,
          avgOutputTokens: 400,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixPct: 60,
          batchEligiblePct: 0,
          inferredFields: ["avgInputTokens", "avgOutputTokens"],
        },
      ],
      notes: ["Estimated 3,000 input tokens for long system prompt."],
    };

    const result = validateAndNormalizeIntakePayload(valid);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.lines).toHaveLength(1);
      expect(result.lines[0].modelId).toBe("gpt-6.3-astra");
      expect(result.lines[0].inferredFields).toContain("avgInputTokens");
    }
  });

  it("2. maps ambiguous model names like 'GPT-4-class' and marks modelId as inferred", () => {
    const resolved = resolveAmbiguousModel("GPT-4-class", "GPT-4-class");
    expect(resolved).toEqual({ modelId: "gpt-6.3-astra", wasAmbiguous: true });

    const result = validateAndNormalizeIntakePayload({
      isWorkloadDescription: true,
      lines: [
        {
          label: "Customer support bot",
          modelMention: "GPT-4-class",
          modelId: "GPT-4-class",
          requestsPerMonth: 40_000,
          avgInputTokens: 2_500,
          avgOutputTokens: 350,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixPct: 50,
          batchEligiblePct: 0,
          inferredFields: [],
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.lines[0].modelId).toBe("gpt-6.3-astra");
      expect(result.lines[0].inferredFields).toContain("modelId");
    }
  });

  it("3. rejects invalid, missing-field, wrong-type, or out-of-range LLM JSON", () => {
    // Out-of-range repeatedPrefixPct (150 > 100)
    const outOfRange = validateAndNormalizeIntakePayload({
      isWorkloadDescription: true,
      lines: [
        {
          label: "Bad line",
          modelId: "gpt-6.3-astra",
          requestsPerMonth: 1000,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixPct: 150,
          batchEligiblePct: 0,
        },
      ],
    });
    expect(outOfRange.ok).toBe(false);

    // Wrong type for requestsPerMonth & missing taskType
    const wrongType = validateAndNormalizeIntakePayload({
      isWorkloadDescription: true,
      lines: [
        {
          label: "Bad types",
          modelId: "gpt-6.3-astra",
          requestsPerMonth: "forty thousand",
          avgInputTokens: -5,
          avgOutputTokens: 100,
          qualityRequirement: "good_enough",
          repeatedPrefixPct: 10,
          batchEligiblePct: 0,
        },
      ],
    });
    expect(wrongType.ok).toBe(false);
  });

  it("4. rejects garbage / non-workload text flagged by isWorkloadDescription=false", () => {
    const garbage = validateAndNormalizeIntakePayload({
      isWorkloadDescription: false,
      rejectionReason: "Input looks like random text unrelated to LLM API usage.",
      lines: [],
    });
    expect(garbage.ok).toBe(false);
  });
});

describe("AI intake kill switch, fallback, rate limit, and daily spend cap", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetGuardrailsForTesting();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("5. triggers manual fallback when AI_INTAKE_ENABLED kill switch is false", async () => {
    process.env.AI_INTAKE_ENABLED = "false";
    process.env.GEMINI_API_KEY = "test-key";

    const res = await runPlainEnglishIntake("We run 40k GPT-4 chats per month.");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("ai_disabled");
      expect(res.fallbackToManual).toBe(true);
      expect(res.status).toBe(503);
    }
  });

  it("6. enforces the daily LLM spend cap and falls back cleanly once hit", async () => {
    process.env.AI_INTAKE_ENABLED = "true";
    process.env.GEMINI_API_KEY = "test-key";
    process.env.LLM_DAILY_BUDGET_USD = "0.01";
    process.env.LLM_MAX_REQUESTS_PER_DAY = "1";

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      isWorkloadDescription: true,
                      lines: [
                        {
                          label: "Tagging job",
                          modelMention: "Claude Sonnet",
                          modelId: "claude-sonnet-5-5",
                          requestsPerMonth: 200_000,
                          avgInputTokens: 1000,
                          avgOutputTokens: 100,
                          taskType: "classification",
                          qualityRequirement: "cheapest",
                          repeatedPrefixPct: 0,
                          batchEligiblePct: 100,
                          inferredFields: ["avgInputTokens", "avgOutputTokens"],
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const first = await runPlainEnglishIntake(
      "Nightly job tagging 200k tickets on Claude Sonnet.",
      {
        fetchImpl: mockFetch as unknown as typeof fetch,
      }
    );
    expect(first.ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    // Second call must be blocked BEFORE calling Gemini
    const second = await runPlainEnglishIntake("Another 50k chats on GPT-4.", {
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(second.ok).toBe(false);
    if (!second.ok) {
      expect(second.code).toBe("daily_cap_reached");
      expect(second.fallbackToManual).toBe(true);
      expect(second.status).toBe(429);
    }
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("7. falls back on malformed JSON from upstream and enforces per-IP rate limits", async () => {
    process.env.AI_INTAKE_ENABLED = "true";
    process.env.GEMINI_API_KEY = "test-key";

    const badJsonFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: "not valid json {{" }] } }],
        }),
        { status: 200 }
      )
    );

    const res = await runPlainEnglishIntake("We run 40k chats on GPT-4.", {
      fetchImpl: badJsonFetch as unknown as typeof fetch,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("invalid_output");
      expect(res.fallbackToManual).toBe(true);
    }

    // Per-IP rate limit check (max 2 requests)
    const r1 = checkRateLimit("intake:1.2.3.4", 2, 60_000, 1000);
    const r2 = checkRateLimit("intake:1.2.3.4", 2, 60_000, 2000);
    const r3 = checkRateLimit("intake:1.2.3.4", 2, 60_000, 3000);
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(r3.retryAfterSeconds).toBeGreaterThan(0);
  });
});
