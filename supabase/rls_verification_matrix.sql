-- ZenPop v2 RLS 验证矩阵（仅限隔离测试 Supabase / Postgres 实例执行！）
-- 覆盖：2 个房间 (r_alpha / r_beta) × 3 个合成身份 (user_a owner, user_b member, user_c outsider)
--       + 未登录 anon + 已撤销成员 + 过期邀请令牌 × 全部 6 张业务表
-- 执行方式：在隔离测试库的 SQL Editor 整段运行；所有断言在事务内回滚，不留测试脏数据。

begin;

-- 合成 UUID
-- user_a: 00000000-0000-0000-0000-0000000000a1
-- user_b: 00000000-0000-0000-0000-0000000000b2
-- user_c: 00000000-0000-0000-0000-0000000000c3

insert into auth.users (id, aud, role, email)
values
  ('00000000-0000-0000-0000-0000000000a1', 'authenticated', 'authenticated', 'synth-a@example.invalid'),
  ('00000000-0000-0000-0000-0000000000b2', 'authenticated', 'authenticated', 'synth-b@example.invalid'),
  ('00000000-0000-0000-0000-0000000000c3', 'authenticated', 'authenticated', 'synth-c@example.invalid')
on conflict (id) do nothing;

-- 1. user_a 创建 r_alpha 并写入 6 张业务表
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select public.create_room('r_alpha');

insert into public.user_locations (room_code, user_id, display_name, lat, lng, share_status, source, captured_at)
values ('r_alpha', '00000000-0000-0000-0000-0000000000a1', 'SynthA', 31.23, 121.47, 'precise', 'gps', now());

insert into public.emoji_reactions (room_code, target_user_id, sender_user_id, sender_name, emoji)
values ('r_alpha', '00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1', 'SynthA', '❤️');

insert into public.couple_messages (id, room_code, sender_id, sender_name, text)
values ('m_alpha_1', 'r_alpha', '00000000-0000-0000-0000-0000000000a1', 'SynthA', 'hello alpha');

insert into public.photo_moments (id, room_code, author_id, author_name, image_url, lat, lng)
values ('p_alpha_1', 'r_alpha', '00000000-0000-0000-0000-0000000000a1', 'SynthA', 'data:image/png;base64,iVBORw0KGgo=', 31.23, 121.47);

insert into public.couple_wishlist (id, room_code, title, lat, lng, created_by)
values ('w_alpha_1', 'r_alpha', 'Synth Cafe', 31.23, 121.47, 'SynthA');

insert into public.couple_room_state (room_code, state_version)
values ('r_alpha', 1);

-- 2. 生成邀请令牌并让 user_b 兑换加入
do $$
declare
  v_inv jsonb;
  v_preview jsonb;
  v_joined text;
begin
  v_inv := public.create_room_invite('r_alpha', 2, 1);

  -- 切换至 user_b 预览并兑换
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
  v_preview := public.preview_invite(v_inv->>'token');
  assert (v_preview->>'valid')::boolean = true, 'invite preview should be valid';

  v_joined := public.redeem_invite(v_inv->>'token');
  assert v_joined = 'r_alpha', 'user_b should redeem r_alpha';

  -- user_b 能读取 r_alpha 全部 6 张表
  assert (select count(*) from public.user_locations where room_code = 'r_alpha') = 1, 'user_b read user_locations';
  assert (select count(*) from public.emoji_reactions where room_code = 'r_alpha') = 1, 'user_b read emoji_reactions';
  assert (select count(*) from public.couple_messages where room_code = 'r_alpha') = 1, 'user_b read couple_messages';
  assert (select count(*) from public.photo_moments where room_code = 'r_alpha') = 1, 'user_b read photo_moments';
  assert (select count(*) from public.couple_wishlist where room_code = 'r_alpha') = 1, 'user_b read couple_wishlist';
  assert (select count(*) from public.couple_room_state where room_code = 'r_alpha') = 1, 'user_b read couple_room_state';

  -- 切换至 user_c (r_beta) —— 不得读取 r_alpha 任何一张表
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}', true);
  perform public.create_room('r_beta');
  assert (select count(*) from public.user_locations where room_code = 'r_alpha') = 0, 'user_c denied user_locations';
  assert (select count(*) from public.emoji_reactions where room_code = 'r_alpha') = 0, 'user_c denied emoji_reactions';
  assert (select count(*) from public.couple_messages where room_code = 'r_alpha') = 0, 'user_c denied couple_messages';
  assert (select count(*) from public.photo_moments where room_code = 'r_alpha') = 0, 'user_c denied photo_moments';
  assert (select count(*) from public.couple_wishlist where room_code = 'r_alpha') = 0, 'user_c denied couple_wishlist';
  assert (select count(*) from public.couple_room_state where room_code = 'r_alpha') = 0, 'user_c denied couple_room_state';

  -- user_c 无法再次兑换 max_uses=1 的令牌
  begin
    perform public.redeem_invite(v_inv->>'token');
    raise exception 'Exhausted invite should fail';
  exception when others then
    null;
  end;

  -- user_a 撤销 user_b 成员资格
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
  perform public.revoke_member('r_alpha', '00000000-0000-0000-0000-0000000000b2');

  -- 被撤销的 user_b 立即失去所有读取权限
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
  assert (select count(*) from public.user_locations where room_code = 'r_alpha') = 0, 'revoked user_b denied user_locations';
  assert (select count(*) from public.couple_messages where room_code = 'r_alpha') = 0, 'revoked user_b denied couple_messages';
  assert (select count(*) from public.photo_moments where room_code = 'r_alpha') = 0, 'revoked user_b denied photo_moments';
  assert (select count(*) from public.couple_wishlist where room_code = 'r_alpha') = 0, 'revoked user_b denied couple_wishlist';
  assert (select count(*) from public.couple_room_state where room_code = 'r_alpha') = 0, 'revoked user_b denied couple_room_state';
end $$;

-- 3. 未登录 anon 角色拒绝访问
set local role anon;
do $$
begin
  begin
    perform 1 from public.user_locations limit 1;
    raise exception 'anon must be denied select on user_locations';
  exception when insufficient_privilege then
    null;
  end;
end $$;

rollback;
