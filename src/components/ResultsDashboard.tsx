"use client";

import { useState } from "react";
import {
  ArrowRight,
  Bell,
  CalendarCheck2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { LeverChart } from "@/components/LeverChart";
import type { LineAnalysisResult, WorkloadAnalysisSummary } from "@/lib/engine/cost-engine";

interface ResultsDashboardProps {
  summary: WorkloadAnalysisSummary;
}

function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value >= 100 ? 0 : 2,
  }).format(value);
}

function LineOptionsAccordion({ line }: { line: LineAnalysisResult }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        {open ? (
          <>
            Hide top-3 model options
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          </>
        ) : (
          <>
            Compare top-3 model options
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          </>
        )}
      </button>

      {open && (
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          {line.topOptions.map((opt, idx) => (
            <div
              key={opt.model.id}
              className="rounded-xl border border-slate-800 bg-slate-950/90 p-3.5 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                    Option #{idx + 1} · Tier {opt.tierForTask}
                  </span>
                  <p className="mt-0.5 font-semibold text-white">{opt.model.name}</p>
                  <p className="text-slate-400">{opt.model.providerLabel}</p>
                </div>
                <span className="rounded-md bg-slate-900 px-2 py-1 font-mono text-xs font-semibold text-white">
                  {formatUsd(opt.estimatedMonthlyCost)}/mo
                </span>
              </div>
              <p className="mt-2 font-mono text-[11px] text-slate-300">
                ${opt.model.inputPer1M}/1M in · ${opt.model.outputPer1M}/1M out
              </p>
              <p className="mt-1.5 text-slate-400">{opt.tradeoffNote}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ResultsDashboard({ summary }: ResultsDashboardProps) {
  const [alertEmail, setAlertEmail] = useState("");
  const [alertSubmitted, setAlertSubmitted] = useState(false);

  const meterlineUrl =
    process.env.NEXT_PUBLIC_METERLINE_BOOKING_URL || "https://cal.com/meterline/audit";

  return (
    <div className="space-y-6" aria-live="polite">
      {/* Headline metrics */}
      <section aria-labelledby="headline-results-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="headline-results-heading" className="text-xl font-semibold text-white">
            Optimization Report
          </h2>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-xs font-medium text-emerald-300">
            {summary.savingsPct.toFixed(1)}% projected reduction
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Current monthly spend
            </p>
            <p className="mt-2 font-mono text-3xl font-bold text-slate-100">
              {formatUsd(summary.currentMonthlyCost)}
            </p>
            <p className="mt-1 text-xs text-slate-400">Based on verified list rates</p>
          </div>

          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/25 p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-emerald-300">
              Optimised monthly spend
            </p>
            <p className="mt-2 font-mono text-3xl font-bold text-emerald-400">
              {formatUsd(summary.optimisedMonthlyCost)}
            </p>
            <p className="mt-1 text-xs text-emerald-200/80">
              Saves {formatUsd(summary.monthlySavings)}/mo
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Annual savings
            </p>
            <p className="mt-2 font-mono text-3xl font-bold text-white">
              {formatUsd(summary.annualSavings)}
            </p>
            <p className="mt-1 text-xs text-slate-400">12-month run-rate impact</p>
          </div>
        </div>
      </section>

      {/* High-savings (> $1,000/mo) or honest low-savings (< $50/mo) CTA */}
      {summary.efficiencyBand === "high_savings" && (
        <section
          aria-label="High-savings Meterline call to action"
          className="flex flex-col gap-4 rounded-2xl border border-emerald-500/40 bg-gradient-to-r from-emerald-950/60 via-slate-900 to-slate-900 p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-400">
              <CalendarCheck2 className="h-4 w-4" aria-hidden="true" />
              Over {formatUsd(summary.monthlySavings)}/mo recoverable
            </p>
            <h3 className="text-lg font-semibold text-white">
              Implement these levers safely with Meterline
            </h3>
            <p className="max-w-xl text-sm text-slate-300">
              At your token volume, a 20-minute architecture review can help validate evals, prompt
              cache hit rates, and fallback routing before flipping production traffic.
            </p>
          </div>
          <a
            href={meterlineUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          >
            Book a Meterline call
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </section>
      )}

      {summary.efficiencyBand === "already_efficient" && (
        <section
          aria-label="Already efficient stack notice"
          className="rounded-2xl border border-cyan-500/30 bg-cyan-950/20 p-6"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Already efficient stack
              </p>
              <h3 className="text-lg font-semibold text-white">
                Good news: your LLM spend is already lean (&lt; $50/mo left on the table)
              </h3>
              <p className="max-w-xl text-sm text-slate-300">
                TokenTrim does not invent artificial savings. Get notified only when providers cut
                list prices or release cheaper models matching your stack.
              </p>
            </div>

            {alertSubmitted ? (
              <p className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-300">
                Saved locally — price-drop alert backend connects on Day 5.
              </p>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (alertEmail.includes("@")) setAlertSubmitted(true);
                }}
                className="flex flex-col gap-2 sm:flex-row"
              >
                <label htmlFor="price-drop-email" className="sr-only">
                  Email for price-drop alerts
                </label>
                <input
                  id="price-drop-email"
                  type="email"
                  required
                  value={alertEmail}
                  onChange={(e) => setAlertEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-400/50 bg-cyan-500/20 px-4 py-2 text-sm font-medium text-cyan-200 transition hover:bg-cyan-500/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  Tell me when prices drop
                </button>
              </form>
            )}
          </div>
        </section>
      )}

      {/* Per-line breakdown */}
      <section
        aria-labelledby="per-line-heading"
        className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6"
      >
        <h3 id="per-line-heading" className="mb-4 text-lg font-semibold text-white">
          Per-Workload Recommendations
        </h3>

        <div className="space-y-4">
          {summary.lines.map((line) => (
            <article
              key={line.lineId}
              className="rounded-xl border border-slate-800 bg-slate-950/60 p-4"
            >
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-3">
                  <p className="font-semibold text-white">{line.label}</p>
                  <p className="text-xs text-slate-400">
                    {line.currentModel.name} ·{" "}
                    <span className="font-mono text-slate-300">
                      {formatUsd(line.currentMonthlyCost)}/mo
                    </span>
                  </p>
                </div>

                <div className="lg:col-span-4">
                  <p className="text-xs uppercase tracking-wider text-slate-400">
                    Recommended setup
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-emerald-300">
                    {line.recommendedPrimaryModel.name}
                    {line.routedSmallModel && (
                      <span className="text-cyan-300">
                        {" "}
                        + {Math.round(line.routingEasyShare * 100)}% → {line.routedSmallModel.name}
                      </span>
                    )}
                  </p>
                </div>

                <div className="lg:col-span-2">
                  <p className="text-xs uppercase tracking-wider text-slate-400">Savings</p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-white">
                    {formatUsd(line.monthlySavings)}/mo{" "}
                    <span className="text-xs font-normal text-emerald-400">
                      (-{line.savingsPct.toFixed(0)}%)
                    </span>
                  </p>
                </div>

                <div className="lg:col-span-3">
                  <p className="text-xs text-slate-300">{line.reason}</p>
                  <p className="mt-1 text-[11px] text-slate-500">{line.cachingNote}</p>
                </div>
              </div>

              <LineOptionsAccordion line={line} />
            </article>
          ))}
        </div>
      </section>

      {/* Lever contribution chart */}
      <LeverChart levers={summary.levers} totalSavings={summary.monthlySavings} />
    </div>
  );
}
