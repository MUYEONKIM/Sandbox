-- 갈림길의 문(2026-12-28): 칸마다 보상의 종류(gain)를 먼저 정해, 문 위에서 다음 보상을 미리 볼 수 있게 한다.
-- 하는 일
--   1. run_road: 지도의 칸에 gain을 더한다. 전투 skill이나 item, 강적은 여기에 fine(더 좋은 것), 쉼터 heal, 보물 item, 낯선 곳 odd, 군주 lord.
--      한 층에서 이어진 전투와 강적은 skill과 item이 번갈아 온다. 씨앗을 더 쓰지 않으므로 칸, 길, 무리, 맵은 같은 씨앗에서 전과 똑같다
--   2. run_offer: 전투와 강적의 칸에 gain이 있으면 그 종류로 셋을 준다. 모자라면 다른 종류로 채운다. 이름이 없는 상자(plain, lucky)는 물건으로 준다
-- 규칙
--   - gain이 없는 칸(이 SQL 앞에 시작한 판)은 전처럼 섞인 셋이 나온다. 하던 판의 지도는 고치지 않는다.
--   - 뒤에 gear, invite, shard가 더해진다. 여기서 모르는 gain은 섞인 셋으로 본다.
--   - 낯선 곳에서 얻는 하나와 이름이 있는 상자(나무, 쇠, 돌)는 전과 같다.
-- 표와 플레이어의 기록은 건드리지 않는다. 다른 함수도 고치지 않는다(run_view가 칸을 그대로 주어 gain과 fine이 화면에 간다).
--
-- ⚠ 배포 순서: 20270123100000_run.sql 뒤 아무 때나. 화면보다 먼저 넣어도 되고 늦게 넣어도 된다(옛 화면은 gain을 보지 않는다).
-- ⚠ 다시 실행해도 같다. 전체가 한 트랜잭션이다.
-- ⚠ 되돌리기: open-sql/rollback/20270207100000_run_doors_rollback.sql(하던 판의 gain은 남아도 해가 없다). 확인만: 20270207100000_run_doors_check.sql.txt

begin;
set local lock_timeout = '5s';

-- 지도 한 장. 칸마다 {id, floor, col, kind, map, to, gain, fine?, foes?, event?}. 규칙에 맞을 때까지 다시 뽑는다(같은 씨앗이면 같은 지도)
create or replace function public.run_road(land text, seed bigint)
returns jsonb language plpgsql stable set search_path = ''
as $$
#variable_conflict use_variable
declare
  top constant integer := 8;
  f public.content_run_floors%rowtype;
  wide integer[]; base integer[];           -- 층마다 칸 수와 첫 칸의 번호
  n_floor integer[]; n_col integer[]; n_to jsonb[]; kinds text[]; froms jsonb[];
  least_f integer[]; most integer[];        -- 여기까지 치른 전투의 최소, 같은 종류가 이어진 수의 최대
  maps text[]; packs text[]; evs text[];
  total integer; i integer; k integer; c integer; lo integer; hi integer; prev integer; x integer; b integer; m integer;
  chest_floor integer; good boolean; near text[]; pool text[]; one text; foes text[];
  nodes jsonb := '[]';
  first integer; fights integer; gain text;  -- 층마다 첫 전투의 보상(0 skill, 1 item), 그 층에서 지금까지의 전투 수
begin
  for attempt in 1..400 loop
    -- 층의 칸 수와 길
    wide := '{}'; base := '{}'; n_floor := '{}'; n_col := '{}'; n_to := '{}'; froms := '{}'; total := 0;
    for k in 1..top loop
      seed := seed * 48271 % 2147483647;
      wide[k] := case when k = top then 1 when seed % 5 < 2 then 2 else 3 end;
      base[k] := total;
      for c in 0..wide[k] - 1 loop
        total := total + 1;
        n_floor[total] := k; n_col[total] := c; n_to[total] := '[]'; froms[total] := '[]';
      end loop;
    end loop;
    for k in 1..top - 1 loop
      loop
        good := true; hi := -1;
        for c in 0..wide[k] - 1 loop
          i := base[k] + c + 1;
          prev := hi;
          seed := seed * 48271 % 2147483647;
          lo := case when c = 0 then 0 else prev + (seed % 2)::integer end;
          seed := seed * 48271 % 2147483647;
          hi := least(lo + (seed % 2)::integer, wide[k + 1] - 1);
          if lo > wide[k + 1] - 1 then good := false; exit; end if;
          n_to[i] := (select jsonb_agg(base[k + 1] + g.v order by g.v) from generate_series(lo, hi) as g (v));
        end loop;
        exit when good and hi = wide[k + 1] - 1;
      end loop;
    end loop;
    for i in 1..total loop
      for x in select v::integer from jsonb_array_elements_text(n_to[i]) as e (v) loop
        froms[x + 1] := froms[x + 1] || to_jsonb(i);
      end loop;
    end loop;

    -- 종류
    kinds := array_fill(null::text, array[total]);
    seed := seed * 48271 % 2147483647;
    chest_floor := 4 + (seed % 2)::integer;
    seed := seed * 48271 % 2147483647;
    kinds[base[chest_floor] + 1 + (seed % wide[chest_floor])::integer] := 'chest';
    seed := seed * 48271 % 2147483647;
    kinds[base[7] + 1 + (seed % wide[7])::integer] := 'rest';
    kinds[total] := 'boss';
    for i in 1..total loop
      continue when kinds[i] is not null;
      select * into strict f from public.content_run_floors r where r.region = land and r.floor = n_floor[i];
      seed := seed * 48271 % 2147483647;
      x := (seed % (f.fight + f.elite + f.rest + f.odd))::integer;
      kinds[i] := case when x < f.fight then 'fight' when x < f.fight + f.elite then 'elite' when x < f.fight + f.elite + f.rest then 'rest' else 'odd' end;
    end loop;

    -- 규칙에 맞는지
    good := true; least_f := '{}'; most := '{}';
    for i in 1..total loop
      select min(least_f[v::integer]), max(case when kinds[v::integer] = kinds[i] then most[v::integer] else 0 end) into b, m from jsonb_array_elements_text(froms[i]) as e (v);
      least_f[i] := coalesce(b, 0) + case when kinds[i] in ('fight', 'elite') then 1 else 0 end;
      most[i] := coalesce(m, 0) + 1;
      if most[i] > 3 then good := false; end if;
    end loop;
    if least_f[total] < 3 then good := false; end if;
    -- 3층부터는 한 층이 모두 같은 종류이지 않다
    for k in 3..top - 1 loop
      if (select count(distinct kinds[g.v]) from generate_series(base[k] + 1, base[k] + wide[k]) as g (v)) = 1 then good := false; end if;
    end loop;
    exit when good;
  end loop;
  if not good then
    raise exception 'no road';
  end if;

  -- 무리, 이야기, 작은 맵: 쓴 적 없는 것부터, 바로 앞 칸과 다른 맵으로
  maps := array_fill(null::text, array[total]); packs := maps; evs := maps;
  first := (seed % 2)::integer; fights := 0;
  for i in 1..total loop
    -- 보상: 한 층의 전투와 강적은 왼쪽부터 번갈아, 층이 바뀌면 시작도 바뀐다
    if i > 1 and n_floor[i] <> n_floor[i - 1] then
      first := (first + 1) % 2; fights := 0;
    end if;
    gain := case kinds[i] when 'rest' then 'heal' when 'chest' then 'item' when 'odd' then 'odd' when 'boss' then 'lord' else (array['skill', 'item'])[1 + (first + fights) % 2] end;
    if kinds[i] in ('fight', 'elite') then
      fights := fights + 1;
    end if;
    if kinds[i] in ('fight', 'elite', 'boss') then
      pool := array(select p.id from public.content_run_packs p where p.region = land and p.kind = kinds[i] and p.enabled and n_floor[i] between p.low and p.high
          order by (select count(*) from unnest(packs) with ordinality as u (id, n) where u.id = p.id and n_floor[u.n::integer] = n_floor[i]), (select count(*) from unnest(packs) as u (id) where u.id = p.id), p.sort);
      if cardinality(pool) = 0 then raise exception 'no road'; end if;
      -- 가장 덜 쓴 것들 가운데 하나
      x := (select count(*) from unnest(pool) as q (id) where (select array[count(*) filter (where n_floor[u.n::integer] = n_floor[i]), count(*)] from unnest(packs) with ordinality as u (id, n) where u.id = q.id)
        = (select array[count(*) filter (where n_floor[u.n::integer] = n_floor[i]), count(*)] from unnest(packs) with ordinality as u (id, n) where u.id = pool[1]));
      seed := seed * 48271 % 2147483647;
      packs[i] := pool[1 + (seed % x)::integer];
    elsif kinds[i] = 'odd' then
      pool := array(select e.id from public.content_run_maps w cross join lateral unnest(w.events) as v (id) join public.content_trip_events e on e.id = v.id and e.enabled
        where w.region = land and w.kind = 'odd' and w.enabled and e.id <> all (array_remove(evs, null)) order by e.sort);
      if cardinality(pool) = 0 then
        pool := array(select v.id from public.content_run_maps w cross join lateral unnest(w.events) as v (id) where w.region = land and w.kind = 'odd' and w.enabled order by w.sort, v.id);
      end if;
      if cardinality(pool) = 0 then raise exception 'no road'; end if;
      seed := seed * 48271 % 2147483647;
      evs[i] := pool[1 + (seed % cardinality(pool))::integer];
    end if;
    near := array(select maps[v::integer] from jsonb_array_elements_text(froms[i]) as e (v) where maps[v::integer] is not null);
    pool := array(select w.id from public.content_run_maps w where w.region = land and w.kind = kinds[i] and w.enabled and (evs[i] is null or evs[i] = any (w.events)) order by w.sort);
    if cardinality(pool) = 0 then raise exception 'no road'; end if;
    if exists (select 1 from unnest(pool) as q (id) where q.id <> all (near)) then
      pool := array(select q.id from unnest(pool) with ordinality as q (id, n) where q.id <> all (near) order by q.n);
    end if;
    seed := seed * 48271 % 2147483647;
    maps[i] := pool[1 + (seed % cardinality(pool))::integer];
    foes := (select p.foes from public.content_run_packs p where p.id = packs[i]);
    nodes := nodes || jsonb_build_array(jsonb_build_object('id', i - 1, 'floor', n_floor[i], 'col', n_col[i], 'kind', kinds[i], 'map', maps[i], 'to', n_to[i], 'gain', gain)
      || case when kinds[i] = 'elite' then '{"fine": true}'::jsonb else '{}'::jsonb end
      || case when foes is not null then jsonb_build_object('foes', to_jsonb(foes)) else '{}'::jsonb end
      || case when evs[i] is not null then jsonb_build_object('event', evs[i]) else '{}'::jsonb end);
  end loop;
  return nodes;
end;
$$;

-- 챙길 것을 고르는 셈(run_offer의 속). had는 이미 고른 것이라 다시 고르지 않는다
create or replace function public.run_offer_of(p public.player_runs, n integer, fine integer, pool text, had text[])
returns text[] language plpgsql volatile set search_path = ''
as $$
declare
  got text[];
begin
  got := array(select g.id from public.content_run_gifts g where g.enabled and g.id <> all (p.bag) and g.id <> all (had) and (g.who is null or g.who = 'me' or g.who = any (p.party))
    and (pool = 'any' or (pool = 'skill') = (g.skill is not null))
    and (not g.patch ? 'burn' or g.skill is not null or exists (select 1 from public.content_trip_skills k where k.burn > 0 and (k.who = 'me' or k.who = any (p.party))))
    and (not g.patch ? 'mark_pct' or exists (select 1 from public.content_trip_skills k where k.mark > 0 and (k.who = 'me' or k.who = any (p.party))))
    order by random() limit least(n, fine));
  return got || array(select g.id from public.content_trip_gifts g where g.enabled and g.id <> all (p.bag) and g.id <> all (had) and (g.who is null or g.who = 'me' or g.who = any (p.party))
    and (pool = 'any' or (pool = 'skill') = (g.skill is not null))
    and not exists (select 1 from public.content_run_gifts b where b.base = g.id and (b.id = any (p.bag) or b.id = any (got) or b.id = any (had)))
    and (not g.patch ? 'burn' or g.skill is not null or exists (select 1 from public.content_trip_skills k where k.burn > 0 and (k.who = 'me' or k.who = any (p.party))))
    and (not g.patch ? 'mark_pct' or exists (select 1 from public.content_trip_skills k where k.mark > 0 and (k.who = 'me' or k.who = any (p.party))))
    order by random() limit greatest(0, n - cardinality(got)));
end;
$$;

-- 챙길 것 n개(그 가운데 fine개는 더 좋은 것, 모자라면 보통 것으로). 데려간 사람에게 쓸모없는 것(붙일 불이 없는데 불씨)과 이미 더 좋은 것이 있는 강화는 나오지 않는다.
-- 칸에 보상의 종류(gain)가 있으면 그것을 따르고, 모자라면 다른 종류로 채운다
create or replace function public.run_offer(p public.player_runs, n integer, fine integer, pool text)
returns text[] language plpgsql volatile set search_path = ''
as $$
declare
  got text[];
  node jsonb := public.run_node(p);
  kind text := node ->> 'kind';
  want text := case when pool = 'any' and node ->> 'gain' in ('skill', 'item') and (kind in ('fight', 'elite') or kind = 'chest' and p.used[1] in ('plain', 'lucky')) then node ->> 'gain' when pool = 'all' then 'item' else pool end;
begin
  -- 기술을 골라 들고 간 판은 그쪽의 표에서 뽑는다(20270208100000_heroes.sql). 그 SQL이 없으면 pow에 loadout이 없다
  if p.pow ? 'loadout' then
    return public.hero_offer(p, n, fine, want);
  end if;
  got := public.run_offer_of(p, n, fine, case want when 'item' then 'all' else want end, '{}');
  if want = pool or pool = 'all' then
    return got;
  end if;
  return got || public.run_offer_of(p, n - cardinality(got), greatest(0, fine - (select count(*)::integer from public.content_run_gifts g where g.id = any (got))), 'any', got);
end;
$$;

revoke all on function public.run_offer_of(public.player_runs, integer, integer, text, text[]) from public, anon, authenticated;

commit;
