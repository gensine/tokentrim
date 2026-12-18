export default function Home() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 flex flex-col">
      <header className="border-b border-slate-800/80 px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 font-mono text-sm font-bold text-slate-950"
              aria-hidden="true"
            >
              TT
            </span>
            <span className="text-lg font-semibold tracking-tight">TokenTrim</span>
            <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-xs text-slate-300">
              by Meterline
            </span>
          </div>
          <span className="text-xs font-mono text-emerald-400">Day 1 Deploy Ready</span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-6 py-16">
        <div className="max-w-2xl space-y-6">
          <p className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            Deterministic LLM Cost Engine · Zero Login Required
          </p>
          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Stop overpaying for frontier tokens on routine jobs.
          </h1>
          <p className="text-lg leading-relaxed text-slate-300">
            Describe your LLM workload in plain English or enter your volume by model. TokenTrim
            audits model downgrades, prompt caching, batch windows, and task routing using live
            verified provider pricing—with deterministic math, never LLM guesses.
          </p>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 text-sm text-slate-300">
            <p className="font-medium text-white">Day 1 Foundation Complete</p>
            <p className="mt-1 text-slate-400">
              Next.js App Router, TypeScript, CI pipeline, and official pricing research across 7
              providers are in place. Day 2 adds the deterministic cost engine and unit tests.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
