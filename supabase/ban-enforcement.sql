-- Make bans and suspensions actually lock the user out.
-- Run once in Supabase → SQL Editor. Safe to re-run.
--
-- Before this, admin_set_user_banned / admin_suspend_user only set
-- profiles.is_banned / is_suspended_until, so a banned user's session kept
-- working. This file:
--   1. is_active_user(): false for banned or currently suspended users. RLS
--      already uses it for posting ads, sending messages, starting chats,
--      writing reviews and trader reports, so those are refused at once.
--   2. A trigger that mirrors the ban/suspension onto the Supabase login
--      (auth.users.banned_until) and ends the user's sessions, so they're
--      signed out and can't log in again until unbanned / the suspension ends.
--   3. Applies that to users who are already banned or suspended.

-- 1. Who may write ---------------------------------------------------------
create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select not p.is_banned
       and (p.is_suspended_until is null or p.is_suspended_until <= now())
      from public.profiles p
     where p.id = auth.uid()
  ), false);
$$;

-- 2. Mirror onto the login ------------------------------------------------
create or replace function public.sync_profile_ban_to_auth()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_until timestamptz;
begin
  v_until := case
    -- A finite far-future date: the auth server can't read 'infinity'.
    when new.is_banned then now() + interval '100 years'
    when new.is_suspended_until is not null and new.is_suspended_until > now() then new.is_suspended_until
    else null
  end;

  update auth.users set banned_until = v_until where id = new.id;

  -- Newly locked out: end every session, so refresh tokens stop working and
  -- the app returns to the login screen.
  if v_until is not null then
    delete from auth.sessions where user_id = new.id;
  end if;
  return new;
end;
$$;

revoke all on function public.sync_profile_ban_to_auth() from public, anon, authenticated;

drop trigger if exists trg_profile_ban_sync on public.profiles;
create trigger trg_profile_ban_sync
  after update of is_banned, is_suspended_until on public.profiles
  for each row
  when (old.is_banned is distinct from new.is_banned
     or old.is_suspended_until is distinct from new.is_suspended_until)
  execute function public.sync_profile_ban_to_auth();

-- 3. Users already banned / suspended -------------------------------------
update auth.users u
   set banned_until = case
         when p.is_banned then now() + interval '100 years'
         else p.is_suspended_until
       end
  from public.profiles p
 where p.id = u.id
   and (p.is_banned or p.is_suspended_until > now());

delete from auth.sessions s
 using public.profiles p
 where p.id = s.user_id
   and (p.is_banned or p.is_suspended_until > now());

-- Check: everyone banned or suspended, with their login lock.
select p.id, p.name, p.is_banned, p.is_suspended_until, u.email, u.banned_until
  from public.profiles p join auth.users u on u.id = p.id
 where p.is_banned or p.is_suspended_until > now();
