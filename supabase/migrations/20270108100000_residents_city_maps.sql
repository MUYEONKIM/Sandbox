-- 주민이 도시 맵에서도 이야기한다(2026-12-26). 주민 열셋의 설 수 있는 맵(content_npcs.maps)에 도시 맵 여덟을 더한다.
--   이야기(npc_talk), 선물(npc_gift), AI 대화(ai_talk_gate), 부탁이 모두 이 칸을 읽는다. 없으면 도시에서 만난 주민과의 이야기가 거절된다.
--   AI 대화가 받는 장면(ai_talk_scene)에 도시 맵의 이름을 더한다. 정해진 장소가 있는 사람은 전과 같다. 표의 모양은 바꾸지 않는다.
--   이미 있는 맵은 다시 넣지 않아 두 번 실행해도 같고, Studio에서 더한 맵도 그대로 둔다. 전체가 한 트랜잭션이다.
-- ⚠ 배포 순서: 이 파일 → 화면 배포. 이 파일만 실행했을 때 지금 화면은 그대로다(주민은 새 화면 코드가 있어야 도시에 나온다).
-- ⚠ 되돌리는 SQL: rollback/20270108100000_residents_city_maps_rollback.sql
-- 확인 쿼리(읽기만): 20270108100000_residents_city_maps_check.sql.txt. 한 줄이 모두 true여야 한다.

begin;

update public.content_npcs n
set maps = n.maps || array(
  select c.m from unnest(array['cityhomes', 'citydown', 'downshops', 'downplaza', 'downalley', 'citymarket', 'citypark', 'cityschool']) with ordinality as c(m, i)
  where not (c.m = any (n.maps)) order by c.i)
where n.id ~ '^resident_(0[1-9]|1[0-3])$'
  and not (n.maps @> array['cityhomes', 'citydown', 'downshops', 'downplaza', 'downalley', 'citymarket', 'citypark', 'cityschool']);

CREATE OR REPLACE FUNCTION public.ai_talk_scene(who uuid, card content_npc_cards, stage integer, snow boolean, with_time boolean)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_strip_nulls(jsonb_build_object(
    'time_band', case when not with_time then null when k.h >= 6 and k.h < 11 then '아침' when k.h >= 11 and k.h < 17 then '낮'
      when k.h >= 17 and k.h < 19 then '노을' when k.h >= 4 and k.h < 6 then '새벽' else '밤' end,
    'season', case when not with_time then null when k.m between 3 and 5 then '봄' when k.m between 6 and 8 then '여름' when k.m between 9 and 11 then '가을' else '겨울' end,
    'snow', case when with_time then coalesce(snow, false) end,
    'special_day', case when not with_time then null when k.m = 12 and k.d in (24, 25) then '크리스마스' when k.m = 1 and k.d = 1 then '새해 첫날' end,
    'location', (select case p.map when 'plains' then '시작마을' when 'tower1' then '아이티공간 1층 카페 ITS''room' when 'mart' then '상점'
      when 'smithy' then '대장간' when 'farmcoop' then '농협' when 'farm' then '농장' when 'clinic' then '성형외과' when 'casino' then '인생한방 도박장'
      when 'labor' then '노동청' when 'exchange' then '증권거래소' when 'fishing' then '낚시터' when 'campfire' then '캠프파이어'
      -- 언덕 맵처럼 위에 없는 맵: 그 맵에 서 있는 이 NPC의 장소 이름(content_npcs.place)
      else coalesce((select n.place from public.content_npcs n where n.id = (card).npc_id and p.map = any (n.maps)),
        -- 도시를 다니는 주민은 정해진 장소가 없어 맵 이름을 알려 준다(2026-12-26)
        case p.map when 'cityhomes' then '주택가' when 'citydown' then '번화가 사거리' when 'downshops' then '번화가 가게 거리' when 'downplaza' then '번화가 작은 광장' when 'downalley' then '번화가 뒷골목' when 'citymarket' then '시장 골목' when 'citypark' then '중앙공원' when 'cityschool' then '학교 정문 앞' end) end
      from public.profiles p where p.id = who),
    'stage', stage,
    'stage_attitude', case stage when 0 then (card).stage0 when 1 then (card).stage1 when 2 then (card).stage2 when 3 then (card).stage3 else (card).stage4 end
      -- 하트 이벤트(2026-12-24): 결말을 본 사람에게는 결말 뒤 말투를 붙인다
      || coalesce((select ' ' || string_agg(s.after_tone, ' ' order by s.seq) from public.player_heart_scenes h
          join public.content_heart_scenes s on s.npc_id = h.npc and s.seq = h.seq
          where h.player = who and h.npc = (card).npc_id and h.seen_at is not null and s.enabled and s.after_tone <> ''), '')))
  from (select extract(hour from n.t)::integer as h, extract(month from n.t)::integer as m, extract(day from n.t)::integer as d
        from (select now() at time zone 'Asia/Seoul' as t) n) k;
$function$;

select
  count(*) = 13 as residents,
  bool_and(maps @> array['cityhomes', 'citydown', 'downshops', 'downplaza', 'downalley', 'citymarket', 'citypark', 'cityschool']) as city_maps,
  bool_and(maps @> array['plains', 'tower1', 'mart', 'campfire']) as old_maps,
  bool_and(cardinality(maps) = (select count(distinct x) from unnest(maps) x)) as no_repeat,
  (select prosrc like '%번화가 작은 광장%' and not prosecdef from pg_proc where oid = 'public.ai_talk_scene(uuid, public.content_npc_cards, integer, boolean, boolean)'::regprocedure) as scene_names,
  not has_function_privilege('authenticated', 'public.ai_talk_scene(uuid, public.content_npc_cards, integer, boolean, boolean)', 'execute') as scene_closed
from public.content_npcs where id ~ '^resident_(0[1-9]|1[0-3])$';

commit;
