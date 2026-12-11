-- Notify every other user when someone posts a new listing.
-- Run once in Supabase → SQL Editor. Safe to re-run.
--
-- Creates one in-app notification per user (type 'new_listing'), e.g.
--   title: "Rahul Patel has added a new Heavy Machinery listing"
--   body:  "Crane & Truck Service for Heavy Machinery"
-- related_id is the listing id, so tapping it opens the listing.
-- Skipped: the seller, banned users, and anyone who blocked the seller or was
-- blocked by them. Drafts don't notify.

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

drop trigger if exists trg_listing_insert on public.listings;
create trigger trg_listing_insert
  after insert on public.listings
  for each row execute function public.on_listing_insert();
