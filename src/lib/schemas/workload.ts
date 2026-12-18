import { z } from "zod";

export const TASK_TYPE_VALUES = [
  "chat",
  "classification",
  "summarisation",
  "code",
  "rag",
  "agentic",
] as const;

export type TaskType = (typeof TASK_TYPE_VALUES)[number];

export const QUALITY_REQUIREMENT_VALUES = ["frontier", "good_enough", "cheapest"] as const;

export type QualityRequirement = (typeof QUALITY_REQUIREMENT_VALUES)[number];

export const TaskTypeSchema = z.enum(TASK_TYPE_VALUES);
export const QualityRequirementSchema = z.enum(QUALITY_REQUIREMENT_VALUES);

export const WorkloadLineSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().trim().max(80).default(""),
  modelId: z.string().min(1),
  requestsPerMonth: z.number().finite().min(0).max(1_000_000_000),
  avgInputTokens: z.number().finite().min(1).max(2_000_000),
  avgOutputTokens: z.number().finite().min(0).max(500_000),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  repeatedPrefixPct: z.number().finite().min(0).max(100),
  batchEligiblePct: z.number().finite().min(0).max(100),
});

export type WorkloadLine = z.infer<typeof WorkloadLineSchema>;

export const WorkloadArraySchema = z.array(WorkloadLineSchema).min(1).max(25);
