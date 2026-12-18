"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { PlainEnglishIntake } from "@/components/PlainEnglishIntake";
import { ResultsDashboard } from "@/components/ResultsDashboard";
import { WorkloadForm, type LineFieldErrors } from "@/components/WorkloadForm";
import { analyzeWorkload } from "@/lib/engine/cost-engine";
import { MODEL_BY_ID } from "@/lib/pricing/models";
import { WorkloadLineSchema, type WorkloadLine } from "@/lib/schemas/workload";
import {
  DEFAULT_WORKLOAD_LINES,
  EFFICIENT_SAMPLE_LINES,
  getWorkloadClientSnapshot,
  getWorkloadServerSnapshot,
  saveWorkloadToStorage,
  subscribeWorkloadStorage,
} from "@/lib/storage/workload-storage";

function validateLines(lines: WorkloadLine[]): {
  valid: boolean;
  errorsByLineId: Record<string, LineFieldErrors>;
} {
  const errorsByLineId: Record<string, LineFieldErrors> = {};
  let valid = true;

  for (const line of lines) {
    const errs: LineFieldErrors = {};

    if (!MODEL_BY_ID[line.modelId]) {
      errs.modelId = "Select a valid model.";
    }
    if (!Number.isFinite(line.requestsPerMonth) || line.requestsPerMonth < 0) {
      errs.requestsPerMonth = "Must be 0 or higher.";
    } else if (line.requestsPerMonth > 1_000_000_000) {
      errs.requestsPerMonth = "Max 1,000,000,000 requests/mo.";
    }

    if (!Number.isFinite(line.avgInputTokens) || line.avgInputTokens < 1) {
      errs.avgInputTokens = "Must be at least 1 token.";
    } else if (line.avgInputTokens > 2_000_000) {
      errs.avgInputTokens = "Max 2,000,000 input tokens.";
    }

    if (!Number.isFinite(line.avgOutputTokens) || line.avgOutputTokens < 0) {
      errs.avgOutputTokens = "Must be 0 or higher.";
    } else if (line.avgOutputTokens > 500_000) {
      errs.avgOutputTokens = "Max 500,000 output tokens.";
    }

    if (
      !Number.isFinite(line.repeatedPrefixPct) ||
      line.repeatedPrefixPct < 0 ||
      line.repeatedPrefixPct > 100
    ) {
      errs.repeatedPrefixPct = "0–100%.";
    }

    if (
      !Number.isFinite(line.batchEligiblePct) ||
      line.batchEligiblePct < 0 ||
      line.batchEligiblePct > 100
    ) {
      errs.batchEligiblePct = "0–100%.";
    }

    const schemaCheck = WorkloadLineSchema.safeParse(line);
    if (!schemaCheck.success && Object.keys(errs).length === 0) {
      errs.label = "Check line inputs.";
    }

    if (Object.keys(errs).length > 0) {
      errorsByLineId[line.id] = errs;
      valid = false;
    }
  }

  return { valid, errorsByLineId };
}

export function TokenTrimWorkspace() {
  const persistedLines = useSyncExternalStore(
    subscribeWorkloadStorage,
    getWorkloadClientSnapshot,
    getWorkloadServerSnapshot
  );

  const manualSectionRef = useRef<HTMLElement | null>(null);
  const [draftLines, setDraftLines] = useState<WorkloadLine[] | null>(null);
  const [submittedOverride, setSubmittedOverride] = useState<WorkloadLine[] | null>(null);
  const [errorsByLineId, setErrorsByLineId] = useState<Record<string, LineFieldErrors>>({});
  const [validationBanner, setValidationBanner] = useState<string | null>(null);

  const activeLines = draftLines ?? persistedLines;
  const linesForResults = submittedOverride ?? persistedLines;

  function handleChangeLines(next: WorkloadLine[]) {
    setDraftLines(next);
    const check = validateLines(next);
    if (check.valid) {
      saveWorkloadToStorage(next);
      setErrorsByLineId({});
      setValidationBanner(null);
    }
  }

  function handleCalculate() {
    const check = validateLines(activeLines);
    setErrorsByLineId(check.errorsByLineId);
    if (!check.valid) {
      setValidationBanner("Please fix the highlighted workload fields before calculating.");
      return;
    }
    setValidationBanner(null);
    saveWorkloadToStorage(activeLines);
    setDraftLines(null);
    setSubmittedOverride(activeLines);
  }

  function handleLoadSample(kind: "high_savings" | "already_efficient") {
    const sample = kind === "high_savings" ? DEFAULT_WORKLOAD_LINES : EFFICIENT_SAMPLE_LINES;
    setDraftLines(null);
    setErrorsByLineId({});
    setValidationBanner(null);
    saveWorkloadToStorage(sample);
    setSubmittedOverride(sample);
  }

  function handleReset() {
    setDraftLines(null);
    setErrorsByLineId({});
    setValidationBanner(null);
    saveWorkloadToStorage(DEFAULT_WORKLOAD_LINES);
    setSubmittedOverride(DEFAULT_WORKLOAD_LINES);
  }

  function handleConfirmIntake(confirmedLines: WorkloadLine[]) {
    setDraftLines(null);
    setErrorsByLineId({});
    setValidationBanner(null);
    saveWorkloadToStorage(confirmedLines);
    setSubmittedOverride(confirmedLines);
  }

  function handleFallbackToManual() {
    manualSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const summary = useMemo(() => {
    try {
      const check = validateLines(linesForResults);
      if (!check.valid) return null;
      return analyzeWorkload(linesForResults);
    } catch {
      return null;
    }
  }, [linesForResults]);

  return (
    <div className="space-y-10">
      <PlainEnglishIntake
        onConfirmLines={handleConfirmIntake}
        onFallbackToManual={handleFallbackToManual}
      />

      <section ref={manualSectionRef} aria-label="Workload configuration">
        {validationBanner && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
          >
            {validationBanner}
          </div>
        )}
        <WorkloadForm
          lines={activeLines}
          errorsByLineId={errorsByLineId}
          onChangeLines={handleChangeLines}
          onCalculate={handleCalculate}
          onLoadSample={handleLoadSample}
          onReset={handleReset}
        />
      </section>

      {summary && <ResultsDashboard summary={summary} />}
    </div>
  );
}
