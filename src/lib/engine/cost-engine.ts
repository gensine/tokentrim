import {
  MODELS,
  QUALITY_MIN_CAPABILITY_TIER,
  ROUTING_SPLIT_BY_TASK,
  getModelById,
  type CapabilityTier,
  type ModelPricingSpec,
} from "@/lib/pricing/models";
import type { QualityRequirement, TaskType, WorkloadLine } from "@/lib/schemas/workload";

export const COMMITTED_CAPACITY_DISCOUNT = 0.2;

export interface LeverBreakdown {
  downgrade: number;
  routing: number;
  caching: number;
  batch: number;
  committed: number;
}

export interface TopModelOption {
  model: ModelPricingSpec;
  tierForTask: CapabilityTier;
  estimatedMonthlyCost: number;
  monthlySavingsVsCurrent: number;
  tradeoffNote: string;
}

export interface LineAnalysisResult {
  lineId: string;
  label: string;
  currentModel: ModelPricingSpec;
  recommendedPrimaryModel: ModelPricingSpec;
  routedSmallModel: ModelPricingSpec | null;
  routingEasyShare: number;
  currentMonthlyCost: number;
  optimisedMonthlyCost: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPct: number;
  levers: LeverBreakdown;
  topOptions: TopModelOption[];
  reason: string;
  cachingActivated: boolean;
  cachingNote: string;
  batchActivated: boolean;
  batchNote: string;
}

export interface WorkloadAnalysisSummary {
  lines: LineAnalysisResult[];
  currentMonthlyCost: number;
  optimisedMonthlyCost: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPct: number;
  levers: LeverBreakdown;
  efficiencyBand: "high_savings" | "moderate_savings" | "already_efficient";
}

export class UnknownModelError extends Error {
  constructor(modelId: string) {
    super(`Unknown model pricing entry: "${modelId}"`);
    this.name = "UnknownModelError";
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function roundCurrency(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function computeBaseMonthlyCost(
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  model: ModelPricingSpec
): number {
  if (requestsPerMonth <= 0) return 0;
  const inputCost = ((requestsPerMonth * avgInputTokens) / 1_000_000) * model.inputPer1M;
  const outputCost = ((requestsPerMonth * avgOutputTokens) / 1_000_000) * model.outputPer1M;
  return inputCost + outputCost;
}

function getQualifyingModels(
  taskType: TaskType,
  qualityRequirement: QualityRequirement
): ModelPricingSpec[] {
  const minTier = QUALITY_MIN_CAPABILITY_TIER[qualityRequirement];
  return MODELS.filter((model) => model.taskTiers[taskType] >= minTier);
}

function selectDowngradeModel(
  line: WorkloadLine,
  currentModel: ModelPricingSpec
): ModelPricingSpec {
  // "Must stay frontier" strictly excludes model downgrade.
  if (line.qualityRequirement === "frontier") {
    return currentModel;
  }

  const candidates = getQualifyingModels(line.taskType, line.qualityRequirement);
  const currentCost = computeBaseMonthlyCost(
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
    currentModel
  );

  // Compare on unit cost (per 1M weighted tokens) when requestsPerMonth === 0, or actual spend otherwise.
  const scoreFn = (model: ModelPricingSpec): number =>
    line.requestsPerMonth > 0
      ? computeBaseMonthlyCost(
          line.requestsPerMonth,
          line.avgInputTokens,
          line.avgOutputTokens,
          model
        )
      : (line.avgInputTokens * model.inputPer1M + line.avgOutputTokens * model.outputPer1M) /
        1_000_000;

  let best = currentModel;
  let bestScore = currentCost > 0 ? currentCost : scoreFn(currentModel);

  for (const candidate of candidates) {
    const score = scoreFn(candidate);
    if (score + 1e-9 < bestScore) {
      best = candidate;
      bestScore = score;
    }
  }

  return best;
}

function selectRoutingTarget(
  line: WorkloadLine,
  primaryModel: ModelPricingSpec
): { smallModel: ModelPricingSpec | null; easyShare: number } {
  if (line.qualityRequirement === "frontier" || line.requestsPerMonth <= 0) {
    return { smallModel: null, easyShare: 0 };
  }

  const easyShare = ROUTING_SPLIT_BY_TASK[line.taskType].easyShare;
  if (easyShare <= 0) {
    return { smallModel: null, easyShare: 0 };
  }

  const smallCandidates = getQualifyingModels(line.taskType, "cheapest");
  const primaryCost = computeBaseMonthlyCost(
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
    primaryModel
  );

  let cheapestSmall: ModelPricingSpec | null = null;
  let cheapestSmallCost = primaryCost;

  for (const candidate of smallCandidates) {
    if (candidate.id === primaryModel.id) continue;
    const candidateCost = computeBaseMonthlyCost(
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens,
      candidate
    );
    if (candidateCost + 1e-9 < cheapestSmallCost) {
      cheapestSmall = candidate;
      cheapestSmallCost = candidateCost;
    }
  }

  if (!cheapestSmall) {
    return { smallModel: null, easyShare: 0 };
  }

  return { smallModel: cheapestSmall, easyShare };
}

interface StreamCostResult {
  baseCost: number;
  afterCacheCost: number;
  afterBatchCost: number;
  cachingActivated: boolean;
  cachingReason: string;
  batchActivated: boolean;
  batchReason: string;
}

function computeStreamCachingAndBatch(
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  model: ModelPricingSpec,
  repeatedPrefixPct: number,
  batchEligiblePct: number
): StreamCostResult {
  if (requestsPerMonth <= 0) {
    return {
      baseCost: 0,
      afterCacheCost: 0,
      afterBatchCost: 0,
      cachingActivated: false,
      cachingReason: "Zero monthly requests.",
      batchActivated: false,
      batchReason: "Zero monthly requests.",
    };
  }

  const baseInputCost = ((requestsPerMonth * avgInputTokens) / 1_000_000) * model.inputPer1M;
  const baseOutputCost = ((requestsPerMonth * avgOutputTokens) / 1_000_000) * model.outputPer1M;
  const baseCost = baseInputCost + baseOutputCost;

  // 1. Prompt caching on this sub-stream's model
  const prefixShare = clamp(repeatedPrefixPct / 100, 0, 1);
  const prefixTokensPerReq = avgInputTokens * prefixShare;

  let afterCacheCost = baseCost;
  let cachingActivated = false;
  let cachingReason = "0% repeated prefix configured.";

  if (prefixShare > 0) {
    if (!model.caching.supported || model.caching.readPer1M === null) {
      cachingReason = `${model.name} does not publish a cached input discount.`;
    } else if (prefixTokensPerReq < model.caching.minTokens) {
      cachingReason = `Repeated prefix (${Math.round(prefixTokensPerReq)} tok) is below ${model.name}'s ${model.caching.minTokens}-token minimum.`;
    } else {
      const cachedTokensTotal = requestsPerMonth * prefixTokensPerReq;
      const uncachedTokensTotal = requestsPerMonth * (avgInputTokens - prefixTokensPerReq);
      const writeRatio = model.caching.writeRefreshRatio;
      const writeRate = model.caching.writePer1M ?? model.inputPer1M;
      const readRate = model.caching.readPer1M;

      const cachedPortionCost =
        (cachedTokensTotal / 1_000_000) * ((1 - writeRatio) * readRate + writeRatio * writeRate);
      const storageCost = model.caching.storagePer1MPerHour
        ? (prefixTokensPerReq / 1_000_000) * model.caching.storagePer1MPerHour * 730
        : 0;
      const candidateInputCost =
        (uncachedTokensTotal / 1_000_000) * model.inputPer1M + cachedPortionCost + storageCost;

      if (candidateInputCost + 1e-9 < baseInputCost) {
        afterCacheCost = candidateInputCost + baseOutputCost;
        cachingActivated = true;
        cachingReason = `${Math.round(prefixShare * 100)}% prefix cached on ${model.name} ($${readRate}/1M read).`;
      } else {
        cachingReason = `Cache write/storage overhead exceeds read savings at current volume.`;
      }
    }
  }

  // 2. Batch pricing on batch-eligible share (never double-counted unless provider docs verify stacking)
  const batchShare = clamp(batchEligiblePct / 100, 0, 1);
  let afterBatchCost = afterCacheCost;
  let batchActivated = false;
  let batchReason = "0% batch-eligible traffic configured.";

  if (batchShare > 0) {
    if (!model.batch.supported || model.batch.discountPct <= 0) {
      batchReason = `${model.name} has no Batch API discount (${model.batch.notes}).`;
    } else {
      const syncCost = (1 - batchShare) * afterCacheCost;
      const batchListDiscounted = batchShare * baseCost * (1 - model.batch.discountPct);
      const batchCost = model.stacksCacheAndBatch
        ? batchShare * afterCacheCost * (1 - model.batch.discountPct)
        : Math.min(batchShare * afterCacheCost, batchListDiscounted);

      afterBatchCost = syncCost + batchCost;
      if (afterBatchCost + 1e-9 < afterCacheCost) {
        batchActivated = true;
        batchReason = model.stacksCacheAndBatch
          ? `${Math.round(batchShare * 100)}% batch window (50% off, stacked orthogonally per provider docs).`
          : `${Math.round(batchShare * 100)}% batch window (50% off list; non-stacking with cache).`;
      } else {
        batchReason = `Prompt caching already beats batch rate on the ${Math.round(batchShare * 100)}% batch share.`;
      }
    }
  }

  return {
    baseCost,
    afterCacheCost,
    afterBatchCost,
    cachingActivated,
    cachingReason,
    batchActivated,
    batchReason,
  };
}

function buildLineReason(
  line: WorkloadLine,
  currentModel: ModelPricingSpec,
  primaryModel: ModelPricingSpec,
  smallModel: ModelPricingSpec | null,
  easyShare: number,
  cachingActivated: boolean,
  batchActivated: boolean,
  monthlySavings: number
): string {
  if (monthlySavings <= 0.01) {
    return line.qualityRequirement === "frontier"
      ? `Already running ${currentModel.name} with frontier lock and minimal cache/batch headroom.`
      : `${currentModel.name} is already cost-optimal for this volume and quality tier.`;
  }

  const actions: string[] = [];
  if (primaryModel.id !== currentModel.id) {
    actions.push(`move primary traffic from ${currentModel.name} to ${primaryModel.name}`);
  } else if (line.qualityRequirement === "frontier") {
    actions.push(`keep ${currentModel.name} (frontier-locked)`);
  }

  if (smallModel && easyShare > 0) {
    actions.push(`route ${Math.round(easyShare * 100)}% of easy requests to ${smallModel.name}`);
  }
  if (cachingActivated) {
    actions.push(`cache ${Math.round(line.repeatedPrefixPct)}% repeated prompt prefix`);
  }
  if (batchActivated) {
    actions.push(`shift ${Math.round(line.batchEligiblePct)}% async traffic to Batch API`);
  }

  if (actions.length === 0) {
    actions.push("apply 20% committed-capacity rate");
  }

  const joined =
    actions.length === 1
      ? actions[0]
      : `${actions.slice(0, -1).join(", ")} and ${actions[actions.length - 1]}`;
  return `${joined.charAt(0).toUpperCase()}${joined.slice(1)}.`;
}

export function analyzeWorkloadLine(line: WorkloadLine): LineAnalysisResult {
  const currentModel = getModelById(line.modelId);
  if (!currentModel) {
    throw new UnknownModelError(line.modelId);
  }

  const currentMonthlyCost = computeBaseMonthlyCost(
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
    currentModel
  );

  // Lever 1: Downgrade
  const primaryModel = selectDowngradeModel(line, currentModel);
  const afterDowngradeCost = computeBaseMonthlyCost(
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
    primaryModel
  );
  const downgradeSavings = Math.max(0, currentMonthlyCost - afterDowngradeCost);

  // Lever 2: Routing
  const { smallModel, easyShare } = selectRoutingTarget(line, primaryModel);
  const primaryRequests = line.requestsPerMonth * (1 - easyShare);
  const routedRequests = line.requestsPerMonth * easyShare;

  const primaryStream = computeStreamCachingAndBatch(
    primaryRequests,
    line.avgInputTokens,
    line.avgOutputTokens,
    primaryModel,
    line.repeatedPrefixPct,
    line.batchEligiblePct
  );
  const routedStream = smallModel
    ? computeStreamCachingAndBatch(
        routedRequests,
        line.avgInputTokens,
        line.avgOutputTokens,
        smallModel,
        line.repeatedPrefixPct,
        line.batchEligiblePct
      )
    : null;

  const afterRoutingCost = primaryStream.baseCost + (routedStream ? routedStream.baseCost : 0);
  const routingSavings = Math.max(0, afterDowngradeCost - afterRoutingCost);

  // Lever 3: Caching (on post-change models)
  const afterCachingCost =
    primaryStream.afterCacheCost + (routedStream ? routedStream.afterCacheCost : 0);
  const cachingSavings = Math.max(0, afterRoutingCost - afterCachingCost);

  // Lever 4: Batch (on post-change, post-cache sub-streams)
  const afterBatchCost =
    primaryStream.afterBatchCost + (routedStream ? routedStream.afterBatchCost : 0);
  const batchSavings = Math.max(0, afterCachingCost - afterBatchCost);

  // Lever 5: Committed capacity (20% off remaining spend)
  const afterCommittedCost = afterBatchCost * (1 - COMMITTED_CAPACITY_DISCOUNT);
  const committedSavings = Math.max(0, afterBatchCost - afterCommittedCost);

  const optimisedMonthlyCost = afterCommittedCost;
  const monthlySavings = Math.max(0, currentMonthlyCost - optimisedMonthlyCost);
  const annualSavings = monthlySavings * 12;
  const savingsPct = currentMonthlyCost > 0 ? (monthlySavings / currentMonthlyCost) * 100 : 0;

  // Top-3 model options for this line (evaluated on single-model cost with caching + batch + committed)
  const qualifying = getQualifyingModels(line.taskType, line.qualityRequirement);
  const topOptions: TopModelOption[] = qualifying
    .map((candidate) => {
      const stream = computeStreamCachingAndBatch(
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens,
        candidate,
        line.repeatedPrefixPct,
        line.batchEligiblePct
      );
      const estimatedMonthlyCost = stream.afterBatchCost * (1 - COMMITTED_CAPACITY_DISCOUNT);
      return {
        model: candidate,
        tierForTask: candidate.taskTiers[line.taskType],
        estimatedMonthlyCost,
        monthlySavingsVsCurrent: currentMonthlyCost - estimatedMonthlyCost,
        tradeoffNote: candidate.tradeoffNote,
      };
    })
    .sort((a, b) => a.estimatedMonthlyCost - b.estimatedMonthlyCost)
    .slice(0, 3);

  const cachingActivated =
    primaryStream.cachingActivated || Boolean(routedStream?.cachingActivated);
  const batchActivated = primaryStream.batchActivated || Boolean(routedStream?.batchActivated);

  return {
    lineId: line.id,
    label: line.label || `${currentModel.name} (${line.taskType})`,
    currentModel,
    recommendedPrimaryModel: primaryModel,
    routedSmallModel: smallModel,
    routingEasyShare: easyShare,
    currentMonthlyCost,
    optimisedMonthlyCost,
    monthlySavings,
    annualSavings,
    savingsPct,
    levers: {
      downgrade: downgradeSavings,
      routing: routingSavings,
      caching: cachingSavings,
      batch: batchSavings,
      committed: committedSavings,
    },
    topOptions,
    reason: buildLineReason(
      line,
      currentModel,
      primaryModel,
      smallModel,
      easyShare,
      cachingActivated,
      batchActivated,
      monthlySavings
    ),
    cachingActivated,
    cachingNote: primaryStream.cachingReason,
    batchActivated,
    batchNote: primaryStream.batchReason,
  };
}

export function analyzeWorkload(lines: WorkloadLine[]): WorkloadAnalysisSummary {
  const analyzedLines = lines.map(analyzeWorkloadLine);

  const currentMonthlyCost = analyzedLines.reduce((sum, l) => sum + l.currentMonthlyCost, 0);
  const optimisedMonthlyCost = analyzedLines.reduce((sum, l) => sum + l.optimisedMonthlyCost, 0);
  const monthlySavings = Math.max(0, currentMonthlyCost - optimisedMonthlyCost);
  const annualSavings = monthlySavings * 12;
  const savingsPct = currentMonthlyCost > 0 ? (monthlySavings / currentMonthlyCost) * 100 : 0;

  const levers: LeverBreakdown = {
    downgrade: analyzedLines.reduce((sum, l) => sum + l.levers.downgrade, 0),
    routing: analyzedLines.reduce((sum, l) => sum + l.levers.routing, 0),
    caching: analyzedLines.reduce((sum, l) => sum + l.levers.caching, 0),
    batch: analyzedLines.reduce((sum, l) => sum + l.levers.batch, 0),
    committed: analyzedLines.reduce((sum, l) => sum + l.levers.committed, 0),
  };

  let efficiencyBand: WorkloadAnalysisSummary["efficiencyBand"] = "moderate_savings";
  if (monthlySavings > 1000) {
    efficiencyBand = "high_savings";
  } else if (monthlySavings < 50) {
    efficiencyBand = "already_efficient";
  }

  return {
    lines: analyzedLines,
    currentMonthlyCost,
    optimisedMonthlyCost,
    monthlySavings,
    annualSavings,
    savingsPct,
    levers,
    efficiencyBand,
  };
}
