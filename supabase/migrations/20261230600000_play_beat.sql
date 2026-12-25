-- 박자 놀이의 내 최고 점수(2026-12-25, 도시에서 해 보는 것). 곡마다 한 사람에 한 줄이다. 골드, 경험치, 물건은 주지 않는다.
-- 하는 일
--   1. 새 표 둘. 모두 닫혀 있고(화면이 직접 읽거나 쓰지 못함) 아래 함수로만 다룬다.
--      play_beat_songs  곡과 음표 수. 음표 수로 낼 수 있는 가장 큰 점수를 셈한다(화면의 play/beatSongs.ts와 같아야 한다)
--      play_beat_best   사람마다 곡마다 가장 높은 점수와 그때
--   2. 새 함수: play_beat_max(음표 수 → 가장 큰 점수, 속 함수), play_beat_bests(내 최고 점수들), play_beat_score(점수 내기)
-- 규칙
--   - 점수 내기는 서버에 저장된 내 맵(profiles.map)이 놀이 기계가 있는 방일 때만 받는다. 아니면 'not here'.
--   - 없는 곡은 'no song', 0보다 작거나 그 곡에서 낼 수 있는 가장 큰 점수를 넘으면 'bad score'로 받지 않는다.
--   - 더 높을 때만 바뀐다. 남의 점수는 어떤 함수로도 읽을 수 없다.
--
-- ⚠ 배포 순서: 이 파일 → 화면 배포. 화면은 이 표가 없으면 최고 점수 없이 그대로 돈다. 미리 실행해도 지금 화면에서 달라지는 것이 없다.
-- ⚠ 다시 실행해도 된다. 곡 줄은 음표 수만 맞춘다. 전체가 한 트랜잭션이다.
-- ⚠ 되돌리기: 따로 둔 play-beat-rollback.sql. 플레이어의 최고 점수가 지워진다.
-- 확인: 실행하면 맨 아래 쿼리가 결과 한 줄(결과, 확인한_칸, 통과_못_한_칸)을 보여 준다.

begin;
set local lock_timeout = '5s';

create table if not exists public.play_beat_songs (
  id text primary key check (id ~ '^[a-z0-9-]{2,16}$'),
  notes integer not null check (notes between 1 and 2000)
);
create table if not exists public.play_beat_best (
  player uuid not null references public.profiles (id) on delete cascade,
  song text not null references public.play_beat_songs (id),
  score integer not null check (score >= 0),
  at timestamptz not null default now(),
  primary key (player, song)
);
alter table public.play_beat_songs enable row level security;
alter table public.play_beat_best enable row level security;
revoke all on public.play_beat_songs, public.play_beat_best from public, anon, authenticated;

insert into public.play_beat_songs (id, notes) values ('slow', 63), ('mid', 116), ('fast', 184)
on conflict (id) do update set notes = excluded.notes;

-- 음표 n개를 모두 가장 잘 맞췄을 때의 점수: 음표마다 100점에, 이어 맞춘 수(50까지)를 더한다.
create or replace function public.play_beat_max(n integer)
returns integer
language sql immutable set search_path = ''
as $$
  select (100 * n + case when n <= 50 then n * (n + 1) / 2 else 1275 + (n - 50) * 50 end)::integer;
$$;

create or replace function public.play_beat_bests()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  return coalesce((select jsonb_object_agg(b.song, b.score) from public.play_beat_best b where b.player = me), '{}'::jsonb);
end;
$$;

create or replace function public.play_beat_score(which text, points integer)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  n integer;
  my_map text;
  best integer;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select s.notes into n from public.play_beat_songs s where s.id = which;
  if not found then
    raise exception 'no song';
  end if;
  if points is null or points < 0 or points > public.play_beat_max(n) then
    raise exception 'bad score';
  end if;
  select q.map into my_map from public.profiles q where q.id = me;
  if my_map is distinct from 'down_arcade' then
    raise exception 'not here';
  end if;
  insert into public.play_beat_best as b (player, song, score) values (me, which, points)
  on conflict (player, song) do update set score = excluded.score, at = now() where b.score < excluded.score;
  select b.score into best from public.play_beat_best b where b.player = me and b.song = which;
  return jsonb_build_object('song', which, 'best', best);
end;
$$;

revoke all on function public.play_beat_max(integer), public.play_beat_bests(), public.play_beat_score(text, integer) from public, anon, authenticated;
grant execute on function public.play_beat_bests(), public.play_beat_score(text, integer) to authenticated;

notify pgrst, 'reload schema';

commit;

-- ───────── 확인: 결과가 '통과'여야 한다(읽기만 한다) ─────────
select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select count(*) = 3 from public.play_beat_songs where id in ('slow', 'mid', 'fast')) as "곡_셋",
  (public.play_beat_max(63) = 8225 and public.play_beat_max(116) = 16175 and public.play_beat_max(184) = 26375 and public.play_beat_max(1) = 101) as "가장_큰_점수_셈",
  (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE')) and count(*) = 2
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname in ('play_beat_songs', 'play_beat_best')) as "새_표_닫힘",
  (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
    from unnest(array['public.play_beat_bests()', 'public.play_beat_score(text, integer)']) f) as "로그인만_부름",
  (not has_function_privilege('authenticated', 'public.play_beat_max(integer)', 'execute') and not has_function_privilege('anon', 'public.play_beat_max(integer)', 'execute')) as "속_함수_닫힘",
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
