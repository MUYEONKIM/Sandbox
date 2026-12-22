-- 작업장 몬스터 없애기(2026-12-21). 사용자 "작업장의 괴물들 없애줘".
-- 하는 일: 작업장 네 곳(채집장, 채석장, 벌목장, 낚시터)의 몬스터를 정한 표 workplace_monsters의 줄을 지운다.
--   줄이 없으면 workplace_monster(place)가 null을 돌려주고 화면은 몬스터를 만들지 않는다. 배포하지 않아도 실행한 때부터 나오지 않는다.
--   이미 작업장에 들어와 있던 화면에 남은 몬스터는 때려도 체력을 깎지 못하고(monster_hit이 null), 잡히면 다시 생기지 않는다. 나갔다 들어오면 없다.
-- 그대로 두는 것: 표 workplace_monsters, 함수 셋(workplace_monster, kill_workplace_monster, monster_hit),
--   던전과 함께 쓰는 monsters 표, 화면 코드, 사람끼리 공격하는 규칙.
-- 다시 실행해도 된다.
--
-- 다시 넣으려면 아래 한 문장을 실행한다(넷 다 살아 있는 채로 시작하고, 잡히면 180분 뒤에 다시 생긴다).
--   insert into public.workplace_monsters (map, kind, respawn_minutes) values
--     ('gathering', 'orc', 180), ('quarry', 'soldier', 180), ('logging', 'demon', 180), ('fishing', 'blood', 180)
--   on conflict (map) do nothing;

begin;

delete from public.workplace_monsters where map in ('gathering', 'quarry', 'logging', 'fishing');

commit;

-- ───────── 확인: 작업장_몬스터는 0, 나머지는 모두 true ─────────
select
  (select count(*) from public.workplace_monsters) as "작업장_몬스터",
  (select bool_and(public.workplace_monster(w.map) is null) from unnest(array['gathering', 'quarry', 'logging', 'fishing']) as w (map)) as "네_곳_모두_없음",
  (select string_agg(m.id || ':' || m.dungeon, ',' order by m.id) from public.monsters m) = 'blood:inferno,demon:inferno,orc:meadow,soldier:meadow' as "던전_몬스터_그대로",
  (select count(*) = 3 from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname, md5(replace(p.prosrc, E'\r', ''))) in (
    ('workplace_monster', 'c1dd0a87dd2464cb7a887d615d34de84'),
    ('kill_workplace_monster', '4a6cb608c8fd688524f74b3199af2582'),
    ('monster_hit', '3d7aa80f69a1c44e1c245717fe175efa'))) as "함수_셋_그대로";
