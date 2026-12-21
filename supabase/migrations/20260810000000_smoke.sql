-- Smoke migration: validates that migrations apply to the local database.
-- Real schema decisions come with the product features.
create table if not exists public.foundation_smoke (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now()
);

alter table public.foundation_smoke enable row level security;
