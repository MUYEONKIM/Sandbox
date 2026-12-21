-- NPC 대화: 한 NPC에게서 오늘 오를 점수(ai.npc_gain_cap)를 다 채워도 대화를 이어 간다(2026-12-21, 코드 세션 37).
-- 사용자 "점수는 5점에서 멈추고 대화는 계속되게 바꿔줘"(PM 전달). 2026-12-20에 정한 "상한에 도달하면 ... 거절멘트를 한다"를 바꾼다.
--
-- 바뀌는 것
--   1. 새 스위치 ai.gain_cap_refuse(처음 값 0). 0이면 다 채운 뒤에도 고르기와 직접 말하기를 이어 간다. 1이면 예전처럼 그 NPC가 거절한다.
--   2. 거절에 걸려 있던 함수 셋이 이 스위치를 본다: ai_talk_full(거절), ai_talk_more(더 이야기할 수 있나), ai_talk_last_like(다 채우는 대답에서는 묻지 않음).
-- 바뀌지 않는 것
--   점수 값과 한도(ai.like_points·neutral_points·dislike_points, ai.npc_gain_cap·npc_loss_cap·account_gain_cap). 다 채운 뒤의 '좋음'은 ai_talk_score가 0점으로 셈하고 '싫음'은 npc_loss_cap까지 내려간다.
--   대화 수 한도의 거절(ai.daily_turns·account_daily_turns·server_daily_turns, 실패가 이어질 때 쉬기. 대사는 talk_tired). 거절 대사 talk_full 72줄은 그대로 둔다.
--
-- 배포된 화면과 배포된 Edge Function 그대로 돌아간다. 실행하면 바로 바뀐다.
-- 다시 실행해도 된다(스위치 줄은 있으면 그대로). 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
--
-- ⚠ 되돌리기(예전처럼 거절): update public.content_settings set value = 1 where key = 'ai.gain_cap_refuse';
--   함수까지 되돌리려면 20261220400000_affinity_200.sql의 ai_talk_full·ai_talk_more, 20261220950000_ai_talk_one_line.sql의 ai_talk_last_like를 다시 실행한다. 스위치 줄은 두어도 된다.

begin;
set local lock_timeout = '5s';

insert into public.content_settings (key, value, min_value, max_value, note) values
  ('ai.gain_cap_refuse', 0, 0, 1, '한 NPC에게서 오늘 오른 점수가 ai.npc_gain_cap에 닿으면 그 NPC가 대화를 거절할지. 0이면 점수만 멈추고 대화는 이어짐, 1이면 거절(대사는 content_lines의 talk_full)')
on conflict (key) do nothing;

comment on column public.player_ai_talk_daily.refused is '선택지나 직접 한 말로 오를 만큼 오른 뒤 대화를 거절한 횟수. 거절 대사(content_lines slot talk_full)를 차례로 고르는 데 쓴다. ai.gain_cap_refuse가 1일 때만 쌓인다.';

-- 20261220400000_affinity_200.sql의 함수에 스위치를 더함
create or replace function public.ai_talk_full(who uuid, target_npc text, today date, cfg jsonb) returns jsonb
language plpgsql set search_path = ''
as $$
declare
  cap integer := public.ai_num(cfg, 'ai.npc_gain_cap', 1)::integer;
  lines text[];
  n integer;
begin
  if cap < 1 or public.ai_num(cfg, 'ai.gain_cap_refuse', 0) < 1 then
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

-- 20261220400000_affinity_200.sql의 함수에 스위치를 더함
create or replace function public.ai_talk_more(who uuid, target_npc text, today date, cfg jsonb) returns boolean
language sql stable set search_path = ''
as $$
  select public.ai_num(cfg, 'ai.talk_on', 0) >= 1
    and exists (select 1 from public.content_npc_cards c where c.npc_id = target_npc and c.enabled)
    and coalesce((select d.turns from public.player_ai_talk_daily d where d.player = who and d.day = today and d.npc = target_npc), 0)
      < public.ai_num(cfg, 'ai.daily_turns', 100)
    and coalesce((select a.turns from public.player_ai_talk_account_daily a where a.player = who and a.day = today), 0)
      < public.ai_num(cfg, 'ai.account_daily_turns', 300)
    and not (public.ai_num(cfg, 'ai.gain_cap_refuse', 0) >= 1 and public.ai_num(cfg, 'ai.npc_gain_cap', 1) >= 1
      and exists (select 1 from public.player_ai_talk_daily d where d.player = who and d.day = today and d.npc = target_npc
        and d.gain >= public.ai_num(cfg, 'ai.npc_gain_cap', 1)))
    and not exists (select 1 from public.ai_talk_server_daily s where s.day = today
      and (s.calls >= public.ai_num(cfg, 'ai.server_daily_turns', 2000) or s.paused_until > now()));
$$;

-- 다음에 좋음이면 오늘 오를 만큼 다 올라 거절하게 되나. 그 대답에는 그만하자는 말이 바로 붙으므로 묻지 않는다. 거절하지 않으면 늘 false.
-- 20261220950000_ai_talk_one_line.sql의 함수에 스위치를 더함
create or replace function public.ai_talk_last_like(who uuid, target_npc text, today date, cfg jsonb) returns boolean
language sql stable set search_path = ''
as $$
  select public.ai_num(cfg, 'ai.gain_cap_refuse', 0) >= 1 and public.ai_num(cfg, 'ai.npc_gain_cap', 1) >= 1
    and coalesce((select d.gain from public.player_ai_talk_daily d where d.player = who and d.day = today and d.npc = target_npc), 0)
      + public.ai_num(cfg, 'ai.like_points', 1) >= public.ai_num(cfg, 'ai.npc_gain_cap', 1);
$$;

commit;

-- 확인: 점수_한도는 '1 / 0 / -2 / 5 / 5 / 20', 대화_수_한도는 '100 / 300 / 2000', 나머지는 모두 true.
-- 나중에 스위치를 1로 바꾼 뒤 다시 실행하면 첫 칸만 false다.
select
  (select s.value = 0 and s.enabled from public.content_settings s where s.key = 'ai.gain_cap_refuse') as "거절_안_함",
  (select count(*) = 3 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('ai_talk_full', 'ai_talk_more', 'ai_talk_last_like')
    and position('ai.gain_cap_refuse' in pg_get_functiondef(p.oid)) > 0) as "함수_셋이_스위치를_봄",
  -- 상한을 1점으로 둔 셈에서 스위치만 바꿔 본다(아무 기록도 남지 않음)
  (select not public.ai_talk_last_like(x.who, 'barista', x.day, x.cfg || '{"ai.gain_cap_refuse": 0}') and public.ai_talk_last_like(x.who, 'barista', x.day, x.cfg || '{"ai.gain_cap_refuse": 1}')
    from (select '00000000-0000-0000-0000-000000000000'::uuid as who, current_date as day, public.ai_settings() || '{"ai.npc_gain_cap": 1}' as cfg) x) as "스위치로_바뀜",
  (select string_agg(s.value::text, ' / ' order by array_position(array['ai.like_points', 'ai.neutral_points', 'ai.dislike_points', 'ai.npc_gain_cap', 'ai.npc_loss_cap', 'ai.account_gain_cap'], s.key))
    from public.content_settings s where s.key in ('ai.like_points', 'ai.neutral_points', 'ai.dislike_points', 'ai.npc_gain_cap', 'ai.npc_loss_cap', 'ai.account_gain_cap')) as "점수_한도",
  (select string_agg(s.value::text, ' / ' order by array_position(array['ai.daily_turns', 'ai.account_daily_turns', 'ai.server_daily_turns'], s.key))
    from public.content_settings s where s.key in ('ai.daily_turns', 'ai.account_daily_turns', 'ai.server_daily_turns')) as "대화_수_한도",
  (select count(*) = 72 and count(distinct l.speaker) = 24 from public.content_lines l where l.slot = 'talk_full') as "거절_대사_72줄_그대로",
  not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('ai_talk_full', 'ai_talk_more', 'ai_talk_last_like')
    and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))) as "밖에서_못_부름";
