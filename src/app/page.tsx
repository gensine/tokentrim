import { TokenTrimWorkspace } from "@/components/TokenTrimWorkspace";

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 flex flex-col">
      <header className="border-b border-slate-800/80 px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 font-mono text-sm font-bold text-slate-950"
              aria-hidden="true"
            >
              TT
            </span>
            <span className="text-lg font-semibold tracking-tight text-white">TokenTrim</span>
            <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-xs text-slate-300">
              by Meterline
            </span>
          </div>
          <span className="hidden text-xs font-mono text-emerald-400 sm:inline">
            7 Providers · 20 Verified Models · Deterministic Math
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <section className="mb-10 max-w-3xl space-y-3">
          <p className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            Zero Login · Official List Pricing Checked Dec 2026
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Cut your monthly LLM bill without guessing.
          </h1>
          <p className="text-base leading-relaxed text-slate-300">
            Enter your monthly token volume across models and tasks. TokenTrim runs deterministic
            downgrade, routing, prompt-caching, batch, and committed-capacity math with zero double
            counting.
          </p>
        </section>

        <TokenTrimWorkspace />
      </main>

      <footer className="border-t border-slate-800/80 px-4 py-6 text-center text-xs text-slate-400 sm:px-6">
        TokenTrim by Meterline · Deterministic pricing engine · No workload data leaves your browser
        until you choose to save a report.
      </footer>
    </div>
  );
}
