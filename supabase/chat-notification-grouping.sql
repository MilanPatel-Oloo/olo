-- Chat notifications grouped per chat, like WhatsApp.
-- Run once in Supabase → SQL Editor. Safe to re-run.
--
-- Before: every message made its own "New message" notification.
-- After:  while a chat's notification is still unread, a new message replaces
--         it with one notification that has the sender's name and photo, the
--         number of messages and the last 5 messages, one per line:
--           title  "Ahmed (3 messages)"
--           body   "Hy\nHello\nMachine available?"
--
-- How: a BEFORE INSERT trigger on notifications merges the new 'message' row
-- with the unread one for the same user and chat, deletes the old row and lets
-- the merged row be inserted. The send_push webhook still fires (it runs on
-- INSERT), and send-push sends it with an Android `tag` per chat, so the phone
-- replaces the earlier notification instead of adding a second one.
-- The live message trigger (on_message_insert) is left alone.

alter table public.notifications add column if not exists message_count int not null default 1;
alter table public.notifications add column if not exists image_url text;

create or replace function public.group_message_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name  text;
  v_photo text;
  v_old   public.notifications%rowtype;
  v_lines text[];
  v_count int := 1;
begin
  if new.type <> 'message' or new.related_id is null then
    return new;
  end if;

  -- A grouping problem must never stop the notification (or the message).
  begin
    -- The sender: the other person in this chat.
    select p.name, p.photo_url into v_name, v_photo
    from chats c
    cross join lateral unnest(c.participants) as member(id)
    join profiles p on p.id = member.id
    where c.id::text = new.related_id
      and p.id <> new.user_id
    limit 1;

    select * into v_old
    from notifications
    where user_id = new.user_id
      and type = 'message'
      and related_id = new.related_id
      and not is_read
    order by created_at desc
    limit 1;

    if found then
      v_count := coalesce(v_old.message_count, 1) + 1;
      v_lines := string_to_array(coalesce(v_old.body, ''), E'\n') || array[coalesce(new.body, '')];
      -- Keep the last 5 messages.
      v_lines := v_lines[greatest(1, array_length(v_lines, 1) - 4):];
      new.body := array_to_string(v_lines, E'\n');

      delete from notifications
      where user_id = new.user_id
        and type = 'message'
        and related_id = new.related_id
        and not is_read;
    end if;

    new.message_count := v_count;
    new.image_url := coalesce(new.image_url, v_photo);
    if v_name is not null then
      new.title := v_name || case when v_count > 1 then ' (' || v_count || ' messages)' else '' end;
    end if;
  exception when others then
    raise warning 'message notification grouping failed: %', sqlerrm;
  end;

  return new;
end;
$$;
revoke execute on function public.group_message_notification() from public, anon;

drop trigger if exists trg_group_message_notification on public.notifications;
create trigger trg_group_message_notification
  before insert on public.notifications
  for each row execute function public.group_message_notification();

-- Check: should show trg_group_message_notification and send_push, both 'O'.
select tgname, tgenabled from pg_trigger
where tgrelid = 'public.notifications'::regclass and not tgisinternal;
