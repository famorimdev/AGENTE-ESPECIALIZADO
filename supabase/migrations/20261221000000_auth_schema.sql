-- Auth foundation: users, sessions and single-use tokens.
-- Authentication is custom (bcrypt + opaque tokens); Supabase is only the database.
-- Tokens are stored as SHA-256 hashes, never in plain text.

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text not null,
  email text not null,
  password_hash text not null,
  email_confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint users_email_normalized check (email = lower(btrim(email)))
);

-- Case-insensitive uniqueness (emails are also normalized by the application).
create unique index if not exists users_email_lower_key on public.users (lower(email));

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  user_agent text,
  ip text,
  created_at timestamptz not null default now()
);

-- At most one active (non-revoked) session per user, enforced atomically by the database.
create unique index if not exists sessions_one_active_per_user
  on public.sessions (user_id)
  where revoked_at is null;

create table if not exists public.auth_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  type text not null check (type in ('email_confirmation', 'password_reset')),
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists auth_tokens_user_id_type_idx on public.auth_tokens (user_id, type);

-- The API connects directly as the database owner (bypasses RLS); this blocks PostgREST/anon access.
alter table public.users enable row level security;
alter table public.sessions enable row level security;
alter table public.auth_tokens enable row level security;
