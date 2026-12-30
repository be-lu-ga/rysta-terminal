-- Rysta 的数字终端云端存档。
-- 在 Supabase SQL Editor 中执行；可重复应用。
begin;

create table if not exists public.snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  revision bigint not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 兼容旧表：0 在客户端表示云端还没有存档。
drop trigger if exists snapshots_updated_at on public.snapshots;
alter table public.snapshots
  alter column data drop default,
  alter column revision set default 1,
  alter column created_at set default now(),
  alter column updated_at set default now();
update public.snapshots set revision = 1 where revision = 0;

create or replace function public.set_snapshots_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (tg_op = 'INSERT' and new.revision <> 1)
     or (tg_op = 'UPDATE' and new.revision <> old.revision + 1) then
    raise exception 'Invalid snapshot revision' using errcode = '23514';
  end if;
  new.updated_at = clock_timestamp();
  return new;
end;
$$;

revoke execute on function public.set_snapshots_updated_at() from public, anon, authenticated;
create trigger snapshots_updated_at
before insert or update on public.snapshots
for each row execute function public.set_snapshots_updated_at();

alter table public.snapshots enable row level security;
revoke all on table public.snapshots from public, anon, authenticated;
grant select, insert (user_id, data, revision), update (user_id, data, revision)
on table public.snapshots to authenticated;

-- Supabase 的匿名登录也使用 authenticated 角色。
drop policy if exists snapshots_permanent_only on public.snapshots;
create policy snapshots_permanent_only
on public.snapshots as restrictive for all
to authenticated
using ((select auth.jwt() ->> 'is_anonymous') is distinct from 'true');

drop policy if exists snapshots_select_own on public.snapshots;
create policy snapshots_select_own
on public.snapshots for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists snapshots_insert_own on public.snapshots;
create policy snapshots_insert_own
on public.snapshots for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists snapshots_update_own on public.snapshots;
create policy snapshots_update_own
on public.snapshots for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

commit;
