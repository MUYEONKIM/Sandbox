-- 뒤의 지역 여덟의 힘을 닿을 수 있는 자리로 놓는다(2026-12-28). 성장 식(plain_grow)의 끝이 500이라 그보다 높은 기준 힘은 아무도 이길 수 없다.
-- 바꾸는 것: content_plain_regions.run_might, content_run_floors의 power와 elite_power, content_plain_spots.power(그 지역의 자리 하나). 모두 정해진 숫자이고 비율을 곱하지 않는다.
-- 바꾸지 않는 것: sort, needs, 켜고 끔, 앞의 여섯 지역, 플레이어의 기록.
-- ⚠ 없는 지역은 건너뛴다. 몇 번을 돌려도 같다. **지역의 SQL을 하나 넣을 때마다 그 지역을 켜기 전에 다시 돌린다**(지역의 SQL에는 전의 숫자가 적혀 있다).
-- ⚠ 이 뒤에 관리 화면에서 이 값들을 고쳤다면 다시 돌릴 때 여기의 숫자로 돌아간다.
-- ⚠ 되돌리기: open-sql/rollback/20270205100000_run_ladder_rollback.sql. 확인만: 20270205100000_run_ladder_check.sql.txt

begin;
set local lock_timeout = '5s';

-- 기준 힘과 자리의 힘: 지역, 기준 힘, 자리, 자리의 힘
with want (id, might, spot, power) as (values
    ('star', 350, 'stargate:court:0', 328),
    ('cave', 360, 'cavegate:court:0', 314),
    ('abyss', 370, 'abyssgate:court:0', 280),
    ('hell', 380, 'hellgate:court:0', 279),
    ('bone', 390, 'bonegate:court:0', 311),
    ('castle', 400, 'castlegate:court:0', 299),
    ('dragon', 410, 'dragongate:court:0', 334),
    ('volcano', 420, 'volcanogate:court:0', 326)
), lands as (
  update public.content_plain_regions g set run_might = w.might from want w where g.id = w.id and g.run_might <> w.might
)
update public.content_plain_spots s set power = w.power from want w where s.id = w.spot and s.power <> w.power;

-- 층의 힘: 지역, 층, 전투와 군주의 힘, 강적의 힘
update public.content_run_floors f set power = w.power, elite_power = w.elite from (values
    ('star', 1, 262, 310), ('star', 2, 284, 310), ('star', 3, 310, 310), ('star', 4, 329, 310), ('star', 5, 351, 329), ('star', 6, 369, 351), ('star', 7, 385, 366), ('star', 8, 316, 366),
    ('cave', 1, 261, 308), ('cave', 2, 283, 308), ('cave', 3, 308, 308), ('cave', 4, 327, 308), ('cave', 5, 349, 327), ('cave', 6, 366, 349), ('cave', 7, 383, 364), ('cave', 8, 314, 364),
    ('abyss', 1, 232, 274), ('abyss', 2, 251, 274), ('abyss', 3, 274, 274), ('abyss', 4, 291, 274), ('abyss', 5, 310, 291), ('abyss', 6, 326, 310), ('abyss', 7, 341, 324), ('abyss', 8, 280, 324),
    ('hell', 1, 231, 273), ('hell', 2, 251, 273), ('hell', 3, 273, 273), ('hell', 4, 290, 273), ('hell', 5, 309, 290), ('hell', 6, 325, 309), ('hell', 7, 340, 323), ('hell', 8, 279, 323),
    ('bone', 1, 258, 305), ('bone', 2, 280, 305), ('bone', 3, 305, 305), ('bone', 4, 324, 305), ('bone', 5, 345, 324), ('bone', 6, 363, 345), ('bone', 7, 380, 361), ('bone', 8, 311, 361),
    ('castle', 1, 248, 293), ('castle', 2, 269, 293), ('castle', 3, 293, 293), ('castle', 4, 312, 293), ('castle', 5, 332, 312), ('castle', 6, 349, 332), ('castle', 7, 366, 347), ('castle', 8, 299, 347),
    ('dragon', 1, 277, 327), ('dragon', 2, 300, 327), ('dragon', 3, 327, 327), ('dragon', 4, 348, 327), ('dragon', 5, 370, 348), ('dragon', 6, 390, 370), ('dragon', 7, 408, 387), ('dragon', 8, 334, 387),
    ('volcano', 1, 271, 320), ('volcano', 2, 294, 320), ('volcano', 3, 320, 320), ('volcano', 4, 340, 320), ('volcano', 5, 362, 340), ('volcano', 6, 381, 362), ('volcano', 7, 399, 379), ('volcano', 8, 326, 379)
  ) as w (id, floor, power, elite) where f.region = w.id and f.floor = w.floor and (f.power <> w.power or f.elite_power <> w.elite);

commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸",
  (select coalesce(string_agg(g.id, ', ' order by g.sort), '없음') from public.content_plain_regions g where g.id in ('star', 'cave', 'abyss', 'hell', 'bone', 'castle', 'dragon', 'volcano')) as "본_지역"
from (select e.key as k, (e.value)::text = 'true' as ok from (
with want (id, might, spot, power) as (values
    ('star', 350, 'stargate:court:0', 328),
    ('cave', 360, 'cavegate:court:0', 314),
    ('abyss', 370, 'abyssgate:court:0', 280),
    ('hell', 380, 'hellgate:court:0', 279),
    ('bone', 390, 'bonegate:court:0', 311),
    ('castle', 400, 'castlegate:court:0', 299),
    ('dragon', 410, 'dragongate:court:0', 334),
    ('volcano', 420, 'volcanogate:court:0', 326)
), floors (id, floor, power, elite) as (values
    ('star', 1, 262, 310), ('star', 2, 284, 310), ('star', 3, 310, 310), ('star', 4, 329, 310), ('star', 5, 351, 329), ('star', 6, 369, 351), ('star', 7, 385, 366), ('star', 8, 316, 366),
    ('cave', 1, 261, 308), ('cave', 2, 283, 308), ('cave', 3, 308, 308), ('cave', 4, 327, 308), ('cave', 5, 349, 327), ('cave', 6, 366, 349), ('cave', 7, 383, 364), ('cave', 8, 314, 364),
    ('abyss', 1, 232, 274), ('abyss', 2, 251, 274), ('abyss', 3, 274, 274), ('abyss', 4, 291, 274), ('abyss', 5, 310, 291), ('abyss', 6, 326, 310), ('abyss', 7, 341, 324), ('abyss', 8, 280, 324),
    ('hell', 1, 231, 273), ('hell', 2, 251, 273), ('hell', 3, 273, 273), ('hell', 4, 290, 273), ('hell', 5, 309, 290), ('hell', 6, 325, 309), ('hell', 7, 340, 323), ('hell', 8, 279, 323),
    ('bone', 1, 258, 305), ('bone', 2, 280, 305), ('bone', 3, 305, 305), ('bone', 4, 324, 305), ('bone', 5, 345, 324), ('bone', 6, 363, 345), ('bone', 7, 380, 361), ('bone', 8, 311, 361),
    ('castle', 1, 248, 293), ('castle', 2, 269, 293), ('castle', 3, 293, 293), ('castle', 4, 312, 293), ('castle', 5, 332, 312), ('castle', 6, 349, 332), ('castle', 7, 366, 347), ('castle', 8, 299, 347),
    ('dragon', 1, 277, 327), ('dragon', 2, 300, 327), ('dragon', 3, 327, 327), ('dragon', 4, 348, 327), ('dragon', 5, 370, 348), ('dragon', 6, 390, 370), ('dragon', 7, 408, 387), ('dragon', 8, 334, 387),
    ('volcano', 1, 271, 320), ('volcano', 2, 294, 320), ('volcano', 3, 320, 320), ('volcano', 4, 340, 320), ('volcano', 5, 362, 340), ('volcano', 6, 381, 362), ('volcano', 7, 399, 379), ('volcano', 8, 326, 379)
), here as (select w.* from want w join public.content_plain_regions g on g.id = w.id)
select
  not exists (select 1 from here w join public.content_plain_regions g on g.id = w.id where g.run_might <> w.might) as "기준_힘",
  not exists (select 1 from here w left join public.content_plain_spots s on s.id = w.spot where s.power is distinct from w.power) as "자리의_힘",
  not exists (select 1 from here h join floors w on w.id = h.id left join public.content_run_floors f on f.region = w.id and f.floor = w.floor where f.power is distinct from w.power or f.elite_power is distinct from w.elite) as "층의_힘",
  not exists (select 1 from here h where (select count(*) from public.content_run_floors f where f.region = h.id) <> 8) as "층은_여덟",
  (select count(*) = 6 and bool_and(g.run_might = v.n) from public.content_plain_regions g join (values ('plain', 100), ('marsh', 115), ('forest', 140), ('cliff', 180), ('prism', 250), ('cloud', 340)) as v (id, n) on v.id = g.id) as "앞의_여섯은_그대로",
  (select bool_and(g.run_might < 100 + public.plain_setting('grow', 400)) from public.content_plain_regions g) as "모두_닿을_수_있는_힘"
) r cross join lateral jsonb_each(to_jsonb(r)) as e) v;
