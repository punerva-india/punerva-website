-- PUNERVA AI Studio — Phase 1 database foundation
-- Run in Supabase SQL Editor for the existing PUNERVA project.
-- Reuses the existing public.is_admin() authorization RPC.
-- Never add the service_role key to browser code.

create table if not exists public.studio_work_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  item_type text not null check (item_type in ('caption','reel','post','story','carousel','campaign','report','other')),
  status text not null default 'draft' check (status in ('draft','in_review','approved','rejected','published','archived')),
  payload jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users(id) on delete restrict,
  assigned_to uuid references auth.users(id) on delete set null,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint studio_approval_consistency check (
    (status not in ('approved','published') and approved_at is null and approved_by is null)
    or (status in ('approved','published') and approved_at is not null and approved_by is not null)
  ),
  constraint studio_published_timestamp check (status <> 'published' or published_at is not null)
);

create table if not exists public.studio_activity (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  work_item_id uuid references public.studio_work_items(id) on delete cascade,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists studio_work_items_status_created_idx
  on public.studio_work_items(status, created_at desc);
create index if not exists studio_work_items_assigned_idx
  on public.studio_work_items(assigned_to, created_at desc);
create index if not exists studio_activity_created_idx
  on public.studio_activity(created_at desc);

alter table public.studio_work_items enable row level security;
alter table public.studio_activity enable row level security;

drop policy if exists "Studio admins can manage work items" on public.studio_work_items;
create policy "Studio admins can manage work items"
  on public.studio_work_items for all
  to authenticated
  using ((select public.is_admin()) = true)
  with check ((select public.is_admin()) = true);

drop policy if exists "Studio admins can read activity" on public.studio_activity;
create policy "Studio admins can read activity"
  on public.studio_activity for select
  to authenticated
  using ((select public.is_admin()) = true);

drop policy if exists "Studio admins can add activity" on public.studio_activity;
create policy "Studio admins can add activity"
  on public.studio_activity for insert
  to authenticated
  with check ((select public.is_admin()) = true);

create or replace function public.studio_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists studio_work_items_updated_at on public.studio_work_items;
create trigger studio_work_items_updated_at
before update on public.studio_work_items
for each row execute function public.studio_set_updated_at();

-- Publishing guard: only approved items may transition to published.
create or replace function public.studio_guard_publishing()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'published' then
    if old.status <> 'approved' then
      raise exception 'Only an approved work item can be published.';
    end if;
    new.published_at = coalesce(new.published_at, now());
  elsif new.status = 'approved' and old.status <> 'approved' then
    new.approved_by = auth.uid();
    new.approved_at = now();
    new.published_at = null;
  elsif new.status not in ('approved','published') then
    new.approved_by = null;
    new.approved_at = null;
    new.published_at = null;
  end if;
  return new;
end;
$$;

drop trigger if exists studio_guard_publishing on public.studio_work_items;
create trigger studio_guard_publishing
before update on public.studio_work_items
for each row execute function public.studio_guard_publishing();
