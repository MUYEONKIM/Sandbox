-- 친밀도: 오르내림 값, 최대치 200, 하루 상한에 닿으면 대화 거절(2026-12-20, 코드 세션 37).
-- 사용자 "대화 선택에 따라 친밀도 -2 , 친밀도 +1 처럼 대화선택하면 친밀도가 어떻게 됐는지 애니메이션 추가", "친밀도 200으로 한다.",
--        "대화등으로 인해 친밀도 올리기 상한에 도달하면 오늘은 더 이상 피곤해서 대화하고 싶지 않아요 등의 거절멘트를 한다."
--
-- 운영에서는 이 파일 하나만 실행한다. 20261220200000_affinity_gain.sql(로컬에 먼저 넣은 것)의 내용이 1·4번에 모두 들어 있다.
--
-- 하는 일:
--   1. npc_talk와 ai_talk_pick의 답에 'gain'(실제로 적용된 점수, 음수·0 포함)을 더한다. 화면이 오르내림을 보일 때 쓴다.
--      npc_gift는 전부터 준다. 화면 점수와의 차이로 셈하면 다른 기기에서 점수가 바뀌었을 때 틀린다.
--   2. 친밀도 최대치를 100에서 200으로 올리고 content_settings의 affinity.max_points에 둔다(Studio에서 고칠 수 있음, 함수 npc_max_points).
--      단계 경계(content_affinity_stages.min_points)를 0·20·40·60·80에서 0·40·80·120·160으로 옮긴다. 할인율은 그대로다.
--      쌓인 점수는 2배로 바꿔 단계와 할인이 그대로 이어지게 한다. 단계가 바뀌는 줄이 있으면 아무것도 바꾸지 않고 멈춘다.
--      affinity.max_points 줄이 이미 있으면 이 부분은 건너뛰므로 다시 실행해도 또 2배가 되지 않는다.
--   3. npc_affinity_view가 최대치(max)와 단계 경계(stages)도 준다. 화면이 하트 한 칸의 점수와 인사말 단계를 여기서 정한다.
--   4. 그 NPC에게서 오늘(한국 날짜) 선택지로 오른 점수가 ai.npc_gain_cap에 닿으면 대화와 직접 말하기를 모두 거절하고 content_lines의 talk_full 한 줄을 준다(Claude를 부르지 않음).
--      NPC마다 따로 보고 0시가 지나면 다시 이야기한다. 거절한 횟수(player_ai_talk_daily.refused)를 세어 세 줄이 차례로 나온다.
--      내리는 상한, 모든 NPC 합계 상한(ai.account_gain_cap)에 닿은 것만으로는 거절하지 않는다. 선물, 업무 창, 하루 첫 이야기 점수는 막지 않는다.
-- 바뀌지 않는 것: 하루 상한 네 값(ai.dislike_points, ai.npc_gain_cap, ai.npc_loss_cap, ai.account_gain_cap), 할인율, 선물 점수, 화면이 부르는 함수의 권한, Edge Function.
--
-- 차례: 이 SQL을 먼저 실행하고 바로 화면을 배포한다. 그 사이 예전 화면은 하트를 더 많이 채워 보인다(20점마다 하나로 셈). 점수, 할인, 대화는 맞게 돈다.
-- 다시 실행해도 된다(글과 값은 on conflict do nothing, 함수는 create or replace).
--
-- ⚠ 되돌리기
--   거절만 끄기: 20261218100000_ai_talk.sql에서 ai_talk_gate 함수만 다시 실행한다.
--   최대치만 바꾸기: update public.content_settings set value = 250 where key = 'affinity.max_points';  (단계 경계는 content_affinity_stages에서 따로 고친다)
--   100으로 되돌리기: 점수와 단계 경계를 절반으로 줄이고(홀수 점수는 0.5점이 잘림) affinity.max_points를 100으로 고친다. affinity.max_points 줄은 지우지 않는다(지우고 이 파일을 다시 실행하면 또 2배가 됨).

-- ───────── 1. 최대치와 단계 ─────────
alter table public.npc_affinity drop constraint if exists npc_affinity_points_check;
alter table public.npc_affinity add constraint npc_affinity_points_check check (points >= 0 and points <= 1000);
alter table public.content_affinity_stages drop constraint if exists content_affinity_stages_min_points_check;
alter table public.content_affinity_stages add constraint content_affinity_stages_min_points_check check (min_points >= 0 and min_points <= 1000);

do $$
declare
  stages_before jsonb;
  st smallint;
  moved integer;
begin
  if exists (select 1 from public.content_settings s where s.key = 'affinity.max_points') then
    return;
  end if;
  -- 바꾸는 동안 다른 사람이 점수를 쓰지 않게
  lock table public.npc_affinity, public.content_affinity_stages in share row exclusive mode;
  select jsonb_object_agg(a.player::text || '/' || a.npc, public.npc_stage(a.points)) into stages_before from public.npc_affinity a;
  -- 경계 값은 겹칠 수 없어 높은 단계부터 옮긴다
  for st in select s.stage from public.content_affinity_stages s where s.min_points > 0 order by s.min_points desc loop
    update public.content_affinity_stages s set min_points = s.min_points * 2 where s.stage = st;
  end loop;
  update public.npc_affinity a set points = a.points * 2 where a.points > 0;
  select count(*) into moved from public.npc_affinity a
    where public.npc_stage(a.points) is distinct from (stages_before ->> (a.player::text || '/' || a.npc))::smallint;
  if moved > 0 then
    raise exception '단계가 바뀐 줄이 %개라 멈춥니다(아무것도 바뀌지 않음)', moved;
  end if;
  insert into public.content_settings (key, value, min_value, max_value, note)
  values ('affinity.max_points', 200, 100, 1000, 'NPC 친밀도 최대치. 하트 다섯 개가 이 점수에서 다 찬다. 단계 경계는 content_affinity_stages.min_points에서 따로 고친다');
end;
$$;

create or replace function public.npc_max_points() returns integer
language sql stable set search_path = ''
as $$
  select coalesce((select floor(s.value)::integer from public.content_settings s where s.key = 'affinity.max_points' and s.enabled), 200);
$$;
revoke execute on function public.npc_max_points() from public, anon, authenticated;

create or replace function public.npc_affinity_view() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'now', floor(extract(epoch from now()) * 1000),
    'max', public.npc_max_points(),
    'stages', (select jsonb_agg(s.min_points order by s.stage) from public.content_affinity_stages s),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object('npc', a.npc, 'points', a.points, 'met_at', a.met_at, 'day', a.last_day, 'day_gain', a.day_gain) order by a.npc)
      from public.npc_affinity a
      where a.player = auth.uid()
    ), '[]'::jsonb)
  );
$$;

-- ───────── 2. 점수를 쓰는 함수(최대치, gain) ─────────
-- 20261211000000_npc_affinity.sql의 함수에 gain과 최대치만 바꿈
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
    gain := greatest(0, least(3 - r.day_gain, public.npc_max_points() - r.points));
    -- 같은 날 다시 이야기해 오를 것이 없으면 쓰지 않는다(날짜가 바뀌었으면 최대치여도 날짜는 고친다).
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

-- 20261218000000_npc_gift.sql의 함수에서 최대치만 바꿈
create or replace function public.npc_add_points(who uuid, target_npc text, act text, pts integer) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Seoul')::date;
  a public.content_affinity_actions%rowtype;
  npc_kind text := case when target_npc ~ '^resident_' then 'resident' else 'job' end;
  extra_npc_max integer := coalesce((select floor(s.value) from public.content_settings s
    where s.key = 'affinity.extra_npc_daily_max' and s.enabled), 2);
  extra_account_max integer := coalesce((select floor(s.value) from public.content_settings s
    where s.key = 'affinity.extra_account_daily_max' and s.enabled), 6);
  cur integer;
  npc_times integer;
  npc_points integer;
  account_times integer;
  account_points integer;
  extra_npc integer;
  extra_account integer;
  gain integer;
begin
  select * into a from public.content_affinity_actions c where c.action = act and c.enabled;
  if not found or (a.target <> 'both' and a.target <> npc_kind) then
    raise exception 'off';
  end if;
  if pts is null or pts < 0 then
    raise exception 'bad points';
  end if;
  -- 이미 이야기한 NPC만(그 줄을 잠근다)
  select f.points into cur from public.npc_affinity f where f.player = who and f.npc = target_npc for update;
  if not found then
    raise exception 'not met';
  end if;
  select
    coalesce(sum(d.times) filter (where d.npc = target_npc and d.action = act), 0),
    coalesce(sum(d.points) filter (where d.npc = target_npc and d.action = act), 0),
    coalesce(sum(d.times) filter (where d.action = act), 0),
    coalesce(sum(d.points) filter (where d.action = act), 0),
    coalesce(sum(d.points) filter (where d.npc = target_npc), 0),
    coalesce(sum(d.points), 0)
  into npc_times, npc_points, account_times, account_points, extra_npc, extra_account
  from public.player_affinity_daily d
  where d.player = who and d.day = today;
  -- 모자라면 줄여 주지 않고 거절한다(설계서 3-9: 재고를 빼지 않고 거절)
  if npc_times + 1 > a.npc_daily_times or npc_points + pts > a.npc_daily_points
    or (a.account_daily_times is not null and account_times + 1 > a.account_daily_times)
    or (a.account_daily_points is not null and account_points + pts > a.account_daily_points)
    or extra_npc + pts > extra_npc_max or extra_account + pts > extra_account_max then
    raise exception 'limit';
  end if;
  gain := greatest(0, least(pts, public.npc_max_points() - cur));
  if gain > 0 then
    update public.npc_affinity f set points = cur + gain where f.player = who and f.npc = target_npc;
  end if;
  insert into public.player_affinity_daily as d (player, day, npc, action, times, points)
  values (who, today, target_npc, act, 1, gain)
  on conflict on constraint player_affinity_daily_pkey do update set times = d.times + 1, points = d.points + excluded.points;
  -- 30일 지난 기록은 가끔 지운다(제가 정한 것: 스무 번에 한 번, 그 계정 줄만)
  if random() < 0.05 then
    delete from public.player_affinity_daily d where d.player = who and d.day < today - 30;
  end if;
  return gain;
end;
$$;

-- 20261218100000_ai_talk.sql의 함수에 gain과 최대치만 바꿈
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
  -- 오름·내림은 따로 쌓는다. 상한이나 0점·최대치에 닿으면 실제 변화는 0(대답은 그대로)
  if delta > 0 then
    applied := greatest(0, least(delta, public.ai_num(cfg, 'ai.npc_gain_cap', 1)::integer - d.gain,
      public.ai_num(cfg, 'ai.account_gain_cap', 6)::integer - a.gain, public.npc_max_points() - cur));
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

-- ───────── 3. 상한에 닿으면 거절 ─────────
alter table public.player_ai_talk_daily add column if not exists refused integer not null default 0 check (refused >= 0);
comment on column public.player_ai_talk_daily.refused is '선택지로 오를 만큼 오른 뒤 대화를 거절한 횟수. 거절 대사(content_lines slot talk_full)를 차례로 고르는 데 씁니다.';

alter table public.content_lines drop constraint if exists content_lines_slot_check;
alter table public.content_lines add constraint content_lines_slot_check check (slot in ('thanks', 'thanks_liked', 'talk_tired', 'talk_dodge', 'talk_full'));
comment on table public.content_lines is '대사 한 줄. slot thanks·thanks_liked는 선물 고마움 대사(thanks 보통 묶음, thanks_liked 그 NPC가 좋아하는 묶음, 선물을 받으면 켜진 줄 가운데 하나를 weight 무게로 골라 한 번 보임). slot talk_tired는 AI 대화 상한에 닿았을 때 NPC가 자기 일상으로 돌아가는 말, talk_dodge는 플레이어가 직접 한 말에 만든 대답을 쓸 수 없을 때(거절, 금지 낱말, 너무 긴 글) 대신 하는 말(NPC마다 2줄씩, 켜진 줄 가운데 하나). 줄을 더할 때 id는 비워 두면 u1, u2…가 됩니다. talk_full은 그 NPC에게서 오늘 선택지로 오를 만큼 올라 대화를 거절할 때(여러 번 물으면 차례로).';

insert into public.content_lines (id, speaker, slot, text, sort) values
  ('resident_01.talk_full.1', 'resident_01', 'talk_full', '오늘은 말을 많이 했더니 고단하구먼. 이야기는 여기까지 하세.', 201),
  ('resident_01.talk_full.2', 'resident_01', 'talk_full', '이제 좀 지치는군. 오늘은 그만 쉬고 싶네.', 202),
  ('resident_01.talk_full.3', 'resident_01', 'talk_full', '나이가 드니 금방 피곤해지네. 오늘 이야기는 이만하지.', 203),
  ('resident_02.talk_full.1', 'resident_02', 'talk_full', '아이고, 오늘은 나도 피곤하네. 이야기는 그만하자.', 204),
  ('resident_02.talk_full.2', 'resident_02', 'talk_full', '오늘 말을 너무 많이 했나 봐. 이제 좀 쉬어야겠어.', 205),
  ('resident_02.talk_full.3', 'resident_02', 'talk_full', '한참 떠들었더니 지친다. 오늘은 이만 쉴래.', 206),
  ('resident_03.talk_full.1', 'resident_03', 'talk_full', '오늘은 조금 지쳤어요. 이야기는 여기까지 할게요.', 207),
  ('resident_03.talk_full.2', 'resident_03', 'talk_full', '부지런히 움직였더니 피곤하네요. 오늘은 그만 쉬고 싶어요.', 208),
  ('resident_03.talk_full.3', 'resident_03', 'talk_full', '더 이야기하기에는 기운이 없어요. 오늘은 이만 쉴게요.', 209),
  ('resident_04.talk_full.1', 'resident_04', 'talk_full', '오늘은 제가 좀 피곤합니다. 이야기는 이만하는 게 좋겠습니다.', 210),
  ('resident_04.talk_full.2', 'resident_04', 'talk_full', '오래 서 있었더니 지치는군요. 오늘은 그만 쉬고 싶습니다.', 211),
  ('resident_04.talk_full.3', 'resident_04', 'talk_full', '말을 많이 했더니 기운이 빠지는군요. 오늘은 여기까지 하겠습니다.', 212),
  ('resident_05.talk_full.1', 'resident_05', 'talk_full', '오늘은 저도 지쳤나 봐요. 이야기는 여기까지 해요!', 213),
  ('resident_05.talk_full.2', 'resident_05', 'talk_full', '너무 많이 돌아다녔나 봐요. 오늘은 그만 쉬고 싶어요.', 214),
  ('resident_05.talk_full.3', 'resident_05', 'talk_full', '재미있었는데 이제 피곤하네요. 오늘은 이만할게요.', 215),
  ('resident_06.talk_full.1', 'resident_06', 'talk_full', '오늘은 말을 많이 한 편이에요. 지쳐서 이제 쉬고 싶어요.', 216),
  ('resident_06.talk_full.2', 'resident_06', 'talk_full', '조금 피곤해요. 오늘 이야기는 여기까지가 좋겠어요.', 217),
  ('resident_06.talk_full.3', 'resident_06', 'talk_full', '지금은 조용히 쉬고 싶어요. 오늘은 그만 이야기할게요.', 218),
  ('resident_07.talk_full.1', 'resident_07', 'talk_full', '오늘은 꽤 피곤합니다. 이야기는 이쯤에서 마치고 싶습니다.', 219),
  ('resident_07.talk_full.2', 'resident_07', 'talk_full', '지쳐서 집중이 안 되는군요. 오늘은 그만 쉬어야겠습니다.', 220),
  ('resident_07.talk_full.3', 'resident_07', 'talk_full', '말을 오래 했더니 지쳤습니다. 오늘은 여기까지 하겠습니다.', 221),
  ('resident_08.talk_full.1', 'resident_08', 'talk_full', '오늘은 좀 피곤해요. 이야기는 그만하고 혼자 쉴게요.', 222),
  ('resident_08.talk_full.2', 'resident_08', 'talk_full', '오늘은 충분히 이야기한 것 같아요. 지쳐서 이만 쉬고 싶어요.', 223),
  ('resident_08.talk_full.3', 'resident_08', 'talk_full', '기운이 별로 없어요. 오늘은 그만 이야기하는 편이 좋겠어요.', 224),
  ('resident_09.talk_full.1', 'resident_09', 'talk_full', '오늘은 머리가 좀 무거워요. 이야기는 여기까지 할래요.', 225),
  ('resident_09.talk_full.2', 'resident_09', 'talk_full', '말을 많이 했더니 피곤해요. 오늘은 그만 쉬고 싶어요.', 226),
  ('resident_09.talk_full.3', 'resident_09', 'talk_full', '이제 지친 것 같아요. 오늘은 조용히 쉴게요.', 227),
  ('resident_10.talk_full.1', 'resident_10', 'talk_full', '오늘은 체력을 다 썼습니다. 이야기는 여기까지 하겠습니다.', 228),
  ('resident_10.talk_full.2', 'resident_10', 'talk_full', '지금은 피곤합니다. 쉬는 것도 중요하니 오늘은 그만하겠습니다.', 229),
  ('resident_10.talk_full.3', 'resident_10', 'talk_full', '오늘은 지쳐서 더 이야기하기 어렵습니다. 이만 쉬겠습니다.', 230),
  ('resident_11.talk_full.1', 'resident_11', 'talk_full', '오늘은 말을 많이 했더니 피곤해요. 이만 쉬어야겠어요.', 231),
  ('resident_11.talk_full.2', 'resident_11', 'talk_full', '더 듣고 싶은데 기운이 없네요. 오늘은 여기까지 해요.', 232),
  ('resident_11.talk_full.3', 'resident_11', 'talk_full', '저도 지칠 때가 있더라고요. 오늘은 그만 이야기할게요.', 233),
  ('resident_12.talk_full.1', 'resident_12', 'talk_full', '오늘은 피곤합니다. 이야기는 그만하겠습니다.', 234),
  ('resident_12.talk_full.2', 'resident_12', 'talk_full', '말을 많이 했습니다. 지쳐서 이만 쉬겠습니다.', 235),
  ('resident_12.talk_full.3', 'resident_12', 'talk_full', '기운이 없습니다. 오늘은 여기까지 하지요.', 236),
  ('resident_13.talk_full.1', 'resident_13', 'talk_full', '오늘은 너무 졸려요. 이야기는 그만하고 쉬려고요.', 237),
  ('resident_13.talk_full.2', 'resident_13', 'talk_full', '벌써 지친 것 같아요. 오늘은 여기까지 할래요.', 238),
  ('resident_13.talk_full.3', 'resident_13', 'talk_full', '이제 말할 기운이 없는 것 같아요. 오늘은 좀 쉴게요.', 239),
  ('shopkeeper.talk_full.1', 'shopkeeper', 'talk_full', '오늘은 손님이 많아서 지쳤답니다. 이야기는 여기까지 할게요.', 240),
  ('shopkeeper.talk_full.2', 'shopkeeper', 'talk_full', '종일 서 있었더니 피곤하네요. 오늘은 그만 쉬고 싶어요.', 241),
  ('shopkeeper.talk_full.3', 'shopkeeper', 'talk_full', '선반을 정리하느라 기운을 다 썼지요. 오늘 이야기는 이만할게요.', 242),
  ('smith.talk_full.1', 'smith', 'talk_full', '종일 망치질을 했더니 지쳤습니다. 오늘 이야기는 여기까지 하지요.', 243),
  ('smith.talk_full.2', 'smith', 'talk_full', '오늘은 피곤합니다. 이만 말을 줄이겠습니다.', 244),
  ('smith.talk_full.3', 'smith', 'talk_full', '불 앞에 오래 있었더니 기운이 없습니다. 오늘은 그만하겠습니다.', 245),
  ('apprentice.talk_full.1', 'apprentice', 'talk_full', '오늘은 일이 많아서 지쳤거든요. 이야기는 여기까지 할게요.', 246),
  ('apprentice.talk_full.2', 'apprentice', 'talk_full', '팔에 힘이 다 빠졌어요. 오늘은 그만 쉬고 싶어요.', 247),
  ('apprentice.talk_full.3', 'apprentice', 'talk_full', '더 이야기하고 싶은데 너무 피곤해요. 오늘은 이만할게요.', 248),
  ('labor.talk_full.1', 'labor', 'talk_full', '오늘은 서류가 많아 지쳤습니다. 이야기는 여기까지 하겠습니다.', 249),
  ('labor.talk_full.2', 'labor', 'talk_full', '눈이 피로하군요. 오늘은 그만 쉬고 싶습니다.', 250),
  ('labor.talk_full.3', 'labor', 'talk_full', '종일 일했더니 피곤합니다. 오늘 이야기는 이만하는 것이 좋겠습니다.', 251),
  ('coop.talk_full.1', 'coop', 'talk_full', '밭일을 했더니 지쳤답니다. 오늘 이야기는 여기까지 하지요.', 252),
  ('coop.talk_full.2', 'coop', 'talk_full', '오늘은 기운을 다 썼거든요. 이만 쉬어야겠어요.', 253),
  ('coop.talk_full.3', 'coop', 'talk_full', '허리가 뻐근하고 피곤하네요. 오늘은 그만 이야기할게요.', 254),
  ('doctor.talk_full.1', 'doctor', 'talk_full', '오늘은 저도 피곤합니다. 이야기는 여기까지 하지요.', 255),
  ('doctor.talk_full.2', 'doctor', 'talk_full', '진료가 많아 조금 지쳤습니다. 오늘은 그만 쉬고 싶습니다.', 256),
  ('doctor.talk_full.3', 'doctor', 'talk_full', '피곤할 때는 쉬는 편이 좋겠지요. 오늘 이야기는 이만하겠습니다.', 257),
  ('clerk.talk_full.1', 'clerk', 'talk_full', '종일 숫자를 봤더니 지쳤습니다. 오늘 이야기는 여기까지 하겠습니다.', 258),
  ('clerk.talk_full.2', 'clerk', 'talk_full', '커피를 마셔도 피곤하군요. 오늘은 그만 쉬어야겠습니다.', 259),
  ('clerk.talk_full.3', 'clerk', 'talk_full', '머리가 무겁습니다. 오늘은 더 이야기하기 어려울 것 같습니다.', 260),
  ('dealer-ladder.talk_full.1', 'dealer-ladder', 'talk_full', '오래 서 있었더니 피곤합니다. 오늘 이야기는 여기까지 하지요.', 261),
  ('dealer-ladder.talk_full.2', 'dealer-ladder', 'talk_full', '지쳐서 집중이 흐트러지는군요. 오늘은 이만하겠습니다.', 262),
  ('dealer-ladder.talk_full.3', 'dealer-ladder', 'talk_full', '판을 여러 번 정리했더니 기운이 없습니다. 오늘은 그만 쉬겠습니다.', 263),
  ('dealer-oddeven.talk_full.1', 'dealer-oddeven', 'talk_full', '오늘은 말을 많이 해서 피곤합니다. 이야기는 여기까지 하지요.', 264),
  ('dealer-oddeven.talk_full.2', 'dealer-oddeven', 'talk_full', '그릇을 닦느라 팔이 지쳤습니다. 오늘은 그만 쉬고 싶습니다.', 265),
  ('dealer-oddeven.talk_full.3', 'dealer-oddeven', 'talk_full', '기운이 떨어졌습니다. 오늘 이야기는 이만하겠습니다.', 266),
  ('host-snail.talk_full.1', 'host-snail', 'talk_full', '오늘은 말을 많이 했더니 지쳤거든요. 이야기는 여기까지 할게요.', 267),
  ('host-snail.talk_full.2', 'host-snail', 'talk_full', '달팽이들을 돌보느라 피곤하네요. 오늘은 그만 쉬고 싶어요.', 268),
  ('host-snail.talk_full.3', 'host-snail', 'talk_full', '목이 쉬어서 말하기가 힘드네요. 오늘은 이만 쉴게요.', 269),
  ('barista.talk_full.1', 'barista', 'talk_full', '오늘은 손님이 많아서 지쳤어요. 이야기는 여기까지 할게요.', 270),
  ('barista.talk_full.2', 'barista', 'talk_full', '종일 서 있었더니 피곤해요. 오늘은 그만 쉬고 싶어요.', 271),
  ('barista.talk_full.3', 'barista', 'talk_full', '더 얘기하고 싶은데 기운이 없네요. 오늘은 이만할게요.', 272)
on conflict (id) do nothing;

-- 오늘 이 NPC에게서 선택지로 오른 점수가 상한에 닿았으면 거절 대사, 아니면 null. 여러 번 부탁하면 다른 줄이 나온다.
create or replace function public.ai_talk_full(who uuid, target_npc text, today date, cfg jsonb) returns jsonb
language plpgsql set search_path = ''
as $$
declare
  cap integer := public.ai_num(cfg, 'ai.npc_gain_cap', 1)::integer;
  lines text[];
  n integer;
begin
  if cap < 1 then
    return null;
  end if;
  update public.player_ai_talk_daily d set refused = d.refused + 1
    where d.player = who and d.day = today and d.npc = target_npc and d.gain >= cap
    returning d.refused into n;
  if not found then
    return null;
  end if;
  select array_agg(l.text order by l.sort, l.id) into lines from public.content_lines l
    where l.speaker = target_npc and l.slot = 'talk_full' and l.enabled;
  if lines is null then
    return public.ai_talk_tired(target_npc);
  end if;
  -- 첫 줄은 사람과 날마다 다르게, 그다음부터는 차례로
  return jsonb_build_object('state', 'tired', 'line',
    lines[1 + mod(n + (hashtext(who::text || today::text) & 1023), array_length(lines, 1))]);
end;
$$;
revoke execute on function public.ai_talk_full(uuid, text, date, jsonb) from public, anon, authenticated;

-- 대화와 직접 말하기가 함께 쓰는 앞문(20261218100000_ai_talk.sql의 함수에 마지막 줄만 바꿈)
create or replace function public.ai_talk_gate(who uuid, target_npc text, today date, cfg jsonb) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  here text;
  late timestamptz := public.ai_talk_late(cfg);
begin
  if public.ai_num(cfg, 'ai.talk_on', 0) < 1 or not exists (select 1 from public.content_npc_cards c where c.npc_id = target_npc and c.enabled) then
    return jsonb_build_object('state', 'off');
  end if;
  select p.map into here from public.profiles p where p.id = who;
  if here is null or not (here = any (coalesce(public.npc_maps(target_npc), '{}'))) then
    return jsonb_build_object('state', 'off');
  end if;
  if not exists (select 1 from public.npc_affinity a where a.player = who and a.npc = target_npc) then
    -- 대화창을 연 npc_talk가 아직 적히지 않음
    return jsonb_build_object('state', 'wait', 'ms', 1000);
  end if;
  update public.player_ai_turns a set status = 'expired' where a.player = who and a.status in ('pending', 'ready') and a.day < today;
  update public.player_ai_turns a set status = 'failed', fail_reason = 'stale' where a.player = who and a.status = 'pending' and a.created_at < late;
  update public.player_ai_says s set status = 'failed', fail_reason = 'stale' where s.status = 'pending' and s.created_at < late;
  update public.player_ai_says s set said = null, reply = null
    where (s.said is not null or s.reply is not null) and s.status <> 'pending'
      and (s.status = 'failed' or s.created_at < now() - make_interval(mins => (public.ai_num(cfg, 'ai.say_keep_hours', 24) * 60)::integer));
  -- 오늘 이 NPC에게서 선택지로 오를 만큼 올랐으면 쉬고 싶다고 한다(이미 만들어 둔 턴이 있어도)
  return public.ai_talk_full(who, target_npc, today, cfg);
end;
$$;

-- 더 이야기할 수 있나(20261218100000_ai_talk.sql의 함수에 오르는 상한을 더함)
create or replace function public.ai_talk_more(who uuid, target_npc text, today date, cfg jsonb) returns boolean
language sql stable set search_path = ''
as $$
  select public.ai_num(cfg, 'ai.talk_on', 0) >= 1
    and exists (select 1 from public.content_npc_cards c where c.npc_id = target_npc and c.enabled)
    and coalesce((select d.turns from public.player_ai_talk_daily d where d.player = who and d.day = today and d.npc = target_npc), 0)
      < public.ai_num(cfg, 'ai.daily_turns', 100)
    and coalesce((select a.turns from public.player_ai_talk_account_daily a where a.player = who and a.day = today), 0)
      < public.ai_num(cfg, 'ai.account_daily_turns', 300)
    and not exists (select 1 from public.player_ai_talk_daily d where d.player = who and d.day = today and d.npc = target_npc
      and d.gain >= public.ai_num(cfg, 'ai.npc_gain_cap', 1) and public.ai_num(cfg, 'ai.npc_gain_cap', 1) >= 1)
    and not exists (select 1 from public.ai_talk_server_daily s where s.day = today
      and (s.calls >= public.ai_num(cfg, 'ai.server_daily_turns', 2000) or s.paused_until > now()));
$$;

-- 확인: 단계가_바뀐_줄은 0, 하루_한도는 지금 값(-2 / 5 / 5 / 20), 나머지는 모두 true
select
  (select count(*) from public.npc_affinity a where public.npc_stage(a.points) is distinct from
    (case when a.points >= 160 then 4 when a.points >= 120 then 3 when a.points >= 80 then 2 when a.points >= 40 then 1 else 0 end)::smallint) as "단계가_바뀐_줄",
  (select string_agg(s.value::text, ' / ' order by array_position(array['ai.dislike_points', 'ai.npc_gain_cap', 'ai.npc_loss_cap', 'ai.account_gain_cap'], s.key))
    from public.content_settings s where s.key in ('ai.dislike_points', 'ai.npc_gain_cap', 'ai.npc_loss_cap', 'ai.account_gain_cap')) as "하루_한도",
  public.npc_max_points() = 200 as "최대치_200",
  (select array_agg(s.min_points::integer order by s.stage) from public.content_affinity_stages s) = array[0, 40, 80, 120, 160] as "단계_경계",
  position('100 - ' in pg_get_functiondef('public.npc_talk(text)'::regprocedure) || pg_get_functiondef('public.npc_add_points(uuid, text, text, integer)'::regprocedure)
    || pg_get_functiondef('public.ai_talk_pick(uuid, integer)'::regprocedure)) = 0 as "예전_최대치_없음",
  position('''gain'', case when is_first' in pg_get_functiondef('public.npc_talk(text)'::regprocedure)) > 0
    and position('''gain'', applied' in pg_get_functiondef('public.ai_talk_pick(uuid, integer)'::regprocedure)) > 0 as "오르내림_값",
  (select count(*) = 72 and count(distinct l.speaker) = 24 from public.content_lines l where l.slot = 'talk_full') as "거절_대사_72",
  position('ai_talk_full' in pg_get_functiondef('public.ai_talk_gate(uuid, text, date, jsonb)'::regprocedure)) > 0 as "상한_거절",
  not has_function_privilege('anon', 'public.npc_talk(text)', 'execute') and not has_function_privilege('anon', 'public.ai_talk_pick(uuid, integer)', 'execute')
    and not has_function_privilege('authenticated', 'public.ai_talk_full(uuid, text, date, jsonb)', 'execute')
    and not has_function_privilege('authenticated', 'public.npc_add_points(uuid, text, text, integer)', 'execute') as "밖에서_못_부름",
  has_function_privilege('authenticated', 'public.npc_talk(text)', 'execute') and has_function_privilege('authenticated', 'public.ai_talk_pick(uuid, integer)', 'execute')
    and has_function_privilege('authenticated', 'public.npc_affinity_view()', 'execute') as "로그인하면_부름";
