-- Admin panel: restore a removed listing, or delete a listing for good.
-- Run once in Supabase → SQL Editor. Safe to re-run.
--
-- Both are admin-only (is_admin()) and run as security definer, because RLS
-- lets only the seller update a listing, and nobody can update one that's
-- already 'removed'.

-- Restore: a 'removed' listing goes back to 'active'. If it had already
-- expired, it gets a fresh 30 days so it doesn't disappear straight away.
create or replace function public.admin_restore_listing(p_listing uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can restore listings' using errcode = '42501';
  end if;

  update listings
     set status = 'active',
         expires_at = greatest(expires_at, now() + interval '30 days')
   where id = p_listing and status = 'removed';

  if not found then
    raise exception 'Listing not found, or it is not removed';
  end if;
end;
$$;

-- Delete: removes the listing row and everything attached to it: chats about
-- it (with their messages), saves, boosts, reports and notifications. Reviews
-- are kept (only unlinked from the listing), so the seller's rating doesn't
-- change. listing_views rows go with it via ON DELETE CASCADE.
-- Photos stay in the listing-photos storage bucket.
create or replace function public.admin_delete_listing(p_listing uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_chats uuid[];
begin
  if not public.is_admin() then
    raise exception 'Only admins can delete listings' using errcode = '42501';
  end if;

  if not exists (select 1 from listings where id = p_listing) then
    raise exception 'Listing not found';
  end if;

  select coalesce(array_agg(id), '{}') into v_chats from chats where listing_id = p_listing;
  delete from messages where chat_id = any(v_chats);
  delete from chats    where id = any(v_chats);

  delete from saved_listings where listing_id = p_listing;
  delete from boosts         where listing_id = p_listing;
  delete from reports        where target_type = 'listing' and target_id = p_listing;
  delete from notifications  where related_id = p_listing::text;
  update reviews set listing_id = null where listing_id = p_listing;

  delete from listings where id = p_listing;
end;
$$;

revoke all on function public.admin_restore_listing(uuid) from public, anon;
revoke all on function public.admin_delete_listing(uuid)  from public, anon;
grant execute on function public.admin_restore_listing(uuid) to authenticated;
grant execute on function public.admin_delete_listing(uuid)  to authenticated;
