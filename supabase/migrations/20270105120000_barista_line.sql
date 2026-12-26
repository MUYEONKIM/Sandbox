-- 바리스타 하트 이벤트의 한 문장 빼기(2026-12-26 사용자 "추천대로간다. 확정한다").
-- 구리 팬을 요리사에게서 골드로도 사게 되어, 구리 팬이 있는 사람에게 나오는 답의 "광석을 직접 캐서요?"가 맞지 않는 때가 있다. 그 문장만 뺀다.
-- 플레이어의 기록은 건드리지 않는다. 다시 실행해도 된다(이미 뺐으면 아무것도 하지 않는다).
-- 되돌리기: open-sql\rollback\20270105120000_barista_line_rollback.sql

begin;
set local lock_timeout = '5s';

update public.content_heart_scenes s
set script = replace(s.script::text, '생선이 정말 잘 구워져요. 광석을 직접 캐서요? 손님은', '생선이 정말 잘 구워져요. 손님은')::jsonb
where s.npc_id = 'barista' and position('생선이 정말 잘 구워져요. 광석을 직접 캐서요? 손님은' in s.script::text) > 0;

commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  not exists (select 1 from public.content_heart_scenes s where position('광석을 직접 캐서요?' in s.script::text) > 0) as "문장_뺌",
  (select count(*) = 1 from public.content_heart_scenes s where s.npc_id = 'barista'
    and position('구리 팬이요? 열이 고르게 올라서 생선이 정말 잘 구워져요. 손님은 가끔 사람을 놀라게 해요.' in s.script::text) > 0) as "나머지_그대로",
  not has_table_privilege('authenticated', 'public.content_heart_scenes', 'SELECT,INSERT,UPDATE,DELETE') as "표_닫힘"
  ) a, jsonb_each(to_jsonb(a)) e) v;
