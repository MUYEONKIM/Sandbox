-- 작업장 몬스터(2026-11-29, 무한 방치 막기). 사용자 "작업장마다 몬스터 한마리 씩 던전에 있는 움직이는 몬스터가 … 리젠 되도록 해줘.
-- 무한 방치를 맊기 위함이다", "3시간 마다 리젠이다", "작업장 던전 몬스터한테 죽는건 로그가 전체 채팅에 뜬다". 고른 것과 PM이 정한 것은 공유 노트 workplace-monster-1129.md.
-- 하는 일:
--   1. 새 표 workplace_monsters: 작업장마다 몬스터 한 종류(채집장 오크, 채석장 병사, 벌목장 악마, 낚시터 피의 괴물)와 죽은 때(dead_at).
--      살아 있는지는 서버 시각으로 dead_at is null or now() >= dead_at + respawn_minutes분. 처음에는 넷 다 살아 있다(dead_at null).
--      respawn_minutes(기본 180 = 3시간)는 관리 화면 Table Editor로 바꿀 수 있게 칸으로 둔다(제가 정한 것). 몬스터 능력치는 monsters 표 그대로다.
--   2. workplace_monster(place): 그 작업장의 몬스터 종류와 다시 생기기까지 남은 밀리초(살아 있으면 0). 화면이 작업장에 들어올 때와 다시 생길 때 읽는다.
--   3. kill_workplace_monster(place): 몬스터가 쓰러진 것을 본 호스트 화면이 부른다. 살아 있을 때만 죽은 때를 적는다. 보상은 없다.
--      그 작업장에 있는 사람만 부를 수 있고 0.3초 간격 막음은 던전 kill_monster와 같다(last_kill_at). 쓰러져 있어도 부를 수 있다(보상이 없음).
--   4. monster_hit: 20261115030000_big_gold.sql 본문을 복사해 두 줄만 바꿨다. 그 작업장의 몬스터면 작업장에서도 받고,
--      작업장 몬스터에게 쓰러지면 전체에 PK 알림과 같은 꼴(notice kind 'kill', killer = 몬스터 이름, 예 "오크가 MY을(를) 죽였습니다")로 알린다.
--      던전 몬스터에게 쓰러질 때는 지금처럼 알리지 않는다. 데스·킬·현상금·악업은 바뀌지 않는다(던전과 같음).
--   다시 실행해도 된다(create if not exists, 줄은 kind만 맞추고 dead_at은 그대로, create or replace).
--
-- ⚠ 되돌리기 어려운 것: 없다. 새 표 하나와 함수 셋. 되돌리려면 monster_hit를 20261115030000_big_gold.sql 본문으로 다시 만들고
--   drop function public.workplace_monster(text), public.kill_workplace_monster(text); drop table public.workplace_monsters;
--
-- 확인 쿼리(운영 DB에서 읽기만, 13칸 모두 true. 뒤 다섯 칸은 권한 규칙 docs/agent/workflow.md 3절. all_alive는 실행 바로 뒤에만 true):
--   select
--     (select string_agg(map || ':' || kind, ',' order by map) from public.workplace_monsters) = 'fishing:blood,gathering:orc,logging:demon,quarry:soldier' as rows_ok,
--     not exists (select 1 from public.workplace_monsters where dead_at is not null) as all_alive,
--     (select bool_and(respawn_minutes = 180) from public.workplace_monsters) as respawn_3h,
--     coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.workplace_monsters')), false)
--       and not has_table_privilege('anon', 'public.workplace_monsters', 'SELECT,INSERT,UPDATE,DELETE')
--       and not has_table_privilege('authenticated', 'public.workplace_monsters', 'SELECT,INSERT,UPDATE,DELETE') as table_closed,
--     coalesce(has_function_privilege('authenticated', 'public.workplace_monster(text)', 'execute')
--       and has_function_privilege('authenticated', 'public.kill_workplace_monster(text)', 'execute')
--       and not has_function_privilege('anon', 'public.workplace_monster(text)', 'execute')
--       and not has_function_privilege('anon', 'public.kill_workplace_monster(text)', 'execute')
--       and has_function_privilege('authenticated', 'public.monster_hit(text)', 'execute')
--       and not has_function_privilege('anon', 'public.monster_hit(text)', 'execute'), false) as fn_grants,
--     coalesce((select md5(replace(prosrc, E'\r', '')) from pg_proc where oid = to_regprocedure('public.workplace_monster(text)')) = 'c1dd0a87dd2464cb7a887d615d34de84', false) as f_state,
--     coalesce((select md5(replace(prosrc, E'\r', '')) from pg_proc where oid = to_regprocedure('public.kill_workplace_monster(text)')) = '4a6cb608c8fd688524f74b3199af2582', false) as f_kill,
--     coalesce((select md5(replace(prosrc, E'\r', '')) from pg_proc where oid = to_regprocedure('public.monster_hit(text)')) = '3d7aa80f69a1c44e1c245717fe175efa', false) as f_hit,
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

-- ───────── 1. 작업장 몬스터 표 ─────────
-- 클라이언트는 직접 읽지 않고 workplace_monster로만 본다.
create table if not exists public.workplace_monsters (
  map text primary key references public.workplaces (id),
  kind text not null references public.monsters (id),
  dead_at timestamptz,
  respawn_minutes integer not null default 180 check (respawn_minutes > 0)
);
alter table public.workplace_monsters enable row level security;
revoke all on table public.workplace_monsters from anon, authenticated;

insert into public.workplace_monsters (map, kind) values
  ('gathering', 'orc'),
  ('quarry', 'soldier'),
  ('logging', 'demon'),
  ('fishing', 'blood')
on conflict (map) do update set kind = excluded.kind;

-- ───────── 2. 몬스터 종류와 다시 생기기까지 남은 때 ─────────
-- 작업장이 아니면 null. wait_ms는 살아 있으면 0이다.
create or replace function public.workplace_monster(place text) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'kind', w.kind,
    'wait_ms', case when w.dead_at is null then 0
      else greatest(0, ceil(extract(epoch from (w.dead_at + w.respawn_minutes * interval '1 minute' - now())) * 1000))::bigint end
  )
  from public.workplace_monsters as w
  where w.map = place;
$$;

-- ───────── 3. 작업장 몬스터가 쓰러졌다 ─────────
-- 살아 있을 때만 죽은 때를 적는다. 이미 죽어 있으면 그대로 두고 남은 때만 돌려준다. 보상은 없다.
create or replace function public.kill_workplace_monster(place text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  p public.profiles%rowtype;
begin
  select * into strict p from public.profiles where id = auth.uid() for update;
  if p.map is distinct from place or not exists (select 1 from public.workplace_monsters as w where w.map = place) then
    raise exception 'not at that workplace';
  end if;
  if p.last_kill_at > now() - interval '300 milliseconds' then
    raise exception 'too fast';
  end if;
  update public.profiles set last_kill_at = now() where id = p.id;
  update public.workplace_monsters as w set dead_at = now()
  where w.map = place and (w.dead_at is null or now() >= w.dead_at + w.respawn_minutes * interval '1 minute');
  return public.workplace_monster(place);
end;
$$;

-- ───────── 4. 몬스터에게 맞음(작업장도 받음, 작업장에서 쓰러지면 전체 알림) ─────────
-- 몬스터에게 맞은 사람이 부른다. 돌려주는 것은 남은 체력(bigint).
create or replace function public.monster_hit(kind text) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  m public.monsters%rowtype;
  p public.profiles%rowtype;
  dealt bigint;
  remaining bigint;
  at_work boolean;
begin
  select * into m from public.monsters where id = kind;
  if not found then
    raise exception 'unknown monster';
  end if;

  select * into strict p from public.profiles where id = auth.uid() for update;
  at_work := exists (select 1 from public.workplace_monsters as w where w.map = p.map and w.kind = m.id);
  if (p.map <> m.dungeon and not at_work) or p.hp <= 0 then
    return null;
  end if;
  if m.damage = 0 or p.last_monster_hit_at > now() - interval '150 milliseconds' then
    return p.hp;
  end if;

  update public.profiles set last_monster_hit_at = now() where id = p.id;

  if random() < least(0.6, p.agi::numeric / (p.agi + 1000)) then
    perform realtime.send(jsonb_build_object('id', p.id), 'dodge', 'world-chat', true);
    return p.hp;
  end if;

  dealt := greatest(1, floor(m.damage * 1000 / (1000 + p.def) + random()::numeric));
  update public.profiles set hp = greatest(hp - dealt, 0) where id = p.id returning hp into remaining;
  perform realtime.send(jsonb_build_object('id', p.id, 'hp', remaining, 'max', p.max_hp), 'hp', 'world-chat', true);
  if remaining = 0 and at_work then
    perform realtime.send(
      jsonb_build_object('kind', 'kill', 'killer', m.name, 'victim', p.nickname, 'wanted', 0, 'monster', true),
      'notice',
      'world-chat',
      true
    );
  end if;
  return remaining;
end;
$$;

-- ───────── 5. 권한 ─────────
revoke execute on function public.workplace_monster(text), public.kill_workplace_monster(text), public.monster_hit(text) from public, anon;
grant execute on function public.workplace_monster(text), public.kill_workplace_monster(text), public.monster_hit(text) to authenticated;

notify pgrst, 'reload schema';
