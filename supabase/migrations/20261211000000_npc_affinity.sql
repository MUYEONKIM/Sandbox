-- NPC 친밀도(2026-12-11 NPC 생활 시스템 3단계, 기획 ITS_NPC_DESIGN 01_SYSTEM_v2 '친밀도', 구현 계획 3-1, 결정 F-03·F-05·F-21·F-22, 코드 세션 code-npc-step3).
-- 사용자: "1. 3단계를 진행한다."(PM 전달). 대화창에서 NPC와 이야기하면 계정마다 그 NPC 친밀도가 서버에 쌓인다.
--
-- 하는 일:
--   1. npc_affinity 표: 사람(player)과 NPC(npc)마다 한 줄. 점수(points 0~100), 처음 이야기한 때(met_at),
--      마지막으로 이야기한 한국 날짜(last_day), 그날 오른 점수(day_gain 0~3).
--      로그인한 사람은 자기 줄만 읽는다(RLS). 화면이 직접 쓰지 못한다(쓰기 권한·쓰기 정책 없음). 쓰기는 npc_talk로만.
--      npc는 아래 24개 id만 받는다: 직업 NPC 11(shopkeeper, smith, apprentice, labor, coop, doctor, clerk, dealer-ladder, dealer-oddeven,
--      host-snail, barista. 농협 두 배치는 같은 사람이라 coop 하나) + 신규 주민 13(resident_01 ~ resident_13).
--   2. npc_talk(npc text) returns jsonb: 대화창을 열 때 부른다.
--      검사: 로그인, 알려진 id('unknown npc'), 내 지금 맵(profiles.map)이 그 NPC가 있을 수 있는 맵('not here').
--        직업 NPC는 일하는 맵(농협 직원은 농협 안과 농장 둘). 주민은 2단계 일정이 주민을 보이는 맵 11곳
--        (시작마을 plains, tower1, mart, smithy, farmcoop, clinic, casino, labor, exchange, fishing, campfire. src/game/residentSchedule.ts ROOM_MAPS).
--        주민마다 따로 가르지 않고 11곳을 함께 쓴다: 주민이 좋아하는 곳을 바꿔도 SQL을 다시 실행하지 않게(제가 정한 것).
--        서버는 NPC와의 거리를 보지 못한다(NPC 자리는 화면 계산). 거리는 화면이 본다.
--      그 NPC와 처음이면 줄을 만들고 3점. 아니면 한국 날짜가 바뀌었을 때 그날 오른 점수를 0으로 하고, 그날 처음이면 +3(100까지).
--        같은 날 다시 이야기하면 오르지 않는다(하루 NPC마다 최대 3, F-22 '대화 +3만').
--      돌려주는 것: {points, first(이번이 처음 이야기), day(마지막 이야기 한국 날짜), day_gain, now(서버 시각 ms)}.
--   3. npc_affinity_view() returns jsonb: 내 모든 줄과 서버 시각 {now, rows: [{npc, points, met_at, day, day_gain}]}. 접속할 때 한 번 부른다.
--      화면은 now로 기기 시계 차이를 재어 주민 일정과 대사 시각에 쓴다(F-05).
--   예전 기기 대화 횟수(localStorage npc-talk)는 이 SQL과 관계없다(화면이 지우지 않고 더 쓰지 않음, F-21).
--   다시 실행해도 된다(create table if not exists, 정책은 지우고 다시, 함수는 create or replace).
--
-- ⚠ 배포 순서: 이 SQL을 먼저 실행한 뒤 화면을 배포한다. SQL만 들어가고 화면이 예전 것이면 아무 일도 없다(아무도 부르지 않음).
--   화면을 먼저 올리면 대화창은 열리지만 친밀도가 저장되지 않고 숫자가 보이지 않는다.
-- ⚠ 되돌리기 어려운 것: npc_affinity를 지우면 모두의 친밀도와 첫 만남 기록이 사라진다. 처음 실행할 때는 지울 것이 없다.
--   되돌리려면 drop function public.npc_talk(text); drop function public.npc_affinity_view(); drop table public.npc_affinity;
--
-- 확인 쿼리(운영 DB에서 읽기만, 11칸 모두 true. 뒤 다섯 칸은 docs/agent/workflow.md 3절 권한 칸):
--   select
--     (select string_agg(column_name || ':' || data_type, ',' order by ordinal_position) from information_schema.columns
--       where table_schema = 'public' and table_name = 'npc_affinity')
--       = 'player:uuid,npc:text,points:integer,met_at:timestamp with time zone,last_day:date,day_gain:integer' as aff_columns,
--     (select relrowsecurity from pg_class where oid = 'public.npc_affinity'::regclass) as aff_rls,
--     coalesce((select string_agg(policyname || ':' || cmd || ':' || qual, ',') from pg_policies
--       where schemaname = 'public' and tablename = 'npc_affinity') = 'players read own affinity:SELECT:(player = ( SELECT auth.uid() AS uid))', false) as aff_policy,
--     coalesce((select bool_and(has_column_privilege('authenticated', 'public.npc_affinity', c, 'SELECT'))
--         from unnest(array['player', 'npc', 'points', 'met_at', 'last_day', 'day_gain']) c)
--       and not has_table_privilege('authenticated', 'public.npc_affinity', 'INSERT,UPDATE,DELETE,TRUNCATE')
--       and not has_table_privilege('anon', 'public.npc_affinity', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'), false) as aff_grants,
--     coalesce(has_function_privilege('authenticated', 'public.npc_talk(text)', 'execute')
--       and not has_function_privilege('anon', 'public.npc_talk(text)', 'execute')
--       and has_function_privilege('authenticated', 'public.npc_affinity_view()', 'execute')
--       and not has_function_privilege('anon', 'public.npc_affinity_view()', 'execute'), false) as fn_grants,
--     coalesce((select prosecdef from pg_proc where oid = to_regprocedure('public.npc_talk(text)'))
--       and (select prosecdef from pg_proc where oid = to_regprocedure('public.npc_affinity_view()')), false) as fn_definer,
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

-- ───────── 1. 친밀도 표 ─────────
create table if not exists public.npc_affinity (
  player uuid not null references public.profiles (id) on delete cascade,
  npc text not null check (npc in (
    'shopkeeper', 'smith', 'apprentice', 'labor', 'coop', 'doctor', 'clerk', 'dealer-ladder', 'dealer-oddeven', 'host-snail', 'barista',
    'resident_01', 'resident_02', 'resident_03', 'resident_04', 'resident_05', 'resident_06', 'resident_07',
    'resident_08', 'resident_09', 'resident_10', 'resident_11', 'resident_12', 'resident_13')),
  points integer not null default 0 check (points between 0 and 100),
  met_at timestamptz not null default now(),
  last_day date not null,
  day_gain integer not null default 0 check (day_gain between 0 and 3),
  constraint npc_affinity_pkey primary key (player, npc)
);

alter table public.npc_affinity enable row level security;
drop policy if exists "players read own affinity" on public.npc_affinity;
create policy "players read own affinity" on public.npc_affinity for select to authenticated using (player = (select auth.uid()));
revoke all on table public.npc_affinity from public, anon, authenticated;
grant select (player, npc, points, met_at, last_day, day_gain) on table public.npc_affinity to authenticated;

-- ───────── 2. 이야기하기 ─────────
create or replace function public.npc_talk(npc text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  here text;
  allowed text[];
  today date := (now() at time zone 'Asia/Seoul')::date;
  r public.npc_affinity%rowtype;
  is_first boolean := false;
  gain integer;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  -- 그 NPC가 있을 수 있는 맵(src/game/npcs.ts NPCS, 주민은 residentSchedule.ts ROOM_MAPS + 시작마을)
  allowed := case npc_talk.npc
    when 'shopkeeper' then array['mart']
    when 'smith' then array['smithy']
    when 'apprentice' then array['smithy']
    when 'labor' then array['labor']
    when 'coop' then array['farmcoop', 'farm']
    when 'doctor' then array['clinic']
    when 'clerk' then array['exchange']
    when 'dealer-ladder' then array['casino']
    when 'dealer-oddeven' then array['casino']
    when 'host-snail' then array['casino']
    when 'barista' then array['tower1']
    else case when npc_talk.npc ~ '^resident_(0[1-9]|1[0-3])$'
      then array['plains', 'tower1', 'mart', 'smithy', 'farmcoop', 'clinic', 'casino', 'labor', 'exchange', 'fishing', 'campfire'] end
  end;
  if allowed is null then
    raise exception 'unknown npc';
  end if;
  select p.map into here from public.profiles p where p.id = me;
  if here is null or not (here = any (allowed)) then
    raise exception 'not here';
  end if;

  -- 처음이면 3점으로 만든다. 동시에 두 번 불러도 한 줄만 생기고, 늦은 쪽은 아래에서 그날 이미 오른 것을 본다.
  insert into public.npc_affinity as a (player, npc, points, met_at, last_day, day_gain)
  values (me, npc_talk.npc, 3, now(), today, 3)
  on conflict on constraint npc_affinity_pkey do nothing
  returning a.* into r;
  if found then
    is_first := true;
  else
    select a.* into r from public.npc_affinity a where a.player = me and a.npc = npc_talk.npc for update;
    if r.last_day <> today then
      r.day_gain := 0;
    end if;
    gain := greatest(0, least(3 - r.day_gain, 100 - r.points));
    -- 같은 날 다시 이야기해 오를 것이 없으면 쓰지 않는다(날짜가 바뀌었으면 100점이어도 날짜는 고친다).
    if gain > 0 or r.last_day <> today then
      update public.npc_affinity a set points = r.points + gain, last_day = today, day_gain = r.day_gain + gain
        where a.player = me and a.npc = npc_talk.npc
        returning a.* into r;
    end if;
  end if;
  return jsonb_build_object(
    'points', r.points,
    'first', is_first,
    'day', r.last_day,
    'day_gain', r.day_gain,
    'now', floor(extract(epoch from now()) * 1000)
  );
end;
$$;
revoke execute on function public.npc_talk(text) from public, anon;
grant execute on function public.npc_talk(text) to authenticated;

-- ───────── 3. 내 친밀도 모두 ─────────
create or replace function public.npc_affinity_view() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'now', floor(extract(epoch from now()) * 1000),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object('npc', a.npc, 'points', a.points, 'met_at', a.met_at, 'day', a.last_day, 'day_gain', a.day_gain) order by a.npc)
      from public.npc_affinity a
      where a.player = auth.uid()
    ), '[]'::jsonb)
  );
$$;
revoke execute on function public.npc_affinity_view() from public, anon;
grant execute on function public.npc_affinity_view() to authenticated;
