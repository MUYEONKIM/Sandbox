-- 같이 다니기에 이어서(2026-12-26). 20270106100000_mates.sql 다음에 실행한다.
--   1. npc_add_points: 같이 다니며 오른 친밀도('walk')는 선물과 부탁의 하루 합 한도(affinity.extra_npc_daily_max, affinity.extra_account_daily_max)와 따로 센다.
--      이 함수는 한도를 넘으면 줄여 주지 않고 거절하므로, 함께 세면 같이 다닌 날 좋아하는 선물(+2)이나 부탁(+2)이 막힌다. 'walk'는 제 한도(한 NPC에 하루 1점, 계정 하루 4점)만 본다.
--   2. 주방 요리사(20270105110000)의 말투와 한마디
-- 플레이어의 점수와 기록은 바꾸지 않는다. 다시 실행해도 된다. 전체가 한 트랜잭션이다.
-- ⚠ 되돌리기: open-sql/rollback/20270106110000_mate_points_rollback.sql

begin;
set local lock_timeout = '5s';

-- 지금 함수가 이 파일을 만들 때 본 것도, 이 파일이 넣는 것도 아니면 멈춘다.
do $$
begin
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.npc_add_points(uuid,text,text,integer)'::regprocedure)
    not in ('ce08dc18dfdf969504ff96119b4b38a3', '05802b6638d87e8d2c3eb44b1b374798') then
    raise exception 'npc_add_points가 예상과 다릅니다. 실행하지 않습니다.';
  end if;
  if to_regclass('public.content_mate_lines') is null then
    raise exception '20270106100000_mates.sql을 먼저 실행해야 합니다.';
  end if;
end $$;

CREATE OR REPLACE FUNCTION public.npc_add_points(who uuid, target_npc text, act text, pts integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  today date := (now() at time zone 'Asia/Seoul')::date;
  a public.content_affinity_actions%rowtype;
  npc_kind text := coalesce((select n.kind from public.content_npcs n where n.id = target_npc), 'job');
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
    coalesce(sum(d.points) filter (where d.npc = target_npc and d.action <> 'walk'), 0),
    coalesce(sum(d.points) filter (where d.action <> 'walk'), 0)
  into npc_times, npc_points, account_times, account_points, extra_npc, extra_account
  from public.player_affinity_daily d
  where d.player = who and d.day = today;
  -- 모자라면 줄여 주지 않고 거절한다(설계서 3-9: 재고를 빼지 않고 거절)
  if npc_times + 1 > a.npc_daily_times or npc_points + pts > a.npc_daily_points
    or (a.account_daily_times is not null and account_times + 1 > a.account_daily_times)
    or (a.account_daily_points is not null and account_points + pts > a.account_daily_points)
    -- 같이 다니며 오른 점수는 제 한도(content_affinity_actions 'walk')만 본다. 합 한도에 넣으면 함께 다닌 날 선물과 부탁이 거절된다.
    or (act <> 'walk' and (extra_npc + pts > extra_npc_max or extra_account + pts > extra_account_max)) then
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
$function$;

update public.content_affinity_actions set note = '같이 다니기: 함께 간 장소에서 한마디가 나오면 +1. 한 NPC에게 하루 한 번. 선물과 부탁의 하루 합 한도와 따로 센다.'
  where action = 'walk' and note = '같이 다니기: 함께 간 장소에서 한마디가 나오면 +1. 한 NPC에게 하루 한 번, 대화 밖 하루 한도 안에서만 오른다.';

insert into public.content_mate_people (npc, tone)
select n.id, 'yo' from public.content_npcs as n where n.id = 'chef'
on conflict (npc) do nothing;

insert into public.content_mate_lines (id, place, npc, tone, text, weight)
select v.id, v.place, 'chef', null, v.line, 3 from (values
  ('market.chef', 'market', '재료는 눈으로 먼저 고르는 법이에요. 저쪽 채소가 좋아 보여요.'),
  ('cape.chef', 'cape', '바닷바람에 간이 배어 있어요. 저녁은 생선으로 할까 봐요.'),
  ('cafe.chef', 'cafe', '남이 차려 준 한 잔은 천천히 마시는 법이에요.')
) as v (id, place, line)
where exists (select 1 from public.content_npcs as n where n.id = 'chef')
on conflict (id) do nothing;

commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select md5(replace(p.prosrc, chr(13), '')) = '05802b6638d87e8d2c3eb44b1b374798' and p.prosecdef and p.proconfig = array['search_path=""']
      and not has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute')
    from pg_proc p where p.oid = 'public.npc_add_points(uuid,text,text,integer)'::regprocedure) as "점수_함수",
  (select count(*) = 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'npc_add_points') as "함수_하나",
  (select count(*) = 1 from public.content_affinity_actions a where a.action = 'walk' and a.npc_daily_points = 1 and a.account_daily_points = 4 and a.note like '%따로 센다%') as "같이_다니기_한도",
  (select count(*) = 1 from public.content_mate_people c where c.npc = 'chef') as "요리사_말투",
  (select count(*) = 3 and bool_and(position(chr(13) in l.text) = 0) from public.content_mate_lines l where l.npc = 'chef') as "요리사_한마디_셋",
  not exists (select 1 from public.content_npcs n where n.enabled and n.id <> all (array(select c.npc from public.content_mate_people c))) as "모든_사람에게_말투"
  ) a, jsonb_each(to_jsonb(a)) e) v;
