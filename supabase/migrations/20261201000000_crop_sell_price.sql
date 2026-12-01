-- 작물 판매값 7배와 칭찬·비난 스택, 남의 땅 한 번에 비난하기, 칭찬·비난 간격 30분(2026-12-01~02, PM이 정한 방법).
--   사용자 "묻지도 따지지도 않고 농작물 판매가격 전부 10배" → "농작물 10배 말고 7배로 변경",
--   "1. 상대방 농작물에 들어서면 한 번에 비난하기 기능도 추가 2. 농작물을 팔 때 칭찬 스택 1 마다 판매가격 2% 상승, 비난 스택마다 2% 하락"
--   (고른 것 "스택 %로 바꿈", "0G까지", "한도 없음"), "칭찬및 비난의 쿨타임을 30분으로 늘린다."
-- 하는 일:
--   1. crops.sell_price(판매값) = price × 7(당근 70, 감자 280, 양파 560, 토마토 910, 가지 1190, 옥수수 1820). price는 씨앗 값 그대로(buy_seeds 그대로).
--      앞으로 판매값만 고칠 때는 이 칸만 고친다.
--   2. 스택: 작물 하나의 판매값 = sell_price × (1 + 0.02 × (칭찬 − 비난)). 칭찬·비난은 그 작물을 거둔 땅의 farm_plots.praise·blame(거둘 때 값).
--      칭찬 1.1배·비난 0.9배는 없앤다. 작물 하나 값은 0G 아래로 가지 않고(칭찬 − 비난을 −50에서 멈춤) 위로는 한도가 없다.
--      등급(praise·normal·blame)은 지금처럼 칭찬 수 대 비난 수로 정한다(이름·펫 먹이·떨어뜨리기에 그대로).
--   3. 담는 방식(코드 세션이 고름): farm_stock 줄(사람·등급·작물)마다 stack = 그 줄 작물들의 (칭찬 − 비난) 합.
--      - 거둘 때(harvest_plot, tend_plots) 작물마다 greatest(칭찬 − 비난, −50)을 더한다(0G 바닥을 먼저 적용).
--      - 줄에서 일부를 뺄 때(펫 먹이 pet_act·pet_guest_act, 떨어뜨리기 drop_stuff 등)는 트리거 farm_stock_keep_stack이
--        뺀 개수만큼 평균 스택을 뺀다: stack − round(stack × 뺀 개수 / 원래 개수). 다 빼면 0이 된다. 펫 함수는 고치지 않는다.
--      - 땅에 떨어뜨린 작물은 ground_items.stack에 그 몫을 싣고, 주우면(pick_up) 줍는 사람 줄에 더한다.
--      - 팔 때(sell_crops) 줄마다 round(sell_price × (50 × 개수 + stack) / 50)을 더한다(0 아래는 0).
--   4. 이미 거둬 둔 작물과 땅에 떨어진 작물(스택 기록 없음): 칭찬 작물은 개당 +5, 비난 작물은 개당 −5, 일반은 0(예전 1.1·0.9배와 같은 값, PM이 정함).
--      칸을 처음 만들 때 한 번만 바꾼다.
--   5. blame_plots(x, y): (x, y)가 든 6×6 구획에서 그 칸 주인의 자라는 작물을 한 번에 비난한다. 남의 땅만 된다(내 땅이면 'own plot').
--      한 칸 비난(vote_crop)과 같은 규칙: 농장 맵, 다 자란 작물 제외, 내가 30분 안에 누른 칸은 건너뜀(crop_votes 그대로). 칸마다 한 번만 고친다.
--   6. 칭찬·비난 간격 10분 → 30분: 한 칸씩(vote_crop, my_vote_next), 한 번에 칭찬(tend_plots), 한 번에 비난(blame_plots) 모두.
--      한 사람이 같은 작물(같은 심은 때)에 칭찬이든 비난이든 30분에 한 번이다(crop_votes 한 줄 그대로).
--   다시 실행해도 된다(칸이 있으면 건너뜀, 빈 판매값만 채움, create or replace). 다시 실행해도 따로 고친 판매값과 스택은 덮어쓰지 않는다.
--
-- ⚠ 배포 순서: 이 SQL을 먼저 실행한 뒤 화면을 배포한다. 새 화면은 sell_price와 stack을 읽으므로 먼저 배포하면 농장 작물 표를 못 읽는다.
--   SQL만 들어가고 화면이 예전 것인 동안에는 판매는 서버 값(7배·스택)으로 되고, 예전 화면의 '농협에 팔면' 숫자만 예전 식으로 보인다.
-- ⚠ 되돌리기 어려운 것: 4의 이미 거둬 둔 작물 바꾸기(칭찬 +5·비난 −5)는 칸을 지우면 사라진다. 나머지는 칸·함수·트리거를 더하고 바꾸는 것이다.
--
-- 확인 쿼리(운영 DB에서 읽기만, 12칸 모두 true. 뒤 다섯 칸은 권한 규칙 docs/agent/workflow.md 3절. 2026-12-01 운영에서 읽어 보니 다섯 칸 모두 true였다):
--   select
--     (select string_agg(id || ':' || price || '/' || sell_price, ',' order by sort) from public.crops)
--       = 'carrot:10/70,potato:40/280,onion:80/560,tomato:130/910,eggplant:170/1190,corn:260/1820' as crop_prices,
--     coalesce((select string_agg(attrelid::regclass || '.' || attname || ':' || format_type(atttypid, atttypmod) || ':' || attnotnull, ',' order by attrelid::regclass::text)
--       from pg_attribute where attname in ('sell_price', 'stack') and not attisdropped
--         and attrelid in ('public.crops'::regclass, 'public.farm_stock'::regclass, 'public.ground_items'::regclass)), '')
--       = 'crops.sell_price:integer:true,farm_stock.stack:bigint:true,ground_items.stack:bigint:false' as new_columns,
--     not exists (select 1 from public.farm_stock where kind = 'seed' and stack <> 0)
--       and not exists (select 1 from public.ground_items where (stack is null) <> (grade is null)) as stacks_in_place,
--     exists (select 1 from pg_trigger where tgname = 'farm_stock_keep_stack' and tgrelid = 'public.farm_stock'::regclass and tgenabled = 'O') as keep_stack_trigger,
--     coalesce((select md5(string_agg(proname || ':' || md5(replace(prosrc, E'\r', '')), ',' order by proname)) from pg_proc
--       where pronamespace = 'public'::regnamespace and proname in ('sell_crops', 'harvest_plot', 'tend_plots', 'drop_stuff', 'pick_up', 'blame_plots', 'farm_stock_keep_stack', 'vote_crop', 'my_vote_next')), '')
--       = 'a58032e0af4e305fb61d78cdc0652b81' as changed_functions,
--     coalesce((select md5(string_agg(proname || ':' || md5(replace(prosrc, E'\r', '')), ',' order by proname)) from pg_proc
--       where pronamespace = 'public'::regnamespace and proname in ('buy_seeds', 'plant_crop', 'pet_act', 'pet_guest_act')), '')
--       = '872274154e339ddcf150eb957c056b51' as same_functions,
--     coalesce(has_function_privilege('authenticated', to_regprocedure('public.blame_plots(integer,integer)'), 'execute')
--       and not has_function_privilege('anon', to_regprocedure('public.blame_plots(integer,integer)'), 'execute')
--       and not has_function_privilege('authenticated', to_regprocedure('public.farm_stock_keep_stack()'), 'execute')
--       and not has_function_privilege('anon', to_regprocedure('public.farm_stock_keep_stack()'), 'execute'), false) as fn_grants,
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

-- ───────── 1. 판매값 칸 ─────────
alter table public.crops add column if not exists sell_price integer;
update public.crops set sell_price = price * 7 where sell_price is null;
alter table public.crops alter column sell_price set not null;
comment on column public.crops.sell_price is '작물 1개를 농협에 팔 때 기본 금화. 칭찬 스택마다 +2%, 비난 스택마다 −2%(0G 아래 없음). 씨앗 값은 price.';

-- ───────── 2. 스택 칸과 이미 거둬 둔 작물 ─────────
-- 칸을 처음 만들 때만 예전 작물을 바꾼다(다시 실행해도 두 번 더하지 않게).
do $$
begin
  if not exists (select 1 from pg_attribute where attrelid = 'public.farm_stock'::regclass and attname = 'stack' and not attisdropped) then
    alter table public.farm_stock add column stack bigint not null default 0;
    update public.farm_stock set stack = count::bigint * case kind when 'praise' then 5 else -5 end where kind in ('praise', 'blame');
  end if;
  if not exists (select 1 from pg_attribute where attrelid = 'public.ground_items'::regclass and attname = 'stack' and not attisdropped) then
    alter table public.ground_items add column stack bigint;
    update public.ground_items set stack = count::bigint * case grade when 'praise' then 5 when 'blame' then -5 else 0 end where grade is not null;
  end if;
end;
$$;
comment on column public.farm_stock.stack is '거둔 작물 줄의 (칭찬 − 비난) 합. 작물마다 −50에서 멈춘 값을 더한다. 씨앗 줄은 0.';
comment on column public.ground_items.stack is '땅에 떨어진 작물의 (칭찬 − 비난) 합. 작물이 아니면 null.';
alter table public.ground_items drop constraint if exists ground_items_stack_with_grade;
alter table public.ground_items add constraint ground_items_stack_with_grade check ((stack is null) = (grade is null));

-- 줄의 개수만 줄고 스택을 따로 정하지 않았으면 뺀 개수만큼 평균 스택을 뺀다(펫 먹이, 떨어뜨리기 등 작물을 빼는 곳 모두).
create or replace function public.farm_stock_keep_stack() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.kind <> 'seed' and old.count > 0 and new.count < old.count and new.stack = old.stack then
    new.stack := old.stack - round(old.stack::numeric * (old.count - new.count) / old.count)::bigint;
  end if;
  return new;
end;
$$;
revoke all on function public.farm_stock_keep_stack() from public, anon, authenticated;
drop trigger if exists farm_stock_keep_stack on public.farm_stock;
create trigger farm_stock_keep_stack before update of count on public.farm_stock
  for each row execute function public.farm_stock_keep_stack();

-- ───────── 3. 거두기 ─────────
-- 본문은 운영 harvest_plot 그대로이고 스택(gain)을 더하고 돌려주는 것만 더했다.
create or replace function public.harvest_plot(px integer, py integer) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  f public.farm_plots%rowtype;
  c public.crops%rowtype;
  grade text;
  got integer;
  gain bigint;
begin
  select * into strict me from public.profiles where id = auth.uid();
  if me.map <> 'farm' then
    raise exception 'not on the farm';
  end if;
  select * into f from public.farm_plots where x = px and y = py for update;
  if not found or f.owner <> me.id or f.crop is null then
    raise exception 'nothing to harvest';
  end if;
  select * into strict c from public.crops where id = f.crop;
  if now() < f.planted_at + c.grow_seconds * interval '1 second' then
    raise exception 'not ripe';
  end if;

  grade := case when f.praise > f.blame then 'praise' when f.blame > f.praise then 'blame' else 'normal' end;
  got := floor(c.yield * (1 + me.luk / 400.0) + random());
  gain := got::bigint * greatest(f.praise - f.blame, -50);
  insert into public.farm_stock as s (player, kind, crop, count, stack) values (me.id, grade, c.id, got, gain)
    on conflict (player, kind, crop) do update set count = s.count + excluded.count, stack = s.stack + excluded.stack;
  delete from public.crop_votes where x = px and y = py and planted_at = f.planted_at;
  update public.farm_plots set crop = null, planted_at = null, praise = 0, blame = 0 where x = px and y = py;
  return jsonb_build_object('crop', c.id, 'grade', grade, 'count', got, 'stack', gain);
end;
$$;

-- 본문은 운영 tend_plots 그대로이고 거둔 더미마다 스택(pstacks)을 모아 쌓고 돌려주는 것과 칭찬 간격 30분만 바꿨다.
create or replace function public.tend_plots(px integer, py integer, seed text default null, act text default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  sx integer;
  sy integer;
  seeds integer := 0;
  planted integer := 0;
  praised integer := 0;
  r record;
  ripe boolean;
  grade text;
  got integer;
  piles jsonb := '{}'::jsonb;
  pstacks jsonb := '{}'::jsonb;
  pile text;
  new_crop text;
  new_at timestamptz;
  new_praise integer;
  new_blame integer;
  changed boolean;
  last_at timestamptz;
  harvested jsonb;
  plots jsonb;
  do_harvest boolean;
  do_plant boolean;
  do_praise boolean;
begin
  -- 무엇을 할지(2026-11-28 농장 1-1): null이면 셋 다(옛 화면), 'harvest' 거두기만, 'plant' 심기만, 'praise' 칭찬만.
  if act is not null and act not in ('harvest', 'plant', 'praise') then
    raise exception 'bad act';
  end if;
  do_harvest := act is null or act = 'harvest';
  do_plant := act is null or act = 'plant';
  do_praise := act is null or act = 'praise';
  select * into strict me from public.profiles where id = auth.uid();
  if me.map <> 'farm' then
    raise exception 'not on the farm';
  end if;
  if px is null or py is null or not public.farm_is_plot(px, py) then
    raise exception 'not a plot';
  end if;
  -- 구획의 왼쪽 위 칸(farm_is_plot: 2~39칸 안에서 8칸마다 6칸이 땅)
  sx := 2 + (px - 2) / 8 * 8;
  sy := 2 + (py - 2) / 8 * 8;

  -- 씨앗: 줄을 잠그고 가진 수를 읽는다(plant_crop과 같은 차례: 씨앗 줄 → 땅 줄).
  if seed is not null and do_plant then
    if not exists (select 1 from public.crops where id = seed) then
      raise exception 'unknown crop';
    end if;
    select s.count into seeds from public.farm_stock as s
      where s.player = me.id and s.kind = 'seed' and s.crop = seed
      for update;
    seeds := coalesce(seeds, 0);
  end if;

  -- 칸마다 마지막 모습을 셈해 한 번만 고친다(실시간 알림이 칸마다 하나).
  for r in
    select f.x, f.y, f.crop, f.planted_at, f.praise, f.blame, c.yield, c.grow_seconds
    from public.farm_plots as f
    left join public.crops as c on c.id = f.crop
    where f.owner = me.id and f.x between sx and sx + 5 and f.y between sy and sy + 5
    order by f.y, f.x
    for update of f
  loop
    new_crop := r.crop;
    new_at := r.planted_at;
    new_praise := r.praise;
    new_blame := r.blame;
    changed := false;

    -- 1. 다 자란 것을 거둔다(harvest_plot과 같은 식). 스택은 작물마다 칭찬 − 비난(−50에서 멈춤).
    ripe := r.crop is not null and now() >= r.planted_at + r.grow_seconds * interval '1 second';
    if ripe and do_harvest then
      grade := case when r.praise > r.blame then 'praise' when r.blame > r.praise then 'blame' else 'normal' end;
      got := floor(r.yield * (1 + me.luk / 400.0) + random());
      pile := r.crop || ':' || grade;
      piles := jsonb_set(piles, array[pile], to_jsonb(coalesce((piles ->> pile)::integer, 0) + got));
      pstacks := jsonb_set(pstacks, array[pile], to_jsonb(coalesce((pstacks ->> pile)::bigint, 0) + got::bigint * greatest(r.praise - r.blame, -50)));
      delete from public.crop_votes as v where v.x = r.x and v.y = r.y and v.planted_at = r.planted_at;
      new_crop := null;
      new_at := null;
      new_praise := 0;
      new_blame := 0;
      changed := true;
    end if;

    -- 2. 빈 칸에 든 씨앗을 심는다. 블록이 놓인 칸은 건너뛴다.
    if do_plant and new_crop is null and seeds > 0
      and not exists (select 1 from public.blocks as b where b.map = 'farm' and b.x = r.x and b.y = r.y) then
      new_crop := seed;
      new_at := now();
      new_praise := 0;
      new_blame := 0;
      seeds := seeds - 1;
      planted := planted + 1;
      changed := true;
    end if;

    -- 3. 자라는 것을 칭찬한다. 내가 30분 안에 누른 작물과 거두지 않은 다 자란 작물은 건너뛴다(vote_crop과 같음).
    if do_praise and new_crop is not null and not (ripe and new_at = r.planted_at) then
      last_at := null;
      if new_at = r.planted_at then
        select v.voted_at into last_at from public.crop_votes as v
          where v.x = r.x and v.y = r.y and v.planted_at = new_at and v.voter = me.id;
      end if;
      if last_at is null or last_at <= now() - interval '30 minutes' then
        insert into public.crop_votes (x, y, planted_at, voter, voted_at) values (r.x, r.y, new_at, me.id, now())
          on conflict (x, y, planted_at, voter) do update set voted_at = excluded.voted_at;
        new_praise := new_praise + 1;
        praised := praised + 1;
        changed := true;
      end if;
    end if;

    if changed then
      update public.farm_plots
        set crop = new_crop, planted_at = new_at, praise = new_praise, blame = new_blame
        where x = r.x and y = r.y;
    end if;
  end loop;

  -- 거둔 것을 쌓고, 쓴 씨앗을 뺀다.
  for pile in select jsonb_object_keys(piles) loop
    insert into public.farm_stock as s (player, kind, crop, count, stack)
      values (me.id, split_part(pile, ':', 2), split_part(pile, ':', 1), (piles ->> pile)::integer, (pstacks ->> pile)::bigint)
      on conflict (player, kind, crop) do update set count = s.count + excluded.count, stack = s.stack + excluded.stack;
  end loop;
  if planted > 0 then
    update public.farm_stock as s set count = seeds where s.player = me.id and s.kind = 'seed' and s.crop = seed;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('crop', split_part(key, ':', 1), 'grade', split_part(key, ':', 2), 'count', value::integer,
      'stack', (pstacks ->> key)::bigint)), '[]'::jsonb)
    into harvested
  from jsonb_each_text(piles);
  select coalesce(jsonb_agg(jsonb_build_object('x', f.x, 'y', f.y, 'crop', f.crop, 'planted_at', f.planted_at, 'praise', f.praise, 'blame', f.blame)), '[]'::jsonb)
    into plots
  from public.farm_plots as f
  where f.owner = me.id and f.x between sx and sx + 5 and f.y between sy and sy + 5;

  return jsonb_build_object(
    'harvested', harvested,
    'planted', planted,
    'praised', praised,
    'seeds', case when seed is null or not do_plant then null else seeds end,
    'plots', plots
  );
end;
$$;

-- ───────── 4. 팔기 ─────────
-- 줄마다 sell_price × (개수 + 0.02 × 스택)을 한 번 반올림해 더한다(0 아래는 0). 나머지는 운영 sell_crops 그대로.
create or replace function public.sell_crops() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  earned numeric;
  new_gold numeric;
begin
  select coalesce(sum(round(c.sell_price::numeric * greatest(50::numeric * s.count + s.stack, 0) / 50)), 0)
    into earned
  from public.farm_stock as s
  join public.crops as c on c.id = s.crop
  where s.player = auth.uid() and s.kind <> 'seed';
  delete from public.farm_stock where player = auth.uid() and kind <> 'seed';
  update public.profiles set gold = gold + earned where id = auth.uid() returning gold into new_gold;
  return jsonb_build_object('gold', new_gold::text, 'earned', earned::text);
end;
$$;

-- ───────── 5. 떨어뜨리기·줍기 ─────────
-- 본문은 운영 drop_stuff 그대로이고 작물이면 뺀 몫의 스택(트리거가 셈)을 땅 물건에 싣는 것만 더했다.
create or replace function public.drop_stuff(stuff text, grade text, count integer, map text, x integer, y integer) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  item public.ground_items%rowtype;
  have integer;
  left_count integer;
  had_stack bigint;
  left_stack bigint;
  moved_stack bigint := null;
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
    select s.stack into had_stack from public.farm_stock s
      where s.player = me.id and s.crop = drop_stuff.stuff and s.kind = drop_stuff.grade for update;
    update public.farm_stock s set count = s.count - drop_stuff.count
      where s.player = me.id and s.crop = drop_stuff.stuff and s.kind = drop_stuff.grade and s.count >= drop_stuff.count
      returning s.count, s.stack into left_count, left_stack;
    if not found then
      raise exception 'not enough';
    end if;
    moved_stack := had_stack - left_stack;
  else
    raise exception 'bad stuff';
  end if;
  insert into public.ground_items (map, x, y, stuff, grade, count, stack, dropped_by)
  values (me.map, drop_stuff.x, drop_stuff.y, drop_stuff.stuff, drop_stuff.grade, drop_stuff.count, moved_stack, me.id)
  returning * into item;
  return jsonb_build_object('item', to_jsonb(item), 'left', left_count, 'left_stack', left_stack);
end;
$$;

-- 본문은 운영 pick_up 그대로이고 작물이면 스택을 줍는 사람 줄에 더하고 돌려주는 것만 더했다.
create or replace function public.pick_up(item bigint) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  got public.ground_items%rowtype;
  total integer;
  total_stack bigint := null;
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
      insert into public.farm_stock as s (player, kind, crop, count, stack) values (me.id, got.grade, got.stuff, got.count, coalesce(got.stack, 0))
        on conflict on constraint farm_stock_pkey do update set count = s.count + excluded.count, stack = s.stack + excluded.stack
        returning s.count, s.stack into total, total_stack;
    end if;
    return jsonb_build_object('id', got.id, 'stuff', got.stuff, 'grade', got.grade, 'count', got.count, 'total', total, 'total_stack', total_stack);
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

-- ───────── 6. 남의 땅 한 번에 비난하기 ─────────
-- (px, py) 칸 주인의 땅 가운데 그 칸이 든 6×6 구획 안의 자라는 작물을 비난한다. vote_crop과 같은 규칙, 칸마다 한 번만 고친다.
-- 돌려주는 것: blamed(비난한 칸 수), cells(비난한 칸 [x, y]), plots(그 구획의 그 주인 땅, owner 포함), next_at(다시 누를 수 있는 때).
create or replace function public.blame_plots(px integer, py integer) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  target uuid;
  sx integer;
  sy integer;
  blamed integer := 0;
  cells jsonb := '[]'::jsonb;
  r record;
  last_at timestamptz;
  plots jsonb;
begin
  select * into strict me from public.profiles where id = auth.uid();
  if me.map <> 'farm' then
    raise exception 'not on the farm';
  end if;
  if px is null or py is null or not public.farm_is_plot(px, py) then
    raise exception 'not a plot';
  end if;
  select f.owner into target from public.farm_plots as f where f.x = px and f.y = py;
  if target is null then
    raise exception 'no owner';
  end if;
  if target = me.id then
    raise exception 'own plot';
  end if;
  sx := 2 + (px - 2) / 8 * 8;
  sy := 2 + (py - 2) / 8 * 8;

  for r in
    select f.x, f.y, f.planted_at, c.grow_seconds
    from public.farm_plots as f
    join public.crops as c on c.id = f.crop
    where f.owner = target and f.x between sx and sx + 5 and f.y between sy and sy + 5
    order by f.y, f.x
    for update of f
  loop
    if now() >= r.planted_at + r.grow_seconds * interval '1 second' then
      continue;
    end if;
    last_at := null;
    select v.voted_at into last_at from public.crop_votes as v
      where v.x = r.x and v.y = r.y and v.planted_at = r.planted_at and v.voter = me.id;
    if last_at is not null and last_at > now() - interval '30 minutes' then
      continue;
    end if;
    insert into public.crop_votes (x, y, planted_at, voter, voted_at) values (r.x, r.y, r.planted_at, me.id, now())
      on conflict (x, y, planted_at, voter) do update set voted_at = excluded.voted_at;
    update public.farm_plots set blame = blame + 1 where x = r.x and y = r.y;
    blamed := blamed + 1;
    cells := cells || jsonb_build_array(jsonb_build_array(r.x, r.y));
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object('x', f.x, 'y', f.y, 'owner', f.owner, 'crop', f.crop, 'planted_at', f.planted_at, 'praise', f.praise, 'blame', f.blame)), '[]'::jsonb)
    into plots
  from public.farm_plots as f
  where f.owner = target and f.x between sx and sx + 5 and f.y between sy and sy + 5;

  return jsonb_build_object('blamed', blamed, 'cells', cells, 'plots', plots, 'next_at', now() + interval '30 minutes');
end;
$$;
revoke execute on function public.blame_plots(integer, integer) from public, anon;
grant execute on function public.blame_plots(integer, integer) to authenticated;

-- ───────── 7. 칭찬·비난 간격 30분 ─────────
-- 본문은 운영 vote_crop·my_vote_next 그대로이고 10분만 30분으로 바꿨다. create or replace라 실행 권한은 그대로 남는다.
create or replace function public.vote_crop(px integer, py integer, good boolean) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  f public.farm_plots%rowtype;
  c public.crops%rowtype;
  last_at timestamptz;
begin
  select * into strict me from public.profiles where id = auth.uid();
  if me.map <> 'farm' then
    raise exception 'not on the farm';
  end if;
  select * into f from public.farm_plots where x = px and y = py for update;
  if not found or f.crop is null then
    raise exception 'nothing growing';
  end if;
  select * into strict c from public.crops where id = f.crop;
  if now() >= f.planted_at + c.grow_seconds * interval '1 second' then
    raise exception 'already ripe';
  end if;
  select voted_at into last_at from public.crop_votes where x = px and y = py and planted_at = f.planted_at and voter = me.id;
  if last_at is not null and last_at > now() - interval '30 minutes' then
    raise exception 'too soon';
  end if;

  insert into public.crop_votes (x, y, planted_at, voter, voted_at) values (px, py, f.planted_at, me.id, now())
    on conflict (x, y, planted_at, voter) do update set voted_at = excluded.voted_at;
  if good then
    update public.farm_plots set praise = praise + 1 where x = px and y = py returning * into f;
  else
    update public.farm_plots set blame = blame + 1 where x = px and y = py returning * into f;
  end if;
  return jsonb_build_object('praise', f.praise, 'blame', f.blame, 'next_at', now() + interval '30 minutes');
end;
$$;

create or replace function public.my_vote_next(px integer, py integer) returns timestamptz
language sql stable security definer set search_path = ''
as $$
  select v.voted_at + interval '30 minutes'
  from public.crop_votes as v
  join public.farm_plots as f on f.x = v.x and f.y = v.y and f.planted_at = v.planted_at
  where v.x = px and v.y = py and v.voter = auth.uid();
$$;
