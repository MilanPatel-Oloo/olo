-- Email/mobile + password auth (replaces phone OTP).
-- Run once in Supabase → SQL Editor. Safe to re-run.
--
-- Signup step 1 calls this before moving on, so a duplicate email or mobile
-- number is reported straight away. Returns only two booleans, never row data.
-- p_phone is E.164 ("+919876543210"); auth.users stores it without the "+".

create or replace function public.check_signup_availability(p_email text, p_phone text)
returns table (email_taken boolean, phone_taken boolean)
language sql
stable
security definer
set search_path = public, auth
as $$
  select
    exists (select 1 from auth.users u where lower(u.email) = lower(btrim(p_email)))
      or exists (select 1 from public.profile_private pp where lower(pp.email) = lower(btrim(p_email))),
    exists (select 1 from auth.users u where u.phone = ltrim(btrim(p_phone), '+'))
      or exists (select 1 from public.profile_private pp
                 where ltrim(pp.phone, '+') = ltrim(btrim(p_phone), '+'));
$$;

revoke all on function public.check_signup_availability(text, text) from public;
grant execute on function public.check_signup_availability(text, text) to anon, authenticated;
