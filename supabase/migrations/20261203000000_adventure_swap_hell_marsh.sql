-- 모험 지옥(adv_2)과 유령 늪(adv_10)의 자리 맞바꾸기(2026-12-03, PM 전달 사용자 "act2랑 act10 (즉 모험 2지옥 이랑, 10 유령늪)이랑 바꾼다.
--   즉 있는 몬스터 배치나 이런건 그대로 유지하지만 서로 레벨이랑 위치만 바꾸는 느낌이다." → 뜻 "맞다", 무기 "자리를 따라감 (추천)", 진행 기록 "자리를 따라감 (추천)").
-- 지옥이 10번째, 유령 늪이 2번째 지역이 된다. 지역 id(adv_2 = 지옥, adv_10 = 유령 늪)와 맵 id는 그대로다.
--   지역을 따라가는 것(이 SQL이 건드리지 않음): 맵 모양, 몬스터 자리·그림·구역 보너스, 지역·중간 보스 이름, 배경 그림, 음악, 지옥 붉은 덮개, 보스 키(run_bosses의 지역 id).
--   자리를 따라가는 것(이 SQL이 맞바꿈): 지역 차례·세기·보스 레벨·보스 세기·열리는 조건, 몬스터·중간 보스·보스 레벨과 세기, 지역 무기, 드랍 줄,
--     처음 잡은 보스·중간 보스 기록, 지역 사이 이어짐, 판 중인 사람의 판 맵과 이번 판 보스 키.
-- 실행할 때 표에 들어 있는 값을 읽어 맞바꾼다(사용자가 운영에서 직접 바꾼 유령 늪 세기 등도 그대로 지옥 줄로 옮겨짐). 함수는 바꾸지 않는다.
-- 하는 일(모두 한 do 블록, 한 번만: adv_2 sort 2·adv_10 sort 10일 때만 하고, 이미 맞바뀌었으면 아무것도 안 함, 그 밖이면 멈춤):
--   0. 기록 표 adventure_swap_1203(what, row)에 바꾸기 전 줄을 남긴다(지역·몬스터 자리·중간 보스·무기 지역·드랍·보스 기록·중간 보스 기록·이어짐·판 중인 판,
--      그리고 사람마다 adventure_power 결과). 화면 권한 없음.
--   1. adventure_zones: adv_2와 adv_10의 sort·strength·boss_level·boss_strength·unlock_after를 맞바꾸고, 다른 지역의 unlock_after도 adv_2 ↔ adv_10.
--      → 평원 → 유령 늪(adv_10) → 얽힌 숲(adv_3), 심연 골짜기(adv_9) → 지옥(adv_2) → 뼈 사막(adv_11).
--   2. adventure_spots 보통 몬스터: 맵 역할(a·l·r·b)마다 레벨 차례((level, x, y) 낮은 것부터)대로 상대 지역 같은 역할 맵의 레벨을 넣는다. 보스 줄은 레벨을 맞바꾼다.
--      자리·그림·bonus는 그대로. 역할마다 수가 다르면 멈춘다(지금 a 10·l 10·r 10·b 6·보스 1로 같음).
--   3. adventure_minis(4 대 2, 같은 쪽끼리, 코드 세션이 정함). 이름은 지역을 따라 그대로, 레벨·세기·금화·무기만:
--        유령 늪(새 2번째) 1(왼길) ← 지옥 2(왼길 뒤쪽), 2(오른길) ← 지옥 4(오른길 뒤쪽)
--        지옥(새 10번째) 2(왼길 뒤쪽) ← 유령 늪 1, 4(오른길 뒤쪽) ← 유령 늪 2,
--          1(왼길 앞쪽) ← 유령 늪 1에서 레벨만 × (지금 지옥 1 ÷ 지옥 2), 3(오른길 앞쪽) ← 유령 늪 2에서 레벨만 × (지옥 3 ÷ 지옥 4)
--      그래서 지역 안 중간 보스 레벨 차례(지옥 1 < 2 < 3 < 4, 유령 늪 1 < 2)는 지금과 같다. 중간 보스 몬스터 자리 줄의 level도 새 값으로.
--      중간 보스 자리가 지옥 1·2 왼길, 3·4 오른길, 유령 늪 1 왼길, 2 오른길이 아니면 멈춘다.
--   4. adventure_weapons: zone을 adv_2 ↔ adv_10(지옥 무기 27종은 2번째 자리 유령 늪에서, 유령 늪 무기 3종은 10번째 자리 지옥에서 나옴).
--      무기 고정 수치는 그 무기 지역 boss_level을 쓰므로 가진 무기의 힘은 그대로다('지역 무기 다 모음'도 sort 8까지라 그대로).
--   5. adventure_item_drops: 지옥 보스 줄 → 유령 늪 보스, 유령 늪 중간 보스 1·2 줄 → 지옥 중간 보스 2·4(3번 규칙에서 값이 그대로 옮겨진 둘).
--   6. adventure_bosses: zone adv_2 ↔ adv_10(사람마다 열린 지역·처음 잡은 보스 수가 그대로).
--   7. adventure_mini_kills: 지옥 1·2 → 유령 늪 1, 지옥 3·4 → 유령 늪 2, 유령 늪 1 → 지옥 2, 유령 늪 2 → 지옥 4(같은 칸으로 모이면 kills 합, first_at 이른 것).
--      중간 보스 기록은 처음 잡을 때 금화 × 5와 모험 창 표시에만 쓴다(열림·장신구 opens는 보스 기록).
--   8. adventure_links: 지역 사이 여덟 줄을 1c → 10a(boss)·10a → 1c, 10b → 3a(boss)·3a → 10b, 9b → 2a(boss)·2a → 9b, 2b → 11a(boss)·11a → 2b로(168줄 그대로).
--   9. 판 중인 사람: run_map이 두 지역 맵이면 같은 역할의 상대 맵으로(adv_2l ↔ adv_10l 등), run_bosses 키 'adv_2' ↔ 'adv_10'과 중간 보스 키(7번과 같은 규칙).
--      판은 없애지 않는다(2026-12-03 운영 판 중 1명: 3a, 키 {adv_1, adv_2} → {adv_1, adv_10}).
--
-- ⚠ 되돌리기 어려운 것(운영): 다시 맞바꾸려면 같은 일을 거꾸로 해야 하고, 중간 보스 4 대 2는 기록 표 adventure_swap_1203의 'minis'·'mini_kills'로만 되돌린다.
--   SQL과 화면(맵 자료의 몬스터 레벨·포탈 행선지·지역 번호)을 함께 올린다. SQL만 먼저면 예전 화면 포탈이 서버 이어짐과 달라 지역을 넘어가지 못하고('bad map'),
--   맵 이름표 레벨이 서버와 다르게 보인다(싸움은 서버 레벨대로 됨). 실행 직후 푸시한다.
--
-- 실행 전 읽기 쿼리(운영 DB에서 읽기만):
--   select id, name, sort, strength, boss_level, boss_strength, unlock_after from public.adventure_zones where id in ('adv_1','adv_2','adv_3','adv_9','adv_10','adv_11') order by sort;
--   select m.zone, m.idx, m.name, m.level, m.strength, m.gold, m.weapon, s.map from public.adventure_minis m
--     left join public.adventure_spots s on s.zone = m.zone and s.kind = 'mini' and s.mini = m.idx where m.zone in ('adv_2','adv_10') order by 1, 2;
--   select map, kind, count(*), min(level), max(level) from public.adventure_spots where zone in ('adv_2','adv_10') group by 1, 2 order by 1, 2;
--   select zone, count(*) from public.adventure_weapons where zone in ('adv_2','adv_10') group by 1;
--   select zone, spot, idx, item, tier, chance from public.adventure_item_drops where zone in ('adv_2','adv_10') order by 1, 2, 3;
--   select zone, count(*) from public.adventure_bosses where zone in ('adv_2','adv_10') group by 1;
--   select zone, idx, count(*) from public.adventure_mini_kills where zone in ('adv_2','adv_10') group by 1, 2 order by 1, 2;
--   select p.nickname, a.run_map, a.run_bosses from public.adventure_players a join public.profiles p on p.id = a.player where a.in_run;
--   -- 확인 쿼리 자리값: P(adventure_players 줄 수)
--   select count(*) as p from public.adventure_players;
--
-- 확인 쿼리(운영 DB에서 읽기만, 모든 칸 true. P는 위 마지막 읽기 쿼리 값으로 바꾼다):
--   with b as (select what, row from public.adventure_swap_1203),
--   bz as (select row ->> 'id' as id, row from b where what = 'zone')
--   select
--     (select count(*) from b where what = 'power') = P as power_rows,
--     not exists (select 1 from b where b.what = 'power' and ((public.adventure_power((b.row ->> 'player')::uuid) - 'fx')
--         || jsonb_build_object('fx', (public.adventure_power((b.row ->> 'player')::uuid) -> 'fx') - 'titleExp' - 'titleGold'))
--       is distinct from ((b.row -> 'power') - 'fx') || jsonb_build_object('fx', ((b.row -> 'power') -> 'fx') - 'titleExp' - 'titleGold')) as power_same,
--     (select sort from public.adventure_zones where id = 'adv_10') = 2 and (select sort from public.adventure_zones where id = 'adv_2') = 10 as sorts,
--     (select (strength, boss_level, boss_strength, unlock_after) from public.adventure_zones where id = 'adv_10')
--       = (select ((row ->> 'strength')::numeric, (row ->> 'boss_level')::numeric, (row ->> 'boss_strength')::numeric, row ->> 'unlock_after') from bz where id = 'adv_2')
--     and (select (strength, boss_level, boss_strength, unlock_after) from public.adventure_zones where id = 'adv_2')
--       = (select ((row ->> 'strength')::numeric, (row ->> 'boss_level')::numeric, (row ->> 'boss_strength')::numeric, row ->> 'unlock_after') from bz where id = 'adv_10') as zone_values,
--     (select unlock_after from public.adventure_zones where id = 'adv_3') = 'adv_10' and (select unlock_after from public.adventure_zones where id = 'adv_11') = 'adv_2' as unlock_chain,
--     (select string_agg(s.level::text, ',' order by s.map, s.level, s.x, s.y) from public.adventure_spots s where s.zone = 'adv_10' and s.kind <> 'mini')
--       = (select string_agg(row ->> 'level', ',' order by replace(row ->> 'map', 'adv_2', 'adv_10'), (row ->> 'level')::numeric, (row ->> 'x')::int, (row ->> 'y')::int)
--          from b where what = 'spot' and row ->> 'zone' = 'adv_2' and row ->> 'kind' <> 'mini') as spot_levels_marsh,
--     (select string_agg(s.level::text, ',' order by s.map, s.level, s.x, s.y) from public.adventure_spots s where s.zone = 'adv_2' and s.kind <> 'mini')
--       = (select string_agg(row ->> 'level', ',' order by replace(row ->> 'map', 'adv_10', 'adv_2'), (row ->> 'level')::numeric, (row ->> 'x')::int, (row ->> 'y')::int)
--          from b where what = 'spot' and row ->> 'zone' = 'adv_10' and row ->> 'kind' <> 'mini') as spot_levels_hell,
--     not exists (select 1 from public.adventure_spots s join public.adventure_minis m on m.zone = s.zone and m.idx = s.mini where s.kind = 'mini' and s.level <> m.level) as mini_spot_levels,
--     (select count(*) from public.adventure_minis where zone = 'adv_2' and strength = (select (row ->> 'strength')::numeric from b where what = 'mini' and row ->> 'zone' = 'adv_10' and (row ->> 'idx')::int = case when idx <= 2 then 1 else 2 end)) = 4
--       and (select count(*) from public.adventure_minis m where zone = 'adv_10' and (level, strength) = (select (row ->> 'level')::numeric, (row ->> 'strength')::numeric from b where what = 'mini' and row ->> 'zone' = 'adv_2' and (row ->> 'idx')::int = m.idx * 2)) = 2 as minis_moved,
--     (select string_agg(level::text, ',' order by idx) from public.adventure_minis where zone = 'adv_2')
--       = (select string_agg(level::text, ',' order by level) from public.adventure_minis where zone = 'adv_2') as hell_mini_order,
--     (select count(*) from public.adventure_weapons where zone = 'adv_10') = (select count(*) from b where what = 'weapon' and row ->> 'zone' = 'adv_2')
--       and (select count(*) from public.adventure_weapons where zone = 'adv_2') = (select count(*) from b where what = 'weapon' and row ->> 'zone' = 'adv_10') as weapons_moved,
--     (select count(*) from public.adventure_item_drops where zone = 'adv_10' and spot = 'boss') = (select count(*) from b where what = 'drop' and row ->> 'zone' = 'adv_2' and row ->> 'spot' = 'boss')
--       and (select string_agg(idx::text, ',' order by idx) from public.adventure_item_drops where zone = 'adv_2' and spot = 'mini') is not distinct from
--         (select string_agg(case (row ->> 'idx')::int when 1 then '2' else '4' end, ',' order by (row ->> 'idx')::int) from b where what = 'drop' and row ->> 'zone' = 'adv_10' and row ->> 'spot' = 'mini') as drops_moved,
--     (select count(*) from public.adventure_bosses where zone = 'adv_10') = (select count(*) from b where what = 'boss_kill' and row ->> 'zone' = 'adv_2')
--       and (select count(*) from public.adventure_bosses where zone = 'adv_2') = (select count(*) from b where what = 'boss_kill' and row ->> 'zone' = 'adv_10') as boss_kills_moved,
--     (select count(*) from public.adventure_mini_kills where zone = 'adv_10' and idx > 2) = 0 and (select count(*) from public.adventure_mini_kills where zone = 'adv_2' and idx in (1, 3)) = 0 as mini_kills_moved,
--     (select count(*) from public.adventure_links) = 168
--       and (select count(*) from public.adventure_links where (from_map, to_map, need) in (('adv_1c','adv_10a','boss'), ('adv_10b','adv_3a','boss'), ('adv_9b','adv_2a','boss'), ('adv_2b','adv_11a','boss'))) = 4
--       and (select count(*) from public.adventure_links where (from_map, to_map) in (('adv_10a','adv_1c'), ('adv_3a','adv_10b'), ('adv_2a','adv_9b'), ('adv_11a','adv_2b')) and need is null) = 4
--       and not exists (select 1 from public.adventure_links where (from_map, to_map) in (('adv_1c','adv_2a'), ('adv_2b','adv_3a'), ('adv_9b','adv_10a'), ('adv_10b','adv_11a'))) as links_ok,
--     not exists (select 1 from public.adventure_players p join b on b.what = 'run' and (b.row ->> 'player')::uuid = p.player where not p.in_run) as runs_kept,
--     not has_table_privilege('authenticated', 'public.adventure_swap_1203', 'SELECT,INSERT,UPDATE,DELETE')
--       and not has_table_privilege('anon', 'public.adventure_swap_1203', 'SELECT,INSERT,UPDATE,DELETE')
--       and (select relrowsecurity from pg_class where oid = 'public.adventure_swap_1203'::regclass) as new_table_private,
--     (select string_agg(attname, ',' order by attname) from pg_attribute where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped
--       and has_column_privilege('authenticated', attrelid, attnum, 'UPDATE')) = 'inventory,map,x,y' as profiles_update_cols,
--     (select string_agg(p, ',') from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
--       where has_table_privilege('authenticated', 'public.profiles', p)) = 'SELECT' as profiles_auth_select_only,
--     not has_table_privilege('anon', 'public.profiles', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as profiles_anon_none,
--     not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
--       and (c.relkind not in ('r', 'p') or not c.relrowsecurity)
--       and (has_table_privilege('anon', c.oid, 'INSERT,UPDATE,DELETE') or has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE')
--         or exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
--           and (has_column_privilege('anon', c.oid, a.attnum, 'INSERT,UPDATE') or has_column_privilege('authenticated', c.oid, a.attnum, 'INSERT,UPDATE'))))) as no_open_writes,
--     (select string_agg(distinct tablename || ':' || cmd, ',' order by tablename || ':' || cmd) from pg_policies
--       where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')) = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE' as same_write_policies;
--   칸 뜻: power_rows·power_same 사람마다 전투 스텟(칭호 몫 빼고)이 실행 전과 같음, sorts·zone_values·unlock_chain 지역 차례·값·열리는 조건 맞바뀜,
--     spot_levels_* 두 지역 보통·보스 몬스터 레벨이 상대 지역의 실행 전 레벨 그대로(같은 역할, 같은 차례), mini_spot_levels 중간 보스 자리 레벨 = 표,
--     minis_moved·hell_mini_order 중간 보스 규칙과 지옥 레벨 차례, weapons_moved·drops_moved·boss_kills_moved·mini_kills_moved 자리를 따라 옮겨짐,
--     links_ok 이어짐 여덟 줄, runs_kept 판 중이던 사람의 판이 남음, new_table_private 기록 표에 화면 권한 없음, 뒤 다섯 칸은 권한 확인(docs/agent/workflow.md 3절).

create table if not exists public.adventure_swap_1203 (
  id bigint generated always as identity primary key,
  what text not null,
  row jsonb not null,
  at timestamptz not null default now()
);
comment on table public.adventure_swap_1203 is '지옥(adv_2)·유령 늪(adv_10) 자리 맞바꾸기 전 값(2026-12-03). 되돌릴 때만 읽는다.';
alter table public.adventure_swap_1203 enable row level security;
revoke all on table public.adventure_swap_1203 from anon, authenticated;

do $$
declare
  h public.adventure_zones%rowtype;
  g public.adventure_zones%rowtype;
  n int;
begin
  select * into strict h from public.adventure_zones where id = 'adv_2';
  select * into strict g from public.adventure_zones where id = 'adv_10';
  if h.sort = 10 and g.sort = 2 then
    raise notice '이미 맞바꿨다(아무것도 하지 않음)';
    return;
  elsif not (h.sort = 2 and g.sort = 10) then
    raise exception 'adv_2 sort %, adv_10 sort %: 예상과 다름', h.sort, g.sort;
  end if;

  -- 중간 보스 자리 점검(3번 규칙의 전제)
  if (select string_agg(m.zone || '#' || m.idx || '@' || right(s.map, 1), ',' order by m.zone, m.idx)
      from public.adventure_minis m join public.adventure_spots s on s.zone = m.zone and s.kind = 'mini' and s.mini = m.idx
      where m.zone in ('adv_2', 'adv_10')) is distinct from 'adv_10#1@l,adv_10#2@r,adv_2#1@l,adv_2#2@l,adv_2#3@r,adv_2#4@r' then
    raise exception '중간 보스 자리가 예상(지옥 1·2 왼길, 3·4 오른길, 유령 늪 1 왼길, 2 오른길)과 다름';
  end if;
  -- 역할마다 보통 몬스터 수 점검
  select count(*) into n from (
    select right(map, 1) as role, count(*) filter (where zone = 'adv_2') as a, count(*) filter (where zone = 'adv_10') as b
    from public.adventure_spots where zone in ('adv_2', 'adv_10') and kind = 'normal' group by 1
  ) q where q.a <> q.b;
  if n > 0 or (select count(*) from public.adventure_spots where zone = 'adv_2' and kind = 'boss') <> 1
     or (select count(*) from public.adventure_spots where zone = 'adv_10' and kind = 'boss') <> 1 then
    raise exception '두 지역 몬스터 수가 역할마다 같지 않음';
  end if;
  -- 이어짐 점검
  if (select count(*) from public.adventure_links where (from_map, to_map, coalesce(need, '-')) in
      (('adv_1c','adv_2a','boss'), ('adv_2a','adv_1c','-'), ('adv_2b','adv_3a','boss'), ('adv_3a','adv_2b','-'),
       ('adv_9b','adv_10a','boss'), ('adv_10a','adv_9b','-'), ('adv_10b','adv_11a','boss'), ('adv_11a','adv_10b','-'))) <> 8 then
    raise exception '지역 사이 이어짐 여덟 줄이 예상과 다름';
  end if;

  -- 0. 바꾸기 전 기록
  insert into public.adventure_swap_1203 (what, row)
    select 'zone', to_jsonb(z) from public.adventure_zones z where z.id in ('adv_2', 'adv_10') or z.unlock_after in ('adv_2', 'adv_10');
  insert into public.adventure_swap_1203 (what, row) select 'spot', to_jsonb(s) from public.adventure_spots s where s.zone in ('adv_2', 'adv_10');
  insert into public.adventure_swap_1203 (what, row) select 'mini', to_jsonb(m) from public.adventure_minis m where m.zone in ('adv_2', 'adv_10');
  insert into public.adventure_swap_1203 (what, row) select 'weapon', jsonb_build_object('id', w.id, 'zone', w.zone) from public.adventure_weapons w where w.zone in ('adv_2', 'adv_10');
  insert into public.adventure_swap_1203 (what, row) select 'drop', to_jsonb(d) from public.adventure_item_drops d where d.zone in ('adv_2', 'adv_10');
  insert into public.adventure_swap_1203 (what, row) select 'boss_kill', to_jsonb(k) from public.adventure_bosses k where k.zone in ('adv_2', 'adv_10');
  insert into public.adventure_swap_1203 (what, row) select 'mini_kill', to_jsonb(k) from public.adventure_mini_kills k where k.zone in ('adv_2', 'adv_10');
  insert into public.adventure_swap_1203 (what, row)
    select 'link', to_jsonb(l) from public.adventure_links l
    where (l.from_map like 'adv\_2_' or l.from_map like 'adv\_10_' or l.to_map like 'adv\_2_' or l.to_map like 'adv\_10_')
      and (select zone from public.adventure_maps where map = l.from_map) is distinct from (select zone from public.adventure_maps where map = l.to_map);
  insert into public.adventure_swap_1203 (what, row)
    select 'run', jsonb_build_object('player', a.player, 'run_map', a.run_map, 'run_bosses', a.run_bosses) from public.adventure_players a where a.in_run;
  insert into public.adventure_swap_1203 (what, row)
    select 'power', jsonb_build_object('player', a.player, 'power', public.adventure_power(a.player)) from public.adventure_players a;

  -- 1. 지역 값(sort는 겹치지 않게 잠깐 음수로)
  update public.adventure_zones set sort = -2 where id = 'adv_2';
  update public.adventure_zones set sort = h.sort, strength = h.strength, boss_level = h.boss_level, boss_strength = h.boss_strength, unlock_after = h.unlock_after where id = 'adv_10';
  update public.adventure_zones set sort = g.sort, strength = g.strength, boss_level = g.boss_level, boss_strength = g.boss_strength, unlock_after = g.unlock_after where id = 'adv_2';
  update public.adventure_zones set unlock_after = case unlock_after when 'adv_2' then 'adv_10' else 'adv_2' end
    where unlock_after in ('adv_2', 'adv_10') and id not in ('adv_2', 'adv_10');

  -- 2. 보통·보스 몬스터 레벨(역할마다 차례대로 상대 지역 레벨)
  create temp table swap_spots on commit drop as
    select s.map, s.x, s.y, s.kind, s.level,
      case when s.zone = 'adv_2' then 'adv_10' else 'adv_2' end || right(s.map, 1) as pair,
      row_number() over (partition by s.map, s.kind order by s.level, s.x, s.y) as rk
    from public.adventure_spots s where s.zone in ('adv_2', 'adv_10') and s.kind in ('normal', 'boss');
  update public.adventure_spots s set level = o.level
    from swap_spots t join swap_spots o on o.map = t.pair and o.kind = t.kind and o.rk = t.rk
    where s.map = t.map and s.x = t.x and s.y = t.y;

  -- 3. 중간 보스(이름 그대로, 레벨·세기·금화·무기)
  create temp table swap_minis on commit drop as select * from public.adventure_minis where zone in ('adv_2', 'adv_10');
  update public.adventure_minis m set level = o.level, strength = o.strength, gold = o.gold, weapon = o.weapon
    from swap_minis o where m.zone = 'adv_10' and o.zone = 'adv_2' and o.idx = m.idx * 2;
  update public.adventure_minis m set
      level = case when m.idx in (2, 4) then o.level
        else round(o.level * (select h1.level from swap_minis h1 where h1.zone = 'adv_2' and h1.idx = m.idx)
          / (select h2.level from swap_minis h2 where h2.zone = 'adv_2' and h2.idx = m.idx + 1)) end,
      strength = o.strength, gold = o.gold, weapon = o.weapon
    from swap_minis o where m.zone = 'adv_2' and o.zone = 'adv_10' and o.idx = case when m.idx <= 2 then 1 else 2 end;
  update public.adventure_spots s set level = m.level from public.adventure_minis m
    where s.kind = 'mini' and s.zone = m.zone and s.mini = m.idx and s.zone in ('adv_2', 'adv_10');

  -- 4. 무기 지역
  update public.adventure_weapons set zone = case zone when 'adv_2' then 'adv_10' else 'adv_2' end where zone in ('adv_2', 'adv_10');

  -- 5. 드랍 줄
  update public.adventure_item_drops set
      zone = case zone when 'adv_2' then 'adv_10' else 'adv_2' end,
      idx = case when spot = 'boss' then null
        when zone = 'adv_10' then case idx when 1 then 2 else 4 end
        else case when idx <= 2 then 1 else 2 end end
    where zone in ('adv_2', 'adv_10');

  -- 6. 보스 기록(기본 키가 겹치지 않게 지우고 다시 넣음)
  create temp table swap_boss_kills on commit drop as select * from public.adventure_bosses where zone in ('adv_2', 'adv_10');
  delete from public.adventure_bosses where zone in ('adv_2', 'adv_10');
  insert into public.adventure_bosses (player, zone, first_at, kills)
    select player, case zone when 'adv_2' then 'adv_10' else 'adv_2' end, first_at, kills from swap_boss_kills;

  -- 7. 중간 보스 기록(같은 칸으로 모이면 합침)
  create temp table swap_mini_kills on commit drop as select * from public.adventure_mini_kills where zone in ('adv_2', 'adv_10');
  delete from public.adventure_mini_kills where zone in ('adv_2', 'adv_10');
  insert into public.adventure_mini_kills (player, zone, idx, first_at, kills)
    select player, nz, ni, min(first_at), sum(kills) from (
      select player, first_at, kills,
        case zone when 'adv_2' then 'adv_10' else 'adv_2' end as nz,
        case when zone = 'adv_2' then case when idx <= 2 then 1 else 2 end else case idx when 1 then 2 else 4 end end as ni
      from swap_mini_kills
    ) q group by player, nz, ni;

  -- 8. 지역 사이 이어짐
  delete from public.adventure_links where (from_map, to_map) in
    (('adv_1c','adv_2a'), ('adv_2a','adv_1c'), ('adv_2b','adv_3a'), ('adv_3a','adv_2b'),
     ('adv_9b','adv_10a'), ('adv_10a','adv_9b'), ('adv_10b','adv_11a'), ('adv_11a','adv_10b'));
  insert into public.adventure_links (from_map, to_map, need) values
    ('adv_1c', 'adv_10a', 'boss'), ('adv_10a', 'adv_1c', null), ('adv_10b', 'adv_3a', 'boss'), ('adv_3a', 'adv_10b', null),
    ('adv_9b', 'adv_2a', 'boss'), ('adv_2a', 'adv_9b', null), ('adv_2b', 'adv_11a', 'boss'), ('adv_11a', 'adv_2b', null);

  -- 9. 판 중인 사람: 판 맵은 같은 역할 상대 맵으로, 이번 판 보스 키는 자리를 따라
  update public.adventure_players set run_map = case when run_map like 'adv\_2_' then 'adv_10' else 'adv_2' end || right(run_map, 1)
    where run_map like 'adv\_2_' or run_map like 'adv\_10_';
  update public.adventure_players a set run_bosses = (
      select coalesce(array_agg(distinct k order by k), '{}') from (
        select case
          when key = 'adv_2' then 'adv_10'
          when key = 'adv_10' then 'adv_2'
          when key in ('adv_2#1', 'adv_2#2') then 'adv_10#1'
          when key in ('adv_2#3', 'adv_2#4') then 'adv_10#2'
          when key = 'adv_10#1' then 'adv_2#2'
          when key = 'adv_10#2' then 'adv_2#4'
          else key end as k
        from unnest(a.run_bosses) as key
      ) q)
    where a.run_bosses && array['adv_2', 'adv_10', 'adv_2#1', 'adv_2#2', 'adv_2#3', 'adv_2#4', 'adv_10#1', 'adv_10#2'];
end $$;
