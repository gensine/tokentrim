import { describe, expect, it } from "vitest";
import {
  UnknownModelError,
  analyzeWorkload,
  analyzeWorkloadLine,
  computeBaseMonthlyCost,
} from "@/lib/engine/cost-engine";
import { MODELS, getModelById } from "@/lib/pricing/models";
import type { WorkloadLine } from "@/lib/schemas/workload";

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: "line-1",
    label: "Support bot",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 100_000,
    avgInputTokens: 4_000,
    avgOutputTokens: 500,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixPct: 0,
    batchEligiblePct: 0,
    ...overrides,
  };
}

describe("Pricing catalog integrity", () => {
  it("contains models from at least 6 providers with valid pricing", () => {
    const providers = new Set(MODELS.map((m) => m.provider));
    expect(providers.size).toBeGreaterThanOrEqual(6);
    for (const model of MODELS) {
      expect(model.inputPer1M).toBeGreaterThan(0);
      expect(model.outputPer1M).toBeGreaterThan(0);
      expect(model.pricingUrl).toMatch(/^https:\/\//);
    }
  });
});

describe("Cost engine deterministic math", () => {
  it("1. computes current monthly cost accurately for a known example", () => {
    const astra = getModelById("gpt-6.3-astra")!;
    // 100k req * 4,000 in = 400M tokens * $8/1M = $3,200
    // 100k req * 500 out = 50M tokens * $40/1M = $2,000
    // Total = $5,200
    const cost = computeBaseMonthlyCost(100_000, 4_000, 500, astra);
    expect(cost).toBeCloseTo(5200, 6);
  });

  it("2. respects quality requirement per task type on downgrade", () => {
    const frontierLine = makeLine({
      modelId: "gpt-6.3-astra",
      taskType: "agentic",
      qualityRequirement: "frontier",
    });
    const frontierResult = analyzeWorkloadLine(frontierLine);
    expect(frontierResult.recommendedPrimaryModel.id).toBe("gpt-6.3-astra");
    expect(frontierResult.levers.downgrade).toBe(0);
    expect(frontierResult.levers.routing).toBe(0);

    // Agentic + good_enough requires tier >= 2, so tier-1 models (like llama-3.1-8b-instant) cannot be primary
    const goodEnoughAgentic = makeLine({
      modelId: "gpt-6.3-astra",
      taskType: "agentic",
      qualityRequirement: "good_enough",
    });
    const goodEnoughResult = analyzeWorkloadLine(goodEnoughAgentic);
    expect(goodEnoughResult.recommendedPrimaryModel.taskTiers.agentic).toBeGreaterThanOrEqual(2);
    expect(goodEnoughResult.levers.downgrade).toBeGreaterThan(0);

    // Classification + cheapest allows tier-1 models
    const cheapestClass = makeLine({
      modelId: "gpt-6.3-astra",
      taskType: "classification",
      qualityRequirement: "cheapest",
    });
    const cheapestResult = analyzeWorkloadLine(cheapestClass);
    expect(cheapestResult.recommendedPrimaryModel.id).toBe("llama-3.1-8b-instant");
  });

  it("3. applies provider-specific cache pricing and gives 0 savings when prefix is 0% or below minTokens", () => {
    const noPrefix = analyzeWorkloadLine(
      makeLine({
        modelId: "gemini-4-carbon",
        qualityRequirement: "frontier",
        repeatedPrefixPct: 0,
      })
    );
    expect(noPrefix.levers.caching).toBe(0);
    expect(noPrefix.cachingActivated).toBe(false);

    // Gemini 4 Carbon requires 4,096 min prefix tokens; 2,000 * 50% = 1,000 < 4,096
    const belowThreshold = analyzeWorkloadLine(
      makeLine({
        modelId: "gemini-4-carbon",
        qualityRequirement: "frontier",
        avgInputTokens: 2_000,
        repeatedPrefixPct: 50,
      })
    );
    expect(belowThreshold.levers.caching).toBe(0);
    expect(belowThreshold.cachingActivated).toBe(false);

    // 10,000 * 60% = 6,000 >= 4,096 -> caching activates at 95% off input on cached portion
    const aboveThreshold = analyzeWorkloadLine(
      makeLine({
        modelId: "gemini-4-carbon",
        qualityRequirement: "frontier",
        avgInputTokens: 10_000,
        avgOutputTokens: 200,
        repeatedPrefixPct: 60,
      })
    );
    expect(aboveThreshold.cachingActivated).toBe(true);
    expect(aboveThreshold.levers.caching).toBeGreaterThan(0);
  });

  it("4. applies batch discount only to the waiting share and respects providers without Batch API", () => {
    const halfBatch = analyzeWorkloadLine(
      makeLine({
        modelId: "gpt-6.3-astra",
        qualityRequirement: "frontier",
        batchEligiblePct: 50,
      })
    );
    const fullBatch = analyzeWorkloadLine(
      makeLine({
        modelId: "gpt-6.3-astra",
        qualityRequirement: "frontier",
        batchEligiblePct: 100,
      })
    );
    // 50% batch savings should be half of 100% batch savings
    expect(halfBatch.levers.batch).toBeCloseTo(fullBatch.levers.batch / 2, 4);

    // DeepSeek has no Batch API discount
    const deepseekBatch = analyzeWorkloadLine(
      makeLine({
        modelId: "deepseek-v4-pro",
        qualityRequirement: "frontier",
        batchEligiblePct: 100,
      })
    );
    expect(deepseekBatch.levers.batch).toBe(0);
    expect(deepseekBatch.batchActivated).toBe(false);
  });

  it("5. routes easy requests according to task-type split", () => {
    const agentic = analyzeWorkloadLine(
      makeLine({
        modelId: "claude-opus-5-5",
        taskType: "agentic",
        qualityRequirement: "good_enough",
      })
    );
    expect(agentic.routingEasyShare).toBe(0.15);
    expect(agentic.routedSmallModel).not.toBeNull();
    expect(agentic.levers.routing).toBeGreaterThan(0);

    const classification = analyzeWorkloadLine(
      makeLine({
        modelId: "claude-opus-5-5",
        taskType: "classification",
        qualityRequirement: "good_enough",
      })
    );
    // Classification routes to llama-3.1-8b-instant on downgrade already (tier 2 for classification),
    // so no further small-model split is needed when primary is already the cheapest model.
    expect(classification.recommendedPrimaryModel.id).toBe("llama-3.1-8b-instant");
    expect(classification.levers.routing).toBe(0);
  });

  it("6. prevents double counting: combined levers < sum of independent levers and lever sum equals total savings", () => {
    const line = makeLine({
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 200_000,
      avgInputTokens: 6_000,
      avgOutputTokens: 1_000,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixPct: 70,
      batchEligiblePct: 60,
    });

    const combined = analyzeWorkloadLine(line);

    // Independent savings if each lever were evaluated alone against the unoptimized baseline:
    const downgradeOnly = analyzeWorkloadLine(
      makeLine({ ...line, repeatedPrefixPct: 0, batchEligiblePct: 0 })
    ).levers.downgrade;

    const cachingAloneOnOriginal = analyzeWorkloadLine(
      makeLine({ ...line, qualityRequirement: "frontier", batchEligiblePct: 0 })
    ).levers.caching;

    const batchAloneOnOriginal = analyzeWorkloadLine(
      makeLine({ ...line, qualityRequirement: "frontier", repeatedPrefixPct: 0 })
    ).levers.batch;

    const independentSum = downgradeOnly + cachingAloneOnOriginal + batchAloneOnOriginal;
    const combinedEngineeringLevers =
      combined.levers.downgrade +
      combined.levers.routing +
      combined.levers.caching +
      combined.levers.batch;

    expect(combinedEngineeringLevers).toBeLessThan(independentSum);

    // Lever contributions must sum exactly to total monthly savings
    const leverSum =
      combined.levers.downgrade +
      combined.levers.routing +
      combined.levers.caching +
      combined.levers.batch +
      combined.levers.committed;
    expect(leverSum).toBeCloseTo(combined.monthlySavings, 6);
    expect(combined.optimisedMonthlyCost).toBeGreaterThan(0);
  });

  it("7. handles already-cheapest, low-savings (<$50), high-savings (>$1k), zero requests, and unknown model", () => {
    // Low-volume already-cheapest model -> honest already_efficient band (<$50/mo savings)
    const tiny = analyzeWorkload([
      makeLine({
        modelId: "llama-3.1-8b-instant",
        requestsPerMonth: 50_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 200,
        taskType: "classification",
        qualityRequirement: "cheapest",
      }),
    ]);
    expect(tiny.lines[0].levers.downgrade).toBe(0);
    expect(tiny.monthlySavings).toBeLessThan(50);
    expect(tiny.efficiencyBand).toBe("already_efficient");

    // High-volume flagship -> high_savings band (>$1,000/mo)
    const large = analyzeWorkload([makeLine()]);
    expect(large.monthlySavings).toBeGreaterThan(1000);
    expect(large.efficiencyBand).toBe("high_savings");

    // Zero requests -> zero costs
    const zero = analyzeWorkload([makeLine({ requestsPerMonth: 0 })]);
    expect(zero.currentMonthlyCost).toBe(0);
    expect(zero.optimisedMonthlyCost).toBe(0);
    expect(zero.monthlySavings).toBe(0);

    // Unknown model throws UnknownModelError
    expect(() => analyzeWorkload([makeLine({ modelId: "non-existent-model" })])).toThrow(
      UnknownModelError
    );
  });
});
