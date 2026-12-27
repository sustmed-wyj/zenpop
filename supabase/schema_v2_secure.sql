-- ZenPop Supabase v2 安全 Schema（匿名 Auth + 真实房间成员鉴权 + 邀请令牌 + 撤权 + 位置新鲜度分离）
-- 设计目标：
--   1. 日常使用零密码门槛：前端自动调用 supabase.auth.signInAnonymously() 获取真实 auth.uid()
--   2. 真正服务端鉴权：彻底移除 `for all using (true) with check (true)` 与 anon 直接读写权限
--   3. 可撤销邀请令牌：仅存 SHA-256 哈希，支持过期时间、次数上限、预览、兑换、撤销
--   4. 位置可信度字段：分离 captured_at / sent_at / presence_at / source / accuracy_m / share_status
--   5. 房间状态删除墓碑：deleted_countdown_ids / deleted_bump_ids / state_version 防止离线重连复活
--
-- 回滚脚本：supabase/rollback_to_v1.sql
-- 权限矩阵验证：supabase/rls_verification_matrix.sql
-- 注意：请在 Supabase Dashboard -> Authentication -> Sign In / Providers 中开启 Anonymous Sign-Ins。

create extension if not exists pgcrypto;

-- 1. 房间与成员模型（以 auth.uid() 作为唯一身份来源）
create table if not exists public.rooms (
  room_code text primary key,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.room_members (
  room_code text not null references public.rooms(room_code) on delete cascade,
  user_id uuid not null,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (room_code, user_id)
);

create table if not exists public.room_invites (
  token_hash text primary key,
  room_code text not null references public.rooms(room_code) on delete cascade,
  created_by uuid not null default auth.uid(),
  expires_at timestamptz not null,
  max_uses integer not null default 5 check (max_uses > 0),
  uses_count integer not null default 0 check (uses_count >= 0),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_room_members_user on public.room_members (user_id, revoked_at);
create index if not exists idx_room_invites_room on public.room_invites (room_code, expires_at);

-- 2. 6 张业务表（兼容旧表自动补列）
create table if not exists public.user_locations (
  room_code text not null,
  user_id text not null,
  display_name text not null,
  emoji text not null default '😎',
  avatar_url text,
  color_from text not null default '#6366f1',
  color_to text not null default '#ec4899',
  lat double precision,
  lng double precision,
  speed_kmh double precision not null default 0,
  battery integer not null default -1,
  is_charging boolean not null default false,
  privacy_mode text not null default 'precise',
  share_status text not null default 'off',
  source text not null default 'gps',
  accuracy_m double precision,
  blur_radius_m integer not null default 0,
  place_name text,
  place_emoji text,
  status_bubble text,
  status_bubble_expires_at timestamptz,
  mood_sticker text,
  stay_start_at timestamptz,
  captured_at timestamptz,
  sent_at timestamptz,
  presence_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (room_code, user_id)
);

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
alter table public.user_locations add column if not exists captured_at timestamptz;
alter table public.user_locations add column if not exists sent_at timestamptz;
alter table public.user_locations add column if not exists presence_at timestamptz not null default now();
alter table public.user_locations add column if not exists source text not null default 'gps';
alter table public.user_locations add column if not exists accuracy_m double precision;
alter table public.user_locations add column if not exists share_status text not null default 'off';
alter table public.user_locations alter column lat drop not null;
alter table public.user_locations alter column lng drop not null;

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
  comments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.photo_moments add column if not exists comments jsonb not null default '[]'::jsonb;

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

create table if not exists public.couple_room_state (
  room_code text primary key,
  anniversary_date text,
  countdowns jsonb not null default '[]'::jsonb,
  bump_memories jsonb not null default '[]'::jsonb,
  hangout_history jsonb not null default '[]'::jsonb,
  visited_cities jsonb not null default '[]'::jsonb,
  deleted_countdown_ids jsonb not null default '{}'::jsonb,
  deleted_bump_ids jsonb not null default '{}'::jsonb,
  state_version bigint not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.couple_room_state add column if not exists deleted_countdown_ids jsonb not null default '{}'::jsonb;
alter table public.couple_room_state add column if not exists deleted_bump_ids jsonb not null default '{}'::jsonb;
alter table public.couple_room_state add column if not exists state_version bigint not null default 1;

-- 3. Realtime Publication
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
do $$
begin
  alter publication supabase_realtime add table public.couple_wishlist;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.couple_room_state;
exception when duplicate_object then null;
end $$;

-- 4. 鉴权辅助函数（security definer，避免 RLS 递归）
create or replace function public.is_active_room_member(p_room_code text)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.room_members rm
      where rm.room_code = p_room_code
        and rm.user_id = auth.uid()
        and rm.revoked_at is null
    );
$$;

create or replace function public.is_room_owner(p_room_code text)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.room_members rm
      where rm.room_code = p_room_code
        and rm.user_id = auth.uid()
        and rm.role = 'owner'
        and rm.revoked_at is null
    );
$$;

-- 5. 安全 RPC：创建房间 / 签发邀请 / 预览邀请 / 兑换加入 / 撤销成员 / 主动退房
create or replace function public.create_room(p_room_code text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := btrim(p_room_code);
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if length(v_code) < 3 or length(v_code) > 64 then
    raise exception 'Invalid room code length';
  end if;

  if exists (select 1 from public.rooms where room_code = v_code) then
    if not public.is_active_room_member(v_code) then
      raise exception 'Room already exists; join with an invite token';
    end if;
    return v_code;
  end if;

  insert into public.rooms (room_code, created_by) values (v_code, auth.uid());
  insert into public.room_members (room_code, user_id, role, revoked_at)
  values (v_code, auth.uid(), 'owner', null)
  on conflict (room_code, user_id) do update
    set role = 'owner', revoked_at = null;
  return v_code;
end;
$$;

create or replace function public.create_room_invite(
  p_room_code text,
  p_ttl_hours integer default 24,
  p_max_uses integer default 5
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := btrim(p_room_code);
  v_token text;
  v_hash text;
  v_exp timestamptz;
begin
  if not public.is_active_room_member(v_code) then
    raise exception 'Not an active member of this room';
  end if;
  if p_ttl_hours < 1 or p_ttl_hours > 720 then
    raise exception 'TTL out of range (1..720h)';
  end if;
  if p_max_uses < 1 or p_max_uses > 50 then
    raise exception 'max_uses out of range (1..50)';
  end if;

  v_token := encode(gen_random_bytes(24), 'base64');
  v_token := replace(replace(replace(v_token, '+', '-'), '/', '_'), '=', '');
  v_hash := encode(digest(v_token, 'sha256'), 'hex');
  v_exp := now() + make_interval(hours => p_ttl_hours);

  insert into public.room_invites (token_hash, room_code, created_by, expires_at, max_uses)
  values (v_hash, v_code, auth.uid(), v_exp, p_max_uses);

  return jsonb_build_object(
    'token', v_token,
    'room_code', v_code,
    'expires_at', v_exp,
    'max_uses', p_max_uses
  );
end;
$$;

create or replace function public.preview_invite(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text := encode(digest(btrim(p_token), 'sha256'), 'hex');
  v_inv public.room_invites%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into v_inv
  from public.room_invites
  where token_hash = v_hash;

  if not found or v_inv.revoked_at is not null or v_inv.expires_at <= now() or v_inv.uses_count >= v_inv.max_uses then
    return jsonb_build_object('valid', false);
  end if;

  return jsonb_build_object(
    'valid', true,
    'room_code', v_inv.room_code,
    'expires_at', v_inv.expires_at,
    'uses_remaining', greatest(0, v_inv.max_uses - v_inv.uses_count)
  );
end;
$$;

create or replace function public.redeem_invite(p_token text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text := encode(digest(btrim(p_token), 'sha256'), 'hex');
  v_inv public.room_invites%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into v_inv
  from public.room_invites
  where token_hash = v_hash
  for update;

  if not found then
    raise exception 'Invite not found';
  end if;
  if v_inv.revoked_at is not null then
    raise exception 'Invite revoked';
  end if;
  if v_inv.expires_at <= now() then
    raise exception 'Invite expired';
  end if;
  if v_inv.uses_count >= v_inv.max_uses then
    raise exception 'Invite exhausted';
  end if;

  update public.room_invites
  set uses_count = uses_count + 1
  where token_hash = v_hash;

  insert into public.room_members (room_code, user_id, role, revoked_at)
  values (v_inv.room_code, auth.uid(), 'member', null)
  on conflict (room_code, user_id) do update
    set revoked_at = null;

  return v_inv.room_code;
end;
$$;

create or replace function public.revoke_member(p_room_code text, p_target_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := btrim(p_room_code);
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if auth.uid() <> p_target_user_id and not public.is_room_owner(v_code) then
    raise exception 'Only room owner or self can revoke membership';
  end if;

  update public.room_members
  set revoked_at = now()
  where room_code = v_code
    and user_id = p_target_user_id;

  delete from public.user_locations
  where room_code = v_code
    and user_id = p_target_user_id::text;

  return true;
end;
$$;

create or replace function public.leave_room(p_room_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  return public.revoke_member(p_room_code, auth.uid());
end;
$$;

-- 6. 回收 anon 与 public 默认权限，仅授权 authenticated
revoke all on table public.rooms from anon, public;
revoke all on table public.room_members from anon, public;
revoke all on table public.room_invites from anon, public;
revoke all on table public.user_locations from anon, public;
revoke all on table public.emoji_reactions from anon, public;
revoke all on table public.couple_messages from anon, public;
revoke all on table public.photo_moments from anon, public;
revoke all on table public.couple_wishlist from anon, public;
revoke all on table public.couple_room_state from anon, public;

grant select on table public.rooms to authenticated;
grant select on table public.room_members to authenticated;
grant select, update on table public.room_invites to authenticated;
grant select, insert, update, delete on table public.user_locations to authenticated;
grant select, insert, delete on table public.emoji_reactions to authenticated;
grant select, insert, delete on table public.couple_messages to authenticated;
grant select, insert, update, delete on table public.photo_moments to authenticated;
grant select, insert, update, delete on table public.couple_wishlist to authenticated;
grant select, insert, update, delete on table public.couple_room_state to authenticated;

revoke all on function public.is_active_room_member(text) from anon, public;
revoke all on function public.is_room_owner(text) from anon, public;
revoke all on function public.create_room(text) from anon, public;
revoke all on function public.create_room_invite(text, integer, integer) from anon, public;
revoke all on function public.preview_invite(text) from anon, public;
revoke all on function public.redeem_invite(text) from anon, public;
revoke all on function public.revoke_member(text, uuid) from anon, public;
revoke all on function public.leave_room(text) from anon, public;

grant execute on function public.is_active_room_member(text) to authenticated;
grant execute on function public.is_room_owner(text) to authenticated;
grant execute on function public.create_room(text) to authenticated;
grant execute on function public.create_room_invite(text, integer, integer) to authenticated;
grant execute on function public.preview_invite(text) to authenticated;
grant execute on function public.redeem_invite(text) to authenticated;
grant execute on function public.revoke_member(text, uuid) to authenticated;
grant execute on function public.leave_room(text) to authenticated;

-- 7. 启用 RLS 并移除 v1 宽松策略
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.room_invites enable row level security;
alter table public.user_locations enable row level security;
alter table public.emoji_reactions enable row level security;
alter table public.couple_messages enable row level security;
alter table public.photo_moments enable row level security;
alter table public.couple_wishlist enable row level security;
alter table public.couple_room_state enable row level security;

drop policy if exists "allow room read write locations" on public.user_locations;
drop policy if exists "allow room read write reactions" on public.emoji_reactions;
drop policy if exists "allow room read write messages" on public.couple_messages;
drop policy if exists "allow room read write photos" on public.photo_moments;
drop policy if exists "allow room read write wishlist" on public.couple_wishlist;
drop policy if exists "allow room read write room state" on public.couple_room_state;

-- rooms
drop policy if exists "rooms_select_member" on public.rooms;
create policy "rooms_select_member"
  on public.rooms for select to authenticated
  using (public.is_active_room_member(room_code));

-- room_members
drop policy if exists "room_members_select_same_room" on public.room_members;
create policy "room_members_select_same_room"
  on public.room_members for select to authenticated
  using (public.is_active_room_member(room_code));

-- room_invites
drop policy if exists "room_invites_select_owner" on public.room_invites;
create policy "room_invites_select_owner"
  on public.room_invites for select to authenticated
  using (public.is_active_room_member(room_code));

drop policy if exists "room_invites_revoke_owner" on public.room_invites;
create policy "room_invites_revoke_owner"
  on public.room_invites for update to authenticated
  using (public.is_room_owner(room_code))
  with check (public.is_room_owner(room_code));

-- user_locations
drop policy if exists "locations_select_member" on public.user_locations;
create policy "locations_select_member"
  on public.user_locations for select to authenticated
  using (public.is_active_room_member(room_code));

drop policy if exists "locations_insert_self" on public.user_locations;
create policy "locations_insert_self"
  on public.user_locations for insert to authenticated
  with check (
    public.is_active_room_member(room_code)
    and user_id = auth.uid()::text
  );

drop policy if exists "locations_update_self" on public.user_locations;
create policy "locations_update_self"
  on public.user_locations for update to authenticated
  using (
    public.is_active_room_member(room_code)
    and user_id = auth.uid()::text
  )
  with check (
    public.is_active_room_member(room_code)
    and user_id = auth.uid()::text
  );

drop policy if exists "locations_delete_self_or_owner" on public.user_locations;
create policy "locations_delete_self_or_owner"
  on public.user_locations for delete to authenticated
  using (
    public.is_active_room_member(room_code)
    and (user_id = auth.uid()::text or public.is_room_owner(room_code))
  );

-- emoji_reactions
drop policy if exists "reactions_select_member" on public.emoji_reactions;
create policy "reactions_select_member"
  on public.emoji_reactions for select to authenticated
  using (public.is_active_room_member(room_code));

drop policy if exists "reactions_insert_self" on public.emoji_reactions;
create policy "reactions_insert_self"
  on public.emoji_reactions for insert to authenticated
  with check (
    public.is_active_room_member(room_code)
    and sender_user_id = auth.uid()::text
  );

drop policy if exists "reactions_delete_self_or_owner" on public.emoji_reactions;
create policy "reactions_delete_self_or_owner"
  on public.emoji_reactions for delete to authenticated
  using (
    public.is_active_room_member(room_code)
    and (sender_user_id = auth.uid()::text or public.is_room_owner(room_code))
  );

-- couple_messages
drop policy if exists "messages_select_member" on public.couple_messages;
create policy "messages_select_member"
  on public.couple_messages for select to authenticated
  using (public.is_active_room_member(room_code));

drop policy if exists "messages_insert_self" on public.couple_messages;
create policy "messages_insert_self"
  on public.couple_messages for insert to authenticated
  with check (
    public.is_active_room_member(room_code)
    and sender_id = auth.uid()::text
  );

drop policy if exists "messages_delete_self_or_owner" on public.couple_messages;
create policy "messages_delete_self_or_owner"
  on public.couple_messages for delete to authenticated
  using (
    public.is_active_room_member(room_code)
    and (sender_id = auth.uid()::text or public.is_room_owner(room_code))
  );

-- photo_moments
drop policy if exists "photos_select_member" on public.photo_moments;
create policy "photos_select_member"
  on public.photo_moments for select to authenticated
  using (public.is_active_room_member(room_code));

drop policy if exists "photos_insert_self" on public.photo_moments;
create policy "photos_insert_self"
  on public.photo_moments for insert to authenticated
  with check (
    public.is_active_room_member(room_code)
    and author_id = auth.uid()::text
  );

drop policy if exists "photos_update_member" on public.photo_moments;
create policy "photos_update_member"
  on public.photo_moments for update to authenticated
  using (public.is_active_room_member(room_code))
  with check (public.is_active_room_member(room_code));

drop policy if exists "photos_delete_self_or_owner" on public.photo_moments;
create policy "photos_delete_self_or_owner"
  on public.photo_moments for delete to authenticated
  using (
    public.is_active_room_member(room_code)
    and (author_id = auth.uid()::text or public.is_room_owner(room_code))
  );

-- couple_wishlist
drop policy if exists "wishlist_select_member" on public.couple_wishlist;
create policy "wishlist_select_member"
  on public.couple_wishlist for select to authenticated
  using (public.is_active_room_member(room_code));

drop policy if exists "wishlist_insert_member" on public.couple_wishlist;
create policy "wishlist_insert_member"
  on public.couple_wishlist for insert to authenticated
  with check (public.is_active_room_member(room_code));

drop policy if exists "wishlist_update_member" on public.couple_wishlist;
create policy "wishlist_update_member"
  on public.couple_wishlist for update to authenticated
  using (public.is_active_room_member(room_code))
  with check (public.is_active_room_member(room_code));

drop policy if exists "wishlist_delete_member" on public.couple_wishlist;
create policy "wishlist_delete_member"
  on public.couple_wishlist for delete to authenticated
  using (public.is_active_room_member(room_code));

-- couple_room_state
drop policy if exists "room_state_select_member" on public.couple_room_state;
create policy "room_state_select_member"
  on public.couple_room_state for select to authenticated
  using (public.is_active_room_member(room_code));

drop policy if exists "room_state_insert_member" on public.couple_room_state;
create policy "room_state_insert_member"
  on public.couple_room_state for insert to authenticated
  with check (public.is_active_room_member(room_code));

drop policy if exists "room_state_update_member" on public.couple_room_state;
create policy "room_state_update_member"
  on public.couple_room_state for update to authenticated
  using (public.is_active_room_member(room_code))
  with check (public.is_active_room_member(room_code));

drop policy if exists "room_state_delete_owner" on public.couple_room_state;
create policy "room_state_delete_owner"
  on public.couple_room_state for delete to authenticated
  using (public.is_room_owner(room_code));

-- 8. 私有 Realtime Channel 权限策略（realtime.messages）
-- 若当前 Postgres 环境尚未启用 Realtime Authorization，自动跳过而不阻塞建表
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'realtime' and table_name = 'messages'
  ) then
    execute 'drop policy if exists "zenpop_private_channel_read" on realtime.messages';
    execute $pol$
      create policy "zenpop_private_channel_read"
        on realtime.messages for select to authenticated
        using (
          exists (
            select 1 from public.room_members rm
            where rm.user_id = auth.uid()
              and rm.revoked_at is null
              and realtime.topic() = 'zenpop-room:' || rm.room_code
          )
        )
    $pol$;

    execute 'drop policy if exists "zenpop_private_channel_write" on realtime.messages';
    execute $pol$
      create policy "zenpop_private_channel_write"
        on realtime.messages for insert to authenticated
        with check (
          exists (
            select 1 from public.room_members rm
            where rm.user_id = auth.uid()
              and rm.revoked_at is null
              and realtime.topic() = 'zenpop-room:' || rm.room_code
          )
        )
    $pol$;
  end if;
exception when undefined_table then null;
end $$;
