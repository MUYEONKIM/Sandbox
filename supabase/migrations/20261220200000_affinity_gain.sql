-- 대화창 친밀도 오르내림(2026-12-20, 사용자 "대화 선택에 따라 친밀도 -2 , 친밀도 +1 처럼 대화선택하면 친밀도가 어떻게 됐는지 애니메이션 추가").
--
-- 화면이 실제로 적용된 값을 보이도록 두 함수의 답에 'gain'(이번에 적용된 점수, 음수·0 포함)을 더한다.
--   npc_talk     그날 첫 이야기로 오른 점수(처음 만나면 3, 이미 올랐으면 0)
--   ai_talk_pick 고른 선택지로 바뀐 점수(하루 상한이나 0·100에 닿으면 0). 같은 단추를 다시 보내면 처음 적용된 값 그대로
-- npc_gift는 전부터 'gain'을 준다. 화면 점수와의 차이로 셈하면 다른 기기에서 점수가 바뀌었을 때 틀린다.
--
-- 바뀌지 않는 것: 점수 규칙, 하루 상한, 표, 설정, 권한. 두 함수의 다른 줄은 20261211000000_npc_affinity.sql, 20261218100000_ai_talk.sql 그대로다.
-- 지금 배포된 화면은 'gain'을 읽지 않으므로 먼저 실행해도 된다. 다시 실행해도 같다.

create or replace function public.npc_talk(npc text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  here text;
  allowed text[];
  today date := (now() at time zone 'Asia/Seoul')::date;
  r public.npc_affinity%rowtype;
  is_first boolean := false;
  gain integer;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  -- 그 NPC가 있을 수 있는 맵(src/game/npcs.ts NPCS, 주민은 residentSchedule.ts ROOM_MAPS + 시작마을)
  allowed := case npc_talk.npc
    when 'shopkeeper' then array['mart']
    when 'smith' then array['smithy']
    when 'apprentice' then array['smithy']
    when 'labor' then array['labor']
    when 'coop' then array['farmcoop', 'farm']
    when 'doctor' then array['clinic']
    when 'clerk' then array['exchange']
    when 'dealer-ladder' then array['casino']
    when 'dealer-oddeven' then array['casino']
    when 'host-snail' then array['casino']
    when 'barista' then array['tower1']
    else case when npc_talk.npc ~ '^resident_(0[1-9]|1[0-3])$'
      then array['plains', 'tower1', 'mart', 'smithy', 'farmcoop', 'clinic', 'casino', 'labor', 'exchange', 'fishing', 'campfire'] end
  end;
  if allowed is null then
    raise exception 'unknown npc';
  end if;
  select p.map into here from public.profiles p where p.id = me;
  if here is null or not (here = any (allowed)) then
    raise exception 'not here';
  end if;

  -- 처음이면 3점으로 만든다. 동시에 두 번 불러도 한 줄만 생기고, 늦은 쪽은 아래에서 그날 이미 오른 것을 본다.
  insert into public.npc_affinity as a (player, npc, points, met_at, last_day, day_gain)
  values (me, npc_talk.npc, 3, now(), today, 3)
  on conflict on constraint npc_affinity_pkey do nothing
  returning a.* into r;
  if found then
    is_first := true;
  else
    select a.* into r from public.npc_affinity a where a.player = me and a.npc = npc_talk.npc for update;
    if r.last_day <> today then
      r.day_gain := 0;
    end if;
    gain := greatest(0, least(3 - r.day_gain, 100 - r.points));
    -- 같은 날 다시 이야기해 오를 것이 없으면 쓰지 않는다(날짜가 바뀌었으면 100점이어도 날짜는 고친다).
    if gain > 0 or r.last_day <> today then
      update public.npc_affinity a set points = r.points + gain, last_day = today, day_gain = r.day_gain + gain
        where a.player = me and a.npc = npc_talk.npc
        returning a.* into r;
    end if;
  end if;
  return jsonb_build_object(
    'points', r.points,
    'first', is_first,
    'gain', case when is_first then 3 else gain end,
    'day', r.last_day,
    'day_gain', r.day_gain,
    'now', floor(extract(epoch from now()) * 1000)
  );
end;
$$;

create or replace function public.ai_talk_pick(turn uuid, choice integer) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  cfg jsonb := public.ai_settings();
  today date := (now() at time zone 'Asia/Seoul')::date;
  t public.player_ai_turns%rowtype;
  d public.player_ai_talk_daily%rowtype;
  a public.player_ai_talk_account_daily%rowtype;
  c jsonb;
  pick_slot integer;
  delta integer;
  applied integer := 0;
  cur integer;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select * into t from public.player_ai_turns x where x.id = turn and x.player = me for update;
  if not found then
    raise exception 'no turn';
  end if;
  -- 같은 단추를 두 번 눌렀거나 여러 탭: 처음 결과를 그대로(점수는 한 번만)
  if t.status = 'answered' then
    select x.value into c from jsonb_array_elements(t.choices) x where (x.value ->> 'slot')::integer = t.chosen_slot;
    return jsonb_build_object('reply', c ->> 'reply',
      'points', (select f.points from public.npc_affinity f where f.player = me and f.npc = t.npc),
      'gain', t.applied_delta,
      'more', public.ai_talk_more(me, t.npc, today, cfg));
  end if;
  if t.status <> 'ready' or t.day <> today then
    raise exception 'expired';
  end if;
  -- 직접 한 말의 대답을 기다리는 동안에는 고를 수 없다(둘 중 하나)
  if exists (select 1 from public.player_ai_says s where s.base_turn = turn and s.status = 'pending' and s.created_at > public.ai_talk_late(cfg)) then
    raise exception 'busy';
  end if;
  pick_slot := t.display_order[choice];
  if pick_slot is null then
    raise exception 'bad choice';
  end if;
  select x.value into c from jsonb_array_elements(t.choices) x where (x.value ->> 'slot')::integer = pick_slot;
  delta := case c ->> 'effect' when 'like' then public.ai_num(cfg, 'ai.like_points', 1)
    when 'dislike' then public.ai_num(cfg, 'ai.dislike_points', -1) else public.ai_num(cfg, 'ai.neutral_points', 0) end;

  select f.points into cur from public.npc_affinity f where f.player = me and f.npc = t.npc for update;
  if not found then
    raise exception 'not met';
  end if;
  insert into public.player_ai_talk_daily (player, day, npc) values (me, today, t.npc) on conflict (player, day, npc) do nothing;
  select * into d from public.player_ai_talk_daily x where x.player = me and x.day = today and x.npc = t.npc for update;
  insert into public.player_ai_talk_account_daily (player, day) values (me, today) on conflict (player, day) do nothing;
  select * into a from public.player_ai_talk_account_daily x where x.player = me and x.day = today for update;
  -- 오름·내림은 따로 쌓는다. 상한이나 0점·100점에 닿으면 실제 변화는 0(대답은 그대로)
  if delta > 0 then
    applied := greatest(0, least(delta, public.ai_num(cfg, 'ai.npc_gain_cap', 1)::integer - d.gain,
      public.ai_num(cfg, 'ai.account_gain_cap', 6)::integer - a.gain, 100 - cur));
  elsif delta < 0 then
    applied := -greatest(0, least(-delta, public.ai_num(cfg, 'ai.npc_loss_cap', 2)::integer - d.loss, cur));
  end if;
  if applied <> 0 then
    update public.npc_affinity f set points = cur + applied where f.player = me and f.npc = t.npc;
    update public.player_ai_talk_daily x set gain = x.gain + greatest(applied, 0), loss = x.loss + greatest(-applied, 0), updated_at = now()
      where x.player = me and x.day = today and x.npc = t.npc;
    if applied > 0 then
      update public.player_ai_talk_account_daily x set gain = x.gain + applied, updated_at = now() where x.player = me and x.day = today;
    end if;
  end if;
  update public.player_ai_turns x set status = 'answered', answered_at = now(), chosen_slot = pick_slot, applied_delta = applied,
    affinity_before = cur, affinity_after = cur + applied
  where x.id = turn;
  return jsonb_build_object('reply', c ->> 'reply', 'points', cur + applied, 'gain', applied, 'more', public.ai_talk_more(me, t.npc, today, cfg));
end;
$$;

-- 확인: 네 칸이 모두 t
select
  position('''gain'', case when is_first' in pg_get_functiondef('public.npc_talk(text)'::regprocedure)) > 0 as "첫_이야기_값",
  position('''gain'', applied' in pg_get_functiondef('public.ai_talk_pick(uuid, integer)'::regprocedure)) > 0 as "고르기_값",
  not has_function_privilege('anon', 'public.npc_talk(text)', 'execute')
    and not has_function_privilege('anon', 'public.ai_talk_pick(uuid, integer)', 'execute') as "로그인_전에는_못_부름",
  has_function_privilege('authenticated', 'public.npc_talk(text)', 'execute')
    and has_function_privilege('authenticated', 'public.ai_talk_pick(uuid, integer)', 'execute') as "로그인하면_부름";
