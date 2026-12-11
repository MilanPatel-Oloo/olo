-- Services category: replace its subcategories with exactly these six.
-- Run once in Supabase → SQL Editor. Safe to re-run.
--
--   1. Crane
--   2. Engineer
--   3. Electrician
--   4. Thread Traders
--   5. Fusing & Roll Polish
--   6. Other Traders
--
-- Every other subcategory under Services (e.g. Transport) is removed.
-- An existing subcategory with the same name keeps its id, so ads already
-- posted under it (e.g. Crane) stay linked. Services ads whose subcategory
-- is removed are moved to "Other Traders" so they don't become orphans.
-- Each subcategory also gets an imageUrl (stored in the jsonb; the app
-- doesn't display subcategory images yet).

begin;

drop table if exists pg_temp.oloo_services;
create temp table oloo_services (ord int, id text, name text, hi text, gu text, image_url text);
insert into oloo_services values
  (1, 'crane',              'Crane',                'क्रेन',                      'ક્રેન',
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cb/Mobile_crane_lifting_precast_concrete_walls_for_the_constrution_of_a_three-storey_international_style_hotel.jpg/960px-Mobile_crane_lifting_precast_concrete_walls_for_the_constrution_of_a_three-storey_international_style_hotel.jpg'),
  (2, 'engineer',           'Engineer',             'इंजीनियर',                   'એન્જિનિયર',
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7f/Royal_Engineers_Preparing_Site_for_Bridge_Buidling_in_Afghanistan_MOD_45153761.jpg/960px-Royal_Engineers_Preparing_Site_for_Bridge_Buidling_in_Afghanistan_MOD_45153761.jpg'),
  (3, 'electrician',        'Electrician',          'इलेक्ट्रीशियन',                'ઇલેક્ટ્રિશિયન',
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/37/Electrician_Working.jpg/960px-Electrician_Working.jpg'),
  (4, 'thread-traders',     'Thread Traders',       'धागा व्यापारी',               'દોરા વેપારી',
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c7/Bobbins_colored_thread.jpg/960px-Bobbins_colored_thread.jpg'),
  (5, 'fusing-roll-polish', 'Fusing & Roll Polish', 'फ्यूज़िंग और रोल पॉलिश',        'ફ્યુઝિંગ અને રોલ પોલિશ',
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5e/Calender_machine.jpg/960px-Calender_machine.jpg'),
  (6, 'other-traders',      'Other Traders',        'अन्य व्यापारी',                'અન્ય વેપારી',
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/be/Textile_shop_in_Mapusa_market%2C_Goa%2C_India.JPG/960px-Textile_shop_in_Mapusa_market%2C_Goa%2C_India.JPG');

-- Reuse the id of an existing subcategory with the same name (keeps old ads linked).
update pg_temp.oloo_services n
set id = x.s->>'id'
from public.categories c, jsonb_array_elements(c.subcategories) as x(s)
where lower(trim(c.name)) = 'services'
  and lower(trim(x.s->>'name')) = lower(n.name);

-- 1. Replace the Services subcategories.
update public.categories c
set subcategories = (
  select jsonb_agg(jsonb_build_object(
           'id', n.id,
           'name', n.name,
           'nameI18n', jsonb_build_object('hi', n.hi, 'gu', n.gu),
           'imageUrl', n.image_url)
         order by n.ord)
  from pg_temp.oloo_services n
)
where lower(trim(c.name)) = 'services';

-- 2. Move Services ads from removed subcategories to "Other Traders".
update public.listings l
set subcategory_id = (select id from pg_temp.oloo_services where ord = 6)
from public.categories c
where l.category_id = c.id
  and lower(trim(c.name)) = 'services'
  and (l.subcategory_id is null
       or l.subcategory_id not in (select id from pg_temp.oloo_services));

commit;

-- Check: should show the six subcategories in order.
select x.s->>'id' as id, x.s->>'name' as name, x.s->'nameI18n'->>'gu' as gujarati, x.s->>'imageUrl' as image_url
from public.categories c, jsonb_array_elements(c.subcategories) with ordinality as x(s, ord)
where lower(trim(c.name)) = 'services'
order by x.ord;
