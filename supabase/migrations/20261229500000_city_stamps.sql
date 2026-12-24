-- 도시 도장(2026-12-25, 사용자 "추천대로": 도시에서 해 보는 것의 보상은 처음 해 본 날 찍히는 도장 하나뿐).
-- 하는 일
--   1. 새 표 셋. 모두 닫혀 있고(화면이 직접 읽거나 쓰지 못함) 아래 함수로만 다룬다. 첫째 표는 관리 화면에서 고친다.
--      city_stamps        도장 종류: 이름, 구역(도감의 줄이 되는 맵 이름), 찍을 수 있는 맵들(구역 맵이나 그 건물 안),
--                         찍는 체험 이름들(acts: 화면이 체험을 끝까지 했을 때 넘기는 바뀌지 않는 영문 이름), 낚은 기록이 있어야 하는지(fish),
--                         시트 그림의 칸(art), 차례, 켜고 끄기. 첫 판은 다섯 줄
--      city_stamps_got    사람마다 찍은 도장과 처음 찍은 때. 한 사람이 한 도장을 한 번만 가진다(기본 키)
--      city_fish_catches  사람마다 도장이 있는 맵에서 물고기를 낚은 마지막 때. 아래 트리거가 적는다
--   2. 새 함수: city_stamp_book(내 도장 책), city_stamp(찍기), 속 함수 city_fish_caught(트리거)
--   3. 새 트리거 하나: fish_book의 잡은 수가 늘 때 그 맵이 낚시 도장의 맵이면 city_fish_catches에 적는다.
--      낚시 함수(fish_land 등)와 fish_book의 줄은 바꾸지 않는다. 적다가 오류가 나도 낚시는 그대로 끝난다.
-- 규칙
--   - 찍기는 서버에 저장된 내 맵(profiles.map)이 그 도장의 맵일 때만 받는다. 아니면 'not here'.
--   - 낚시 도장(fish)은 그 맵에서 낚은 기록이 있어야 한다. 없으면 'not yet'.
--   - 두 번 불러도, 동시에 불러도 한 줄만 남는다. 처음 찍은 때는 바뀌지 않는다. 골드, 경험치, 물건은 주지 않는다.
--   - 구역이 늘 때는 city_stamps에 한 줄을 넣고 시트 그림에 한 칸을 더한다. 화면 코드는 고치지 않는다.
--
-- ⚠ 배포 순서: 이 파일 → 화면 배포. 화면은 이 표가 없으면 도장 없이 그대로 돈다. 미리 실행해도 지금 화면에서 달라지는 것이 없다.
-- ⚠ 다시 실행해도 된다. 이미 있는 도장 줄은 그대로 두므로 관리 화면에서 고친 값이 되돌아가지 않는다. 전체가 한 트랜잭션이다.
-- ⚠ 되돌리기: 따로 둔 city-stamps-rollback.sql. 플레이어가 찍은 도장이 지워진다.
-- 확인: 실행하면 맨 아래 쿼리가 결과 한 줄(결과, 확인한_칸, 통과_못_한_칸)을 보여 준다. 읽기만 하는 확인은 city-stamps-check.sql.

begin;
set local lock_timeout = '5s';

create table if not exists public.city_stamps (
  id text primary key check (id ~ '^[a-z0-9-]{2,32}$'),
  name text not null check (char_length(name) between 1 and 12),
  -- 도감에서 한 줄로 묶이는 구역(맵 이름)
  zone text not null check (char_length(zone) between 1 and 32),
  -- 저장된 내 맵이 이 가운데 하나일 때만 찍힌다
  maps text[] not null check (cardinality(maps) between 1 and 12),
  -- 화면이 체험을 끝까지 했을 때 넘기는 이름. 이 가운데 하나면 이 도장을 찍으러 온다
  acts text[] not null check (cardinality(acts) between 1 and 12),
  -- 그 맵에서 물고기를 낚은 기록이 있어야 찍힌다
  fish boolean not null default false,
  -- 도장 시트 그림의 칸(왼쪽 위부터 0)
  art smallint not null check (art between 0 and 199),
  sort integer not null default 0,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
create table if not exists public.city_stamps_got (
  player uuid not null references public.profiles (id) on delete cascade,
  stamp text not null references public.city_stamps (id),
  at timestamptz not null default now(),
  primary key (player, stamp)
);
create table if not exists public.city_fish_catches (
  player uuid not null references public.profiles (id) on delete cascade,
  map text not null check (char_length(map) between 1 and 32),
  at timestamptz not null default now(),
  primary key (player, map)
);
alter table public.city_stamps enable row level security;
alter table public.city_stamps_got enable row level security;
alter table public.city_fish_catches enable row level security;
revoke all on public.city_stamps, public.city_stamps_got, public.city_fish_catches from public, anon, authenticated;

create or replace trigger content_touch before update on public.city_stamps for each row execute function public.content_touch('id');

insert into public.city_stamps (id, name, zone, maps, acts, fish, art, sort) values
  ('homes-lookout', '언덕 쉼터', 'cityhomes', array['cityhomes'], array['homes-lookout'], false, 0, 10),
  ('park-swan', '오리배', 'citypark', array['citypark'], array['park-swan'], false, 1, 20),
  ('park-fish', '호수 낚시', 'citypark', array['citypark'], array['fish:citypark'], true, 2, 30),
  ('tower-cable', '케이블카', 'citytower', array['citytower'], array['tower-cable-up', 'tower-cable-down'], false, 3, 40),
  ('tower-deck', '전망대', 'citytower', array['tw_deck'], array['tower-deck-n', 'tower-deck-e', 'tower-deck-s', 'tower-deck-w'], false, 4, 50)
on conflict (id) do nothing;

-- 트리거: 잡은 수가 늘었고 그 맵이 낚시 도장의 맵이면 적어 둔다. 여기서 난 오류는 삼켜서 낚시가 멈추지 않게 한다.
create or replace function public.city_fish_caught()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.caught <= old.caught then
    return null;
  end if;
  if new.caught <= 0 then
    return null;
  end if;
  begin
    insert into public.city_fish_catches as c (player, map)
      select new.player, new.seen_map
      where exists (select 1 from public.city_stamps s where s.fish and new.seen_map = any (s.maps))
      on conflict (player, map) do update set at = now();
  exception when others then
    null;
  end;
  return null;
end;
$$;

create or replace trigger city_fish_caught after insert or update of caught on public.fish_book
  for each row execute function public.city_fish_caught();

-- 내 도장 책: 켜진 도장(꺼졌어도 내가 찍은 것은 남는다)을 차례대로. 찍은 것은 처음 찍은 날(한국 날짜)이 함께 온다.
create or replace function public.city_stamp_book()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'zone', s.zone, 'art', s.art, 'acts', to_jsonb(s.acts), 'got', g.player is not null)
      || case when g.player is null then '{}'::jsonb else jsonb_build_object('at', to_char(g.at at time zone 'Asia/Seoul', 'YYYY.MM.DD')) end
      order by s.sort, s.id)
    from public.city_stamps s
    left join public.city_stamps_got g on g.player = me and g.stamp = s.id
    where s.enabled or g.player is not null
  ), '[]'::jsonb);
end;
$$;

-- 찍기: 저장된 내 맵이 그 도장의 맵일 때만. 이미 찍었으면 first가 false이고 날짜는 처음 그대로다.
create or replace function public.city_stamp(which text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  s public.city_stamps%rowtype;
  my_map text;
  added integer;
  got_at timestamptz;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select * into s from public.city_stamps c where c.id = which and c.enabled;
  if not found then
    raise exception 'no stamp';
  end if;
  select q.map into my_map from public.profiles q where q.id = me;
  if my_map is null or not (my_map = any (s.maps)) then
    raise exception 'not here';
  end if;
  if s.fish and not exists (select 1 from public.city_fish_catches f where f.player = me and f.map = any (s.maps)) then
    raise exception 'not yet';
  end if;
  insert into public.city_stamps_got (player, stamp) values (me, s.id) on conflict (player, stamp) do nothing;
  get diagnostics added = row_count;
  select g.at into got_at from public.city_stamps_got g where g.player = me and g.stamp = s.id;
  return jsonb_build_object('id', s.id, 'name', s.name, 'zone', s.zone, 'art', s.art, 'first', added = 1,
    'at', to_char(got_at at time zone 'Asia/Seoul', 'YYYY.MM.DD'));
end;
$$;

revoke all on function public.city_fish_caught(), public.city_stamp_book(), public.city_stamp(text) from public, anon, authenticated;
grant execute on function public.city_stamp_book(), public.city_stamp(text) to authenticated;

notify pgrst, 'reload schema';

commit;

-- ───────── 확인: 결과가 '통과'여야 한다(읽기만 한다) ─────────
select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select count(*) = 5 from public.city_stamps where id in ('homes-lookout', 'park-swan', 'park-fish', 'tower-cable', 'tower-deck')) as "도장_다섯",
  (select count(*) = count(distinct art) from public.city_stamps) as "그림_칸_안_겹침",
  not exists (select 1 from public.city_stamps a join public.city_stamps b on a.id < b.id and a.acts && b.acts) as "체험_이름_안_겹침",
  (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE')) and count(*) = 3
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname in ('city_stamps', 'city_stamps_got', 'city_fish_catches')) as "새_표_닫힘",
  (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
    from unnest(array['public.city_stamp_book()', 'public.city_stamp(text)']) f) as "로그인만_부름",
  (not has_function_privilege('authenticated', 'public.city_fish_caught()', 'execute') and not has_function_privilege('anon', 'public.city_fish_caught()', 'execute')) as "속_함수_닫힘",
  (select count(*) = 1 from pg_trigger t where t.tgrelid = 'public.fish_book'::regclass and not t.tgisinternal and t.tgname = 'city_fish_caught' and t.tgenabled = 'O') as "낚시_트리거_하나",
  (select position('city_' in p.prosrc) = 0 from pg_proc p where p.oid = 'public.fish_land(boolean)'::regprocedure) as "낚시_함수_그대로",
  -- 권한 다섯 칸(docs/agent/workflow.md 3절)
  (select string_agg(attname, ',' order by attname) from pg_attribute where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped
    and has_column_privilege('authenticated', attrelid, attnum, 'UPDATE')) = 'inventory,map,x,y' as "프로필_고칠_칸_넷",
  (select string_agg(p, ',') from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
    where has_table_privilege('authenticated', 'public.profiles', p)) = 'SELECT' as "프로필_읽기만",
  not has_table_privilege('anon', 'public.profiles', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as "프로필_밖에서_못_봄",
  not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
    and (c.relkind not in ('r', 'p') or not c.relrowsecurity)
    and (has_table_privilege('anon', c.oid, 'INSERT,UPDATE,DELETE') or has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE')
      or exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
        and (has_column_privilege('anon', c.oid, a.attnum, 'INSERT,UPDATE') or has_column_privilege('authenticated', c.oid, a.attnum, 'INSERT,UPDATE'))))) as "열린_쓰기_없음",
  (select string_agg(distinct tablename || ':' || cmd, ',' order by tablename || ':' || cmd) from pg_policies
    where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL'))
    = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE,town_decor_removed:INSERT,town_floor_removed:INSERT' as "쓰기_정책_그대로"
  ) a, jsonb_each(to_jsonb(a)) e) v;
