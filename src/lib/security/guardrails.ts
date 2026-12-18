/**
 * Abuse protection guardrails:
 * 1. Per-IP sliding-window rate limiter
 * 2. Hard daily spend cap + max requests/day counter for the LLM intake key
 *
 * Uses Supabase REST API when configured; falls back cleanly to an in-memory store
 * for local development, CI, and unit tests.
 */

export const WORST_CASE_INTAKE_COST_USD = 0.0075; // 1,000 in @ $1.50/1M + 800 out @ $7.50/1M

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface DailySpendSnapshot {
  dateKey: string;
  requestsCount: number;
  estimatedUsd: number;
  budgetUsd: number;
  maxRequestsPerDay: number;
}

export interface SpendGuardResult {
  allowed: boolean;
  reason?: "daily_budget_exceeded" | "daily_request_limit_exceeded";
  snapshot: DailySpendSnapshot;
}

interface RateBucket {
  timestamps: number[];
}

const ipBuckets = new Map<string, RateBucket>();
const memoryDailySpend = new Map<string, { requestsCount: number; estimatedUsd: number }>();

export function getUtcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getSpendCapConfig(): { budgetUsd: number; maxRequestsPerDay: number } {
  const rawBudget = Number(process.env.LLM_DAILY_BUDGET_USD ?? "5.00");
  const rawMaxReq = Number(process.env.LLM_MAX_REQUESTS_PER_DAY ?? "500");
  const budgetUsd = Number.isFinite(rawBudget) && rawBudget > 0 ? Math.min(rawBudget, 5.0) : 5.0;
  const maxRequestsPerDay =
    Number.isFinite(rawMaxReq) && rawMaxReq > 0 ? Math.min(Math.floor(rawMaxReq), 660) : 500;
  return { budgetUsd, maxRequestsPerDay };
}

export function checkRateLimit(
  key: string,
  maxRequests = 10,
  windowMs = 10 * 60 * 1000,
  now = Date.now()
): RateLimitResult {
  const cutoff = now - windowMs;
  const existing = ipBuckets.get(key) ?? { timestamps: [] };
  const active = existing.timestamps.filter((ts) => ts > cutoff);

  if (active.length >= maxRequests) {
    const oldest = active[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    ipBuckets.set(key, { timestamps: active });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  active.push(now);
  ipBuckets.set(key, { timestamps: active });
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - active.length),
    retryAfterSeconds: 0,
  };
}

function getSupabaseAdminConfig(): { url: string; serviceKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;
  return { url: url.replace(/\/$/, ""), serviceKey };
}

async function fetchSupabaseDailySpend(dateKey: string): Promise<{
  requestsCount: number;
  estimatedUsd: number;
} | null> {
  const cfg = getSupabaseAdminConfig();
  if (!cfg) return null;

  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/daily_spend?date_key=eq.${encodeURIComponent(dateKey)}&select=requests_count,estimated_usd`,
      {
        headers: {
          apikey: cfg.serviceKey,
          Authorization: `Bearer ${cfg.serviceKey}`,
        },
        signal: AbortSignal.timeout(3000),
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      requests_count: number;
      estimated_usd: number;
    }>;
    if (!rows[0]) return { requestsCount: 0, estimatedUsd: 0 };
    return {
      requestsCount: Number(rows[0].requests_count) || 0,
      estimatedUsd: Number(rows[0].estimated_usd) || 0,
    };
  } catch {
    return null;
  }
}

async function upsertSupabaseDailySpend(
  dateKey: string,
  requestsCount: number,
  estimatedUsd: number
): Promise<void> {
  const cfg = getSupabaseAdminConfig();
  if (!cfg) return;

  try {
    await fetch(`${cfg.url}/rest/v1/daily_spend`, {
      method: "POST",
      headers: {
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates",
      },
      body: JSON.stringify({
        date_key: dateKey,
        requests_count: requestsCount,
        estimated_usd: Number(estimatedUsd.toFixed(6)),
        updated_at: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Non-fatal fallback: in-memory guard still protects this instance
  }
}

export async function reserveDailyLlmSpend(
  estimatedRequestUsd = WORST_CASE_INTAKE_COST_USD,
  dateKey = getUtcDateKey()
): Promise<SpendGuardResult> {
  const { budgetUsd, maxRequestsPerDay } = getSpendCapConfig();

  const remote = await fetchSupabaseDailySpend(dateKey);
  const local = memoryDailySpend.get(dateKey) ?? { requestsCount: 0, estimatedUsd: 0 };
  const current = remote
    ? {
        requestsCount: Math.max(remote.requestsCount, local.requestsCount),
        estimatedUsd: Math.max(remote.estimatedUsd, local.estimatedUsd),
      }
    : local;

  if (current.requestsCount >= maxRequestsPerDay) {
    return {
      allowed: false,
      reason: "daily_request_limit_exceeded",
      snapshot: {
        dateKey,
        requestsCount: current.requestsCount,
        estimatedUsd: current.estimatedUsd,
        budgetUsd,
        maxRequestsPerDay,
      },
    };
  }

  if (current.estimatedUsd + estimatedRequestUsd > budgetUsd + 1e-9) {
    return {
      allowed: false,
      reason: "daily_budget_exceeded",
      snapshot: {
        dateKey,
        requestsCount: current.requestsCount,
        estimatedUsd: current.estimatedUsd,
        budgetUsd,
        maxRequestsPerDay,
      },
    };
  }

  const next = {
    requestsCount: current.requestsCount + 1,
    estimatedUsd: current.estimatedUsd + estimatedRequestUsd,
  };
  memoryDailySpend.set(dateKey, next);
  await upsertSupabaseDailySpend(dateKey, next.requestsCount, next.estimatedUsd);

  return {
    allowed: true,
    snapshot: {
      dateKey,
      requestsCount: next.requestsCount,
      estimatedUsd: next.estimatedUsd,
      budgetUsd,
      maxRequestsPerDay,
    },
  };
}

export function resetGuardrailsForTesting(): void {
  ipBuckets.clear();
  memoryDailySpend.clear();
}
