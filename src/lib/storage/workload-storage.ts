import { z } from "zod";
import { MODEL_BY_ID } from "@/lib/pricing/models";
import { WorkloadLineSchema, type WorkloadLine } from "@/lib/schemas/workload";

export const WORKLOAD_STORAGE_KEY = "tokentrim.workload.v1";
const STORAGE_CHANGE_EVENT = "tokentrim-workload-storage";

export const DEFAULT_WORKLOAD_LINES: WorkloadLine[] = [
  {
    id: "line-support-bot",
    label: "Customer support bot",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 40_000,
    avgInputTokens: 3_500,
    avgOutputTokens: 450,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixPct: 60,
    batchEligiblePct: 0,
  },
  {
    id: "line-ticket-tagger",
    label: "Nightly ticket classifier",
    modelId: "claude-sonnet-5-5",
    requestsPerMonth: 200_000,
    avgInputTokens: 1_200,
    avgOutputTokens: 120,
    taskType: "classification",
    qualityRequirement: "cheapest",
    repeatedPrefixPct: 40,
    batchEligiblePct: 100,
  },
];

export const EFFICIENT_SAMPLE_LINES: WorkloadLine[] = [
  {
    id: "line-lean-tagger",
    label: "Lean event classifier",
    modelId: "llama-3.1-8b-instant",
    requestsPerMonth: 120_000,
    avgInputTokens: 800,
    avgOutputTokens: 80,
    taskType: "classification",
    qualityRequirement: "cheapest",
    repeatedPrefixPct: 0,
    batchEligiblePct: 50,
  },
];

const StoredWorkloadSchema = z.array(WorkloadLineSchema).min(1).max(25);

export function parseStoredWorkload(raw: string | null): WorkloadLine[] {
  if (!raw) return DEFAULT_WORKLOAD_LINES;
  try {
    const parsedJson: unknown = JSON.parse(raw);
    const result = StoredWorkloadSchema.safeParse(parsedJson);
    if (!result.success) return DEFAULT_WORKLOAD_LINES;

    const validLines = result.data.filter((line) => Boolean(MODEL_BY_ID[line.modelId]));
    return validLines.length > 0 ? validLines : DEFAULT_WORKLOAD_LINES;
  } catch {
    return DEFAULT_WORKLOAD_LINES;
  }
}

let cachedRaw: string | null = null;
let cachedParsed: WorkloadLine[] = DEFAULT_WORKLOAD_LINES;

export function getWorkloadClientSnapshot(): WorkloadLine[] {
  if (typeof window === "undefined") return DEFAULT_WORKLOAD_LINES;
  try {
    const raw = window.localStorage.getItem(WORKLOAD_STORAGE_KEY);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cachedParsed = parseStoredWorkload(raw);
    }
    return cachedParsed;
  } catch {
    return DEFAULT_WORKLOAD_LINES;
  }
}

export function getWorkloadServerSnapshot(): WorkloadLine[] {
  return DEFAULT_WORKLOAD_LINES;
}

export function subscribeWorkloadStorage(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(STORAGE_CHANGE_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(STORAGE_CHANGE_EVENT, handler);
  };
}

export function saveWorkloadToStorage(lines: WorkloadLine[]): void {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.stringify(lines);
    window.localStorage.setItem(WORKLOAD_STORAGE_KEY, raw);
    cachedRaw = raw;
    cachedParsed = lines;
    window.dispatchEvent(new Event(STORAGE_CHANGE_EVENT));
  } catch {
    // Ignore storage quota or private-browsing write errors
  }
}
