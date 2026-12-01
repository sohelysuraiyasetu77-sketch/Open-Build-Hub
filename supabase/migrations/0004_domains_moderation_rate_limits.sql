create table if not exists public.app_domains (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.published_apps(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  hostname text not null unique,
  verification_token text not null,
  dns_verified_at timestamptz,
  https_verified_at timestamptz,
  status text not null default 'pending' check (status in ('pending','dns_verified','active','failed','suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (hostname = lower(hostname))
);
create table if not exists public.app_moderation_audit (
  id bigint generated always as identity primary key,
  actor_id uuid not null references auth.users(id),
  action text not null,
  app_id uuid references public.published_apps(id) on delete set null,
  release_id uuid references public.app_releases(id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.app_domains enable row level security;
alter table public.app_moderation_audit enable row level security;
create policy "Owners read their domains" on public.app_domains for select to authenticated using (owner_id = auth.uid());
create policy "Owners request domains for their apps" on public.app_domains for insert to authenticated with check (owner_id = auth.uid() and status = 'pending' and exists (select 1 from public.published_apps a where a.id = app_id and a.owner_id = auth.uid()));
-- Domain status and ownership verification can only be updated by server-side privileged verification.
create index if not exists app_domains_owner_idx on public.app_domains(owner_id, app_id);
create index if not exists moderation_audit_recent_idx on public.app_moderation_audit(created_at desc);

create or replace function public.consume_app_download_rate_limit(p_app_id uuid, p_release_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  recent_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_app_id::text || ':' || p_release_id::text, 0));
  select count(*) into recent_count from public.app_download_events
    where app_id = p_app_id and release_id = p_release_id and created_at > now() - interval '1 minute';
  if recent_count >= 30 then return false; end if;
  insert into public.app_download_events(app_id, release_id) values (p_app_id, p_release_id);
  return true;
end;
$$;
revoke all on function public.consume_app_download_rate_limit(uuid, uuid) from public, anon, authenticated;
grant execute on function public.consume_app_download_rate_limit(uuid, uuid) to service_role;
