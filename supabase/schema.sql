-- ZenPop 免费 Supabase 情侣 / 小圈子实时双向同步建表脚本（0 元方案）
-- 使用方式：
-- 1. 在 https://supabase.com 创建免费项目
-- 2. 打开 SQL Editor，粘贴运行本文件（支持重复执行、兼容旧表升级）
-- 3. 在 Project Settings -> API Keys 复制 Project URL 和 Publishable / Anon Key
-- 4. 填入 ZenPop 右上角「设置」->「Supabase 免费云端」，生成情侣口令发给对方即可

create table if not exists public.user_locations (
  room_code text not null,
  user_id text not null,
  display_name text not null,
  emoji text not null default '😎',
  avatar_url text,
  color_from text not null default '#6366f1',
  color_to text not null default '#ec4899',
  lat double precision not null,
  lng double precision not null,
  speed_kmh double precision not null default 0,
  battery integer not null default -1,
  is_charging boolean not null default false,
  privacy_mode text not null default 'precise',
  blur_radius_m integer not null default 0,
  place_name text,
  place_emoji text,
  status_bubble text,
  status_bubble_expires_at timestamptz,
  stay_start_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (room_code, user_id)
);

-- 兼容旧版 schema 自动补齐新增列
alter table public.user_locations add column if not exists avatar_url text;
alter table public.user_locations add column if not exists color_from text not null default '#6366f1';
alter table public.user_locations add column if not exists color_to text not null default '#ec4899';
alter table public.user_locations add column if not exists blur_radius_m integer not null default 0;
alter table public.user_locations add column if not exists place_name text;
alter table public.user_locations add column if not exists place_emoji text;
alter table public.user_locations add column if not exists status_bubble text;
alter table public.user_locations add column if not exists status_bubble_expires_at timestamptz;
alter table public.user_locations add column if not exists mood_sticker text;
alter table public.user_locations add column if not exists stay_start_at timestamptz;

create table if not exists public.emoji_reactions (
  id bigserial primary key,
  room_code text not null,
  target_user_id text not null,
  sender_user_id text,
  sender_name text not null,
  emoji text not null,
  combo integer not null default 1,
  kind text not null default 'emoji',
  created_at timestamptz not null default now()
);

alter table public.emoji_reactions add column if not exists sender_user_id text;
alter table public.emoji_reactions add column if not exists kind text not null default 'emoji';

-- 可选：情侣微聊记录表（不建也能通过 Realtime Broadcast 实时聊，建表后支持离线历史拉取）
create table if not exists public.couple_messages (
  id text primary key,
  room_code text not null,
  sender_id text not null,
  sender_name text not null,
  sender_emoji text not null default '😎',
  sender_avatar_url text,
  text text not null default '',
  photo_url text,
  created_at timestamptz not null default now()
);

-- 可选：随手 po 照片墙表（不建也能实时同步，建表后支持跨设备历史回看）
create table if not exists public.photo_moments (
  id text primary key,
  room_code text not null,
  author_id text not null,
  author_name text not null,
  author_emoji text not null default '😎',
  author_avatar_url text,
  image_url text not null,
  caption text not null default '',
  lat double precision not null,
  lng double precision not null,
  place_name text not null default '',
  likes integer not null default 0,
  created_at timestamptz not null default now()
);

-- 开启 Realtime 推送（重复运行自动忽略）
do $$
begin
  alter publication supabase_realtime add table public.user_locations;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.emoji_reactions;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.couple_messages;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.photo_moments;
exception when duplicate_object then null;
end $$;

-- 小圈子房间简化 RLS
alter table public.user_locations enable row level security;
alter table public.emoji_reactions enable row level security;
alter table public.couple_messages enable row level security;
alter table public.photo_moments enable row level security;

drop policy if exists "allow room read write locations" on public.user_locations;
create policy "allow room read write locations"
  on public.user_locations for all using (true) with check (true);

drop policy if exists "allow room read write reactions" on public.emoji_reactions;
create policy "allow room read write reactions"
  on public.emoji_reactions for all using (true) with check (true);

drop policy if exists "allow room read write messages" on public.couple_messages;
create policy "allow room read write messages"
  on public.couple_messages for all using (true) with check (true);

drop policy if exists "allow room read write photos" on public.photo_moments;
create policy "allow room read write photos"
  on public.photo_moments for all using (true) with check (true);

-- 可选：情侣地图心愿清单表（不建也能通过 Realtime Broadcast 实时同步，建表后支持离线历史拉取）
create table if not exists public.couple_wishlist (
  id text primary key,
  room_code text not null,
  title text not null,
  category text not null default 'food',
  emoji text not null default '🍜',
  note text not null default '',
  lat double precision not null,
  lng double precision not null,
  status text not null default 'want',
  created_by text not null,
  created_at timestamptz not null default now(),
  visited_at timestamptz
);

do $$
begin
  alter publication supabase_realtime add table public.couple_wishlist;
exception when duplicate_object then null;
end $$;

alter table public.couple_wishlist enable row level security;

drop policy if exists "allow room read write wishlist" on public.couple_wishlist;
create policy "allow room read write wishlist"
  on public.couple_wishlist for all using (true) with check (true);

-- 兼容旧版 photo_moments 补齐留言列
alter table public.photo_moments add column if not exists comments jsonb not null default '[]'::jsonb;

-- 可选：情侣房间共享状态表（纪念日、倒数日、碰一碰回忆、同框历史、共同城市图鉴，换机/清缓存永不丢）
create table if not exists public.couple_room_state (
  room_code text primary key,
  anniversary_date text,
  countdowns jsonb not null default '[]'::jsonb,
  bump_memories jsonb not null default '[]'::jsonb,
  hangout_history jsonb not null default '[]'::jsonb,
  visited_cities jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

do $$
begin
  alter publication supabase_realtime add table public.couple_room_state;
exception when duplicate_object then null;
end $$;

alter table public.couple_room_state enable row level security;

drop policy if exists "allow room read write room state" on public.couple_room_state;
create policy "allow room read write room state"
  on public.couple_room_state for all using (true) with check (true);

-- v1.8.0 零断联平滑升级字段（兼容旧版与新版客户端，不改变现有 RLS，支持重复执行）
alter table public.user_locations add column if not exists captured_at timestamptz;
alter table public.user_locations add column if not exists sent_at timestamptz;
alter table public.user_locations add column if not exists presence_at timestamptz not null default now();
alter table public.user_locations add column if not exists source text not null default 'gps';
alter table public.user_locations add column if not exists accuracy_m double precision;
alter table public.user_locations add column if not exists share_status text not null default 'off';
alter table public.user_locations alter column lat drop not null;
alter table public.user_locations alter column lng drop not null;

alter table public.couple_room_state add column if not exists deleted_countdown_ids jsonb not null default '{}'::jsonb;
alter table public.couple_room_state add column if not exists deleted_bump_ids jsonb not null default '{}'::jsonb;
alter table public.couple_room_state add column if not exists state_version bigint not null default 1;
