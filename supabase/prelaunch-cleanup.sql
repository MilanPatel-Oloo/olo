-- Before the Play Store launch: remove the sample ads and sample trader reports.
-- Run once in Supabase → SQL Editor. All or nothing. Safe to re-run.
--
-- Removes:
--   * the sample ads (ids starting c3000000-), with their chats, messages,
--     saves, boosts, reports and notifications; reviews on them are kept and
--     lose their link to the ad (same as the admin panel's Delete)
--   * the sample trader reports (GST numbers starting 24DEMO)
-- Keeps every real user's ads, all accounts, categories and banners.
-- Also renames "Oloo+" to "Olo" in the default profile name and banner titles.
--
-- Run the PREVIEW block first to see what will go.

-- ---------- PREVIEW (read only) ----------
select 'sample ads' as what, count(*) from listings where id::text like 'c3000000-%'
union all
select 'sample trader reports', count(*) from trader_reports where gst_number like '24DEMO%';

-- ---------- CLEANUP ----------
begin;

create temp table oloo_sample_ads on commit drop as
select id from listings where id::text like 'c3000000-%';

create temp table oloo_sample_chats on commit drop as
select id from chats where listing_id in (select id from oloo_sample_ads);

delete from messages       where chat_id in (select id from oloo_sample_chats);
delete from chats          where id in (select id from oloo_sample_chats);
delete from saved_listings where listing_id in (select id from oloo_sample_ads);
delete from boosts         where listing_id in (select id from oloo_sample_ads);
delete from reports        where target_type = 'listing' and target_id in (select id from oloo_sample_ads);
delete from notifications  where related_id in (select id::text from oloo_sample_ads);
update reviews set listing_id = null where listing_id in (select id from oloo_sample_ads);
delete from listings       where id in (select id from oloo_sample_ads);

delete from trader_reports where gst_number like '24DEMO%';

-- The app is now called "Olo": the name given to an account with no name.
alter table profiles alter column name set default 'Olo User';
update profiles set name = 'Olo User' where name = 'Oloo+ User';
update banners set title = replace(title, 'Oloo+', 'Olo') where title like '%Oloo+%';
update banners set title_i18n = replace(title_i18n::text, 'Oloo+', 'Olo')::jsonb where title_i18n::text like '%Oloo+%';

commit;

-- ---------- CHECK: both counts should be 0 ----------
select 'sample ads left' as what, count(*) from listings where id::text like 'c3000000-%'
union all
select 'sample trader reports left', count(*) from trader_reports where gst_number like '24DEMO%';
