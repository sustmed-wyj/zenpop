-- ZenPop 免费 Supabase 情侣 / 小圈子实时双向同步建表脚本（0 元方案）
-- 使用方式：
-- 1. 在 https://supabase.com 创建免费项目
-- 2. 打开 SQL Editor，粘贴运行本文件（支持重复执行、兼容旧表升级）
-- 3. 在 Project Settings -> API 复制 Project URL 和 anon public key
-- 4. 填入 ZenPop 右上角「设置」->「Supabase 免费云端」，生成情侣邀请链接发给对方即可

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
  battery integer not null default 100,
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

-- 若 previously 运行过旧版 schema，自动补齐新增列
alter table public.user_locations add column if not exists avatar_url text;
alter table public.user_locations add column if not exists color_from text not null default '#6366f1';
alter table public.user_locations add column if not exists color_to text not null default '#ec4899';
alter table public.user_locations add column if not exists blur_radius_m integer not null default 0;
alter table public.user_locations add column if not exists place_name text;
alter table public.user_locations add column if not exists place_emoji text;
alter table public.user_locations add column if not exists status_bubble text;
alter table public.user_locations add column if not exists status_bubble_expires_at timestamptz;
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

-- 开启 Realtime 推送（重复运行报错可忽略）
do $$
begin
  alter publication supabase_realtime add table public.user_locations;
exception when duplicate_object then
  null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.emoji_reactions;
exception when duplicate_object then
  null;
end $$;

-- 小圈子房间简化 RLS（仅自己和另一半/好友用，正式公开上架建议接入 Supabase Auth）
alter table public.user_locations enable row level security;
alter table public.emoji_reactions enable row level security;

drop policy if exists "allow room read write locations" on public.user_locations;
create policy "allow room read write locations"
  on public.user_locations for all
  using (true)
  with check (true);

drop policy if exists "allow room read write reactions" on public.emoji_reactions;
create policy "allow room read write reactions"
  on public.emoji_reactions for all
  using (true)
  with check (true);
