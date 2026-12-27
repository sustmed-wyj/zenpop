-- ZenPop Supabase v2 -> v1 紧急回滚脚本
-- 仅在隔离测试环境或需要紧急回退时使用；会移除 v2 RLS 与成员表但保留业务表数据。
-- 注意：回滚到 v1 后会重新变为开放策略，仅限受控调试环境！

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'realtime' and table_name = 'messages'
  ) then
    execute 'drop policy if exists "zenpop_private_channel_read" on realtime.messages';
    execute 'drop policy if exists "zenpop_private_channel_write" on realtime.messages';
  end if;
exception when undefined_table then null;
end $$;

drop policy if exists "rooms_select_member" on public.rooms;
drop policy if exists "room_members_select_same_room" on public.room_members;
drop policy if exists "room_invites_select_owner" on public.room_invites;
drop policy if exists "room_invites_revoke_owner" on public.room_invites;

drop policy if exists "locations_select_member" on public.user_locations;
drop policy if exists "locations_insert_self" on public.user_locations;
drop policy if exists "locations_update_self" on public.user_locations;
drop policy if exists "locations_delete_self_or_owner" on public.user_locations;

drop policy if exists "reactions_select_member" on public.emoji_reactions;
drop policy if exists "reactions_insert_self" on public.emoji_reactions;
drop policy if exists "reactions_delete_self_or_owner" on public.emoji_reactions;

drop policy if exists "messages_select_member" on public.couple_messages;
drop policy if exists "messages_insert_self" on public.couple_messages;
drop policy if exists "messages_delete_self_or_owner" on public.couple_messages;

drop policy if exists "photos_select_member" on public.photo_moments;
drop policy if exists "photos_insert_self" on public.photo_moments;
drop policy if exists "photos_update_member" on public.photo_moments;
drop policy if exists "photos_delete_self_or_owner" on public.photo_moments;

drop policy if exists "wishlist_select_member" on public.couple_wishlist;
drop policy if exists "wishlist_insert_member" on public.couple_wishlist;
drop policy if exists "wishlist_update_member" on public.couple_wishlist;
drop policy if exists "wishlist_delete_member" on public.couple_wishlist;

drop policy if exists "room_state_select_member" on public.couple_room_state;
drop policy if exists "room_state_insert_member" on public.couple_room_state;
drop policy if exists "room_state_update_member" on public.couple_room_state;
drop policy if exists "room_state_delete_owner" on public.couple_room_state;

drop function if exists public.leave_room(text);
drop function if exists public.revoke_member(text, uuid);
drop function if exists public.redeem_invite(text);
drop function if exists public.preview_invite(text);
drop function if exists public.create_room_invite(text, integer, integer);
drop function if exists public.create_room(text);
drop function if exists public.is_room_owner(text);
drop function if exists public.is_active_room_member(text);

drop table if exists public.room_invites;
drop table if exists public.room_members;
drop table if exists public.rooms;

-- 恢复 v1 表级授权与策略（请立即计划迁回 v2）
grant select, insert, update, delete on table public.user_locations to anon, authenticated;
grant select, insert, update, delete on table public.emoji_reactions to anon, authenticated;
grant select, insert, update, delete on table public.couple_messages to anon, authenticated;
grant select, insert, update, delete on table public.photo_moments to anon, authenticated;
grant select, insert, update, delete on table public.couple_wishlist to anon, authenticated;
grant select, insert, update, delete on table public.couple_room_state to anon, authenticated;

create policy "allow room read write locations" on public.user_locations for all using (true) with check (true);
create policy "allow room read write reactions" on public.emoji_reactions for all using (true) with check (true);
create policy "allow room read write messages" on public.couple_messages for all using (true) with check (true);
create policy "allow room read write photos" on public.photo_moments for all using (true) with check (true);
create policy "allow room read write wishlist" on public.couple_wishlist for all using (true) with check (true);
create policy "allow room read write room state" on public.couple_room_state for all using (true) with check (true);
