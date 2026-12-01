-- 방 전등(2026-12-02): 방마다 켜짐·꺼짐 한 줄. 화면은 읽기만 하고 실시간으로 받는다. 바꾸기는 toggle_room_light로만.
-- 하는 일:
--   1. 표 room_lights(map, off, changed_at). 지금은 한 방('annex')만 있다. 로그인한 사람은 읽기만, 쓰기 권한 없음.
--   2. 실시간: supabase_realtime 발행에 더한다(그 방 사람들 화면이 바로 바뀜).
--   3. toggle_room_light(room): 그 방(profiles.map)에 있는 로그인한 사람만 켜짐 ↔ 꺼짐을 바꾼다. 방마다 1초에 한 번(그보다 잦으면 ok false와 지금 상태).
--   다시 실행해도 된다(if not exists, on conflict do nothing, create or replace).
--
-- ⚠ 배포 순서: 이 SQL을 먼저 실행한 뒤 화면을 배포한다(화면이 room_lights를 읽고 toggle_room_light를 부른다).
-- ⚠ 되돌리기 어려운 것: 없다. 표 하나와 함수 하나를 더한다.
--   되돌리려면 drop function public.toggle_room_light(text); alter publication supabase_realtime drop table public.room_lights; drop table public.room_lights;
--
-- 확인 쿼리(운영 DB에서 읽기만, 10칸 모두 true. 뒤 다섯 칸은 권한 규칙 docs/agent/workflow.md 3절. 2026-12-02 운영에서 읽어 보니 다섯 칸 모두 true였다):
--   select
--     to_regclass('public.room_lights') is not null
--       and coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.room_lights')), false)
--       and (select string_agg(policyname || ':' || cmd || ':' || array_to_string(roles, '+'), ',') from pg_policies where schemaname = 'public' and tablename = 'room_lights')
--         = 'players read room lights:SELECT:authenticated'
--       and (select string_agg(p, ',') from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
--         where has_table_privilege('authenticated', 'public.room_lights', p)) = 'SELECT'
--       and not has_table_privilege('anon', 'public.room_lights', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as lights_table,
--     exists (select 1 from public.room_lights where map = 'annex') as annex_row,
--     exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'room_lights') as realtime,
--     coalesce((select md5(replace(prosrc, E'\r', '')) from pg_proc where oid = to_regprocedure('public.toggle_room_light(text)')) = 'c9da82ca2cd2b8db3f229dfe6eb442b9', false) as f_toggle,
--     coalesce(has_function_privilege('authenticated', to_regprocedure('public.toggle_room_light(text)'), 'execute')
--       and not has_function_privilege('anon', to_regprocedure('public.toggle_room_light(text)'), 'execute'), false) as fn_grants,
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

-- ───────── 1. 표 ─────────
create table if not exists public.room_lights (
  map text primary key check (map in ('annex')),
  off boolean not null default false,
  changed_at timestamptz not null default now()
);
alter table public.room_lights enable row level security;
-- 운영 DB는 새 표에 anon·authenticated 전체 권한이 기본으로 붙으므로(자체 운영 기본 권한) 먼저 모두 거두고 읽기만 준다.
revoke all on table public.room_lights from public, anon, authenticated;
grant select on table public.room_lights to authenticated;
drop policy if exists "players read room lights" on public.room_lights;
create policy "players read room lights" on public.room_lights for select to authenticated using (true);
insert into public.room_lights (map) values ('annex') on conflict (map) do nothing;

-- ───────── 2. 실시간 ─────────
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'room_lights') then
    alter publication supabase_realtime add table public.room_lights;
  end if;
end;
$$;

-- ───────── 3. 켜고 끄기 ─────────
-- 돌려주는 것: ok(바꿨는지), off(지금 상태). 1초 안에 또 누르면 ok false와 지금 상태다.
create or replace function public.toggle_room_light(room text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  here text;
  l public.room_lights%rowtype;
begin
  select p.map into here from public.profiles as p where p.id = auth.uid();
  if here is null or here is distinct from room then
    raise exception 'not here';
  end if;
  select * into l from public.room_lights as r where r.map = room for update;
  if not found then
    raise exception 'no switch';
  end if;
  if l.changed_at > now() - interval '1 second' then
    return jsonb_build_object('ok', false, 'off', l.off);
  end if;
  update public.room_lights as r set off = not l.off, changed_at = now() where r.map = room returning * into l;
  return jsonb_build_object('ok', true, 'off', l.off);
end;
$$;
revoke execute on function public.toggle_room_light(text) from public, anon;
grant execute on function public.toggle_room_light(text) to authenticated;
