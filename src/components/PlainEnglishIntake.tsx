"use client";

import { useState } from "react";
import { AlertTriangle, Check, Loader2, Sparkles, Wand2, X } from "lucide-react";
import {
  MAX_INTAKE_CHARS,
  type InferredFieldKey,
  type ReviewedIntakeLine,
} from "@/lib/intake/intake-schema";
import { MODELS, QUALITY_REQUIREMENT_LABELS, TASK_TYPE_LABELS } from "@/lib/pricing/models";
import {
  QUALITY_REQUIREMENT_VALUES,
  TASK_TYPE_VALUES,
  type QualityRequirement,
  type TaskType,
  type WorkloadLine,
} from "@/lib/schemas/workload";

interface PlainEnglishIntakeProps {
  onConfirmLines: (lines: WorkloadLine[]) => void;
  onFallbackToManual: () => void;
}

function InferredBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="ml-1.5 inline-flex items-center rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wide text-amber-300">
      inferred
    </span>
  );
}

const EXAMPLE_PROMPT =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

export function PlainEnglishIntake({
  onConfirmLines,
  onFallbackToManual,
}: PlainEnglishIntakeProps) {
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [fallbackMessage, setFallbackMessage] = useState<string | null>(null);
  const [draftLines, setDraftLines] = useState<ReviewedIntakeLine[] | null>(null);
  const [draftNotes, setDraftNotes] = useState<string[]>([]);

  async function handleExtract(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setFallbackMessage(null);

    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        lines?: ReviewedIntakeLine[];
        notes?: string[];
        message?: string;
        fallbackToManual?: boolean;
      };

      if (!res.ok || !data.ok || !data.lines || data.lines.length === 0) {
        setDraftLines(null);
        setFallbackMessage(
          data.message ||
            "Could not extract structured lines from your description. Please use the manual form below."
        );
        onFallbackToManual();
        return;
      }

      setDraftLines(data.lines);
      setDraftNotes(data.notes ?? []);
    } catch {
      setDraftLines(null);
      setFallbackMessage(
        "Network error reaching AI intake. Please enter your workload manually below."
      );
      onFallbackToManual();
    } finally {
      setLoading(false);
    }
  }

  function updateDraftLine(
    id: string,
    patch: Partial<ReviewedIntakeLine>,
    clearedKey?: InferredFieldKey
  ) {
    setDraftLines((prev) =>
      prev
        ? prev.map((line) => {
            if (line.id !== id) return line;
            const nextInferred = clearedKey
              ? line.inferredFields.filter((k) => k !== clearedKey)
              : line.inferredFields;
            return { ...line, ...patch, inferredFields: nextInferred };
          })
        : null
    );
  }

  function handleConfirm() {
    if (!draftLines || draftLines.length === 0) return;
    const confirmed: WorkloadLine[] = draftLines.map((line) => ({
      id: line.id,
      label: line.label,
      modelId: line.modelId,
      requestsPerMonth: line.requestsPerMonth,
      avgInputTokens: line.avgInputTokens,
      avgOutputTokens: line.avgOutputTokens,
      taskType: line.taskType,
      qualityRequirement: line.qualityRequirement,
      repeatedPrefixPct: line.repeatedPrefixPct,
      batchEligiblePct: line.batchEligiblePct,
    }));
    setDraftLines(null);
    setDraftNotes([]);
    onConfirmLines(confirmed);
  }

  return (
    <section
      aria-labelledby="plain-english-heading"
      className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 sm:p-6"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="plain-english-heading"
            className="flex items-center gap-2 text-lg font-semibold text-white"
          >
            <Wand2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            Describe your workload in plain English
          </h2>
          <p className="text-xs text-slate-400">
            Optional AI draft extractor — you review and edit all inferred values before any cost is
            calculated.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDescription(EXAMPLE_PROMPT)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-300 transition hover:border-emerald-500/60 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          <Sparkles className="h-3 w-3 text-emerald-400" aria-hidden="true" />
          Try example
        </button>
      </div>

      <form onSubmit={handleExtract} className="space-y-3">
        <div>
          <label htmlFor="plain-english-input" className="sr-only">
            Plain-English workload description
          </label>
          <textarea
            id="plain-english-input"
            rows={3}
            maxLength={MAX_INTAKE_CHARS}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={EXAMPLE_PROMPT}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              {description.length} / {MAX_INTAKE_CHARS} characters
            </span>
            <button
              type="submit"
              disabled={loading || description.trim().length < 10}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Extracting fields...
                </>
              ) : (
                "Extract workload draft"
              )}
            </button>
          </div>
        </div>
      </form>

      {fallbackMessage && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
          <div>
            <p className="font-medium text-amber-100">Manual form fallback active</p>
            <p className="mt-0.5 text-amber-200/90">{fallbackMessage}</p>
          </div>
        </div>
      )}

      {draftLines && draftLines.length > 0 && (
        <div
          aria-label="Review extracted workload fields"
          className="mt-5 space-y-4 rounded-xl border border-emerald-500/40 bg-slate-950/90 p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Review extracted fields before calculating
              </h3>
              <p className="text-xs text-slate-400">
                Fields marked <span className="font-mono text-amber-300">inferred</span> were
                estimated from ambiguous text. Edit anything before confirming.
              </p>
            </div>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] text-emerald-300">
              {draftLines.length} line{draftLines.length > 1 ? "s" : ""} staged
            </span>
          </div>

          {draftNotes.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-xs text-slate-300">
              {draftNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          )}

          <div className="space-y-3">
            {draftLines.map((line) => {
              const inferred = new Set(line.inferredFields);
              return (
                <div
                  key={line.id}
                  className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="text"
                      aria-label="Draft workload name"
                      value={line.label}
                      onChange={(e) => updateDraftLine(line.id, { label: e.target.value })}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-sm font-medium text-white"
                    />
                    {line.modelMention && (
                      <span className="text-xs text-slate-400">
                        Mentioned: &ldquo;{line.modelMention}&rdquo;
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                    <div>
                      <label
                        htmlFor={`draft-${line.id}-model`}
                        className="mb-1 block text-slate-300"
                      >
                        Model
                        <InferredBadge show={inferred.has("modelId")} />
                      </label>
                      <select
                        id={`draft-${line.id}-model`}
                        value={line.modelId}
                        onChange={(e) =>
                          updateDraftLine(line.id, { modelId: e.target.value }, "modelId")
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                      >
                        {MODELS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.providerLabel}: {m.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor={`draft-${line.id}-req`} className="mb-1 block text-slate-300">
                        Requests/mo
                        <InferredBadge show={inferred.has("requestsPerMonth")} />
                      </label>
                      <input
                        id={`draft-${line.id}-req`}
                        type="number"
                        min={0}
                        value={line.requestsPerMonth}
                        onChange={(e) =>
                          updateDraftLine(
                            line.id,
                            { requestsPerMonth: Number(e.target.value) || 0 },
                            "requestsPerMonth"
                          )
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-white"
                      />
                    </div>

                    <div>
                      <label htmlFor={`draft-${line.id}-in`} className="mb-1 block text-slate-300">
                        Avg input tok
                        <InferredBadge show={inferred.has("avgInputTokens")} />
                      </label>
                      <input
                        id={`draft-${line.id}-in`}
                        type="number"
                        min={1}
                        value={line.avgInputTokens}
                        onChange={(e) =>
                          updateDraftLine(
                            line.id,
                            { avgInputTokens: Math.max(1, Number(e.target.value) || 1) },
                            "avgInputTokens"
                          )
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-white"
                      />
                    </div>

                    <div>
                      <label htmlFor={`draft-${line.id}-out`} className="mb-1 block text-slate-300">
                        Avg output tok
                        <InferredBadge show={inferred.has("avgOutputTokens")} />
                      </label>
                      <input
                        id={`draft-${line.id}-out`}
                        type="number"
                        min={0}
                        value={line.avgOutputTokens}
                        onChange={(e) =>
                          updateDraftLine(
                            line.id,
                            { avgOutputTokens: Math.max(0, Number(e.target.value) || 0) },
                            "avgOutputTokens"
                          )
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-white"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`draft-${line.id}-task`}
                        className="mb-1 block text-slate-300"
                      >
                        Task type
                        <InferredBadge show={inferred.has("taskType")} />
                      </label>
                      <select
                        id={`draft-${line.id}-task`}
                        value={line.taskType}
                        onChange={(e) =>
                          updateDraftLine(
                            line.id,
                            { taskType: e.target.value as TaskType },
                            "taskType"
                          )
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                      >
                        {TASK_TYPE_VALUES.map((t) => (
                          <option key={t} value={t}>
                            {TASK_TYPE_LABELS[t]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`draft-${line.id}-qual`}
                        className="mb-1 block text-slate-300"
                      >
                        Quality
                        <InferredBadge show={inferred.has("qualityRequirement")} />
                      </label>
                      <select
                        id={`draft-${line.id}-qual`}
                        value={line.qualityRequirement}
                        onChange={(e) =>
                          updateDraftLine(
                            line.id,
                            { qualityRequirement: e.target.value as QualityRequirement },
                            "qualityRequirement"
                          )
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                      >
                        {QUALITY_REQUIREMENT_VALUES.map((q) => (
                          <option key={q} value={q}>
                            {QUALITY_REQUIREMENT_LABELS[q]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`draft-${line.id}-pref`}
                        className="mb-1 block text-slate-300"
                      >
                        Prefix cache %
                        <InferredBadge show={inferred.has("repeatedPrefixPct")} />
                      </label>
                      <input
                        id={`draft-${line.id}-pref`}
                        type="number"
                        min={0}
                        max={100}
                        value={line.repeatedPrefixPct}
                        onChange={(e) =>
                          updateDraftLine(
                            line.id,
                            {
                              repeatedPrefixPct: Math.min(
                                100,
                                Math.max(0, Number(e.target.value) || 0)
                              ),
                            },
                            "repeatedPrefixPct"
                          )
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-white"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`draft-${line.id}-batch`}
                        className="mb-1 block text-slate-300"
                      >
                        Batch 24h %
                        <InferredBadge show={inferred.has("batchEligiblePct")} />
                      </label>
                      <input
                        id={`draft-${line.id}-batch`}
                        type="number"
                        min={0}
                        max={100}
                        value={line.batchEligiblePct}
                        onChange={(e) =>
                          updateDraftLine(
                            line.id,
                            {
                              batchEligiblePct: Math.min(
                                100,
                                Math.max(0, Number(e.target.value) || 0)
                              ),
                            },
                            "batchEligiblePct"
                          )
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-white"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setDraftLines(null);
                onFallbackToManual();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Discard &amp; edit manually
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Confirm &amp; calculate savings
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
