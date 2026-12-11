-- Multi-language data (English / Hindi / Gujarati).
-- Run once in Supabase → SQL Editor. Safe to re-run.
--
-- Admin content: the admin panel stores hand-entered Hindi/Gujarati next to
-- the English text, e.g. name_i18n = {"hi": "भारी मशीनरी", "gu": "ભારે મશીનરી"}.
-- Subcategories and filter fields live in jsonb already, so their
-- translations (nameI18n / labelI18n / optionsI18n) need no new column.
--
-- Listings: the translate-listing edge function fills
-- translations = {"hi": {"title": …, "description": …}, "gu": {…}, "en": {…}}
-- with every language except the one the seller wrote in. Only the service
-- role writes it — sellers have no column grant for it.

alter table public.categories add column if not exists name_i18n    jsonb not null default '{}'::jsonb;
alter table public.banners    add column if not exists title_i18n   jsonb not null default '{}'::jsonb;
alter table public.listings   add column if not exists translations jsonb not null default '{}'::jsonb;
