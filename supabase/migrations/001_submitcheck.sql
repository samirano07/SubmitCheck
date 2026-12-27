begin;
create table if not exists public.submitcheck_reports (
 id uuid primary key default gen_random_uuid(),
 owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 title text not null check (char_length(title) between 1 and 255),
 score smallint not null check (score between 0 and 100),
 report jsonb not null check (jsonb_typeof(report)='object' and octet_length(report::text)<=2000000)
);
create index if not exists submitcheck_owner_time on public.submitcheck_reports(owner,created_at desc);
alter table public.submitcheck_reports enable row level security;
revoke all on public.submitcheck_reports from anon, authenticated, public;
grant select,delete on public.submitcheck_reports to authenticated;
grant insert(title,score,report) on public.submitcheck_reports to authenticated;
drop policy if exists own_reports on public.submitcheck_reports;
create policy own_reports on public.submitcheck_reports for all to authenticated
using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);

-- Limit paid evaluations per signed-in account. No document contents here.
create table if not exists public.submitcheck_usage (
 owner uuid primary key references auth.users(id) on delete cascade,
 day date not null, uses integer not null
);
alter table public.submitcheck_usage enable row level security;
revoke all on public.submitcheck_usage from anon,authenticated,public;
create or replace function public.submitcheck_claim() returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then return false; end if;
 insert into public.submitcheck_usage as u (owner,day,uses) values (auth.uid(),current_date,1)
 on conflict(owner) do update set day=current_date, uses=case when u.day=current_date then u.uses+1 else 1 end
 where u.day<>current_date or u.uses<10;
 return found;
end;
$$;
revoke all on function public.submitcheck_claim() from public, anon;
grant execute on function public.submitcheck_claim() to authenticated;
commit;
