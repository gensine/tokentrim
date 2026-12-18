import { describe, expect, it } from "vitest";
import { DEFAULT_WORKLOAD_LINES, parseStoredWorkload } from "@/lib/storage/workload-storage";

describe("Workload localStorage persistence parsing", () => {
  it("falls back safely on null or corrupt JSON", () => {
    expect(parseStoredWorkload(null)).toEqual(DEFAULT_WORKLOAD_LINES);
    expect(parseStoredWorkload("{broken-json")).toEqual(DEFAULT_WORKLOAD_LINES);
    expect(parseStoredWorkload(JSON.stringify([{ bad: true }]))).toEqual(DEFAULT_WORKLOAD_LINES);
  });

  it("drops unknown model IDs and keeps valid stored workload lines", () => {
    const valid = [
      {
        id: "custom-1",
        label: "Code assistant",
        modelId: "claude-sonnet-5-5",
        requestsPerMonth: 25_000,
        avgInputTokens: 5_000,
        avgOutputTokens: 800,
        taskType: "code",
        qualityRequirement: "good_enough",
        repeatedPrefixPct: 50,
        batchEligiblePct: 10,
      },
    ];
    const parsed = parseStoredWorkload(JSON.stringify(valid));
    expect(parsed).toHaveLength(1);
    expect(parsed[0].modelId).toBe("claude-sonnet-5-5");

    const unknownModelOnly = JSON.stringify([{ ...valid[0], modelId: "not-a-real-model" }]);
    expect(parseStoredWorkload(unknownModelOnly)).toEqual(DEFAULT_WORKLOAD_LINES);
  });
});
