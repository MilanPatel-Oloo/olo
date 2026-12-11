-- Oct 24 updates. Run once in Supabase → SQL Editor. Safe to re-run.
--
--   1. Gujarati + Hindi names for the built-in categories and subcategories.
--      Only fills languages that are still blank — anything the admin already
--      typed in the admin panel is kept. Matched by English name.
--   2. Views count once per user: a listing's view_count goes up only the
--      first time each logged-in user opens it (the seller's own views don't count).
--   3. New-listing notifications: every other user gets an in-app notification
--      when someone posts an ad (same as new-listing-notifications.sql).

-- ---------------------------------------------------------------------------
-- 1. Category / subcategory names
-- ---------------------------------------------------------------------------
alter table public.categories add column if not exists name_i18n jsonb not null default '{}'::jsonb;

drop table if exists pg_temp.oloo_names;
create temp table oloo_names (en text primary key, hi text not null, gu text not null);
insert into oloo_names (en, hi, gu) values
  -- categories
  ('embroidery machine',           'एम्ब्रॉयडरी मशीन',          'એમ્બ્રોઇડરી મશીન'),
  ('hot fix machine',              'हॉट फिक्स मशीन',            'હોટ ફિક્સ મશીન'),
  ('roll polish / fusing machine', 'रोल पॉलिश / फ्यूज़िंग मशीन',  'રોલ પોલિશ / ફ્યુઝિંગ મશીન'),
  ('stitching machine',            'सिलाई मशीन',               'સિલાઈ મશીન'),
  ('other machine',                'अन्य मशीन',                'અન્ય મશીન'),
  ('weaving machine',              'बुनाई मशीन',               'વણાટ મશીન'),
  ('property',                     'प्रॉपर्टी',                  'પ્રોપર્ટી'),
  ('operator / labour',            'ऑपरेटर / मज़दूर',           'ઓપરેટર / મજૂર'),
  ('services',                     'सेवाएं',                    'સેવાઓ'),
  ('heavy machinery',              'भारी मशीनरी',              'ભારે મશીનરી'),
  -- subcategories
  ('flat lock machine',            'फ्लैट लॉक मशीन',            'ફ્લેટ લોક મશીન'),
  ('overlock machine',             'ओवरलॉक मशीन',             'ઓવરલોક મશીન'),
  ('power looms',                  'पावर लूम',                 'પાવર લૂમ'),
  ('jacquard machine',             'जैकार्ड मशीन',              'જેકાર્ડ મશીન'),
  ('waterjet machine',             'वॉटरजेट मशीन',             'વોટરજેટ મશીન'),
  ('airjet machine',               'एयरजेट मशीन',              'એરજેટ મશીન'),
  ('circular knitting machine',    'सर्कुलर निटिंग मशीन',        'સર્ક્યુલર નીટિંગ મશીન'),
  ('plots & land',                 'प्लॉट और ज़मीन',             'પ્લોટ અને જમીન'),
  ('industrial',                   'औद्योगिक',                 'ઔદ્યોગિક'),
  ('shed',                         'शेड',                     'શેડ'),
  ('shop',                         'दुकान',                    'દુકાન'),
  ('godown',                       'गोदाम',                   'ગોડાઉન'),
  ('transport',                    'ट्रांसपोर्ट',                  'ટ્રાન્સપોર્ટ'),
  ('crane',                        'क्रेन',                     'ક્રેન');

-- Adds hi/gu for p_name to p_cur, keeping any non-blank value already there.
create or replace function pg_temp.oloo_fill(p_cur jsonb, p_name text) returns jsonb
language sql as $$
  select coalesce(p_cur, '{}'::jsonb)
    || coalesce((
      select case when coalesce(p_cur->>'hi', '') = '' then jsonb_build_object('hi', n.hi) else '{}'::jsonb end
          || case when coalesce(p_cur->>'gu', '') = '' then jsonb_build_object('gu', n.gu) else '{}'::jsonb end
      from pg_temp.oloo_names n
      where n.en = lower(trim(p_name))
    ), '{}'::jsonb)
$$;

update public.categories
set name_i18n = pg_temp.oloo_fill(name_i18n, name);

update public.categories c
set subcategories = (
  select jsonb_agg(
           case when jsonb_typeof(s) = 'object' and s ? 'name'
                then jsonb_set(s, '{nameI18n}', pg_temp.oloo_fill(s->'nameI18n', s->>'name'))
                else s end
           order by ord)
  from jsonb_array_elements(c.subcategories) with ordinality as x(s, ord)
)
where jsonb_array_length(c.subcategories) > 0;

-- ---------------------------------------------------------------------------
-- 2. One view per user per listing
-- ---------------------------------------------------------------------------
create table if not exists public.listing_views (
  listing_id uuid not null references public.listings(id) on delete cascade,
  user_id    uuid not null references auth.users(id)     on delete cascade,
  viewed_at  timestamptz not null default now(),
  primary key (listing_id, user_id)
);
-- Only increment_view (security definer) touches this table.
alter table public.listing_views enable row level security;
revoke all on public.listing_views from anon, authenticated;

drop function if exists public.increment_view(uuid);
create function public.increment_view(p_listing uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user  uuid := auth.uid();
  v_added int;
begin
  if v_user is null then
    return;
  end if;
  -- The seller opening their own ad doesn't count.
  if exists (select 1 from listings where id = p_listing and seller_id = v_user) then
    return;
  end if;

  insert into listing_views (listing_id, user_id)
  values (p_listing, v_user)
  on conflict do nothing;
  get diagnostics v_added = row_count;

  if v_added > 0 then
    update listings set view_count = view_count + 1 where id = p_listing;
  end if;
end;
$$;
revoke execute on function public.increment_view(uuid) from public, anon;
grant execute on function public.increment_view(uuid) to authenticated;

-- Optional: existing counts include repeat views. To restart every listing
-- from 0 under the new rule, uncomment:
-- update public.listings set view_count = 0;

-- ---------------------------------------------------------------------------
-- 3. Notify every other user about a new listing
-- ---------------------------------------------------------------------------
create or replace function public.on_listing_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seller   text;
  v_category text;
begin
  if new.status <> 'active' then
    return new;
  end if;

  select name into v_seller   from profiles   where id = new.seller_id;
  select name into v_category from categories where id = new.category_id;

  -- A notification problem must never stop the listing from being posted.
  begin
    insert into notifications (user_id, type, title, body, related_id)
    select p.id,
           'new_listing',
           format('%s has added a new %s', coalesce(v_seller, 'Someone'),
                  coalesce(v_category || ' listing', 'listing')),
           new.title,
           new.id::text
    from profiles p
    where p.id <> new.seller_id
      and not p.is_banned
      and not exists (
        select 1 from blocked_users b
        where (b.blocker_id = p.id and b.blocked_id = new.seller_id)
           or (b.blocker_id = new.seller_id and b.blocked_id = p.id)
      );
  exception when others then
    raise warning 'new_listing notifications failed for listing %: %', new.id, sqlerrm;
  end;

  return new;
end;
$$;
revoke execute on function public.on_listing_insert() from public, anon;

drop trigger if exists trg_listing_insert on public.listings;
create trigger trg_listing_insert
  after insert on public.listings
  for each row execute function public.on_listing_insert();

-- Check: should list trg_listing_insert, and the category names in Gujarati.
select tgname from pg_trigger where tgname = 'trg_listing_insert';
select name, name_i18n->>'gu' as gujarati from public.categories order by "order";
