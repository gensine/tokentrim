import type { LeverBreakdown } from "@/lib/engine/cost-engine";

interface LeverChartProps {
  levers: LeverBreakdown;
  totalSavings: number;
}

function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value >= 100 ? 0 : 2,
  }).format(value);
}

const LEVER_META: Array<{
  key: keyof LeverBreakdown;
  label: string;
  barClass: string;
  description: string;
}> = [
  {
    key: "downgrade",
    label: "1. Model downgrade",
    barClass: "bg-emerald-400",
    description: "Cheapest model meeting your task quality tier",
  },
  {
    key: "routing",
    label: "2. Task routing split",
    barClass: "bg-cyan-400",
    description: "Easy requests routed to a fast small model",
  },
  {
    key: "caching",
    label: "3. Prompt caching",
    barClass: "bg-indigo-400",
    description: "Provider-specific cache read/write on post-change model",
  },
  {
    key: "batch",
    label: "4. Batch API (24h)",
    barClass: "bg-amber-400",
    description: "Async discount on waiting traffic (non-stacking unless verified)",
  },
  {
    key: "committed",
    label: "5. Committed capacity (20%)",
    barClass: "bg-fuchsia-400",
    description: "Flat 20% off remaining spend after engineering levers",
  },
];

export function LeverChart({ levers, totalSavings }: LeverChartProps) {
  return (
    <section
      aria-labelledby="lever-chart-heading"
      className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6"
    >
      <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <div>
          <h3 id="lever-chart-heading" className="text-lg font-semibold text-white">
            Savings Contribution by Lever
          </h3>
          <p className="text-xs text-slate-400">
            Ordered sequentially (`downgrade → routing → caching → batch → committed 20%`) so
            contributions sum to total savings with zero double counting.
          </p>
        </div>
        <p className="font-mono text-sm font-semibold text-emerald-400">
          Total: {formatUsd(totalSavings)}/mo
        </p>
      </div>

      <div className="space-y-4">
        {LEVER_META.map((item) => {
          const amount = levers[item.key];
          const sharePct = totalSavings > 0 ? (amount / totalSavings) * 100 : 0;

          return (
            <div key={item.key} className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span className="font-medium text-slate-200">{item.label}</span>
                <span className="font-mono text-xs text-slate-300">
                  {formatUsd(amount)}/mo{" "}
                  <span className="text-slate-400">({sharePct.toFixed(1)}%)</span>
                </span>
              </div>
              <div
                className="h-3 w-full overflow-hidden rounded-full bg-slate-950 ring-1 ring-slate-800"
                role="progressbar"
                aria-label={`${item.label}: ${formatUsd(amount)} per month`}
                aria-valuenow={Math.round(sharePct)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${item.barClass}`}
                  style={{ width: `${Math.max(amount > 0 ? 2 : 0, Math.min(100, sharePct))}%` }}
                />
              </div>
              <p className="text-xs text-slate-400">{item.description}</p>
            </div>
          );
        })}
      </div>

      <p className="mt-5 rounded-xl border border-slate-800/80 bg-slate-950/70 px-4 py-3 text-xs text-slate-400">
        <strong className="font-medium text-slate-200">Assumptions disclosed:</strong> Committed
        capacity assumes a flat <strong>20% volume commitment</strong> applied last on remaining
        spend. Routing splits vary by task type (e.g., 75% easy for classification vs. 15% for
        agentic) and are disabled when quality is set to &ldquo;Must stay frontier&rdquo;.
      </p>
    </section>
  );
}
