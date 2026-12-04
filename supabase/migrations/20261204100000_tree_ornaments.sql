-- 시작마을 큰 트리 장식(2026-12-04, PM 기획 plan-xmas-friends-1204.md 6, 디자인 세션 14 xmas-design-1204.md 2판 안 1, 코드 세션 12).
-- 사용자: "마을 한 가운데 커다란 트리를 놓고 사람들이 꾸밀 수 있도록 한다.", 장식은 "우리 꾸미기장식에 이미 많지 않나? 걔네들을 쓰면 되지 않나?"
-- 공짜, 개수 제한 없음(화면은 최근 것부터 일부만 그림). 내가 단 것만 옮기거나 뗀다. 계절이 끝나도 지우지 않는다.
--
-- 하는 일:
--   1. tree_ornaments 표: 단 사람(owner), 장식 종류(kind, 꾸미기 장식 id 24종), 트리 그림 위 매단 점(x 0~191, y 0~309, 1.5배 트리 192×310),
--      단 때, 옮긴 때. 로그인한 사람은 모두 읽는다(트리는 모두가 봄). 쓰기는 함수만. Realtime에 넣어 다른 사람이 단 것이 바로 보인다.
--   2. add_ornament(kind, x, y): 하나 단다(0.3초에 하나). move_ornament(id, x, y): 내가 단 것을 옮긴다. remove_ornament(id): 내가 단 것을 뗀다.
--   다시 실행해도 된다(create table if not exists, create or replace, 정책은 지우고 다시, 발행은 없을 때만 더함).
--
-- ⚠ 배포 순서: 20261204000000_letters.sql 다음에 이 SQL을 실행하고 나서 화면을 배포한다.
-- ⚠ 되돌리기 어려운 것: 없다(장식 줄만 쌓인다). 되돌리려면 drop function 셋, alter publication supabase_realtime drop table public.tree_ornaments,
--   drop table public.tree_ornaments.
--
-- 확인 쿼리(운영 DB에서 읽기만, 5칸 모두 true):
--   select
--     (select string_agg(column_name || ':' || data_type, ',' order by ordinal_position) from information_schema.columns
--       where table_schema = 'public' and table_name = 'tree_ornaments')
--       = 'id:bigint,owner:uuid,kind:text,x:smallint,y:smallint,created_at:timestamp with time zone,moved_at:timestamp with time zone' as columns_ok,
--     (select relrowsecurity from pg_class where oid = 'public.tree_ornaments'::regclass) as rls_on,
--     exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tree_ornaments') as realtime_on,
--     coalesce(has_function_privilege('authenticated', 'public.add_ornament(text,integer,integer)', 'execute')
--       and not has_function_privilege('anon', 'public.add_ornament(text,integer,integer)', 'execute')
--       and has_function_privilege('authenticated', 'public.move_ornament(bigint,integer,integer)', 'execute')
--       and has_function_privilege('authenticated', 'public.remove_ornament(bigint)', 'execute'), false) as fn_grants,
--     not has_table_privilege('authenticated', 'public.tree_ornaments', 'INSERT,UPDATE,DELETE')
--       and has_table_privilege('authenticated', 'public.tree_ornaments', 'SELECT')
--       and not has_table_privilege('anon', 'public.tree_ornaments', 'SELECT,INSERT,UPDATE,DELETE') as table_grants;

create table if not exists public.tree_ornaments (
  id bigint generated always as identity primary key,
  owner uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  x smallint not null check (x between 0 and 191),
  y smallint not null check (y between 0 and 309),
  created_at timestamptz not null default now(),
  moved_at timestamptz not null default now()
);
create index if not exists tree_ornaments_created_idx on public.tree_ornaments (created_at desc);
create index if not exists tree_ornaments_owner_idx on public.tree_ornaments (owner, moved_at desc);

alter table public.tree_ornaments enable row level security;
drop policy if exists "players read tree ornaments" on public.tree_ornaments;
create policy "players read tree ornaments" on public.tree_ornaments for select to authenticated using (true);
revoke all on table public.tree_ornaments from public, anon, authenticated;
grant select on table public.tree_ornaments to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tree_ornaments') then
    alter publication supabase_realtime add table public.tree_ornaments;
  end if;
end;
$$;

-- 꾸미기 장식 24종(디자인 세션 14 xmas-v2.json ornaments.picks). 화면 src/game/xmas.ts ORNAMENTS와 같아야 한다.
create or replace function public.ornament_kind_ok(kind text) returns boolean
language sql immutable set search_path = ''
as $$
  select kind in (
    'rdx_wreath_bow', 'rdx_wreath_snow', 'rdx_wreath_light', 'rdx_bells', 'rdx_candy_canes', 'rdx_snowflakes', 'rdx_star_wall',
    'rdx_mistletoe', 'rdx_stockings', 'rdx_hang_kissing_ball', 'rdx_hang_ornaments', 'rdx_hang_star_lamp', 'rdx_hang_snowflakes',
    'rdx_lantern_red', 'rdx_poinsettia', 'rdx_gift_tower', 'rdx_rudolph_1', 'rdx_nutcracker', 'rdx_snowglobe_tree',
    'rd4_neon_star', 'rd4_neon_heart_pink', 'rdx_string_color', 'rdx_garland_tinsel', 'rd4_string_stars'
  );
$$;
revoke execute on function public.ornament_kind_ok(text) from public, anon, authenticated;

create or replace function public.add_ornament(kind text, x integer, y integer) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  added public.tree_ornaments%rowtype;
begin
  if me is null or not exists (select 1 from public.profiles p where p.id = me) then
    raise exception 'no profile';
  end if;
  if not public.ornament_kind_ok(add_ornament.kind) then
    raise exception 'bad kind';
  end if;
  if add_ornament.x is null or add_ornament.y is null or add_ornament.x not between 0 and 191 or add_ornament.y not between 0 and 309 then
    raise exception 'bad spot';
  end if;
  if exists (select 1 from public.tree_ornaments t where t.owner = me and t.moved_at > now() - interval '300 milliseconds') then
    raise exception 'too fast';
  end if;
  insert into public.tree_ornaments (owner, kind, x, y) values (me, add_ornament.kind, add_ornament.x, add_ornament.y)
  returning * into added;
  return to_jsonb(added);
end;
$$;
revoke execute on function public.add_ornament(text, integer, integer) from public, anon;
grant execute on function public.add_ornament(text, integer, integer) to authenticated;

create or replace function public.move_ornament(ornament bigint, x integer, y integer) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if move_ornament.x is null or move_ornament.y is null or move_ornament.x not between 0 and 191 or move_ornament.y not between 0 and 309 then
    raise exception 'bad spot';
  end if;
  update public.tree_ornaments t set x = move_ornament.x, y = move_ornament.y, moved_at = now()
    where t.id = move_ornament.ornament and t.owner = auth.uid();
  return found;
end;
$$;
revoke execute on function public.move_ornament(bigint, integer, integer) from public, anon;
grant execute on function public.move_ornament(bigint, integer, integer) to authenticated;

create or replace function public.remove_ornament(ornament bigint) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.tree_ornaments t where t.id = remove_ornament.ornament and t.owner = auth.uid();
  return found;
end;
$$;
revoke execute on function public.remove_ornament(bigint) from public, anon;
grant execute on function public.remove_ornament(bigint) to authenticated;
