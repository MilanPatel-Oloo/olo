-- Oloo+ home screen banner carousel.
-- Run once in Supabase → SQL Editor. Safe to re-run.
--
-- 1. Lets admins upload banner photos from the admin panel ("Choose from
--    gallery") into the public "banners" storage bucket. The bucket existed
--    but had no upload policy, so uploads were refused.
-- 2. Adds 4 sample banners so the home carousel has something to show.
--    Replace/hide them any time in Admin → Manage Banners.
-- 3. Gives those sample banners Hindi + Gujarati titles. Already ran an
--    older version of this file? Just run it again.

begin;

-- ---------- 1. Storage policies for the "banners" bucket ----------
-- The bucket is public, so anyone can view the images by URL; only admins
-- may add, replace or delete files.
drop policy if exists oloo_banners_insert on storage.objects;
drop policy if exists oloo_banners_update on storage.objects;
drop policy if exists oloo_banners_delete on storage.objects;

create policy oloo_banners_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'banners' and public.is_admin());

create policy oloo_banners_update on storage.objects
  for update to authenticated
  using (bucket_id = 'banners' and public.is_admin());

create policy oloo_banners_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'banners' and public.is_admin());

-- ---------- 2. Sample banners ----------
-- Skips any row whose image is already in the table, so re-running doesn't
-- duplicate. A banner links to its category only if that category exists.
insert into public.banners (image_url, title, link_type, link_target, "order", is_active)
select s.image_url, s.title,
       case when c.id is not null then 'category' else 'none' end,
       c.id,
       s.ord, true
from (values
  ('https://images.pexels.com/photos/3738088/pexels-photo-3738088.jpeg?auto=compress&cs=tinysrgb&w=1280',
   'Stitching Machines for Every Workshop', 'stitching-machine', 1),
  ('https://images.pexels.com/photos/1145434/pexels-photo-1145434.jpeg?auto=compress&cs=tinysrgb&w=1280',
   'Explore Weaving & Industrial Machines', 'weaving-machine', 2),
  ('https://images.pexels.com/photos/5698851/pexels-photo-5698851.jpeg?auto=compress&cs=tinysrgb&w=1280',
   'Embroidery Machines — Best Deals in Surat', 'embroidery-machine', 3),
  ('https://images.pexels.com/photos/4481258/pexels-photo-4481258.jpeg?auto=compress&cs=tinysrgb&w=1280',
   'Sell Your Old Machine on Oloo+', null, 4)
) as s(image_url, title, category_id, ord)
left join public.categories c on c.id = s.category_id
where not exists (select 1 from public.banners b where b.image_url = s.image_url);

-- ---------- 3. Hindi + Gujarati titles for the sample banners ----------
-- The app shows title_i18n in the user's language (English falls back to
-- title). Only fills banners whose translations are still blank, so titles
-- an admin typed in the panel are never overwritten. Column comes from
-- translations.sql; added here too in case that hasn't been run.
alter table public.banners add column if not exists title_i18n jsonb not null default '{}'::jsonb;

update public.banners b
set title_i18n = s.tr
from (values
  ('https://images.pexels.com/photos/3738088/pexels-photo-3738088.jpeg?auto=compress&cs=tinysrgb&w=1280',
   '{"hi": "हर वर्कशॉप के लिए सिलाई मशीनें", "gu": "દરેક વર્કશોપ માટે સિલાઈ મશીનો"}'::jsonb),
  ('https://images.pexels.com/photos/1145434/pexels-photo-1145434.jpeg?auto=compress&cs=tinysrgb&w=1280',
   '{"hi": "बुनाई और इंडस्ट्रियल मशीनें देखें", "gu": "વણાટ અને ઇન્ડસ્ટ્રિયલ મશીનો જુઓ"}'::jsonb),
  ('https://images.pexels.com/photos/5698851/pexels-photo-5698851.jpeg?auto=compress&cs=tinysrgb&w=1280',
   '{"hi": "एम्ब्रॉयडरी मशीनें — सूरत में बेस्ट डील", "gu": "એમ્બ્રોઇડરી મશીનો — સુરતમાં બેસ્ટ ડીલ"}'::jsonb),
  ('https://images.pexels.com/photos/4481258/pexels-photo-4481258.jpeg?auto=compress&cs=tinysrgb&w=1280',
   '{"hi": "अपनी पुरानी मशीन Oloo+ पर बेचें", "gu": "તમારું જૂનું મશીન Oloo+ પર વેચો"}'::jsonb)
) as s(image_url, tr)
where b.image_url = s.image_url
  and coalesce(b.title_i18n, '{}'::jsonb) = '{}'::jsonb;

commit;

-- Check:
--   select "order", title, title_i18n, link_type, link_target, is_active from public.banners order by "order";
