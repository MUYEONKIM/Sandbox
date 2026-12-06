-- 캐릭터 꾸밈 저장(2026-12-06 캐릭터 도트 꾸미기 3단계, 계획서 plan-avatar-1205.md 6.0·6.3절, 코드 세션 19).
-- 사용자: "아바타 3단계 시작"(PM 전달). 각자 꾸민 캐릭터를 서버에 저장하고 다른 사람에게 보이게 한다.
--
-- 하는 일:
--   1. avatar_looks 표: 사람마다 꾸밈 자료 한 줄(look, JSON 글자 4096자까지), 버전(ver, 저장할 때마다 1씩 오름), 바꾼 때.
--      로그인한 사람은 모든 사람의 id·look·ver를 읽는다(남의 캐릭터를 그리려고). 바꾼 때(updated_at)는 읽지 못한다.
--      화면이 직접 쓰지 못한다(쓰기 권한·쓰기 정책 없음). 쓰기는 save_look으로만.
--   2. save_look(look text) returns integer: 내 꾸밈을 저장하고 새 버전을 돌려준다.
--      검사: 로그인, 4096자, JSON 객체이고 키가 v·bottom·hf·hb·bf·bb 여섯 개뿐, v = 1, bottom 0·1·2,
--      판 넷이 base64 글자(A–Z a–z 0–9 + /, 끝 = 두 개까지, 길이 4의 배수)이고 바이트 수가 머리 360·몸 앞 195·몸 뒤 200,
--      머리 판 바이트 0~48, 몸 판 바이트 1~48. 어긋나면 'bad look'.
--      저장한 지 60초 안이면 'too fast'. 저장하는 글자는 jsonb로 다듬은 것(키 차례·띄어쓰기는 바뀌어도 뜻은 같음).
--      몸 판 칸 수(195·200)는 public/sprites/avatar/body.json의 cellsFront·cellsBack 수다. 틀을 바꿔 칸 수가 바뀌면 이 함수도 같이 고친다.
--   3. away_friends()·letter_people()이 돌려주는 칸 끝에 look_ver integer(꾸미지 않았으면 null)를 더한다.
--      돌려주는 꼴이 바뀌어 create or replace가 안 되므로 drop function 뒤 다시 만들고 실행 권한을 다시 준다. 본문은 20261204000000_letters.sql과 같다.
--   다시 실행해도 된다(create table if not exists, 정책은 지우고 다시, 함수는 create or replace·drop if exists).
--
-- ⚠ 배포 순서: 이 SQL을 먼저 실행한 뒤 화면을 배포한다. SQL만 들어가고 화면이 예전 것이면 아무 일도 없다
--   (예전 화면은 away_friends()의 새 칸 look_ver를 읽지 않는다). 화면을 먼저 올리면 꾸미기 창 저장이 실패하고 모두 기본 캐릭터로 보인다.
-- ⚠ 되돌리기 어려운 것: avatar_looks를 지우면 모두가 꾸민 캐릭터가 사라진다(기본 캐릭터로 돌아감). 처음 실행할 때는 지울 것이 없다.
--   되돌리려면 drop function public.save_look(text); drop table public.avatar_looks; 그리고 20261204000000_letters.sql의 away_friends·letter_people을
--   drop function 뒤 다시 실행(그 파일 1절).
--
-- 확인 쿼리(운영 DB에서 읽기만, 11칸 모두 true. 뒤 다섯 칸은 docs/agent/workflow.md 3절 권한 칸):
--   select
--     (select string_agg(column_name || ':' || data_type, ',' order by ordinal_position) from information_schema.columns
--       where table_schema = 'public' and table_name = 'avatar_looks') = 'id:uuid,look:text,ver:integer,updated_at:timestamp with time zone' as looks_columns,
--     (select relrowsecurity from pg_class where oid = 'public.avatar_looks'::regclass) as looks_rls,
--     coalesce(has_column_privilege('authenticated', 'public.avatar_looks', 'id', 'SELECT')
--       and has_column_privilege('authenticated', 'public.avatar_looks', 'look', 'SELECT')
--       and has_column_privilege('authenticated', 'public.avatar_looks', 'ver', 'SELECT')
--       and not has_column_privilege('authenticated', 'public.avatar_looks', 'updated_at', 'SELECT')
--       and not has_table_privilege('authenticated', 'public.avatar_looks', 'INSERT,UPDATE,DELETE,TRUNCATE')
--       and not has_table_privilege('anon', 'public.avatar_looks', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'), false) as looks_grants,
--     coalesce(has_function_privilege('authenticated', 'public.save_look(text)', 'execute')
--       and not has_function_privilege('anon', 'public.save_look(text)', 'execute')
--       and has_function_privilege('authenticated', 'public.away_friends()', 'execute')
--       and not has_function_privilege('anon', 'public.away_friends()', 'execute')
--       and has_function_privilege('authenticated', 'public.letter_people()', 'execute')
--       and not has_function_privilege('anon', 'public.letter_people()', 'execute'), false) as fn_grants,
--     pg_get_function_result('public.away_friends()'::regprocedure)
--       = 'TABLE(id uuid, nickname text, skin smallint, title text, seen_at timestamp with time zone, x integer, y integer, look_ver integer)' as away_friends_look_ver,
--     pg_get_function_result('public.letter_people()'::regprocedure) = 'TABLE(id uuid, nickname text, look_ver integer)' as letter_people_look_ver,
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

-- ───────── 1. 꾸밈 표 ─────────
create table if not exists public.avatar_looks (
  id uuid primary key references public.profiles (id) on delete cascade,
  look text not null check (char_length(look) <= 4096),
  ver integer not null default 1 check (ver >= 1),
  updated_at timestamptz not null default now()
);

alter table public.avatar_looks enable row level security;
drop policy if exists "players read looks" on public.avatar_looks;
create policy "players read looks" on public.avatar_looks for select to authenticated using (true);
revoke all on table public.avatar_looks from public, anon, authenticated;
grant select (id, look, ver) on table public.avatar_looks to authenticated;

-- ───────── 2. 꾸밈 저장 ─────────
create or replace function public.save_look(look text) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  j jsonb;
  board text;
  bytes bytea;
  need integer;
  low integer;
  i integer;
  new_ver integer;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if look is null or char_length(look) > 4096 then
    raise exception 'bad look';
  end if;
  begin
    j := look::jsonb;
  exception when others then
    raise exception 'bad look';
  end;
  if jsonb_typeof(j) <> 'object' then
    raise exception 'bad look';
  end if;
  if (select count(*) from jsonb_object_keys(j)) <> 6
    or not (j ?& array['v', 'bottom', 'hf', 'hb', 'bf', 'bb'])
    or j -> 'v' <> '1'::jsonb
    or j -> 'bottom' not in ('0'::jsonb, '1'::jsonb, '2'::jsonb) then
    raise exception 'bad look';
  end if;
  foreach board in array array['hf', 'hb', 'bf', 'bb'] loop
    if jsonb_typeof(j -> board) <> 'string' then
      raise exception 'bad look';
    end if;
    need := case board when 'bf' then 195 when 'bb' then 200 else 360 end;
    low := case when board in ('hf', 'hb') then 0 else 1 end;
    -- 화면 look.ts decode와 같은 엄격한 base64(띄어쓰기·줄바꿈 없음)
    if char_length(j ->> board) % 4 <> 0 or (j ->> board) !~ '^[A-Za-z0-9+/]*={0,2}$' then
      raise exception 'bad look';
    end if;
    begin
      bytes := decode(j ->> board, 'base64');
    exception when others then
      raise exception 'bad look';
    end;
    if length(bytes) <> need then
      raise exception 'bad look';
    end if;
    for i in 0 .. need - 1 loop
      if get_byte(bytes, i) < low or get_byte(bytes, i) > 48 then
        raise exception 'bad look';
      end if;
    end loop;
  end loop;

  -- 처음이면 1, 아니면 저장한 지 60초가 지났을 때만 ver + 1. 한 문장이라 동시에 두 번 눌러도 한 번만 오른다.
  insert into public.avatar_looks as a (id, look, ver, updated_at)
  values (me, j::text, 1, now())
  on conflict (id) do update set look = excluded.look, ver = a.ver + 1, updated_at = now()
    where a.updated_at <= now() - interval '60 seconds'
  returning a.ver into new_ver;
  if new_ver is null then
    raise exception 'too fast';
  end if;
  return new_ver;
end;
$$;
revoke execute on function public.save_look(text) from public, anon;
grant execute on function public.save_look(text) to authenticated;

-- ───────── 3. 부재 중 친구·받는 사람에 꾸밈 버전 ─────────
drop function if exists public.away_friends();
create function public.away_friends()
returns table (id uuid, nickname text, skin smallint, title text, seen_at timestamptz, x integer, y integer, look_ver integer)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.nickname, p.skin, p.title, p.seen_at,
    case when p.map = 'plains' then p.x end,
    case when p.map = 'plains' then p.y end,
    l.ver
  from public.profiles p
  left join public.avatar_looks l on l.id = p.id
  where p.id <> auth.uid()
    and not coalesce(p.rank_excluded, false)
    and p.seen_at > now() - interval '30 days'
  order by p.seen_at desc
  limit 12;
$$;
revoke execute on function public.away_friends() from public, anon;
grant execute on function public.away_friends() to authenticated;

drop function if exists public.letter_people();
create function public.letter_people()
returns table (id uuid, nickname text, look_ver integer)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.nickname, l.ver
  from public.profiles p
  left join public.avatar_looks l on l.id = p.id
  where p.id <> auth.uid()
    and not coalesce(p.rank_excluded, false)
    and p.seen_at > now() - interval '30 days'
  order by p.nickname
  limit 200;
$$;
revoke execute on function public.letter_people() from public, anon;
grant execute on function public.letter_people() to authenticated;
