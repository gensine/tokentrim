-- TokenTrim Supabase Postgres schema (Day 4 guardrails + Day 5 reports/leads)

create table if not exists public.daily_spend (
  date_key text primary key,
  requests_count integer not null default 0,
  estimated_usd numeric(10, 6) not null default 0,
  updated_at timestamptz not null default now()
);
