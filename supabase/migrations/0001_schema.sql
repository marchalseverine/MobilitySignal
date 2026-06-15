-- Mobility Signal Intelligence — schema migration
-- Creates core tables, enables RLS, and adds policies.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists partnerships (
  id text primary key,
  oem text not null,
  tech_partner text default '',
  type text default '',
  region text default '',
  year int,
  status text default '',
  description text default '',
  signal text default '',
  source text default '',
  created_at timestamptz default now()
);

create table if not exists signals (
  id bigint generated always as identity primary key,
  title text not null,
  source text,
  time text,
  classification text,
  tags text[] default '{}',
  summary text,
  impact text,
  url text,
  provider text,
  created_at timestamptz default now()
);

create table if not exists agent_runs (
  run_id text primary key,
  watchlist_id text,
  watchlist_name text,
  start_time timestamptz,
  end_time timestamptz,
  duration_ms int,
  status text,
  signals_evaluated int,
  signals_selected int,
  min_signals_target int,
  delivery_results jsonb default '[]',
  brief text,
  brief_preview text,
  error text,
  created_at timestamptz default now()
);

create table if not exists watchlists (
  id text primary key,
  name text,
  active boolean default false,
  schedule text,
  schedule_preset text,
  queries text[] default '{}',
  filters jsonb default '{}',
  delivery jsonb default '{}',
  created_at timestamptz default now()
);

create table if not exists pending_partnerships (
  id text primary key,
  oem text,
  tech_partner text default '',
  type text default '',
  region text default '',
  year int,
  status text default '',
  description text default '',
  signal text default '',
  source text default '',
  confidence numeric default 0.7,
  source_title text,
  source_url text,
  dedup_key text,
  created_at timestamptz default now()
);

create table if not exists scanned_urls (
  url text primary key,
  scanned_at timestamptz default now()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

create index if not exists agent_runs_created_at_desc_idx on agent_runs (created_at desc);
create index if not exists signals_created_at_desc_idx on signals (created_at desc);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table partnerships         enable row level security;
alter table signals              enable row level security;
alter table agent_runs           enable row level security;
alter table watchlists           enable row level security;
alter table pending_partnerships enable row level security;
alter table scanned_urls         enable row level security;

-- ---------------------------------------------------------------------------
-- Public SELECT policies (anon + authenticated) on all six tables
-- ---------------------------------------------------------------------------

create policy "partnerships_select_public" on partnerships
  for select to anon, authenticated using (true);

create policy "signals_select_public" on signals
  for select to anon, authenticated using (true);

create policy "agent_runs_select_public" on agent_runs
  for select to anon, authenticated using (true);

create policy "watchlists_select_public" on watchlists
  for select to anon, authenticated using (true);

create policy "pending_partnerships_select_public" on pending_partnerships
  for select to anon, authenticated using (true);

create policy "scanned_urls_select_public" on scanned_urls
  for select to anon, authenticated using (true);

-- DEMO: the UI exposes a "reset scanned URLs" admin action, so anon DELETE is
-- allowed on this throwaway dedup table. Rows are otherwise written only by the
-- enrich-scan Edge Function (service_role).
create policy "scanned_urls_delete_anon" on scanned_urls
  for delete to anon using (true);

-- ---------------------------------------------------------------------------
-- Anon write policies (INSERT / UPDATE / DELETE)
-- DEMO: anon writes allowed because this is a public portfolio demo with
-- throwaway data. In production, gate writes behind authenticated policies.
-- Applies to: partnerships, pending_partnerships, watchlists.
-- signals and agent_runs intentionally have NO anon write policies — they are
-- written only by Edge Functions using the service_role key, which bypasses RLS.
-- ---------------------------------------------------------------------------

-- partnerships
create policy "partnerships_insert_anon" on partnerships
  for insert to anon with check (true);
create policy "partnerships_update_anon" on partnerships
  for update to anon using (true) with check (true);
create policy "partnerships_delete_anon" on partnerships
  for delete to anon using (true);

-- pending_partnerships
create policy "pending_partnerships_insert_anon" on pending_partnerships
  for insert to anon with check (true);
create policy "pending_partnerships_update_anon" on pending_partnerships
  for update to anon using (true) with check (true);
create policy "pending_partnerships_delete_anon" on pending_partnerships
  for delete to anon using (true);

-- watchlists
create policy "watchlists_insert_anon" on watchlists
  for insert to anon with check (true);
create policy "watchlists_update_anon" on watchlists
  for update to anon using (true) with check (true);
create policy "watchlists_delete_anon" on watchlists
  for delete to anon using (true);
