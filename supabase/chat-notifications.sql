-- Chat notifications: tell the other person about each new message.
-- Run in Supabase → SQL Editor. Safe to re-run.
-- The last result ("item" / "result") says what was found.
--
-- The live on_message_insert trigger has no copy in this repo and also keeps
-- the chat's last message and unread counts, so it is left alone. If it already
-- creates notifications, a second trigger would notify everyone twice, so this
-- one is only attached when it doesn't.

create or replace function public.on_message_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sender text;
begin
  select name into v_sender from profiles where id = new.sender_id;

  -- A notification problem must never stop the message from being sent.
  -- Blocked users can't get here: the messages insert policy refuses them.
  begin
    insert into notifications (user_id, type, title, body, related_id)
    select p.id,
           'message',
           coalesce(v_sender, 'New message'),
           coalesce(nullif(new.text, ''), 'Sent a photo'),
           new.chat_id::text
    from chats c
    cross join lateral unnest(c.participants) as member(id)
    join profiles p on p.id = member.id
    where c.id = new.chat_id
      and p.id <> new.sender_id
      and not p.is_banned
      and (p.is_suspended_until is null or p.is_suspended_until < now());
  exception when others then
    raise warning 'message notification failed for message %: %', new.id, sqlerrm;
  end;

  return new;
end;
$$;
revoke execute on function public.on_message_notify() from public, anon;

drop trigger if exists trg_message_notify on public.messages;

do $$
begin
  if not exists (
    select 1 from pg_trigger t join pg_proc p on p.oid = t.tgfoid
    where t.tgrelid = 'public.messages'::regclass
      and not t.tgisinternal
      and p.prosrc ilike '%insert into%notifications%'
  ) then
    create trigger trg_message_notify
      after insert on public.messages
      for each row execute function public.on_message_notify();
  end if;
end $$;

-- Report
select 'chat notifications' as item,
       case
         when exists (select 1 from pg_trigger where tgname = 'trg_message_notify'
                      and tgrelid = 'public.messages'::regclass)
           then 'OK: added trg_message_notify'
         else 'OK: on_message_insert already creates them'
       end as result
union all
select 'message type allowed',
       coalesce((select 'FAIL: ' || pg_get_constraintdef(oid) from pg_constraint
                 where conrelid = 'public.notifications'::regclass and contype = 'c'
                   and pg_get_constraintdef(oid) ilike '%type%'
                   and pg_get_constraintdef(oid) not ilike '%message%' limit 1), 'OK')
union all
select 'message notifications so far', count(*)::text
from public.notifications where type = 'message';
