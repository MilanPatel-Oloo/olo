-- Account deletion (Google Play requires real, in-app deletion).
-- Run once in Supabase → SQL Editor. Safe to re-run.
--
-- delete_user_data(user) removes everything the user created, in one
-- transaction. Only the delete-account edge function (service role) may call
-- it; that function also removes the user's photos and the auth.users row.
--
-- Removed: profile + private contact details, the user's listings (and the
-- chats, saves, boosts, reviews, reports and notifications attached to them),
-- every chat the user took part in, reviews written by or about the user,
-- reports filed by or about the user, saves, blocks, notifications,
-- verification requests and admin role. Ratings of sellers this user reviewed
-- are recalculated.

create or replace function public.delete_user_data(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_listings uuid[];
  v_chats    uuid[];
  v_sellers  uuid[];
begin
  select coalesce(array_agg(id), '{}') into v_listings from listings where seller_id = p_user;
  select coalesce(array_agg(id), '{}') into v_chats
    from chats where p_user = any(participants) or listing_id = any(v_listings);
  select coalesce(array_agg(distinct seller_id), '{}') into v_sellers
    from reviews where buyer_id = p_user and seller_id <> p_user;

  delete from messages where chat_id = any(v_chats) or sender_id = p_user;
  delete from chats    where id = any(v_chats);

  delete from saved_listings where user_id = p_user or listing_id = any(v_listings);
  delete from boosts         where user_id = p_user or listing_id = any(v_listings);
  delete from reviews        where buyer_id = p_user or seller_id = p_user or listing_id = any(v_listings);
  delete from reports        where reported_by = p_user or target_id = p_user or target_id = any(v_listings);
  delete from notifications  where user_id = p_user or related_id = any(v_listings::text[]);
  delete from listings       where id = any(v_listings);

  delete from blocked_users where blocker_id = p_user or blocked_id = p_user;
  delete from verifications where user_id = p_user;
  -- Keep moderation history of other users, just without this reviewer.
  update verifications set reviewed_by = null where reviewed_by = p_user;
  update reports       set reviewed_by = null where reviewed_by = p_user;

  delete from admins          where id = p_user;
  delete from profile_private where id = p_user;
  delete from profiles        where id = p_user;

  -- Sellers this user reviewed: recalculate their rating without those reviews.
  update profiles p
  set rating       = coalesce((select round(avg(r.rating)::numeric, 2) from reviews r where r.seller_id = p.id), 0),
      rating_count = (select count(*) from reviews r where r.seller_id = p.id)
  where p.id = any(v_sellers);
end;
$$;

revoke all on function public.delete_user_data(uuid) from public, anon, authenticated;
grant execute on function public.delete_user_data(uuid) to service_role;
