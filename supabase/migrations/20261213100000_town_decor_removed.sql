-- 시작마을을 꾸민 장식과 깔린 바닥을 플레이어가 지울 수 있게 한다(2026-12-13, PM 전달·PM이 정한 규칙).
--   사용자: "마을을 꾸민 장식품들도 사람들이 삭제 할 수 있도록한다", 덧붙임 "깔려있는 타일도 자유롭게 했으면 좋겠다".
--   장식: 소품(가로등·가로수·과일나무·화분·화단·상자·수레 등, 크리스마스 동안만 서는 눈사람·선물·포인세티아 포함), 벤치, 야외 탁자·의자·개집, 난간(한 칸씩).
--   지울 수 없는 것: 건물, 문, 포탈, 우체통, 게시판, 명예의 전당, 트리·모닥불 자리(둘레 그루터기 포함), 산길 아치, 던전 동굴.
--   깔린 바닥: 미리 구운 바닥의 보도블록·판석·광장 돌·흙길·꽃밭을 한 칸씩 지운다. 지운 칸은 맨땅(평소 잔디, 크리스마스 동안 눈 바닥)이다.
--     그 칸에 건물·지울 수 없는 것·포탈, 아직 남은 장식, 블록이 있으면 지울 수 없다. 원래 잔디인 칸과 상점 문 앞 매트 칸 (44, 26)은 지울 것이 없다.
--   바닥 타일 블록(id가 rd_tile_로 시작하는 블록 58가지, 화면 blocks.ts isFloorTile과 같은 것)은 납작해 길을 막지 않으므로,
--     건물·지울 수 없는 것·포탈 칸과 아직 남은 장식 칸이 아니면 금지 칸(문 앞 통로·포탈 둘레·도착 칸·일어나는 칸 둘레·가림 칸)에도 놓는다(맨 아래 z = 0만).
--     바닥 타일이 아닌 블록은 전과 같다(금지 칸이 아니거나, 지운 장식 자리).
--   누구나 지우고, 지우면 모든 사람 화면에 바로 보인다(Realtime). 가방에는 아무것도 들어오지 않는다. 플레이어는 되살릴 수 없다.
--
-- 하는 일:
--   1. town_decor_removed 표: 지운 장식 하나가 한 줄(맵, 장식 왼쪽 위 칸 x·y, 지운 사람, 시각).
--      town_floor_removed 표: 지운 바닥 한 칸이 한 줄(맵, 칸 x·y, 지운 사람, 시각).
--      두 표 모두 로그인한 사람은 모두 읽고, 자기 이름으로 넣기만 한다(고치기·지우기 없음, anon 권한 없음). Realtime 발행에 넣는다.
--   2. plains_decor_code(x, y): 장식 칸 판(64줄 × 64글자, 화면 src/game/townPlan.ts DECOR_ROWS와 같음).
--      '0' 지울 수 있는 장식이 아닌 빈 칸, 'a'~'f' 그 장식을 지우면 블록을 놓을 수 있게 되는 칸, 'A'~'F' 지워도 계속 막는 칸
--      (문 앞 통로·포탈과 도착 칸·일어나는 칸 둘레·자리에 다가가는 칸, 또는 블록이 문·포탈·우체통·게시판을 덮는 칸),
--      '#' 무엇도 놓거나 지울 수 없는 칸(건물·지울 수 없는 장식·우체통·게시판·명예의 전당·트리·모닥불·그루터기·아치·동굴, 포탈 칸, 두 철 합침).
--      글자 차례 k(a·A = 0) = dx + 3 × dy가 그 칸에서 장식 왼쪽 위 칸까지 거리다. 'a'·'A' 칸이 지운 기록의 자리다.
--      조각 451개(소품 263·벤치 35·야외 가구 18·난간 135칸, 크리스마스·평소 합침), 칸 494개 = 지우면 풀리는 칸 489 + 계속 막는 칸 5, '#' 칸 378개.
--   3. plains_floor_code(x, y): 깔린 바닥 판(64줄 × 64글자, 화면 townPlan.ts FLOOR_ROWS와 같음). 'g' 잔디, 'T' 보도블록, 'S' 판석, 'P' 광장 돌, 'd' 흙길, 'f' 꽃밭, 'm' 매트.
--      지울 수 있는 바닥 칸 2157개(보도블록 513·판석 890·광장 돌 220·흙길 126·꽃밭 408), 그 가운데 장식·'#' 칸이 아닌 1937칸은 지금 바로 지울 수 있다.
--   4. plains_decor_freed(x, y): 그 칸 장식을 지웠고 계속 막는 칸이 아니면 true. plains_cell_open(x, y): '#' 칸이 아니고 남은 장식도 없으면 true(둘 다 표를 읽어 stable).
--   5. 블록 넣기 정책 "players place blocks": 시작마을 조건을 not plains_reserved(x, y) 에서
--      (not plains_reserved(x, y) or plains_decor_freed(x, y) or (바닥 타일 블록이고 z = 0이고 plains_cell_open(x, y)))로.
--      나머지 조건은 20261128100000_village_campfire.sql 그대로다. plains_reserved(금지 1275칸)는 바꾸지 않는다.
--   다시 실행해도 된다(create table if not exists, create or replace, 정책은 지우고 다시, 발행은 없을 때만 더함). 줄은 건드리지 않는다.
--
-- ⚠ 배포 순서: 이 파일 → 화면 배포(docs/agent/workflow.md 3절). 화면이 먼저 나가면 지우기 요청이 표가 없어 실패한다(장식·바닥은 그대로).
-- ⚠ 되돌리기 어려운 것: 없다. 되돌리려면 20261128100000_village_campfire.sql의 "players place blocks" 정책을 다시 만들고,
--   alter publication supabase_realtime drop table public.town_decor_removed, public.town_floor_removed,
--   drop table public.town_decor_removed, public.town_floor_removed, drop function 넷(plains_cell_open, plains_decor_freed, plains_decor_code, plains_floor_code).
--   다만 그 사이 지운 장식 자리와 금지 칸에 놓인 블록은 남는다(지울 수 있다).
--
-- 되살리기(운영 SQL Editor). 지운 기록 줄을 지우면 그 장식·바닥이 돌아온다. 이미 접속한 사람은 새로 고치거나 다시 접속하면 보인다.
--   장식
--     최근 지운 것:     select x, y, removed_by, removed_at from public.town_decor_removed where map = 'plains' order by removed_at desc limit 50;
--     장식 하나:        delete from public.town_decor_removed where map = 'plains' and x = 31 and y = 16;   -- (31, 16) 가로등
--     한 사람이 지운 것: delete from public.town_decor_removed where map = 'plains' and removed_by = '<사람 id>';
--     어느 때 뒤 모두:  delete from public.town_decor_removed where map = 'plains' and removed_at >= '2026-12-14 00:00+09';
--     모두:             delete from public.town_decor_removed where map = 'plains';
--     되살린 장식 자리에 그 사이 놓인 블록(장식과 겹쳐 보임, 필요하면 지운다):
--       select b.x, b.y, b.z, b.block, b.placed_by from public.blocks b where b.map = 'plains'
--         and public.plains_decor_code(b.x, b.y) not in ('0', '#') and not public.plains_cell_open(b.x, b.y);
--   바닥(장식과 같은 식, 표만 town_floor_removed)
--     최근 지운 것:     select x, y, removed_by, removed_at from public.town_floor_removed where map = 'plains' order by removed_at desc limit 50;
--     한 칸:            delete from public.town_floor_removed where map = 'plains' and x = 30 and y = 27;   -- (30, 27) 광장 돌
--     한 사람이 지운 것: delete from public.town_floor_removed where map = 'plains' and removed_by = '<사람 id>';
--     어느 때 뒤 모두:  delete from public.town_floor_removed where map = 'plains' and removed_at >= '2026-12-14 00:00+09';
--     모두:             delete from public.town_floor_removed where map = 'plains';
--     (되살린 바닥 위에 그 사이 놓인 블록은 그대로 둬도 된다: 바닥 위에 놓인 것으로 보인다.)
--
-- 확인 쿼리(운영 DB에서 읽기만, 17칸 모두 true. 뒤 다섯 칸은 docs/agent/workflow.md 3절 권한 칸, 다섯째 칸 값에 town_decor_removed:INSERT·town_floor_removed:INSERT를 더함):
--   select
--     (select bool_and((select string_agg(column_name || ':' || data_type || ':' || is_nullable, ',' order by ordinal_position) from information_schema.columns
--       where table_schema = 'public' and table_name = t)
--       = 'map:text:NO,x:smallint:NO,y:smallint:NO,removed_by:uuid:YES,removed_at:timestamp with time zone:NO')
--      from unnest(array['town_decor_removed', 'town_floor_removed']) t) as columns_ok,
--     (select bool_and(c.relrowsecurity and exists (select 1 from pg_publication_tables p where p.pubname = 'supabase_realtime' and p.schemaname = 'public' and p.tablename = c.relname))
--      from pg_class c where c.oid in ('public.town_decor_removed'::regclass, 'public.town_floor_removed'::regclass)) as rls_realtime_on,
--     (select string_agg(c.relname || '/' || polname || ':' || polcmd::text, ',' order by c.relname, polname) from pg_policy p join pg_class c on c.oid = p.polrelid
--       where c.oid in ('public.town_decor_removed'::regclass, 'public.town_floor_removed'::regclass))
--       = 'town_decor_removed/players read removed decor:r,town_decor_removed/players remove town decor:a,town_floor_removed/players read removed floor:r,town_floor_removed/players remove town floor:a' as removed_policies,
--     (select bool_and(has_table_privilege('authenticated', c.oid, 'SELECT')
--       and not has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
--       and (select string_agg(attname, ',' order by attname) from pg_attribute where attrelid = c.oid and attnum > 0 and not attisdropped
--         and has_column_privilege('authenticated', attrelid, attnum, 'INSERT')) = 'map,x,y'
--       and not has_any_column_privilege('authenticated', c.oid, 'UPDATE')
--       and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
--       and not has_any_column_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE'))
--      from pg_class c where c.oid in ('public.town_decor_removed'::regclass, 'public.town_floor_removed'::regclass)) as removed_grants,
--     (select count(*) = 4 and bool_and(l.lanname = 'sql' and not p.prosecdef and p.proconfig = array['search_path=""'] and pg_get_userbyid(p.proowner) = 'postgres'
--       and p.provolatile = case when p.proname in ('plains_decor_code', 'plains_floor_code') then 'i' else 's' end
--       and has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute'))
--      from pg_proc p join pg_language l on l.oid = p.prolang
--      where p.oid in ('public.plains_decor_code(integer,integer)'::regprocedure, 'public.plains_decor_freed(integer,integer)'::regprocedure,
--        'public.plains_cell_open(integer,integer)'::regprocedure, 'public.plains_floor_code(integer,integer)'::regprocedure)) as fn_attrs,
--     (select md5(string_agg(public.plains_decor_code(x, y), '' order by y, x)) from generate_series(0, 63) y, generate_series(0, 63) x)
--       = '643772d664f4c108fad033567bc46727' as decor_board_match,
--     (select count(*) filter (where c not in ('0', '#')) = 494 and count(*) filter (where c in ('a', 'b', 'c', 'd', 'e', 'f')) = 489
--         and count(*) filter (where c in ('a', 'A')) = 451 and count(*) filter (where c = '#') = 378
--      from (select public.plains_decor_code(x, y) as c from generate_series(0, 63) x, generate_series(0, 63) y) as t)
--       and public.plains_decor_code(64, 0) = '0' and public.plains_decor_code(-1, 5) = '0' as decor_counts,
--     (select md5(string_agg(public.plains_floor_code(x, y), '' order by y, x)) from generate_series(0, 63) y, generate_series(0, 63) x)
--       = '58942fd024312f56881aa0446ef435ad' as floor_board_match,
--     (select count(*) filter (where c in ('T', 'S', 'P', 'd', 'f')) = 2157
--         and count(*) filter (where c in ('T', 'S', 'P', 'd', 'f') and public.plains_cell_open(x, y)) = 1937
--      from (select x, y, public.plains_floor_code(x, y) as c from generate_series(0, 63) x, generate_series(0, 63) y) as t)
--       and public.plains_floor_code(64, 0) = 'g' as floor_counts,
--     (select count(*) from generate_series(0, 63) x, generate_series(0, 63) y where public.plains_reserved(x, y)) = 1275 as reserved_1275,
--     (select position('plains_decor_freed' in e) > 0 and position('plains_cell_open' in e) > 0 and position('rd_tile_' in e) > 0
--      from (select pg_get_expr(polwithcheck, polrelid) as e from pg_policy where polrelid = 'public.blocks'::regclass and polname = 'players place blocks') as p) as policy_uses,
--     (select count(*) from public.town_decor_removed) + (select count(*) from public.town_floor_removed) = 0 as removed_0,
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
--       where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL'))
--       = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE,town_decor_removed:INSERT,town_floor_removed:INSERT' as same_write_policies;
--   칸 뜻: columns_ok 두 표 칸, rls_realtime_on 두 표 RLS 켬·Realtime 발행, removed_policies 두 표 읽기·넣기 정책 둘씩뿐,
--     removed_grants 로그인한 사람은 읽기와 map·x·y 세 칸 넣기만(지운 사람·시각은 서버가 채움), anon은 아무것도 못 함,
--     fn_attrs 네 함수 성질(sql, invoker, search_path '', 판 둘은 immutable·나머지 stable)과 실행 권한(authenticated만, anon 없음),
--     decor_board_match·floor_board_match 64×64 모든 칸이 화면 DECOR_ROWS·FLOOR_ROWS와 같음(md5),
--     decor_counts 장식 칸 494·풀리는 칸 489·조각 451·'#' 378·맵 밖 '0', floor_counts 지울 수 있는 바닥 2157·지금 바로 지울 수 있는 1937·맵 밖 'g',
--     reserved_1275 블록 금지 판은 그대로, policy_uses 블록 넣기 정책이 plains_decor_freed·plains_cell_open·바닥 타일 id를 씀,
--     removed_0 아직 지운 장식·바닥 없음(처음 실행 직후만 true, 그 뒤 누가 지우면 false가 맞다).

create table if not exists public.town_decor_removed (
  map text not null check (map = 'plains'),
  x smallint not null check (x between 0 and 63),
  y smallint not null check (y between 0 and 63),
  removed_by uuid default auth.uid() references public.profiles (id) on delete set null,
  removed_at timestamptz not null default now(),
  primary key (map, x, y)
);

create table if not exists public.town_floor_removed (
  map text not null check (map = 'plains'),
  x smallint not null check (x between 0 and 63),
  y smallint not null check (y between 0 and 63),
  removed_by uuid default auth.uid() references public.profiles (id) on delete set null,
  removed_at timestamptz not null default now(),
  primary key (map, x, y)
);

-- 장식 칸 판(2026-12-13): y 0~63 줄마다 x 0~63(64글자). 화면 townPlan.ts DECOR_ROWS와 같다.
create or replace function public.plains_decor_code(px integer, py integer) returns text
language sql immutable set search_path = ''
as $$
  select case when px between 0 and 63 and py between 0 and 63 then substr((array[
      '000a####000000000000000000a00000000000000000000000000000000000aa',
      '000a####00000000000000000000000000000000000abc00000000000000000a',
      '000a####00000aaa0########0####0000000000000a00000000000000000000',
      '0a0a####000000aaa########0####00000000aaa00000000000000000000000',
      '000000000ab0000aa########0####0000000aaaa0000aa000000aaa0000aa00',
      '000000000a00000aa########0####abc0000####00000a000000d000000d000',
      '0a00000000a0000aa########00000a000000####0a00000000000000000a000',
      '000000000a00aba0a########000000000000####0aa00000000000000000000',
      '0a000000ab0a0000000000000000000000000####00000000000000000000000',
      '00000000000aa00aaaB0000000000ab0000ab000000000000000aa0000000000',
      '00aaaaaaa0a0aaaaa0000000a0000a0000000000000000000000a00a00000000',
      '###########000000a00000000000000000a00000000000000000000000000a0',
      '###########0ab######00000a000000000000000000ab000000000000a000aa',
      '###########0de######00000aa00000000000000000aa000000000a0a000000',
      '###########0Aa######00000000000000000000000000000000000000000000',
      '###########000######0000aaa0aa000ab00000aa0000000000a00000000000',
      '###########000######00000000a00a0aa00000d00000000aa0000000000aa0',
      '###########000######00000000000000000000a00000000da0000000000a00',
      '###########00000000000000aa00000a0000000000000000000000000000000',
      '###########0000000000000000000000a000000000000000000000000000000',
      '###########0000000a000000000000000000000000000000000000000000000',
      '###########000000000a00000####000000aaa00000000000000aa000aaa000',
      '0000aa00000000000000a00000####00000000000000000000000d0000d00000',
      '00000a000a00a0000000a00000####000a0000000000#00000000aa0000000ab',
      '000000000aa000000000000000####00000000######0#00000000a0000000aa',
      'a####000000000a0000#000000000000000000######0000000000a000000000',
      'a#####00000000000000000000000000000000######00000000000000000000',
      'a####000000000000aab000000000000000000######0000000000000000000#',
      'a####000000000000a000000000000000a0000######00000000000000000000',
      '000a0000000000000000000000000000000000#######00000000000aaab0A00',
      '0a00####0000000000000000000aa000a00000######0#000000aaa0aade0a00',
      '0aa0####0000000000000000000a0000000000######0000000000000aaaaaa0',
      '##00####000000000000000000aaaaa0000000000000000000000a00aaaaaa00',
      '##00####a000000000000000000aaaa00000000000000000000a0a00a0000000',
      'a0000000000000000000000000000aa0000000000000000a00000000a0000000',
      '000A0000000000ab00000aa0000abaa0000000000000000a00000000000000a0',
      '0aa0000000aa00a000000000000aba0000000####000000a000000000000000a',
      '0a0a000000a000a00000000000000a0000000####000000a00000000000000a0',
      'a0000000000000000000000000aaaa0000000####0000000000a000000000000',
      '00000000000aba0000000000000aaa0000000####00000000000000000000000',
      '00000000000a0000000000000000000000000000000000000000000a00a00a00',
      '0000000ab0000000000000000000000000000000000000000000a00aaaaaaa00',
      '0000000aa00000aba000000000000000000000000000000000000a0a0ab0aa00',
      '00000000000000a0000000000000000aaa00000000000000000000aa0de00a00',
      '000000000000000000000000000aaaaaaa000000000000000000000a0aaa0a00',
      '000aaa0000abaa0000000000000aaaaaba000000000000000000000000000000',
      '00000000a000000000000000000a000aba00000000000000000000000a00aa00',
      '000000000a00000000000000000a00000a0000000000000000000aaa00000000',
      '0000000000000000000000000000000000000000000000000000000000000000',
      '0000000000000000000000000000000000000000000000000a0000000000000#',
      '0000000000000000000000000000000000000000000000000a00000000000000',
      '0000000000000000000000000000000000000000000000000a00000000000000',
      '0000000000000000000000000000000000000000000000000a000000000aa000',
      '0aaaaa000000000a0000000000000000a0000000a0000a0000000000000da000',
      '0aaaa000000a0aaaa00000000000000000000000aa0aaa00000000000a00aaa0',
      '0aaaa00000000aaaa0aaaaa00000000000000000aababa000000000000000000',
      '000aa000000a000aa0aaaaa000000000a0000a00aaaaaaa00000000000000000',
      '0aaaa000000A0aaaa00aaaa0000000a0000000aba0aa00a00000a00a0a000000',
      '0aaaa00a000000aaa0aa00000000000000000000000000a00000a0000a000000',
      '0aaaa00aa00000000aaaaaa000000000000000ab000000000000a0000000000a',
      '0000000000000000000aaaa000a00aaa00000000000000a0000000000a00aa0a',
      '0000000000000000000aaaa000000000000000000000000000000aa000000000',
      '0000000000000000000000000000000000000000000000000000000000000000',
      '0000000000#00000000000000000000a0a0000000000000000000a0000000000'
  ])[py + 1], px + 1, 1) else '0' end;
$$;

-- 깔린 바닥 판(2026-12-13): y 0~63 줄마다 x 0~63(64글자). 화면 townPlan.ts FLOOR_ROWS와 같다. 맵 밖은 'g'(지울 것 없음).
create or replace function public.plains_floor_code(px integer, py integer) returns text
language sql immutable set search_path = ''
as $$
  select case when px between 0 and 63 and py between 0 and 63 then substr((array[
      'ggggggggTTTTTTTTTTTTTTTTTTTgggggggggggggggffffggSSSSSSSSSSSSSSSS',
      'ggggggggTTTTTTTTTTTTTTTTTTTgggggggggggggggffffgSSSSSSSSSSSSSSSSS',
      'ggggggggTTTgggggggggggTTgTTgggggggggggggggfffggSSSSSSSSSSSSSSSSS',
      'ggggggggggggggffggggggTTgTTgggggggggggggggffgggSSSSSgggggggggSSg',
      'ggggggggggggggffggggggTTgTTgggffffgggggggggggggSSSSSgggggggggggg',
      'ggggggggggggggffgggggggggTTgggffffgggggggggggggSSSSSSdggggdSgggg',
      'ggggggggggggggffgggggggggTTTTfffffgggggggggggggSSSSSSdggggdSgggg',
      'ggggggggggggggfggggggggggTTTTgffggggggggggggggSSSSSSSddddddSSSgg',
      'ggggggggggggggggffffTTTTgTTTggggggfffgggggSSSSSSSSSSggggSSSSSSSg',
      'ggggggggggggggggffffTTTTTTTgffffggffffSSSSSSSSSSSSSggggggSSSSSSg',
      'ggggggggggggggggfffgTTTTgTTgffffggfffSSSSSSSSSSSSSSgggggSSSSSSgg',
      'gggggggggggggggggffgTTTggffgfgfgggffgSSSSSggggSSSSSSSSSSSSSSSggg',
      'ggggggggggggggggggggTTTgffffggggggfgggSSSggggggSSSSSSSSSSSSSgggg',
      'ggggggggggggggggggggggTTffffgfffffgSSSSSSggggggSSSSSSSSSSSSSgggg',
      'ggggggggggggggggggggggTTffffgffffggSgggggggggggSSSSSSSSSSSSSSSSg',
      'ggggggggggggTTggggggggPPgggggggggggSgggggggggggSSSSSSSSSSSSSSSSS',
      'gggggggggggTTTggggggggPPgggggggggggSgggggggggggSSSSSSSSSSSSSSSSS',
      'gggggggggggTTTgggggggPPPPPPPPPPPPPSSggggggggggSSSSSSSSSSSSSSSSSS',
      'ggggggggggggTTTTTTPPPPPPPPPPPPPPPPPgggggggggggSSSSSSSSggSSSSggSS',
      'ggggggggggggTTTTTTPPPPPPPPPPPPPPPPPgggggggggggSSSSSSSggggSSgggSS',
      'ggggggggggggTTTTTTgggPPPPPPPPPPPPPPggggggggggggSSSSSgggggggggSSS',
      'ggggggggggggTTTTTggggPPPPPPPPPPPPPPggggggggggggSSSSSgggggggggSSg',
      'gggggggggggTTTTggggggPPPPPPPPPPPPPPggggggggggggSSSSSSggggggggSgg',
      'gggggggggggTTTTggggggPPPPPPPPPPPPPPggggggggggggSSSSSSggggggggggg',
      'gggggggggggTTTTgggggPPPPPPPPPPPPPPPggggggggggSSSSSSSSggggggggggg',
      'gggggggggggTTTTgggggPPPPPPPPPPPPPPPgggggggggSSSSSSSSSggggggggggg',
      'gggggTTTTTTTTTggggggPPPPPPPPPPPPPPPgggggggggmSSSSSSSSSSSSSSSSSSg',
      'gggggTTTTTTTTggggggggPPPPPPPPPPPPPPgggggggggSSSSSSSSSSSSSSSSSSSS',
      'ggggggTTTTTggggggggggPPPPPPPPPPPPPPgggggggggSSSSSSSSSSSSSSSSSSSS',
      'ggggggggTTTggggggggggPPPPPPPPPPPPPPggggggggggSSSSSSgggggggfffggg',
      'ggggggggTTTggggggggggPPPPPPPPPPPPPPggggggggggSSSSSSgggggggfffggg',
      'ggggggggTTTgggggggggggPPPPPPPPPPPPgfgfggggggSSSSSSSgggggggfffggg',
      'gTTgTTggTTTggggggggggggTTTggggggggffffggfffgSSSSSSSgggdggggggggg',
      'gTTTTTgggTTgggggggggggggTTgggggfggffffggfffgSSSSSSSdggdggdgggggg',
      'TTTTTTTggTTgggggggggggggTTfffggffggfffggfffgggggSSSdddddgdgggggg',
      'TTTTTTTTTTggggggggggggggTTfffggfffggggggfffgggggSSSdgdddddggffff',
      'gggTTTTTTgggggggggggggggTTfffggfffggggggggggggggSSSggdddddggffff',
      'ggggTTTTggggggggggggggggTTfffggfffgggggggggSSSggSSSggdggggggffff',
      'ggggggggggggggggggggggggTTgggggggggggggggSSSSSSSSSSdgdgggggggfff',
      'ggggggggggggggggggggggggTTgffffgggggggggggSSSSggSSSddddddddddddd',
      'TgggggggggggggggggggggggTTgffffgggggggggggggggggSSSdgggggggggggg',
      'TggggggggggggggggggggfffTTgffffgggggggggggggffffSSSgggggggggggff',
      'TTgggggggggggggggggggfffTTggfffgggggggggggggffffSSSgggggfffffgff',
      'TTgggggggggggggggggggfffTTggggggggggggggggggffffSSSgggggfffffgff',
      'TTggggggggggggggggggggggTTggggggggggggffffggffffSSSdggggffffggff',
      'TTggggggggggggggggggggggTTggggfffgggggffffggfffgSSSddddddddddddf',
      'TggggggffffgggffffgggggTTTggggfffgggggffffgggggSSSSdddgggggddddd',
      'TgggTTgffffgggffffgggggTTTTgggfffgggggfffgggggSSSSSSSSgggggSSSSS',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'TTTTTgggfffdddggfffggggTTggSggggggddddddgggggggSSSSSSSSSSSSSSSSS',
      'TgffggggfffgdgggffffgggTTggTggffffddddgggffffggSSSSSSSSSSSSSSSSS',
      'TgffggggfffgdffgfffggggTTggTggffffdggggggffffggSSSSSSSSSSSSSSSSS',
      'TgffggggfffgdffgfffgfffTTggTggfffddggfgfgggggggSSSSSSSSSSSSSSSSS',
      'TgffggfffffgdgggggggfffTTggTggfgdddggffffggggggSSSSSSSSSSSSSSSSS',
      'TgffggfffffffffgfffggggTTggTggggddddgffffggggggSSSSSSSSSSSSSSSSS',
      'TgggTTfffffffTTgfffgffTTTggTffffddddgffffgggggSSSSSSSSSSSSSSSSSS',
      'TTffTTffTTTTTTTgfffgffTTTTggffffdddddddffgggggSSSSSSSSSSSSSSSSSS',
      'TTffTTgTTTTTTTTTggggggTTTTggffffddddddddgdSgggSSSSSSSSSSSSSSSSSS',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTgggggggdddddddddSSSSSSSSSSSSSSSSSSSSSS',
      'TTTTTTTTTTTTTTTTTTTTTTTTTggggggggggggggggdSSSSSSSSSSSSSSSSSSSSSS'
  ])[py + 1], px + 1, 1) else 'g' end;
$$;

-- 그 칸 장식을 지웠고 계속 막는 칸이 아니면 true. 'a'~'f'의 차례 k에서 장식 왼쪽 위 칸 (px − k % 3, py − k / 3)을 찾는다.
create or replace function public.plains_decor_freed(px integer, py integer) returns boolean
language sql stable set search_path = ''
as $$
  select exists (
    select 1
    from (select public.plains_decor_code(px, py) as c) as d
    join public.town_decor_removed as r
      on r.map = 'plains'
     and r.x = px - (ascii(d.c) - 97) % 3
     and r.y = py - (ascii(d.c) - 97) / 3
    where d.c in ('a', 'b', 'c', 'd', 'e', 'f')
  );
$$;

-- '#' 칸이 아니고 남은 장식도 없으면 true: '0' 칸이거나, 장식 칸('a'~'f'·'A'~'F')인데 그 장식을 지웠다.
create or replace function public.plains_cell_open(px integer, py integer) returns boolean
language sql stable set search_path = ''
as $$
  select case
    when d.c = '0' then true
    when d.c = '#' then false
    else exists (
      select 1 from public.town_decor_removed as r
      where r.map = 'plains'
        and r.x = px - (ascii(lower(d.c)) - 97) % 3
        and r.y = py - (ascii(lower(d.c)) - 97) / 3
    )
  end
  from (select public.plains_decor_code(px, py) as c) as d;
$$;

revoke execute on function public.plains_decor_code(integer, integer) from public, anon;
grant execute on function public.plains_decor_code(integer, integer) to authenticated;
revoke execute on function public.plains_floor_code(integer, integer) from public, anon;
grant execute on function public.plains_floor_code(integer, integer) to authenticated;
revoke execute on function public.plains_decor_freed(integer, integer) from public, anon;
grant execute on function public.plains_decor_freed(integer, integer) to authenticated;
revoke execute on function public.plains_cell_open(integer, integer) from public, anon;
grant execute on function public.plains_cell_open(integer, integer) to authenticated;

alter table public.town_decor_removed enable row level security;
drop policy if exists "players read removed decor" on public.town_decor_removed;
create policy "players read removed decor" on public.town_decor_removed for select to authenticated using (true);
-- 자기 이름으로, 시작마을의 지울 수 있는 장식 자리('a'·'A' 칸)에만 넣는다. 같은 자리는 기본 키라 한 번뿐이다.
drop policy if exists "players remove town decor" on public.town_decor_removed;
create policy "players remove town decor" on public.town_decor_removed for insert to authenticated
with check (
  removed_by = auth.uid()
  and map = 'plains'
  and public.plains_decor_code(x, y) in ('a', 'A')
);
revoke all on table public.town_decor_removed from public, anon, authenticated;
grant select on table public.town_decor_removed to authenticated;
grant insert (map, x, y) on table public.town_decor_removed to authenticated;

alter table public.town_floor_removed enable row level security;
drop policy if exists "players read removed floor" on public.town_floor_removed;
create policy "players read removed floor" on public.town_floor_removed for select to authenticated using (true);
-- 자기 이름으로, 시작마을의 지울 수 있는 바닥 칸에만 넣는다: '#' 칸·남은 장식 칸이 아니고 그 칸에 블록이 없을 때. 같은 칸은 기본 키라 한 번뿐이다.
drop policy if exists "players remove town floor" on public.town_floor_removed;
create policy "players remove town floor" on public.town_floor_removed for insert to authenticated
with check (
  removed_by = auth.uid()
  and map = 'plains'
  and public.plains_floor_code(x, y) in ('T', 'S', 'P', 'd', 'f')
  and public.plains_cell_open(x, y)
  and not exists (
    select 1 from public.blocks as b
    where b.map = 'plains' and b.x = town_floor_removed.x and b.y = town_floor_removed.y
  )
);
revoke all on table public.town_floor_removed from public, anon, authenticated;
grant select on table public.town_floor_removed to authenticated;
grant insert (map, x, y) on table public.town_floor_removed to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'town_decor_removed') then
    alter publication supabase_realtime add table public.town_decor_removed;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'town_floor_removed') then
    alter publication supabase_realtime add table public.town_floor_removed;
  end if;
end;
$$;

-- 20261128100000_village_campfire.sql의 "players place blocks"에서 시작마을 조건만 바꿨다
-- (지운 장식 칸이면 금지 칸이어도 놓고, 바닥 타일 블록은 맨 아래에 '#' 칸·남은 장식 칸이 아니면 놓는다).
drop policy if exists "players place blocks" on public.blocks;
create policy "players place blocks" on public.blocks for insert to authenticated
with check (
  placed_by = auth.uid()
  and (
    z = 0
    or z = 9
    or exists (
      select 1 from public.blocks as below
      where below.map = blocks.map and below.x = blocks.x and below.y = blocks.y and below.z = blocks.z - 1
    )
  )
  and (
    map <> 'farm'
    or (
      exists (select 1 from public.farm_plots as f where f.x = blocks.x and f.y = blocks.y and f.owner = auth.uid())
      and not public.farm_is_gate(blocks.x, blocks.y)
    )
  )
  and left(map, 4) <> 'adv_'
  and (
    map <> 'plains'
    or not public.plains_reserved(blocks.x, blocks.y)
    or public.plains_decor_freed(blocks.x, blocks.y)
    or (left(block, 8) = 'rd_tile_' and z = 0 and public.plains_cell_open(blocks.x, blocks.y))
  )
  and map <> 'campfire'
);
