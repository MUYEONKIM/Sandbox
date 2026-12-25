-- 두 사람의 이름을 바꾼다(2026-12-25 사용자 "농협직원은 농부아저씨로 이름을 바꾸고 바리스타는 매니저님으로 이름을바꾼다").
-- 하는 일: 이름표(content_npcs.name), 성격 카드의 이름(display_name), 다른 주민의 카드와 화제에 나오는 옛 이름을 새 이름으로 바꾼다(조사도 맞춘다).
-- id(coop, barista)와 표, 함수, 정책은 바꾸지 않는다. 플레이어의 친밀도, 대화 기록, 선물 기록은 건드리지 않는다.
-- 배포 순서: 이 파일 → 화면 배포. 다시 실행해도 된다(옛 이름이 없으면 바뀌는 줄이 없다). 전체가 한 트랜잭션이다.
-- 되돌리기: 따로 둔 20261229700000_npc_names_rollback.sql.
-- 확인: 맨 아래 select의 네 칸이 모두 true여야 한다(읽기만 한다).

begin;
set local lock_timeout = '5s';

create or replace function pg_temp.new_names(t text) returns text language sql immutable as $f$
  select replace(replace(replace(replace(replace(replace(replace(replace(
    t,
    '농협 직원과 ', '농부아저씨와 '),
    '농협 직원이 ', '농부아저씨가 '),
    '농협 직원은 ', '농부아저씨는 '),
    '농협 직원', '농부아저씨'),
    '바리스타와 ', '매니저님과 '),
    '바리스타가 ', '매니저님이 '),
    '바리스타는 ', '매니저님은 '),
    '바리스타', '매니저님')
$f$;

update public.content_npcs set name = '농부아저씨' where id = 'coop' and name is distinct from '농부아저씨';
update public.content_npcs set name = '매니저님' where id = 'barista' and name is distinct from '매니저님';

update public.content_npc_cards c set
  display_name = pg_temp.new_names(c.display_name),
  known = pg_temp.new_names(c.known),
  stage3 = pg_temp.new_names(c.stage3)
where concat_ws(' ', c.display_name, c.known, c.stage3) ~ '농협 직원|바리스타';

update public.content_npc_topics t set text = pg_temp.new_names(t.text) where t.text ~ '농협 직원|바리스타';

commit;

select
  (select count(*) = 2 from public.content_npcs where (id, name) in (('coop', '농부아저씨'), ('barista', '매니저님'))) as names_ok,
  (select count(*) = 2 from public.content_npc_cards where (npc_id, display_name) in (('coop', '농부아저씨'), ('barista', '매니저님'))) as cards_ok,
  not exists (select 1 from public.content_npc_cards c where to_jsonb(c)::text ~ '농협 ?직원|바리스타')
    and not exists (select 1 from public.content_npc_topics t where t.text ~ '농협 ?직원|바리스타')
    and not exists (select 1 from public.content_lines l where l.text ~ '농협 ?직원|바리스타')
    and not exists (select 1 from public.content_favor_lines f where f.text ~ '농협 ?직원|바리스타') as no_old_names,
  not exists (select 1 from public.content_npc_cards c where to_jsonb(c)::text ~ '농부아저씨(과|은|이) |매니저님(와|는|가) ')
    and not exists (select 1 from public.content_npc_topics t where t.text ~ '농부아저씨(과|은|이) |매니저님(와|는|가) ') as particles_ok;
