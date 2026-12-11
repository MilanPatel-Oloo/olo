-- Oloo+ Trader Reports: users report complaints (payment delays, bad work…)
-- or good experiences about a company, identified by its GST number. Other
-- users search by GST number or company name to see them.
-- Run once in Supabase → SQL Editor. Safe to re-run.

begin;

create table if not exists public.trader_reports (
  id           uuid primary key default gen_random_uuid(),
  -- Deleting an account (delete-account.sql deletes the profile) removes
  -- that user's reports too.
  reporter_id  uuid not null references public.profiles(id) on delete cascade,
  company_name text not null check (char_length(btrim(company_name)) between 2 and 120),
  -- Stored normalized (uppercase letters/digits only). Only length is
  -- enforced, no GST format rules — see trader_reports_gst_check below.
  gst_number   text not null,
  rating       int  not null check (rating between 1 and 5),
  -- Keep in sync with TRADER_TAGS in frontend/src/lib/traderReports.ts.
  tags         text[] not null check (
                 cardinality(tags) >= 1 and tags <@ array[
                   'payment_delay', 'payment_not_paid', 'bad_quality', 'late_delivery',
                   'rude_behaviour', 'fraud', 'on_time_payment', 'good_quality',
                   'good_behaviour', 'other'
                 ]::text[]),
  description  text not null default '' check (char_length(description) <= 1000),
  created_at   timestamptz not null default now(),
  -- "Other" needs a written description.
  constraint trader_reports_other_needs_text
    check (not ('other' = any(tags)) or char_length(btrim(description)) >= 5),
  -- One report per user per company, so one person can't flood a GST.
  constraint trader_reports_one_per_user unique (reporter_id, gst_number)
);

-- GST rule: letters/digits, at least 15. Dropped and re-added so re-running
-- this file also replaces the stricter GST-format check from the first version.
alter table public.trader_reports drop constraint if exists trader_reports_gst_number_check;
alter table public.trader_reports drop constraint if exists trader_reports_gst_check;
alter table public.trader_reports add constraint trader_reports_gst_check
  check (gst_number ~ '^[0-9A-Z]{15,}$');

create index if not exists trader_reports_gst_idx     on public.trader_reports (gst_number text_pattern_ops);
create index if not exists trader_reports_created_idx on public.trader_reports (created_at desc);

alter table public.trader_reports enable row level security;

-- Who filed a report must stay private (a reported trader could otherwise
-- look the reporter up in profiles). So users never read the table: they
-- read trader_reports_feed below, which only says whether a report is theirs.
-- This policy just lets DELETE … WHERE id = … find rows; users only get
-- SELECT on the id column (grants at the bottom).
drop policy if exists oloo_trader_reports_read on public.trader_reports;
create policy oloo_trader_reports_read on public.trader_reports
  for select to authenticated using (true);

-- Users file reports as themselves; banned/suspended users can't.
drop policy if exists oloo_trader_reports_insert on public.trader_reports;
create policy oloo_trader_reports_insert on public.trader_reports
  for insert to authenticated
  with check (reporter_id = auth.uid() and public.is_active_user());

-- Users can delete their own report; admins can delete any (moderation).
drop policy if exists oloo_trader_reports_delete on public.trader_reports;
create policy oloo_trader_reports_delete on public.trader_reports
  for delete to authenticated
  using (reporter_id = auth.uid() or public.is_admin());

revoke all on public.trader_reports from anon, authenticated;
grant select (id) on public.trader_reports to authenticated;
grant insert (reporter_id, company_name, gst_number, rating, tags, description)
  on public.trader_reports to authenticated;
grant delete on public.trader_reports to authenticated;

-- Read-only feed for the app. Runs with the owner's rights (not the
-- caller's), which is what lets it hide reporter_id; every report is public
-- to logged-in users anyway, so no row filtering is lost. auth.uid() is
-- still the caller's, so is_mine is correct.
create or replace view public.trader_reports_feed as
  select id, company_name, gst_number, rating, tags, description, created_at,
         coalesce(reporter_id = auth.uid(), false) as is_mine
  from public.trader_reports;

revoke all on public.trader_reports_feed from anon, authenticated;
grant select on public.trader_reports_feed to authenticated;

commit;

-- Check:
--   select gst_number, company_name, rating, tags from public.trader_reports order by created_at desc limit 20;
