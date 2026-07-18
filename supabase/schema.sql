-- Oloo+ Supabase schema + Row Level Security (RLS)
-- Run this once in Supabase → SQL Editor after creating your project.
-- Enable Storage bucket "listing-photos" (public read) manually in Storage tab.

-- ============ TABLES ============
create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  auth_uid uuid references auth.users(id) on delete cascade,
  name text not null,
  phone text,
  email text,
  city text,
  photo_url text,
  is_verified boolean default false,
  verification_status text default 'none',   -- none|pending|approved|rejected
  rating numeric default 0,
  rating_count int default 0,
  fcm_token text,
  is_banned boolean default false,
  is_suspended_until timestamptz,
  created_at timestamptz default now()
);

create table if not exists categories (
  id text primary key,
  slug text unique not null,
  name text not null,
  icon text,
  color text,
  "order" int default 0,
  is_active boolean default true,
  subcategories jsonb default '[]'::jsonb,
  filter_fields jsonb default '[]'::jsonb
);

create table if not exists listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid references profiles(id) on delete cascade,
  category_id text references categories(id),
  subcategory_id text,
  title text not null,
  description text,
  price numeric,
  currency text default 'USD',
  condition text,                             -- new|used
  photos text[] default '{}',
  lat double precision,
  lng double precision,
  city text,
  status text default 'active',               -- active|sold|expired|removed|draft
  view_count int default 0,
  favorite_count int default 0,
  chat_count int default 0,
  custom_fields jsonb default '{}'::jsonb,
  is_featured boolean default false,
  expires_at timestamptz,
  created_at timestamptz default now()
);
create index if not exists idx_listings_status_city on listings(status, city, created_at desc);
create index if not exists idx_listings_seller on listings(seller_id, status);

create table if not exists chats (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references listings(id) on delete cascade,
  participants uuid[] not null,
  last_message text default '',
  last_message_at timestamptz default now(),
  unread jsonb default '{}'::jsonb
);
create index if not exists idx_chats_participants on chats using gin(participants);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid references chats(id) on delete cascade,
  sender_id uuid references profiles(id),
  text text,
  image_url text,
  is_read boolean default false,
  sent_at timestamptz default now()
);
create index if not exists idx_messages_chat on messages(chat_id, sent_at);

create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  reported_by uuid references profiles(id),
  target_type text,                           -- listing|user
  target_id uuid,
  reason text,
  note text,
  status text default 'pending',              -- pending|reviewed|action_taken|dismissed
  reviewed_by uuid references profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  id_photo_url text,
  selfie_url text,
  status text default 'pending',
  reviewed_by uuid references profiles(id),
  reviewed_at timestamptz,
  submitted_at timestamptz default now()
);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  type text,
  title text,
  body text,
  related_id text,
  is_read boolean default false,
  created_at timestamptz default now()
);

create table if not exists saved_listings (
  user_id uuid references profiles(id) on delete cascade,
  listing_id uuid references listings(id) on delete cascade,
  saved_at timestamptz default now(),
  primary key (user_id, listing_id)
);

create table if not exists blocked_users (
  blocker_id uuid references profiles(id) on delete cascade,
  blocked_id uuid references profiles(id) on delete cascade,
  blocked_at timestamptz default now(),
  primary key (blocker_id, blocked_id)
);

create table if not exists admins (
  id uuid primary key default gen_random_uuid(),
  auth_uid uuid references auth.users(id),
  name text,
  email text unique,
  role text default 'moderator',              -- superadmin|moderator
  created_at timestamptz default now()
);

create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid references profiles(id) on delete cascade,
  buyer_id uuid references profiles(id) on delete cascade,
  listing_id uuid references listings(id) on delete set null,
  rating int check (rating between 1 and 5),
  comment text,
  created_at timestamptz default now()
);
create index if not exists idx_reviews_seller on reviews(seller_id, created_at desc);

create table if not exists boosts (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references listings(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  plan text,                                  -- 3d|7d|14d
  amount_usd numeric,
  status text default 'active',               -- pending|active|expired
  started_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz default now()
);

-- ============ ROW LEVEL SECURITY ============
alter table profiles enable row level security;
alter table categories enable row level security;
alter table listings enable row level security;
alter table chats enable row level security;
alter table messages enable row level security;
alter table reports enable row level security;
alter table verifications enable row level security;
alter table notifications enable row level security;
alter table saved_listings enable row level security;
alter table blocked_users enable row level security;
alter table admins enable row level security;
alter table reviews enable row level security;
alter table boosts enable row level security;

-- profiles: everyone can read limited fields; only the owner can update.
create policy "profiles are readable" on profiles for select using (true);
create policy "own profile write" on profiles for insert with check (auth.uid() = auth_uid);
create policy "own profile update" on profiles for update using (auth.uid() = auth_uid);

-- categories: readable by anyone; write only by admins.
create policy "categories readable" on categories for select using (true);
create policy "categories admin write" on categories for all
  using (exists(select 1 from admins where auth_uid = auth.uid()));

-- listings: readable by anyone; only owner (seller) can insert/update/delete.
create policy "listings readable" on listings for select using (true);
create policy "listing owner insert" on listings for insert
  with check (seller_id in (select id from profiles where auth_uid = auth.uid()));
create policy "listing owner update" on listings for update
  using (seller_id in (select id from profiles where auth_uid = auth.uid()));
create policy "listing owner delete" on listings for delete
  using (seller_id in (select id from profiles where auth_uid = auth.uid()));

-- chats + messages: only participants can read/write.
create policy "chats participants access" on chats for all
  using ((select id from profiles where auth_uid = auth.uid()) = any(participants));

create policy "messages participants access" on messages for all
  using (exists(
    select 1 from chats c
     where c.id = chat_id
       and (select id from profiles where auth_uid = auth.uid()) = any(c.participants)
  ));

-- reports: any authenticated user can insert; admins can read/update all.
create policy "reports insert" on reports for insert with check (auth.uid() is not null);
create policy "reports admin read" on reports for select
  using (exists(select 1 from admins where auth_uid = auth.uid()));
create policy "reports admin update" on reports for update
  using (exists(select 1 from admins where auth_uid = auth.uid()));

-- verifications: user can insert own; admins read/update.
create policy "verifications insert own" on verifications for insert
  with check (user_id in (select id from profiles where auth_uid = auth.uid()));
create policy "verifications self read" on verifications for select
  using (user_id in (select id from profiles where auth_uid = auth.uid())
         or exists(select 1 from admins where auth_uid = auth.uid()));
create policy "verifications admin update" on verifications for update
  using (exists(select 1 from admins where auth_uid = auth.uid()));

-- notifications: user can read own.
create policy "notifications own read" on notifications for select
  using (user_id in (select id from profiles where auth_uid = auth.uid()));
create policy "notifications own update" on notifications for update
  using (user_id in (select id from profiles where auth_uid = auth.uid()));

-- saved_listings + blocked_users: user owns their rows.
create policy "saved own" on saved_listings for all
  using (user_id in (select id from profiles where auth_uid = auth.uid()));
create policy "blocked own" on blocked_users for all
  using (blocker_id in (select id from profiles where auth_uid = auth.uid()));

-- admins table: no client access at all except via server-side admin token.
create policy "admins closed" on admins for all using (false);

-- reviews: readable by anyone; buyer can insert.
create policy "reviews readable" on reviews for select using (true);
create policy "reviews insert own" on reviews for insert
  with check (buyer_id in (select id from profiles where auth_uid = auth.uid()));

-- boosts: user can read own; can insert own after payment.
create policy "boosts own" on boosts for all
  using (user_id in (select id from profiles where auth_uid = auth.uid()));

-- ============ REALTIME PUBLICATION ============
-- Add tables to the realtime publication so the client can subscribe to changes.
alter publication supabase_realtime add table messages;
alter publication supabase_realtime add table chats;
alter publication supabase_realtime add table notifications;
