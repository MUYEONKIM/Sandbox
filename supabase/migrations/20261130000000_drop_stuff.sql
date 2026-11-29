-- 거둔 작물·붕어·풀 떨어뜨리기(2026-11-30 ②, 사용자 "농작물도 땅에 떨어 뜨릴수 있도록 한다.", "서로서로 좋아하는 펫의 먹이를 교환할 수 있게"
-- → 고른 것 "땅에 떨어뜨려 주고받기", PM 공유 노트 pets-social-1129.md ②).
-- 하는 일:
--   1. ground_items에 칸 셋: stuff(거둔 작물 id 또는 rebel_carp·roadside_grass), grade(작물이면 normal·praise·blame, 붕어·풀이면 null), count(개수).
--      땅의 것은 메모·골드·물건 가운데 정확히 하나다(예전 제약 ground_items_check를 바꿈). 씨앗은 넣지 않는다(PM이 정함).
--   2. drop_stuff(stuff, grade, count, map, x, y): 서버가 개수를 뺀다(작물은 farm_stock 그 등급, 붕어·풀은 stash). 지금 맵·한 사람 20개는 골드·메모와 같다.
--   3. pick_up: 물건이면 주운 사람에게 같은 등급·개수로 더하고 그 칸의 새 합계를 돌려준다. 골드·메모는 그대로(20261115030000_big_gold.sql 본문).
--   다시 실행해도 된다(add column if not exists, 제약은 지우고 다시, create or replace).
--
-- ⚠ 되돌리기 어려운 것: 없다. 되돌리려면 땅의 물건 줄을 지우고(주인에게 돌려줄지 먼저 정함) 칸 셋을 빼고 제약을 예전으로,
--   drop function public.drop_stuff(text, text, integer, text, integer, integer); pick_up은 20261115030000_big_gold.sql 본문으로.
--
-- 확인 쿼리(운영 DB에서 읽기만, 11칸 모두 true. 뒤 다섯 칸은 권한 규칙 docs/agent/workflow.md 3절):
--   select
--     (select string_agg(column_name || ':' || data_type, ',' order by column_name) from information_schema.columns
--       where table_schema = 'public' and table_name = 'ground_items' and column_name in ('stuff', 'grade', 'count')) = 'count:integer,grade:text,stuff:text' as columns_ok,
--     exists (select 1 from pg_constraint where conrelid = 'public.ground_items'::regclass and conname = 'ground_items_one_thing')
--       and not exists (select 1 from pg_constraint where conrelid = 'public.ground_items'::regclass and conname = 'ground_items_check') as check_ok,
--     coalesce(has_function_privilege('authenticated', 'public.drop_stuff(text,text,integer,text,integer,integer)', 'execute')
--       and not has_function_privilege('anon', 'public.drop_stuff(text,text,integer,text,integer,integer)', 'execute')
--       and has_function_privilege('authenticated', 'public.pick_up(bigint)', 'execute')
--       and not has_function_privilege('anon', 'public.pick_up(bigint)', 'execute'), false) as fn_grants,
--     coalesce((select md5(replace(prosrc, E'\r', '')) from pg_proc where oid = to_regprocedure('public.drop_stuff(text,text,integer,text,integer,integer)')) = '5b745242093205f4492222559174ff44', false) as f_drop,
--     coalesce((select md5(replace(prosrc, E'\r', '')) from pg_proc where oid = to_regprocedure('public.pick_up(bigint)')) = '17fd01a303edfa25ce0909bfafb29c51', false) as f_pick,
--     not has_table_privilege('authenticated', 'public.ground_items', 'INSERT,UPDATE,DELETE') as ground_closed,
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

-- ───────── 1. 땅의 물건 칸 ─────────
alter table public.ground_items
  add column if not exists stuff text check (char_length(stuff) <= 32),
  add column if not exists grade text check (grade in ('normal', 'praise', 'blame')),
  add column if not exists count integer check (count > 0);

alter table public.ground_items drop constraint if exists ground_items_check;
alter table public.ground_items drop constraint if exists ground_items_one_thing;
alter table public.ground_items add constraint ground_items_one_thing check (
  num_nonnulls(memo, amount, stuff) = 1
  and (stuff is null) = (count is null)
  and (grade is null or stuff is not null)
);

-- ───────── 2. 떨어뜨리기 ─────────
-- 작물은 거둔 것(normal·praise·blame)만, 그 밖에는 말 안 듣는 붕어·길가의 그냥 풀만. 서버가 개수를 빼고 땅에 놓는다.
-- 돌려주는 것: 땅의 줄(item)과 그 칸에 남은 수(left).
create or replace function public.drop_stuff(stuff text, grade text, count integer, map text, x integer, y integer) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  item public.ground_items%rowtype;
  have integer;
  left_count integer;
begin
  if drop_stuff.count is null or drop_stuff.count < 1 then
    raise exception 'bad amount';
  end if;
  select * into strict me from public.profiles p where p.id = auth.uid() for update;
  if me.map is distinct from drop_stuff.map then
    raise exception 'wrong map';
  end if;
  if not public.ground_room_left(me.id) then
    raise exception 'too many';
  end if;
  if drop_stuff.stuff in ('rebel_carp', 'roadside_grass') and drop_stuff.grade is null then
    select s.count into have from public.stash s where s.player = me.id and s.item = drop_stuff.stuff for update;
    if have is null or have < drop_stuff.count then
      raise exception 'not enough';
    end if;
    left_count := have - drop_stuff.count;
    -- 보유 자원 줄은 0이 될 수 없다(stash_count_check).
    if left_count = 0 then
      delete from public.stash s where s.player = me.id and s.item = drop_stuff.stuff;
    else
      update public.stash s set count = left_count where s.player = me.id and s.item = drop_stuff.stuff;
    end if;
  elsif drop_stuff.grade in ('normal', 'praise', 'blame') and exists (select 1 from public.crops c where c.id = drop_stuff.stuff) then
    update public.farm_stock s set count = s.count - drop_stuff.count
      where s.player = me.id and s.crop = drop_stuff.stuff and s.kind = drop_stuff.grade and s.count >= drop_stuff.count
      returning s.count into left_count;
    if not found then
      raise exception 'not enough';
    end if;
  else
    raise exception 'bad stuff';
  end if;
  insert into public.ground_items (map, x, y, stuff, grade, count, dropped_by)
  values (me.map, drop_stuff.x, drop_stuff.y, drop_stuff.stuff, drop_stuff.grade, drop_stuff.count, me.id)
  returning * into item;
  return jsonb_build_object('item', to_jsonb(item), 'left', left_count);
end;
$$;

revoke execute on function public.drop_stuff(text, text, integer, text, integer, integer) from public, anon;
grant execute on function public.drop_stuff(text, text, integer, text, integer, integer) to authenticated;

-- ───────── 3. 줍기 ─────────
-- 골드·메모는 20261115030000_big_gold.sql 그대로. 물건이면 같은 등급·개수로 더하고 그 칸의 새 합계(total)를 돌려준다.
create or replace function public.pick_up(item bigint) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  got public.ground_items%rowtype;
  total integer;
begin
  select * into strict me from public.profiles p where p.id = auth.uid() for update;
  delete from public.ground_items g where g.id = pick_up.item and g.map = me.map returning * into got;
  if not found then
    raise exception 'gone';
  end if;
  if got.amount is not null then
    update public.profiles p set gold = p.gold + got.amount where p.id = me.id;
    return jsonb_build_object('id', got.id, 'amount', got.amount, 'gold', (me.gold + got.amount)::text);
  end if;
  if got.stuff is not null then
    if got.grade is null then
      -- 매개변수 이름(item)과 칸 이름이 겹쳐 제약 이름으로 가린다.
      insert into public.stash as s (player, item, count) values (me.id, got.stuff, got.count)
        on conflict on constraint stash_pkey do update set count = s.count + excluded.count
        returning s.count into total;
    else
      insert into public.farm_stock as s (player, kind, crop, count) values (me.id, got.grade, got.stuff, got.count)
        on conflict on constraint farm_stock_pkey do update set count = s.count + excluded.count
        returning s.count into total;
    end if;
    return jsonb_build_object('id', got.id, 'stuff', got.stuff, 'grade', got.grade, 'count', got.count, 'total', total);
  end if;
  update public.memos m set holder = me.id where m.id = got.memo;
  return jsonb_build_object(
    'id', got.id,
    'memo', (
      select jsonb_build_object('id', m.id, 'body', m.body, 'author', a.nickname, 'created_at', m.created_at)
      from public.memos m join public.profiles a on a.id = m.author
      where m.id = got.memo
    )
  );
end;
$$;
