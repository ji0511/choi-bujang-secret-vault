create table if not exists public.device_approvals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  device_id text not null check (device_id ~ '^[0-9a-f]{16}$'),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'denied')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (owner_id, device_id)
);

alter table public.device_approvals enable row level security;

revoke all on table public.device_approvals from public, anon, authenticated;
grant select, insert, update on table public.device_approvals to service_role;
