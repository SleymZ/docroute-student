-- Open beta (relaunch, 2026-12-23): everything on the site is free, so
-- every signed-in account may save to My route. The free Plus month ended on
-- 18 December and nobody could buy Plus, which left saving closed for all.
--
-- Nothing is removed: account_plans and payments stay. When Plus goes on
-- sale, set OPEN_BETA = false in src/lib/access.ts and restore the plan
-- check from migration 20261105120000_account_plans.sql in a new migration.
create or replace function public.has_plus()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null;
$$;

revoke all on function public.has_plus() from public;
revoke all on function public.has_plus() from anon;
grant execute on function public.has_plus() to authenticated;

notify pgrst, 'reload schema';
