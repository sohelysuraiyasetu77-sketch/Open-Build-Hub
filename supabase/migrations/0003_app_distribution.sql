create table if not exists public.published_apps (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) between 3 and 60),
  name text not null check (char_length(name) between 1 and 100),
  description text not null default '' check (char_length(description) <= 5000),
  languages text[] not null default array['en'],
  privacy_url text,
  support_email text,
  developer_name text,
  status text not null default 'draft' check (status in ('draft','pending_review','published','suspended','unpublished')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.app_releases (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.published_apps(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  version_name text not null check (char_length(version_name) between 1 and 40),
  version_code integer not null check (version_code > 0),
  release_notes text not null default '' check (char_length(release_notes) <= 5000),
  package_id text not null check (package_id ~ '^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$'),
  artifact_path text not null,
  artifact_kind text not null check (artifact_kind in ('apk','aab')),
  file_size bigint not null check (file_size > 0 and file_size <= 104857600),
  sha256 text not null check (sha256 ~ '^[a-f0-9]{64}$'),
  signature_status text not null default 'unverified' check (signature_status in ('unverified','verified','invalid')),
  scan_status text not null default 'not_scanned' check (scan_status in ('not_scanned','pending','clean','flagged')),
  status text not null default 'draft' check (status in ('draft','pending_review','published','suspended')),
  created_at timestamptz not null default now(),
  unique(app_id, version_code)
);
create table if not exists public.app_download_events (
  id bigint generated always as identity primary key,
  app_id uuid not null references public.published_apps(id) on delete cascade,
  release_id uuid not null references public.app_releases(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.published_apps enable row level security;
alter table public.app_releases enable row level security;
alter table public.app_download_events enable row level security;
create policy "Owners read their apps and public published apps" on public.published_apps for select to authenticated using (owner_id = auth.uid() or status = 'published');
create policy "Anyone can read published apps" on public.published_apps for select to anon using (status = 'published');
create policy "Owners create apps" on public.published_apps for insert to authenticated with check (owner_id = auth.uid() and status = 'draft');
create policy "Owners update non-published app metadata" on public.published_apps for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid() and status in ('draft','pending_review','unpublished'));
create policy "Owners delete own app listings" on public.published_apps for delete to authenticated using (owner_id = auth.uid() and status <> 'published');
create policy "Owners read own releases or published releases" on public.app_releases for select to authenticated using (owner_id = auth.uid() or status = 'published');
create policy "Anyone can read published releases" on public.app_releases for select to anon using (status = 'published');
create policy "Owners add draft releases" on public.app_releases for insert to authenticated with check (owner_id = auth.uid() and status = 'draft' and exists (select 1 from public.published_apps a where a.id = app_id and a.owner_id = auth.uid()));
create policy "Owners update own draft releases" on public.app_releases for update to authenticated using (owner_id = auth.uid() and status = 'draft') with check (owner_id = auth.uid() and status = 'draft');
create policy "Owners delete own draft releases" on public.app_releases for delete to authenticated using (owner_id = auth.uid() and status = 'draft');
create index if not exists app_release_public_lookup on public.app_releases(app_id, status, version_code desc);
create index if not exists app_download_analytics_lookup on public.app_download_events(app_id, created_at desc);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('app-artifacts', 'app-artifacts', false, 104857600, array['application/vnd.android.package-archive','application/octet-stream'])
on conflict (id) do update set public = false, file_size_limit = 104857600, allowed_mime_types = excluded.allowed_mime_types;
create policy "Users upload app artifacts to own folder" on storage.objects for insert to authenticated with check (bucket_id = 'app-artifacts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users read own app artifacts" on storage.objects for select to authenticated using (bucket_id = 'app-artifacts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users remove own app artifacts" on storage.objects for delete to authenticated using (bucket_id = 'app-artifacts' and (storage.foldername(name))[1] = auth.uid()::text);
