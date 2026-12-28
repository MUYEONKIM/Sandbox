-- 언덕 건물 24곳의 문 칸과 문 앞 칸 둘레 두 칸을 막는다. 이미 막힌 곳을 제외하고 346칸이다.
-- 기존 블록과 기념품 자리는 바꾸지 않는다. 겹치거나 맵 자료가 다르면 중단한다.
-- 아래 마지막 select를 다시 실행하면 확인 칸이 모두 true여야 한다.

do $$
declare
  area record;
begin
  -- map, x0, x1, y0, y1 (양 끝 포함)
  for area in select * from (values
    ('oldcastle', 29, 33, 22, 27),
    ('cape', 5, 9, 20, 25),
    ('bamboo', 52, 56, 12, 17),
    ('worldtree', 42, 46, 41, 46),
    ('desert', 59, 63, 45, 50),
    ('oldtemple', 31, 35, 7, 12),
    ('skyfalls', 61, 65, 3, 8),
    ('windisle', 44, 48, 16, 21),
    ('saltflat', 58, 62, 10, 15),
    ('mushwood', 4, 8, 44, 49),
    ('glacier', 44, 48, 13, 18),
    ('crystal', 12, 16, 52, 57),
    ('bonevale', 18, 22, 47, 52),
    ('volcano', 64, 68, 12, 17),
    ('hotspring', 4, 8, 47, 52),
    ('lagoon', 16, 21, 27, 31),
    ('redcanyon', 18, 22, 9, 14),
    ('mistpeak', 21, 25, 25, 30),
    ('snowfield', 49, 54, 23, 27),
    ('maplewood', 50, 54, 21, 26),
    ('lakeside', 2, 7, 22, 26),
    ('backhill', 37, 42, 0, 4),
    ('wreckbeach', 40, 44, 23, 28),
    ('skyisle', 36, 40, 9, 14)
  ) as doors(map, x0, x1, y0, y1)
  loop
    if exists (select from public.blocks as b where b.map = area.map
               and b.x between area.x0 and area.x1 and b.y between area.y0 and area.y1)
       or exists (select from public.content_souvenir_spots as s where s.map = area.map
                  and s.x between area.x0 and area.x1 and s.y between area.y0 and area.y1) then
      raise exception '문 앞에 블록 또는 기념품 자리가 있습니다 (%)', area.map;
    end if;

    update public.map_closed_rows r
       set cells = overlay(r.cells placing repeat('1', area.x1 - area.x0 + 1) from area.x0 + 1)
     where r.map = area.map and r.y between area.y0 and area.y1
       and substring(r.cells from area.x0 + 1 for area.x1 - area.x0 + 1) ~ '[0t]';
  end loop;
  if (select md5(string_agg(map || ':' || y || ':' || cells || ';', '' order by map collate "C", y))
        from public.map_closed_rows where map in ('backhill', 'bamboo', 'bonevale', 'cape', 'crystal', 'desert', 'glacier', 'hotspring', 'lagoon', 'lakeside', 'maplewood', 'mistpeak', 'mushwood', 'oldcastle', 'oldtemple', 'redcanyon', 'saltflat', 'skyfalls', 'skyisle', 'snowfield', 'volcano', 'windisle', 'worldtree', 'wreckbeach'))
     is distinct from '8983ed13f3891345816dfbd1ab28d892' then
    raise exception '문 앞 금지 칸이 화면 자료와 다릅니다.';
  end if;
end;
$$;

select
  (select md5(string_agg(map || ':' || y || ':' || cells || ';', '' order by map collate "C", y))
     from public.map_closed_rows where map in ('backhill', 'bamboo', 'bonevale', 'cape', 'crystal', 'desert', 'glacier', 'hotspring', 'lagoon', 'lakeside', 'maplewood', 'mistpeak', 'mushwood', 'oldcastle', 'oldtemple', 'redcanyon', 'saltflat', 'skyfalls', 'skyisle', 'snowfield', 'volcano', 'windisle', 'worldtree', 'wreckbeach')) = '8983ed13f3891345816dfbd1ab28d892' as board_match,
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
