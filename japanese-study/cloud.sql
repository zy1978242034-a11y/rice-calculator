-- Optional Supabase storage. Run once in the owner's project.
create table if not exists public.hiyori (
  owner uuid primary key references auth.users(id) on delete cascade,
  records jsonb not null default '{}'::jsonb
);
alter table public.hiyori enable row level security;
revoke all on public.hiyori from anon, authenticated;
grant select, insert, update on public.hiyori to authenticated;
drop policy if exists own_study on public.hiyori;
create policy own_study on public.hiyori for all to authenticated
  using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
create or replace function public.hiyori_merge(batch jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  insert into public.hiyori as h(owner,records)
  values ((select auth.uid()),batch)
  on conflict (owner) do update set records = h.records || excluded.records
  returning records;
$$;
revoke execute on function public.hiyori_merge(jsonb) from public,anon;
grant execute on function public.hiyori_merge(jsonb) to authenticated;
