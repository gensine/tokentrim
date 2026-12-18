import { z } from "zod";
import { MODEL_BY_ID } from "@/lib/pricing/models";
import {
  QualityRequirementSchema,
  TaskTypeSchema,
  WorkloadLineSchema,
  type WorkloadLine,
} from "@/lib/schemas/workload";

export const MAX_INTAKE_CHARS = 1500;
export const MAX_INTAKE_OUTPUT_TOKENS = 800;

export const INFERRED_FIELD_KEYS = [
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixPct",
  "batchEligiblePct",
] as const;

export type InferredFieldKey = (typeof INFERRED_FIELD_KEYS)[number];
export const InferredFieldKeySchema = z.enum(INFERRED_FIELD_KEYS);

export const RawIntakeLineSchema = z.object({
  label: z.string().trim().min(1).max(80),
  modelMention: z.string().trim().max(120).optional().default(""),
  modelId: z.string().trim().min(1).max(120),
  requestsPerMonth: z.number().finite().min(0).max(1_000_000_000),
  avgInputTokens: z.number().finite().min(1).max(2_000_000),
  avgOutputTokens: z.number().finite().min(0).max(500_000),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  repeatedPrefixPct: z.number().finite().min(0).max(100),
  batchEligiblePct: z.number().finite().min(0).max(100),
  inferredFields: z.array(InferredFieldKeySchema).default([]),
});

export const RawLlmIntakeOutputSchema = z
  .object({
    isWorkloadDescription: z.boolean(),
    rejectionReason: z.string().max(240).optional().default(""),
    lines: z.array(RawIntakeLineSchema).max(10),
    notes: z.array(z.string().max(240)).max(5).optional().default([]),
  })
  .superRefine((val, ctx) => {
    if (val.isWorkloadDescription && val.lines.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Workload description must contain at least one extracted line.",
        path: ["lines"],
      });
    }
  });

export type RawLlmIntakeOutput = z.infer<typeof RawLlmIntakeOutputSchema>;

export interface ReviewedIntakeLine extends WorkloadLine {
  modelMention: string;
  inferredFields: InferredFieldKey[];
}

export type IntakeValidationResult =
  | {
      ok: true;
      lines: ReviewedIntakeLine[];
      notes: string[];
    }
  | {
      ok: false;
      reason: string;
    };

const MODEL_ALIAS_RULES: Array<{ pattern: RegExp; modelId: string }> = [
  // OpenAI legacy / ambiguous mentions
  {
    pattern: /\b(gpt-?4o-?mini|gpt-?4-?mini|gpt-?3\.5|gpt-?5-?nano|luna)\b/i,
    modelId: "gpt-6-luna",
  },
  { pattern: /\b(gpt-?4\.1-?mini|gpt-?6\.1-?terra|gpt-?6\.2-?sol|sol)\b/i, modelId: "gpt-6.2-sol" },
  {
    pattern: /\b(gpt-?4-?class|gpt-?4o|gpt-?4|gpt-?5|o3|o1|astra|openai)\b/i,
    modelId: "gpt-6.3-astra",
  },
  // Anthropic
  { pattern: /\b(haiku|claude.*small|claude.*fast)\b/i, modelId: "claude-haiku-5-5" },
  { pattern: /\b(sonnet|claude.*mid)\b/i, modelId: "claude-sonnet-5-5" },
  { pattern: /\b(opus|claude)\b/i, modelId: "claude-opus-5-5" },
  // Google Gemini
  { pattern: /\b(flash-?lite|gemini.*lite)\b/i, modelId: "gemini-3.5-flash-lite" },
  { pattern: /\b(flash|hydrogen|gemini.*mid)\b/i, modelId: "gemini-4-hydrogen" },
  { pattern: /\b(carbon|gemini.*pro|gemini.*ultra|gemini)\b/i, modelId: "gemini-4-carbon" },
  // Mistral
  { pattern: /\b(ministral|mistral.*3b|mistral.*8b)\b/i, modelId: "ministral-3-3b" },
  { pattern: /\b(mistral.*small)\b/i, modelId: "mistral-small-4" },
  { pattern: /\b(mistral|mixtral)\b/i, modelId: "mistral-large-4" },
  // DeepSeek
  { pattern: /\b(deepseek.*flash|deepseek-?chat|deepseek-?v3)\b/i, modelId: "deepseek-flash" },
  {
    pattern: /\b(deepseek.*pro|deepseek-?reasoner|deepseek-?r1|deepseek)\b/i,
    modelId: "deepseek-v4-pro",
  },
  // Llama / Groq / Together
  { pattern: /\b(llama.*405b)\b/i, modelId: "meta-llama/Llama-3.1-405B-Instruct" },
  { pattern: /\b(llama.*maverick)\b/i, modelId: "llama-4-maverick-17b-128e" },
  { pattern: /\b(llama.*8b|8b)\b/i, modelId: "llama-3.1-8b-instant" },
  { pattern: /\b(llama|70b|groq)\b/i, modelId: "llama-3.3-70b-versatile" },
];

export function resolveAmbiguousModel(
  modelId: string,
  modelMention = ""
): { modelId: string; wasAmbiguous: boolean } | null {
  const trimmedId = modelId.trim();
  const trimmedMention = modelMention.trim();

  if (MODEL_BY_ID[trimmedId]) {
    const mentionLooksAmbiguous =
      Boolean(trimmedMention) &&
      trimmedMention.toLowerCase() !== trimmedId.toLowerCase() &&
      trimmedMention.toLowerCase() !== MODEL_BY_ID[trimmedId].name.toLowerCase();
    return { modelId: trimmedId, wasAmbiguous: mentionLooksAmbiguous };
  }

  const combined = `${trimmedId} ${trimmedMention}`.trim();
  for (const rule of MODEL_ALIAS_RULES) {
    if (rule.pattern.test(combined)) {
      return { modelId: rule.modelId, wasAmbiguous: true };
    }
  }

  return null;
}

export function validateAndNormalizeIntakePayload(rawJson: unknown): IntakeValidationResult {
  const parsed = RawLlmIntakeOutputSchema.safeParse(rawJson);
  if (!parsed.success) {
    return {
      ok: false,
      reason: "Structured intake output failed schema validation.",
    };
  }

  if (!parsed.data.isWorkloadDescription) {
    return {
      ok: false,
      reason:
        parsed.data.rejectionReason ||
        "Input did not describe an LLM API workload with volumes or tasks.",
    };
  }

  const normalizedLines: ReviewedIntakeLine[] = [];

  for (let idx = 0; idx < parsed.data.lines.length; idx++) {
    const rawLine = parsed.data.lines[idx];
    const resolved = resolveAmbiguousModel(rawLine.modelId, rawLine.modelMention);
    if (!resolved) {
      return {
        ok: false,
        reason: `Unrecognized model reference "${rawLine.modelId}".`,
      };
    }

    const inferredSet = new Set<InferredFieldKey>(rawLine.inferredFields);
    if (resolved.wasAmbiguous) {
      inferredSet.add("modelId");
    }

    const candidateLine: WorkloadLine = {
      id: `intake-${Date.now().toString(36)}-${idx + 1}`,
      label: rawLine.label,
      modelId: resolved.modelId,
      requestsPerMonth: Math.round(rawLine.requestsPerMonth),
      avgInputTokens: Math.round(rawLine.avgInputTokens),
      avgOutputTokens: Math.round(rawLine.avgOutputTokens),
      taskType: rawLine.taskType,
      qualityRequirement: rawLine.qualityRequirement,
      repeatedPrefixPct: Math.round(rawLine.repeatedPrefixPct),
      batchEligiblePct: Math.round(rawLine.batchEligiblePct),
    };

    const strictCheck = WorkloadLineSchema.safeParse(candidateLine);
    if (!strictCheck.success) {
      return {
        ok: false,
        reason: "Extracted line values were outside allowed bounds.",
      };
    }

    normalizedLines.push({
      ...strictCheck.data,
      modelMention: rawLine.modelMention || rawLine.modelId,
      inferredFields: Array.from(inferredSet),
    });
  }

  return {
    ok: true,
    lines: normalizedLines,
    notes: parsed.data.notes,
  };
}
