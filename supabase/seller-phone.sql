-- "Call" button on a listing: returns the seller's mobile number to a
-- logged-in user. Run once in Supabase → SQL Editor. Safe to re-run.
--
-- profile_private stays private (RLS: owner + admin only); this function hands
-- out just the one number, only for an active listing, only to an active user,
-- and not when either side has blocked the other.

create or replace function public.get_listing_phone(p_listing uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_seller uuid;
  v_phone  text;
begin
  if auth.uid() is null or not is_active_user() then
    return null;
  end if;

  select seller_id into v_seller
  from listings
  where id = p_listing and status = 'active';
  if v_seller is null or is_blocked_with(v_seller) then
    return null;
  end if;

  select phone into v_phone from profile_private where id = v_seller;
  return nullif(trim(v_phone), '');
end;
$$;

revoke execute on function public.get_listing_phone(uuid) from public, anon;
grant execute on function public.get_listing_phone(uuid) to authenticated;
