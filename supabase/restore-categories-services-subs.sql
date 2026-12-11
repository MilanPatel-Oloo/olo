-- Restore the previous categories, with the 6 services as SUBCATEGORIES of
-- "Services". Run once in Supabase → SQL Editor. Safe to re-run.
--
-- Works whether or not services-as-categories.sql was run:
--   * If it was (Services deleted, 6 main categories, others hidden):
--       - "Services" is created again, in its old spot (before Heavy Machinery)
--       - every hidden category is shown again
--       - ads in the 6 main categories move back into Services, under the
--         matching subcategory; banners pointing at them point at Services
--       - the 6 main categories are deleted
--   * Either way, Services ends up with exactly these subcategories:
--       Crane, Engineer, Electrician, Thread Traders, Fusing & Roll Polish, Other Traders
--     and Services ads under any other subcategory move to Other Traders.
--
-- If the Supabase editor warns about a table without RLS, that is the
-- temporary helper table (deleted automatically) — choose "Run without RLS".

begin;

-- The 6 services.
drop table if exists pg_temp.oloo_subs;
create temp table oloo_subs (ord int, id text, name text, hi text, gu text, image_url text);
insert into oloo_subs values
  (1, 'crane',              'Crane',                'क्रेन',                   'ક્રેન',
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cb/Mobile_crane_lifting_precast_concrete_walls_for_the_constrution_of_a_three-storey_international_style_hotel.jpg/960px-Mobile_crane_lifting_precast_concrete_walls_for_the_constrution_of_a_three-storey_international_style_hotel.jpg'),
  (2, 'engineer',           'Engineer',             'इंजीनियर',                'એન્જિનિયર',
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7f/Royal_Engineers_Preparing_Site_for_Bridge_Buidling_in_Afghanistan_MOD_45153761.jpg/960px-Royal_Engineers_Preparing_Site_for_Bridge_Buidling_in_Afghanistan_MOD_45153761.jpg'),
  (3, 'electrician',        'Electrician',          'इलेक्ट्रीशियन',             'ઇલેક્ટ્રિશિયન',
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/37/Electrician_Working.jpg/960px-Electrician_Working.jpg'),
  (4, 'thread-traders',     'Thread Traders',       'धागा व्यापारी',            'દોરા વેપારી',
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c7/Bobbins_colored_thread.jpg/960px-Bobbins_colored_thread.jpg'),
  (5, 'fusing-roll-polish', 'Fusing & Roll Polish', 'फ्यूज़िंग और रोल पॉलिश',     'ફ્યુઝિંગ અને રોલ પોલિશ',
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5e/Calender_machine.jpg/960px-Calender_machine.jpg'),
  (6, 'other-traders',      'Other Traders',        'अन्य व्यापारी',             'અન્ય વેપારી',
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/be/Textile_shop_in_Mapusa_market%2C_Goa%2C_India.JPG/960px-Textile_shop_in_Mapusa_market%2C_Goa%2C_India.JPG');

-- The 6 as MAIN categories, if services-as-categories.sql created them.
drop table if exists pg_temp.oloo_main6;
create temp table oloo_main6 as
  select c.id, lower(s.name) as lname
  from public.categories c
  join pg_temp.oloo_subs s on s.id = c.id and lower(trim(c.name)) = lower(s.name);

-- Was Services deleted? (true = services-as-categories.sql was run)
drop table if exists pg_temp.oloo_flags;
create temp table oloo_flags as
  select not exists (select 1 from public.categories where lower(trim(name)) = 'services') as recreated;

-- 1. Create Services again if it's gone.
insert into public.categories (id, slug, name, name_i18n, icon, color, "order", is_active, subcategories, filter_fields)
select 'services', 'services', 'Services',
       jsonb_build_object('hi', 'सेवाएं', 'gu', 'સેવાઓ'),
       'construct', '#EEF1F7', 0, true, '[]'::jsonb,
       -- the 6 main categories copied Services' form fields; copy them back
       coalesce((select c.filter_fields from public.categories c
                 where c.id in (select id from pg_temp.oloo_main6) limit 1), '[]'::jsonb)
where (select recreated from pg_temp.oloo_flags);

-- 2. Services gets exactly the 6 subcategories (existing ids kept by name).
update pg_temp.oloo_subs n
set id = x.s->>'id'
from public.categories c, jsonb_array_elements(c.subcategories) as x(s)
where lower(trim(c.name)) = 'services'
  and lower(trim(x.s->>'name')) = lower(n.name);

update public.categories c
set is_active = true,
    subcategories = (
      select jsonb_agg(jsonb_build_object(
               'id', n.id, 'name', n.name,
               'nameI18n', jsonb_build_object('hi', n.hi, 'gu', n.gu),
               'imageUrl', n.image_url)
             order by n.ord)
      from pg_temp.oloo_subs n)
where lower(trim(c.name)) = 'services';

-- 3. Ads in the 6 main categories go back into Services, matching subcategory.
update public.listings l
set category_id = (select id from public.categories where lower(trim(name)) = 'services' limit 1),
    subcategory_id = (select n.id from pg_temp.oloo_subs n
                      join pg_temp.oloo_main6 m on m.lname = lower(n.name)
                      where m.id = l.category_id limit 1)
where l.category_id in (select id from pg_temp.oloo_main6);

-- Services ads with no / an old subcategory → Other Traders.
update public.listings l
set subcategory_id = (select id from pg_temp.oloo_subs where ord = 6)
from public.categories c
where l.category_id = c.id
  and lower(trim(c.name)) = 'services'
  and (l.subcategory_id is null
       or l.subcategory_id not in (select id from pg_temp.oloo_subs));

-- 4. Banners that opened one of the 6 main categories now open Services.
update public.banners
set link_target = (select id from public.categories where lower(trim(name)) = 'services' limit 1)
where link_type = 'category'
  and link_target in (select id from pg_temp.oloo_main6);

-- 5. Delete the 6 main categories.
delete from public.categories
where id in (select id from pg_temp.oloo_main6);

-- 6. Only if services-as-categories.sql had been run: show every category
--    again and put Services back before Heavy Machinery (or at the end).
update public.categories
set is_active = true
where (select recreated from pg_temp.oloo_flags);

with keyed as (
  select c.id,
         case when lower(trim(c.name)) = 'services'
              then coalesce((select "order" from public.categories
                             where lower(trim(name)) = 'heavy machinery' limit 1) - 0.5, 1e9)
              else c."order" end as k
  from public.categories c
), ranked as (
  select id, (row_number() over (order by k, id)) - 1 as rn from keyed
)
update public.categories c
set "order" = r.rn
from ranked r
where c.id = r.id
  and (select recreated from pg_temp.oloo_flags);

commit;

-- Check 1: all categories, shown in home order. "Services" should be there,
-- and Crane / Engineer / ... should NOT be main categories.
select "order", id, name, is_active from public.categories order by "order";

-- Check 2: Services' subcategories.
select x.s->>'id' as id, x.s->>'name' as name, x.s->'nameI18n'->>'gu' as gujarati
from public.categories c, jsonb_array_elements(c.subcategories) with ordinality as x(s, ord)
where lower(trim(c.name)) = 'services'
order by x.ord;
