"use client";

import { Plus, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import {
  MODELS,
  PROVIDER_LABELS,
  QUALITY_REQUIREMENT_LABELS,
  TASK_TYPE_LABELS,
  getModelById,
  type ProviderId,
} from "@/lib/pricing/models";
import {
  QUALITY_REQUIREMENT_VALUES,
  TASK_TYPE_VALUES,
  type QualityRequirement,
  type TaskType,
  type WorkloadLine,
} from "@/lib/schemas/workload";

export type LineFieldErrors = Partial<
  Record<
    | "label"
    | "modelId"
    | "requestsPerMonth"
    | "avgInputTokens"
    | "avgOutputTokens"
    | "repeatedPrefixPct"
    | "batchEligiblePct",
    string
  >
>;

interface WorkloadFormProps {
  lines: WorkloadLine[];
  errorsByLineId: Record<string, LineFieldErrors>;
  onChangeLines: (next: WorkloadLine[]) => void;
  onCalculate: () => void;
  onLoadSample: (kind: "high_savings" | "already_efficient") => void;
  onReset: () => void;
}

const PROVIDERS = Object.keys(PROVIDER_LABELS) as ProviderId[];

function modelsForProvider(provider: ProviderId) {
  return MODELS.filter((m) => m.provider === provider);
}

export function WorkloadForm({
  lines,
  errorsByLineId,
  onChangeLines,
  onCalculate,
  onLoadSample,
  onReset,
}: WorkloadFormProps) {
  function updateLine(id: string, patch: Partial<WorkloadLine>) {
    onChangeLines(lines.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  }

  function addLine() {
    if (lines.length >= 25) return;
    const newLine: WorkloadLine = {
      id: `line-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      label: `Workload ${lines.length + 1}`,
      modelId: "gpt-6.2-sol",
      requestsPerMonth: 50_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 400,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixPct: 25,
      batchEligiblePct: 0,
    };
    onChangeLines([...lines, newLine]);
  }

  function removeLine(id: string) {
    if (lines.length <= 1) return;
    onChangeLines(lines.filter((line) => line.id !== id));
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onCalculate();
      }}
      noValidate
      className="space-y-5"
      aria-labelledby="workload-form-heading"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="workload-form-heading" className="text-xl font-semibold text-white">
            Workload Breakdown
          </h2>
          <p className="text-sm text-slate-400">
            Add each model or pipeline in your monthly LLM stack. Changes save automatically in your
            browser.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onLoadSample("high_savings")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/60 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <Sparkles className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            High-spend sample
          </button>
          <button
            type="button"
            onClick={() => onLoadSample("already_efficient")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            Lean stack sample
          </button>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-400 transition hover:border-slate-700 hover:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {lines.map((line, index) => {
          const selectedModel = getModelById(line.modelId) ?? MODELS[0];
          const providerModels = modelsForProvider(selectedModel.provider);
          const errs = errorsByLineId[line.id] ?? {};

          return (
            <fieldset
              key={line.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-sm"
            >
              <legend className="sr-only">Workload line {index + 1}</legend>

              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
                <div className="flex flex-1 items-center gap-3 min-w-[220px]">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-800 font-mono text-xs font-semibold text-emerald-400">
                    {index + 1}
                  </span>
                  <div className="flex-1">
                    <label htmlFor={`${line.id}-label`} className="sr-only">
                      Workload line name
                    </label>
                    <input
                      id={`${line.id}-label`}
                      type="text"
                      value={line.label}
                      maxLength={80}
                      placeholder={`Workload ${index + 1} (e.g. Support chat)`}
                      onChange={(e) => updateLine(line.id, { label: e.target.value })}
                      aria-invalid={Boolean(errs.label)}
                      aria-describedby={errs.label ? `${line.id}-label-err` : undefined}
                      className="w-full rounded-lg border border-slate-700/80 bg-slate-950/90 px-3 py-1.5 text-sm font-medium text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                    {errs.label && (
                      <p id={`${line.id}-label-err`} className="mt-1 text-xs text-rose-400">
                        {errs.label}
                      </p>
                    )}
                  </div>
                </div>

                {lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeLine(line.id)}
                    aria-label={`Remove workload line ${index + 1}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-400 transition hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {/* Provider */}
                <div>
                  <label
                    htmlFor={`${line.id}-provider`}
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Provider
                  </label>
                  <select
                    id={`${line.id}-provider`}
                    value={selectedModel.provider}
                    onChange={(e) => {
                      const nextProvider = e.target.value as ProviderId;
                      const firstModel = modelsForProvider(nextProvider)[0];
                      if (firstModel) updateLine(line.id, { modelId: firstModel.id });
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    {PROVIDERS.map((pid) => (
                      <option key={pid} value={pid}>
                        {PROVIDER_LABELS[pid]}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Model */}
                <div>
                  <label
                    htmlFor={`${line.id}-model`}
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Current model
                  </label>
                  <select
                    id={`${line.id}-model`}
                    value={selectedModel.id}
                    onChange={(e) => updateLine(line.id, { modelId: e.target.value })}
                    aria-invalid={Boolean(errs.modelId)}
                    aria-describedby={errs.modelId ? `${line.id}-model-err` : `${line.id}-rate`}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    {providerModels.map((model) => (
                      <option key={model.id} value={model.id}>
                        {model.name} (${model.inputPer1M}/${model.outputPer1M} per 1M)
                      </option>
                    ))}
                  </select>
                  <p id={`${line.id}-rate`} className="mt-1 text-[11px] text-slate-400">
                    Tier: {selectedModel.tierClass} · ${selectedModel.inputPer1M}/1M in · $
                    {selectedModel.outputPer1M}/1M out
                  </p>
                  {errs.modelId && (
                    <p id={`${line.id}-model-err`} className="mt-1 text-xs text-rose-400">
                      {errs.modelId}
                    </p>
                  )}
                </div>

                {/* Task type */}
                <div>
                  <label
                    htmlFor={`${line.id}-task`}
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Task type
                  </label>
                  <select
                    id={`${line.id}-task`}
                    value={line.taskType}
                    onChange={(e) => updateLine(line.id, { taskType: e.target.value as TaskType })}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    {TASK_TYPE_VALUES.map((t) => (
                      <option key={t} value={t}>
                        {TASK_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quality requirement */}
                <div>
                  <label
                    htmlFor={`${line.id}-quality`}
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Quality requirement
                  </label>
                  <select
                    id={`${line.id}-quality`}
                    value={line.qualityRequirement}
                    onChange={(e) =>
                      updateLine(line.id, {
                        qualityRequirement: e.target.value as QualityRequirement,
                      })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    {QUALITY_REQUIREMENT_VALUES.map((q) => (
                      <option key={q} value={q}>
                        {QUALITY_REQUIREMENT_LABELS[q]}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Requests / month */}
                <div>
                  <label
                    htmlFor={`${line.id}-requests`}
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Requests / month
                  </label>
                  <input
                    id={`${line.id}-requests`}
                    type="number"
                    min={0}
                    max={1_000_000_000}
                    step={1}
                    value={Number.isNaN(line.requestsPerMonth) ? "" : line.requestsPerMonth}
                    onChange={(e) =>
                      updateLine(line.id, {
                        requestsPerMonth: e.target.value === "" ? NaN : Number(e.target.value),
                      })
                    }
                    aria-invalid={Boolean(errs.requestsPerMonth)}
                    aria-describedby={errs.requestsPerMonth ? `${line.id}-req-err` : undefined}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  {errs.requestsPerMonth && (
                    <p id={`${line.id}-req-err`} className="mt-1 text-xs text-rose-400">
                      {errs.requestsPerMonth}
                    </p>
                  )}
                </div>

                {/* Avg input tokens */}
                <div>
                  <label
                    htmlFor={`${line.id}-in-tokens`}
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Avg input tokens
                  </label>
                  <input
                    id={`${line.id}-in-tokens`}
                    type="number"
                    min={1}
                    max={2_000_000}
                    step={1}
                    value={Number.isNaN(line.avgInputTokens) ? "" : line.avgInputTokens}
                    onChange={(e) =>
                      updateLine(line.id, {
                        avgInputTokens: e.target.value === "" ? NaN : Number(e.target.value),
                      })
                    }
                    aria-invalid={Boolean(errs.avgInputTokens)}
                    aria-describedby={errs.avgInputTokens ? `${line.id}-in-err` : undefined}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  {errs.avgInputTokens && (
                    <p id={`${line.id}-in-err`} className="mt-1 text-xs text-rose-400">
                      {errs.avgInputTokens}
                    </p>
                  )}
                </div>

                {/* Avg output tokens */}
                <div>
                  <label
                    htmlFor={`${line.id}-out-tokens`}
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Avg output tokens
                  </label>
                  <input
                    id={`${line.id}-out-tokens`}
                    type="number"
                    min={0}
                    max={500_000}
                    step={1}
                    value={Number.isNaN(line.avgOutputTokens) ? "" : line.avgOutputTokens}
                    onChange={(e) =>
                      updateLine(line.id, {
                        avgOutputTokens: e.target.value === "" ? NaN : Number(e.target.value),
                      })
                    }
                    aria-invalid={Boolean(errs.avgOutputTokens)}
                    aria-describedby={errs.avgOutputTokens ? `${line.id}-out-err` : undefined}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  {errs.avgOutputTokens && (
                    <p id={`${line.id}-out-err`} className="mt-1 text-xs text-rose-400">
                      {errs.avgOutputTokens}
                    </p>
                  )}
                </div>

                {/* Repeated prefix % & Batch % */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor={`${line.id}-prefix-pct`}
                      className="mb-1.5 block text-xs font-medium text-slate-300"
                    >
                      Prefix cache %
                    </label>
                    <input
                      id={`${line.id}-prefix-pct`}
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={Number.isNaN(line.repeatedPrefixPct) ? "" : line.repeatedPrefixPct}
                      onChange={(e) =>
                        updateLine(line.id, {
                          repeatedPrefixPct: e.target.value === "" ? NaN : Number(e.target.value),
                        })
                      }
                      aria-invalid={Boolean(errs.repeatedPrefixPct)}
                      aria-describedby={errs.repeatedPrefixPct ? `${line.id}-pref-err` : undefined}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-sm text-white focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                    {errs.repeatedPrefixPct && (
                      <p id={`${line.id}-pref-err`} className="mt-1 text-xs text-rose-400">
                        {errs.repeatedPrefixPct}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor={`${line.id}-batch-pct`}
                      className="mb-1.5 block text-xs font-medium text-slate-300"
                    >
                      Batch 24h %
                    </label>
                    <input
                      id={`${line.id}-batch-pct`}
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={Number.isNaN(line.batchEligiblePct) ? "" : line.batchEligiblePct}
                      onChange={(e) =>
                        updateLine(line.id, {
                          batchEligiblePct: e.target.value === "" ? NaN : Number(e.target.value),
                        })
                      }
                      aria-invalid={Boolean(errs.batchEligiblePct)}
                      aria-describedby={errs.batchEligiblePct ? `${line.id}-batch-err` : undefined}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-sm text-white focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                    {errs.batchEligiblePct && (
                      <p id={`${line.id}-batch-err`} className="mt-1 text-xs text-rose-400">
                        {errs.batchEligiblePct}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </fieldset>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={addLine}
          disabled={lines.length >= 25}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-slate-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add workload line ({lines.length}/25)
        </button>

        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
        >
          Calculate exact savings
        </button>
      </div>
    </form>
  );
}
