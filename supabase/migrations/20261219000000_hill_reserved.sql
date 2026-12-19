-- 높낮이가 있는 맵의 블록 금지 칸을 서버에서도 막는다(2026-12-19, 언덕 1단계 '뒷산', PM 전달).
--   화면은 비탈·계단·물·꾸밈 칸에 블록을 놓지 못하게 한다. 지금 서버 정책은 모르는 맵의 칸을 모두 받으므로 같은 규칙을 서버에 둔다.
--   앞으로 맵이 늘어도 이 표에 줄만 더하면 된다(함수·정책은 맵 이름을 모른다).
--
-- 하는 일:
--   1. map_closed_rows 표: 맵 하나의 가로줄 하나가 한 줄(맵, y, 그 줄의 칸 글자). x번째 칸이 cells의 x + 1번째 글자다.
--      '0' 블록을 놓을 수 있는 칸, '1' 아무것도 놓을 수 없는 칸, 't' 바닥 타일만(맨 아래 z = 0) 놓을 수 있는 칸(비탈·계단·다리의 두 끝 칸).
--      로그인한 사람과 anon에게는 아무 권한이 없다(읽기도 안 됨). RLS를 켜고 정책은 두지 않는다.
--   2. map_block_open(맵, x, y, z, 블록): 표에 줄이 없는 맵은 언제나 true, 줄이 있는 맵은 위 글자대로(표 밖의 칸은 false).
--      표를 읽어야 해서 security definer이고, 답은 true/false뿐이다. 로그인한 사람만 실행한다.
--   3. 뒷산(backhill) 46줄: 놓을 수 있는 칸 1263, 놓을 수 없는 칸 729, 바닥 타일만 되는 칸 124.
--      화면의 World.canPlace가 답하는 값을 46×46 칸 모두 옮겼다(비탈·계단과 그 두 끝, 다리·징검돌과 그 두 끝, 물, 나무, 꾸밈,
--      포탈·도착 칸과 길 끝의 둘레 2칸). 화면 자료(src/game/hills/backhill.ts)를 바꾸면 이 줄도 새 SQL로 바꾼다.
--   4. 블록 넣기 정책 "players place blocks"의 지금 본문 끝에 조건 하나 "and public.map_block_open(map, x, y, z, block)"만 더한다.
--      저장소 SQL을 옮겨 적지 않고 실행할 때의 본문을 읽어 붙인다. 붙인 뒤 다시 읽어 예전 본문 + 조건 하나와 글자까지 같은지 보고, 다르면 멈춘다(모두 취소).
--   블록·사람 줄은 건드리지 않는다. 지우기·읽기 정책, Realtime, 다른 함수도 그대로다.
--
-- ⚠ 배포 순서: 이 파일 → 화면 배포(docs/agent/workflow.md 3절). 지금 화면에는 뒷산이 없고 다른 맵은 표에 줄이 없어 모두 전과 같다.
-- ⚠ "players place blocks"를 통째로 다시 만드는 예전 SQL(20261213100000_town_decor_removed.sql 등)을 다시 실행하면 이 조건이 빠진다. 그때는 이 파일을 다시 실행한다.
-- ⚠ 되돌리기 어려운 것: 없다. 되돌리려면 20261213100000_town_decor_removed.sql의 "players place blocks"(2026-12-19 운영 본문과 같음)를 다시 만든 뒤
--   drop function public.map_block_open(text, integer, integer, integer, text), drop table public.map_closed_rows.
-- 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- 블록 표를 잠깐 잠근다. 5초 안에 잠그지 못하면(lock timeout) 모두 취소되므로 다시 실행하면 된다.
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 13칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다). 칸 뜻은 그 위에 적었다.

begin;
set local lock_timeout = '5s';

create table if not exists public.map_closed_rows (
  map text not null check (char_length(map) between 1 and 32),
  y smallint not null check (y between 0 and 99),
  cells text not null check (cells ~ '^[01t]{1,100}$'),
  primary key (map, y)
);
alter table public.map_closed_rows enable row level security;
revoke all on table public.map_closed_rows from public, anon, authenticated;

-- 다른 맵의 줄은 그대로 두고 뒷산 줄만 새로 쓴다. 왼쪽부터 x 0~45.
delete from public.map_closed_rows where map = 'backhill';
insert into public.map_closed_rows (map, y, cells) values
  ('backhill', 0, '0000001111111000000000100111101101000100000000'),
  ('backhill', 1, '0001001111111tt1t01000010111111000000000100000'),
  ('backhill', 2, '0000011111111tt1t00000000111110001010010001000'),
  ('backhill', 3, '0000000000010000000010101111101110101000000000'),
  ('backhill', 4, '0000100000000001000000010100100000000000000100'),
  ('backhill', 5, '100100t11t001100100111000001011001000101010000'),
  ('backhill', 6, '000000t11t00011101101t11t000010110001000010000'),
  ('backhill', 7, '1010tt100000110001100t11tt1t00000t1t0000000101'),
  ('backhill', 8, '0100110010000110011010000t1t00000t1t0000000000'),
  ('backhill', 9, '00101100100001001111100tt000100101000100111110'),
  ('backhill', 10, '1001tt1010000111011000011001010010001100111100'),
  ('backhill', 11, '0001000000000111111110011000000000001000111110'),
  ('backhill', 12, '01110000100000011111111tt100000000001101111101'),
  ('backhill', 13, '01010tt000010000111101111111110000001000000000'),
  ('backhill', 14, '11000110000000000001111tt111111110001000001100'),
  ('backhill', 15, '00000tt100100000000000000000001111001110010000'),
  ('backhill', 16, '110100000000000000000000000000001100000tt01010'),
  ('backhill', 17, '0000100010100001000000000000000111100011100001'),
  ('backhill', 18, '001001000000000100011111010000010110101tt01100'),
  ('backhill', 19, '1101000000000000000111111000000001100100000100'),
  ('backhill', 20, '00010010100000000111110100t11t01t1t1t1t0100101'),
  ('backhill', 21, '0tt10110000011t11t0110t11tt11t01t1t1t1t0011tt0'),
  ('backhill', 22, '11100110000001t11t0110t11t00000101110000000111'),
  ('backhill', 23, '11100000000tt000000111100000000111100000011tt0'),
  ('backhill', 24, '1110000000011000000000000000000011000001000010'),
  ('backhill', 25, '111t000001011000000000000000000111000000100000'),
  ('backhill', 26, '1111000000011000000000000000tt0110001000001000'),
  ('backhill', 27, '111t0000000tt000000000001111111110100000001001'),
  ('backhill', 28, '1110000100tt1011101001011111110000010000001010'),
  ('backhill', 29, '01tt110000110000000110111100tt10000000tt011101'),
  ('backhill', 30, '0111110001tt0001000001111110011111111111111100'),
  ('backhill', 31, '10tt1t11t00010000010101111100010111100tt011110'),
  ('backhill', 32, '11110t11t1100110t1t010111110001011101000000010'),
  ('backhill', 33, '1111100000000000t1t010111110000110010000010001'),
  ('backhill', 34, '101111000010010010001011100000100110100tt01010'),
  ('backhill', 35, '0111110000000001001100110000000000000001100001'),
  ('backhill', 36, '001010000100000011001111111000000110000tt01111'),
  ('backhill', 37, '100000000tt00000011111110000000000000001111001'),
  ('backhill', 38, '011100000110000111111000000000000000000tt00000'),
  ('backhill', 39, '101010000110000111000000000000tt00000000000000'),
  ('backhill', 40, '010100000ttt1t01110000001000001100000000001010'),
  ('backhill', 41, '01011100010t1tt11t0000000000101100001000000001'),
  ('backhill', 42, '010000000000001110000000001000tt01110000111110'),
  ('backhill', 43, '100000100111111101000000001000000t1tt1t0111111'),
  ('backhill', 44, '000111100111111100110101000011110t1tt1t0111111'),
  ('backhill', 45, '0010000011111111011111001011111110000100111111');

create or replace function public.map_block_open(pmap text, px integer, py integer, pz integer, pblock text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when not exists (select 1 from public.map_closed_rows as r where r.map = pmap) then true
    else coalesce((
      select case substr(r.cells, px + 1, 1)
        when '0' then true
        when 't' then pz = 0 and left(pblock, 8) = 'rd_tile_'
        else false
      end
      from public.map_closed_rows as r
      where r.map = pmap and r.y = py
    ), false)
  end;
$$;
revoke execute on function public.map_block_open(text, integer, integer, integer, text) from public, anon;
grant execute on function public.map_block_open(text, integer, integer, integer, text) to authenticated;

do $policy$
declare
  added constant text := 'public.map_block_open(map, x, y, z, block)';
  path constant text := current_setting('search_path');
  old_body text;
  new_body text;
begin
  -- 이름 앞에 public.이 붙은 본문을 읽고 그대로 다시 쓰려고 잠깐 비운다.
  perform set_config('search_path', '', true);
  select with_check into old_body from pg_policies
    where schemaname = 'public' and tablename = 'blocks' and policyname = 'players place blocks';
  if old_body is null then
    raise exception 'players place blocks: policy not found';
  end if;
  if position('map_block_open' in old_body) = 0 then
    execute format('alter policy "players place blocks" on public.blocks with check (%s and %s)', old_body, added);
    select with_check into new_body from pg_policies
      where schemaname = 'public' and tablename = 'blocks' and policyname = 'players place blocks';
    if new_body not in (left(old_body, -1) || ' AND ' || added || ')', '(' || old_body || ' AND ' || added || ')') then
      raise exception 'players place blocks: unexpected body after change: %', new_body;
    end if;
  end if;
  perform set_config('search_path', path, true);
end
$policy$;

commit;

-- 칸 뜻: table_ok 표 칸 셋·RLS 켬·정책 없음, table_locked 로그인한 사람과 anon은 표에 아무 권한 없음,
--   fn_attrs 함수 성질(sql, stable, security definer, search_path '')과 실행 권한(authenticated만),
--   board_match 뒷산 46줄이 화면과 같음(md5)·칸 수, rule_ok 놓을 수 있는 칸·없는 칸·바닥 타일만 되는 칸·표 밖·줄이 없는 맵에서 함수가 맞게 답함,
--   policy_added 정책이 함수를 한 번 씀·넣기 전용·로그인한 사람만, old_conditions_kept 그 조건을 뺀 본문이 실행 전(2026-12-19 운영에서 읽음)과 같음
--     (false면 그 사이 다른 SQL이 정책을 바꾼 것이다. 정책 본문을 읽어 PM에게 알린다),
--   no_block_on_closed 표에 있는 맵의 금지 칸에 이미 놓인 블록 없음, 뒤 다섯 칸은 docs/agent/workflow.md 3절 권한 칸.
select
  (select string_agg(column_name || ':' || data_type || ':' || is_nullable, ',' order by ordinal_position) from information_schema.columns
    where table_schema = 'public' and table_name = 'map_closed_rows') = 'map:text:NO,y:smallint:NO,cells:text:NO'
    and (select relrowsecurity from pg_class where oid = 'public.map_closed_rows'::regclass)
    and not exists (select 1 from pg_policy where polrelid = 'public.map_closed_rows'::regclass) as table_ok,
  not has_table_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_any_column_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,REFERENCES')
    and not has_table_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_any_column_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,REFERENCES') as table_locked,
  (select l.lanname = 'sql' and p.provolatile = 's' and p.prosecdef and p.proconfig = array['search_path=""'] and pg_get_userbyid(p.proowner) = 'postgres'
      and has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute')
    from pg_proc p join pg_language l on l.oid = p.prolang
    where p.oid = 'public.map_block_open(text,integer,integer,integer,text)'::regprocedure) as fn_attrs,
  (select count(*) = 46 and bool_and(char_length(cells) = 46) and md5(string_agg(cells, '' order by y)) = '4f0f92171e0fb3455e038e097455c484'
    from public.map_closed_rows where map = 'backhill')
    and (select count(*) filter (where c = '0') = 1263 and count(*) filter (where c = '1') = 729 and count(*) filter (where c = 't') = 124
      from public.map_closed_rows r, string_to_table(r.cells, null) c where r.map = 'backhill') as board_match,
  public.map_block_open('backhill', 0, 0, 0, 'stone') and public.map_block_open('backhill', 0, 0, 0, 'rd_tile_birch') and public.map_block_open('backhill', 0, 0, 3, 'stone') and public.map_block_open('backhill', 0, 0, 9, 'stone')
    and not public.map_block_open('backhill', 6, 0, 0, 'stone') and not public.map_block_open('backhill', 6, 0, 0, 'rd_tile_birch')
    and public.map_block_open('backhill', 13, 1, 0, 'rd_tile_birch') and not public.map_block_open('backhill', 13, 1, 0, 'stone') and not public.map_block_open('backhill', 13, 1, 1, 'rd_tile_birch')
    and not public.map_block_open('backhill', 46, 0, 0, 'stone') and not public.map_block_open('backhill', 0, 46, 0, 'stone') and public.map_block_open('plains', 99, 99, 4, 'stone') as rule_ok,
  (select cmd = 'INSERT' and permissive = 'PERMISSIVE' and roles = array['authenticated']::name[]
      and (char_length(with_check) - char_length(replace(with_check, 'map_block_open', ''))) / 14 = 1
    from pg_policies where schemaname = 'public' and tablename = 'blocks' and policyname = 'players place blocks') as policy_added,
  (select md5(replace(replace(with_check, 'public.', ''), ' AND map_block_open(map, x, y, z, block)', '')) = '1090ab8c17f1ac1c06a35be42395c7c9'
    from pg_policies where schemaname = 'public' and tablename = 'blocks' and policyname = 'players place blocks') as old_conditions_kept,
  not exists (select 1 from public.blocks b where not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as no_block_on_closed,
  (select string_agg(attname, ',' order by attname) from pg_attribute where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped
    and has_column_privilege('authenticated', attrelid, attnum, 'UPDATE')) = 'inventory,map,x,y' as profiles_update_cols,
  (select string_agg(p, ',') from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
    where has_table_privilege('authenticated', 'public.profiles', p)) = 'SELECT' as profiles_auth_select_only,
  not has_table_privilege('anon', 'public.profiles', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as profiles_anon_none,
  not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
    and (c.relkind not in ('r', 'p') or not c.relrowsecurity)
    and (has_table_privilege('anon', c.oid, 'INSERT,UPDATE,DELETE') or has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE')
      or exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
        and (has_column_privilege('anon', c.oid, a.attnum, 'INSERT,UPDATE') or has_column_privilege('authenticated', c.oid, a.attnum, 'INSERT,UPDATE'))))) as no_open_writes,
  (select string_agg(distinct tablename || ':' || cmd, ',' order by tablename || ':' || cmd) from pg_policies
    where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL'))
    = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE,town_decor_removed:INSERT,town_floor_removed:INSERT' as same_write_policies;
