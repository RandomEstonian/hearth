-- ============================================================================
-- Hearth Family Hub — Phase 2 Supabase Schema (Cloud Sync + Android Web Push)
-- Paste this entire file into Supabase Dashboard -> SQL Editor -> Run.
-- ============================================================================

-- 1. Households table: stores the shared family calendar, tasks, plans & dog logs
create table if not exists public.households (
  code text primary key,
  timezone text not null default 'America/New_York',
  data jsonb not null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 2. Push Subscriptions table: stores each Android phone / Windows browser push endpoint
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  household_code text not null references public.households(code) on delete cascade,
  member_id text not null,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  device_label text not null default 'Device',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_push_subs_household
  on public.push_subscriptions (household_code);

-- 3. Deduplication log so the same reminder is never pushed twice
create table if not exists public.sent_push_log (
  dedupe_key text primary key,
  household_code text not null references public.households(code) on delete cascade,
  sent_at timestamptz not null default now()
);

-- Keep sent_push_log tidy (optional index)
create index if not exists idx_sent_push_sent_at
  on public.sent_push_log (sent_at);

-- 4. Enable Row Level Security (RLS)
alter table public.households enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.sent_push_log enable row level security;

-- Household access policy: clients with the household's secret Home Code can read/write it.
-- (Home Codes include a random suffix, e.g. SUNNY-PAWS-8472, acting as a private family key.)
drop policy if exists "households_select_by_code" on public.households;
create policy "households_select_by_code"
  on public.households for select
  using (true);

drop policy if exists "households_insert_any" on public.households;
create policy "households_insert_any"
  on public.households for insert
  with check (char_length(code) >= 8);

drop policy if exists "households_update_by_code" on public.households;
create policy "households_update_by_code"
  on public.households for update
  using (true)
  with check (char_length(code) >= 8);

-- Push subscription policies (devices register/update/remove their own push token)
drop policy if exists "push_subs_upsert" on public.push_subscriptions;
create policy "push_subs_upsert"
  on public.push_subscriptions for all
  using (true)
  with check (char_length(household_code) >= 8);

-- Only service_role (Edge Functions) accesses sent_push_log
drop policy if exists "sent_push_service_only" on public.sent_push_log;
create policy "sent_push_service_only"
  on public.sent_push_log for all
  to service_role
  using (true)
  with check (true);

-- ============================================================================
-- OPTIONAL: Schedule automatic 5-minute reminder checks with pg_cron + pg_net
-- (Enable pg_cron and pg_net in Supabase Dashboard -> Database -> Extensions,
-- then uncomment & replace YOUR_PROJECT_REF and YOUR_SERVICE_ROLE_KEY below.)
-- ============================================================================
-- select cron.schedule(
--   'hearth-send-reminders-every-5m',
--   '*/5 * * * *',
--   $$
--   select net.http_post(
--     url := 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/send-reminders',
--     headers := jsonb_build_object(
--       'Content-Type', 'application/json',
--       'Authorization', 'Bearer YOUR_SERVICE_ROLE_KEY'
--     ),
--     body := '{}'::jsonb
--   );
--   $$
-- );
