create table if not exists public.repositories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  name text not null check (char_length(name) between 1 and 100),
  description text not null default '',
  visibility text not null default 'private' check (visibility in ('private','public')),
  created_at timestamptz not null default now()
);
alter table public.repositories enable row level security;
create policy "Repositories visible to owner or public" on public.repositories for select to authenticated using (owner_id = auth.uid() or visibility = 'public');
create policy "Owners create repositories" on public.repositories for insert to authenticated with check (owner_id = auth.uid());
create policy "Owners update repositories" on public.repositories for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Owners delete repositories" on public.repositories for delete to authenticated using (owner_id = auth.uid());

-- Prevent users from elevating their own profile role through the profile update policy.
create or replace function public.prevent_profile_role_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.role is distinct from old.role then
    raise exception 'Profile roles can only be changed by a trusted administrator';
  end if;
  return new;
end;
$$;
drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role before update on public.profiles for each row execute function public.prevent_profile_role_change();
