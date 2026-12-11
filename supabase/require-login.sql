-- Require a logged-in user (valid JWT) for every table and RPC.
-- Run once in Supabase → SQL Editor, AFTER password-auth.sql. Safe to re-run.
--
-- Before this, the anon role (no JWT) could read listings, profiles,
-- categories, reviews, banners and boost_plans. Afterwards anon can only call
-- check_signup_availability (signup step 1). Signup itself goes through the
-- create-account edge function, which uses the service role.
--
-- Not covered: files in the PUBLIC storage buckets (avatars, banners,
-- listing-photos) stay reachable by their public URL.

-- 1. Read policies: anon → authenticated only -------------------------------
drop policy if exists oloo_banners_read_anon  on public.banners;
drop policy if exists oloo_listings_read_anon on public.listings;

alter policy oloo_boost_plans_read on public.boost_plans to authenticated;
alter policy oloo_categories_read  on public.categories  to authenticated;
alter policy oloo_profiles_read    on public.profiles    to authenticated;
alter policy oloo_reviews_read     on public.reviews     to authenticated;
alter policy "public read health"  on public.health      to authenticated;

-- 2. Table grants -----------------------------------------------------------
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges for role postgres in schema public revoke all on tables    from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;

-- health had every privilege for authenticated, including TRUNCATE (which RLS
-- does not cover). Logged-in users only need to read it.
revoke insert, update, delete, truncate, references, trigger on public.health from authenticated;

-- 3. Functions --------------------------------------------------------------
-- Postgres lets PUBLIC (which includes anon) execute every new function.
-- Take that away, but first grant authenticated/service_role explicitly
-- whatever they could already execute, so logged-in behaviour is unchanged.
do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind = 'f'
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') -- skip extension functions
  loop
    if has_function_privilege('authenticated', f, 'execute') then
      execute format('grant execute on function %s to authenticated', f);
    end if;
    if has_function_privilege('service_role', f, 'execute') then
      execute format('grant execute on function %s to service_role', f);
    end if;
    execute format('revoke execute on function %s from public, anon', f);
  end loop;
end $$;

alter default privileges for role postgres in schema public revoke execute on functions from public, anon;

-- The one RPC that must work before login.
grant execute on function public.check_signup_availability(text, text) to anon;
