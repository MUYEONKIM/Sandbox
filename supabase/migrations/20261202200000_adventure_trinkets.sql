-- 모험 장신구 세 가지 추가와 판 중 장신구 끼기·빼기(2026-12-01, 사용자 1번 "A 셋 다 (추천)", 2번 "A 전투 사이 무료 (추천)").
-- 까닭: 장신구 종류가 적어 칸이 늘어도 고를 것이 없었고, 판 중에는 무기만 바꿀 수 있었다. 계산은 기획 세션 노트 trinkets-plan-1201.md 3·4절
--   (하나 더 낄 때 지역 +0.05~+0.18, 8칸 최상 조합 +0.14~+0.36, 판 중 바꿔 치기는 고정 최상보다 크지 않음).
-- 하는 일:
--   1. adventure_items.kind에 'ward', 'hunt', 'first'를 더하고 여섯 줄을 넣는다(값·열림은 지금 3·4단계와 같음). 지금 장신구·보석 줄은 건드리지 않는다.
--        ward_3 / ward_4   단단한 팔찌  받는 피해 −8% / −12%(무기 막기와 곱함)
--        hunt_3 / hunt_4   사냥꾼 부적  보스·중간 보스·수문장에게 주는 피해 +12% / +20%
--        first_3 / first_4 선제 반지    첫 턴 공격 피해 +100% / +150%(첫 턴의 모든 연타)
--        값 1,500,000 / 12,000,000, 열림(처음 잡은 보스 수) 1 / 2, sort 163·164·173·174·183·184
--   2. adventure_power(20261202100000_adventure_town_gems.sql 본문): 장신구 loop에 ward·hunt·first(같은 종류는 큰 값),
--      guard := 1 − (1 − 무기 guard)(1 − ward). fx에 ward·hunt·first를 더한다. 받는 피해 식(adventure_battle·adventure_combat)은 guard를 쓰므로 고치지 않는다.
--   3. adventure_battle(20261128300000_adventure_presets.sql 8절 본문): 때리는 피해에 × (1 + hunt)(보스·중간 보스·수문장), × (1 + first)(첫 턴). 나머지는 같다.
--   4. adventure_equip(20261117000000_adventure.sql 본문): 판 중이면 그 판의 필드(me.map = run_map)에서 허용, 아니면 'not in the field'.
--      판 밖은 예전처럼 시작마을(plains)에서만('not at the gate'). 'in run' 오류는 없앤다. adventure_buy·sell·buy_slot은 그대로(마을, 판 밖).
-- 다시 실행해도 된다(제약 다시 만들기, on conflict, create or replace).
--
-- ⚠ 되돌리기 어려운 것: 없음에 가깝다(새 줄과 함수). 실행하면 판 중 필드에서 장신구 끼기·빼기가 바로 풀린다.
--   차례: 이 SQL을 먼저 실행해도 예전 화면은 깨지지 않는다(새 장신구는 아이콘 0번 칸, 효과 글 빈칸). 화면은 SQL 뒤에 올린다.
--
-- 확인 쿼리(운영 DB에서 읽기만, 모든 칸 true):
--   select
--     coalesce((select md5(replace(prosrc, E'\r', '')) from pg_proc where oid = to_regprocedure('public.adventure_power(uuid)')) = '3f535926aeaaf1089b53de868fe163c9', false) as f_power,
--     coalesce((select md5(replace(prosrc, E'\r', '')) from pg_proc where oid = to_regprocedure('public.adventure_battle(text, integer, integer)')) = '4d5c1bc818870e4c8526b93711784791', false) as f_battle,
--     coalesce((select md5(replace(prosrc, E'\r', '')) from pg_proc where oid = to_regprocedure('public.adventure_equip(integer, bigint)')) = 'cafccd52c1365e9ce651ea8c7156f206', false) as f_equip,
--     (select count(*) from public.adventure_items where (id, kind, tier, value, price, opens, sort) in (values
--       ('ward_3', 'ward', 3, 0.08, 1500000, 1, 163), ('ward_4', 'ward', 4, 0.12, 12000000, 2, 164),
--       ('hunt_3', 'hunt', 3, 0.12, 1500000, 1, 173), ('hunt_4', 'hunt', 4, 0.20, 12000000, 2, 174),
--       ('first_3', 'first', 3, 1.0, 1500000, 1, 183), ('first_4', 'first', 4, 1.5, 12000000, 2, 184))) = 6 as items_ok,
--     (select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.adventure_items'::regclass and conname = 'adventure_items_kind_check')
--       like '%''ward''%''hunt''%''first''%' as kind_ok,
--     coalesce(not has_function_privilege('authenticated', to_regprocedure('public.adventure_power(uuid)'), 'execute')
--       and not has_function_privilege('anon', to_regprocedure('public.adventure_power(uuid)'), 'execute'), false) as power_private,
--     coalesce(has_function_privilege('authenticated', to_regprocedure('public.adventure_equip(integer, bigint)'), 'execute')
--       and not has_function_privilege('anon', to_regprocedure('public.adventure_equip(integer, bigint)'), 'execute'), false) as equip_auth_only,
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
--   칸 뜻: f_power·f_battle·f_equip 새 함수 본문, items_ok 새 여섯 줄, kind_ok 종류 제약에 새 셋, power_private adventure_power는 화면이 직접 못 부름,
--     equip_auth_only 끼기는 로그인한 사람만, 뒤 다섯 칸은 권한 확인(docs/agent/workflow.md 3절, 20261128410000_profiles_grants.sql).

-- ───────── 1. 장신구 종류 ─────────
alter table public.adventure_items drop constraint if exists adventure_items_kind_check;
alter table public.adventure_items add constraint adventure_items_kind_check
  check (kind in ('gem', 'learn', 'pouch', 'combo', 'sharp', 'leech', 'endure', 'ward', 'hunt', 'first'));

-- 새 장신구 여섯 줄(값·열림은 지금 3·4단계와 같다). 지금 줄은 건드리지 않는다.
insert into public.adventure_items (id, kind, tier, name, stat, value, value2, price, opens, stack, sort) values
  ('ward_3', 'ward', 3, '단단한 팔찌', null, 0.08, null, 1500000, 1, false, 163),
  ('ward_4', 'ward', 4, '단단한 팔찌', null, 0.12, null, 12000000, 2, false, 164),
  ('hunt_3', 'hunt', 3, '사냥꾼 부적', null, 0.12, null, 1500000, 1, false, 173),
  ('hunt_4', 'hunt', 4, '사냥꾼 부적', null, 0.20, null, 12000000, 2, false, 174),
  ('first_3', 'first', 3, '선제 반지', null, 1.0, null, 1500000, 1, false, 183),
  ('first_4', 'first', 4, '선제 반지', null, 1.5, null, 12000000, 2, false, 184)
on conflict (id) do update set
  kind = excluded.kind, tier = excluded.tier, name = excluded.name, stat = excluded.stat, value = excluded.value,
  value2 = excluded.value2, price = excluded.price, opens = excluded.opens, stack = excluded.stack, sort = excluded.sort;

-- ───────── 2. 전투 세기 ─────────
-- adventure_power: 20261202100000_adventure_town_gems.sql 본문 + ward·hunt·first.
create or replace function public.adventure_power(who uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  a public.adventure_players%rowtype;
  base_level numeric;
  mul numeric;
  c_hp numeric; c_atk numeric; c_def numeric; c_agi numeric; c_luc numeric;
  full_zones numeric;
  g_hp numeric; g_atk numeric; g_def numeric; g_agi numeric; g_luc numeric;
  combo_add numeric := 0;
  combo_max numeric := 0.5;
  crit_mul numeric := 2;
  leech numeric := 0;
  exp_bonus numeric := 0;
  gold_bonus numeric := 0;
  endure jsonb := '[]';
  it record;
  t_hp numeric;
  -- 장착 무기(main_weapon, 가진 것만): 스텟, 그 스텟에 더할 몫, 특수 효과와 값
  eq_stat text;
  eq_pct numeric := 0;
  eq_fx text;
  eq_fx_value numeric := 0;
  guard numeric := 0;
  drop_bonus numeric := 0;
  -- 무기 고정 수치(포인트, 2026-11-19 사용자 "이대로 (추천)", 기획 10장 '고정 수치'): 스텟마다 컬렉션 몫 + 장착 몫
  f_hp numeric := 0; f_atk numeric := 0; f_def numeric := 0; f_agi numeric := 0; f_luc numeric := 0;
  eq_flat numeric := 0;
  t_exp numeric := 0;
  t_gold numeric := 0;
  -- 마을 스텟 % 몫(2026-11-30 사용자 "2번으로"): 마을 스텟 1마다 그 스텟 +0.1%(HP는 마을 max_hp − 100). 컬렉션 %와 같은 괄호에 더한다.
  town_pct numeric := 0.001;
  m_hp numeric; m_atk numeric; m_def numeric; m_agi numeric; m_luc numeric;
  -- 새 장신구(2026-12-01): 단단한 팔찌 받는 피해 줄임, 사냥꾼 부적 큰 적 피해 +, 선제 반지 첫 턴 피해 +
  ward numeric := 0;
  hunt numeric := 0;
  first_hit numeric := 0;
begin
  select * into strict me from public.profiles as p where p.id = who;
  select * into strict a from public.adventure_players as x where x.player = who;
  -- 장착 몫 고정 포인트 = floor(장착 % × 2 × 그 무기 지역 보스 레벨)
  select w.stat, w.equip_pct * (1 + 0.25 * (c.copies - 1)), w.equip_fx, w.equip_fx_value,
      floor(w.equip_pct * (1 + 0.25 * (c.copies - 1)) * 2 * z.boss_level)
    into eq_stat, eq_pct, eq_fx, eq_fx_value, eq_flat
    from public.adventure_weapons as w join public.adventure_collection as c on c.weapon = w.id and c.player = who
    join public.adventure_zones as z on z.id = w.zone
    where w.id = a.main_weapon;
  if not found then
    eq_stat := null; eq_pct := 0; eq_fx := null; eq_fx_value := 0; eq_flat := 0;
  end if;
  base_level := floor(me.level / 1000);
  mul := 1 + base_level * 0.25;

  select
    coalesce(sum(w.star * 0.01 * c.copies) filter (where w.stat = 'hp'), 0),
    coalesce(sum(w.star * 0.01 * c.copies) filter (where w.stat = 'atk'), 0),
    coalesce(sum(w.star * 0.01 * c.copies) filter (where w.stat = 'def'), 0),
    coalesce(sum(w.star * 0.01 * c.copies) filter (where w.stat = 'agi'), 0),
    coalesce(sum(w.star * 0.01 * c.copies) filter (where w.stat = 'luc'), 0)
  into c_hp, c_atk, c_def, c_agi, c_luc
  from public.adventure_collection as c join public.adventure_weapons as w on w.id = c.weapon
  where c.player = who;
  -- 컬렉션 몫 고정 포인트: 가진 무기마다 floor(★ × 1% × 가진 수 × 2 × 그 무기 지역 보스 레벨)(무기마다 버림, 계산기 flatOf)
  select
    coalesce(sum(floor(w.star * 0.01 * c.copies * 2 * z.boss_level)) filter (where w.stat = 'hp'), 0),
    coalesce(sum(floor(w.star * 0.01 * c.copies * 2 * z.boss_level)) filter (where w.stat = 'atk'), 0),
    coalesce(sum(floor(w.star * 0.01 * c.copies * 2 * z.boss_level)) filter (where w.stat = 'def'), 0),
    coalesce(sum(floor(w.star * 0.01 * c.copies * 2 * z.boss_level)) filter (where w.stat = 'agi'), 0),
    coalesce(sum(floor(w.star * 0.01 * c.copies * 2 * z.boss_level)) filter (where w.stat = 'luc'), 0)
  into f_hp, f_atk, f_def, f_agi, f_luc
  from public.adventure_collection as c
  join public.adventure_weapons as w on w.id = c.weapon
  join public.adventure_zones as z on z.id = w.zone
  where c.player = who;
  case eq_stat
    when 'hp' then f_hp := f_hp + eq_flat;
    when 'atk' then f_atk := f_atk + eq_flat;
    when 'def' then f_def := f_def + eq_flat;
    when 'agi' then f_agi := f_agi + eq_flat;
    when 'luc' then f_luc := f_luc + eq_flat;
    else null;
  end case;
  -- 장착 무기 스텟은 컬렉션 보너스와 따로 더한다(계산기 statsWith의 col[stat] += …).
  case eq_stat
    when 'hp' then c_hp := c_hp + eq_pct;
    when 'atk' then c_atk := c_atk + eq_pct;
    when 'def' then c_def := c_def + eq_pct;
    when 'agi' then c_agi := c_agi + eq_pct;
    when 'luc' then c_luc := c_luc + eq_pct;
    else null;
  end case;

  -- '지역 무기 다 모음 +5%'는 지역 여덟(sort 1~8)만 센다(기획 10장, 새 지역 무기 셋은 모두 반드시 얻어 세면 거저 붙음)
  select 0.05 * count(*) into full_zones from (
    select w.zone from public.adventure_weapons as w
    join public.adventure_zones as z on z.id = w.zone
    left join public.adventure_collection as c on c.weapon = w.id and c.player = who
    where z.sort <= 8
    group by w.zone having count(c.weapon) = count(*)
  ) as done;

  -- 보석: 그 스텟 고정 포인트(2026-11-19 사용자 "보석은 %로 하지않고, 절대값으로 한다.", 기획 9장). 예전은 % 합
  select
    coalesce(sum(i.value) filter (where i.stat = 'hp'), 0),
    coalesce(sum(i.value) filter (where i.stat = 'atk'), 0),
    coalesce(sum(i.value) filter (where i.stat = 'def'), 0),
    coalesce(sum(i.value) filter (where i.stat = 'agi'), 0),
    coalesce(sum(i.value) filter (where i.stat = 'luc'), 0)
  into g_hp, g_atk, g_def, g_agi, g_luc
  from public.adventure_owned as o join public.adventure_items as i on i.id = o.item
  where o.player = who and o.slot is not null and i.kind = 'gem';

  for it in
    select i.kind, i.value, i.value2 from public.adventure_owned as o join public.adventure_items as i on i.id = o.item
    where o.player = who and o.slot is not null and i.kind <> 'gem'
  loop
    if it.kind = 'learn' then
      exp_bonus := exp_bonus + it.value;
    elsif it.kind = 'pouch' then
      gold_bonus := gold_bonus + it.value;
    elsif it.kind = 'combo' then
      combo_add := combo_add + it.value;
      combo_max := greatest(combo_max, it.value2);
    elsif it.kind = 'sharp' then
      crit_mul := greatest(crit_mul, it.value);
    elsif it.kind = 'leech' then
      leech := greatest(leech, it.value);
    elsif it.kind = 'endure' then
      endure := endure || jsonb_build_array(jsonb_build_array(it.value, coalesce(it.value2, 0)));
    elsif it.kind = 'ward' then
      ward := greatest(ward, it.value);
    elsif it.kind = 'hunt' then
      hunt := greatest(hunt, it.value);
    elsif it.kind = 'first' then
      first_hit := greatest(first_hit, it.value);
    end if;
  end loop;
  -- 장착 무기 특수 효과는 장신구에 더한다(날카로운 반지 ×2.5 + 0.5 = ×3, 연타 반지 상한 60% + 10%p = 70%).
  if eq_fx = 'crit' then
    crit_mul := crit_mul + eq_fx_value;
  elsif eq_fx = 'combo' then
    combo_add := combo_add + eq_fx_value;
    combo_max := combo_max + eq_fx_value;
  elsif eq_fx = 'leech' then
    leech := leech + eq_fx_value;
  elsif eq_fx = 'guard' then
    guard := eq_fx_value;
  elsif eq_fx = 'drop' then
    drop_bonus := eq_fx_value;
  end if;
  -- 단단한 팔찌는 무기 막기와 곱한다(막기 0.1 + 팔찌 0.12 → 받는 피해 × 0.9 × 0.88). guard는 합친 값이라 받는 피해 식은 고치지 않는다.
  guard := 1 - (1 - guard) * (1 - ward);

  -- 단 칭호 효과(2026-11-28, ranking-titles.md 3-2·3-3): 무기 1위 판 경험치 +75%, 모험 1~3위 판 금화 +10·6·3%. 장신구 효과와 같은 괄호에 더한다.
  select coalesce(max(f.fx_exp), 0), coalesce(max(f.fx_gold), 0) into t_exp, t_gold from public.worn_title_fx(who) as f;
  exp_bonus := exp_bonus + t_exp;
  gold_bonus := gold_bonus + t_gold;

  t_hp := greatest(0, me.max_hp - 100);
  m_hp := t_hp * town_pct; m_atk := me.str * town_pct; m_def := me.def * town_pct; m_agi := me.agi * town_pct; m_luc := me.luk * town_pct;
  return jsonb_build_object(
    'hp', (100 + (a.run_hp + t_hp * 10 + f_hp + g_hp) * 5) * (1 + c_hp + full_zones + m_hp) * mul,
    'atk', (10 + (a.run_atk + me.str * 10 + f_atk + g_atk)) * (1 + c_atk + full_zones + m_atk) * mul,
    'def', (a.run_def + me.def * 10 + f_def + g_def) * 3 * (1 + c_def + full_zones + m_def) * mul,
    'agi', (a.run_agi + me.agi * 10 + f_agi + g_agi) * (1 + c_agi + full_zones + m_agi) * mul,
    'luc', (a.run_luc + me.luk * 10 + f_luc + g_luc) * (1 + c_luc + full_zones + m_luc) * mul,
    'base', base_level,
    'mul', mul,
    'town', jsonb_build_object('hp', t_hp, 'atk', me.str, 'def', me.def, 'agi', me.agi, 'luc', me.luk),
    -- 마을 스텟 % 몫(스텟마다, 0.3 = +30%). bonus(컬렉션 + 지역 다 모음)와 따로 보낸다.
    'townBonus', jsonb_build_object('hp', m_hp, 'atk', m_atk, 'def', m_def, 'agi', m_agi, 'luc', m_luc),
    -- 무기 고정 포인트(스텟마다 컬렉션 + 장착, 포인트라 HP는 × 5, DEF는 × 3으로 보임)
    'flat', jsonb_build_object('hp', f_hp, 'atk', f_atk, 'def', f_def, 'agi', f_agi, 'luc', f_luc),
    -- 낀 보석 고정 포인트(스텟마다 합, 포인트라 HP는 × 5, DEF는 × 3으로 보임)
    'gem', jsonb_build_object('hp', g_hp, 'atk', g_atk, 'def', g_def, 'agi', g_agi, 'luc', g_luc),
    'bonus', jsonb_build_object(
      'hp', c_hp + full_zones, 'atk', c_atk + full_zones, 'def', c_def + full_zones,
      'agi', c_agi + full_zones, 'luc', c_luc + full_zones
    ),
    'fx', jsonb_build_object(
      'comboAdd', combo_add, 'comboMax', combo_max, 'critMul', crit_mul, 'leech', leech, 'endure', endure,
      'exp', exp_bonus, 'gold', gold_bonus, 'guard', guard, 'drop', drop_bonus,
      -- 칭호 몫(위 exp·gold에 이미 들어 있음, 2026-11-28 기획 growth-1127.md 9-3): 스텟 창 괄호에 장신구 몫과 나눠 보인다
      'titleExp', t_exp, 'titleGold', t_gold,
      -- 새 장신구 값(guard에는 ward가 이미 곱해져 있음). hunt는 보스·중간 보스·수문장 피해 +, first는 첫 턴 피해 +
      'ward', ward, 'hunt', hunt, 'first', first_hit
    ),
    -- 화면에 보일 장착 효과(숫자만). 장착이 없거나 가진 무기가 아니면 null
    'equip', case when eq_stat is null then null else jsonb_build_object(
      'weapon', a.main_weapon, 'stat', eq_stat, 'pct', eq_pct, 'flat', eq_flat, 'fx', eq_fx, 'value', eq_fx_value
    ) end
  );
end;
$$;

revoke execute on function public.adventure_power(uuid) from public, anon, authenticated;

-- ───────── 3. 전투 ─────────
-- adventure_battle: 20261128300000_adventure_presets.sql 8절 본문 + hunt·first.
create or replace function public.adventure_battle(map text, x integer, y integer) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  z public.adventure_zones%rowtype;
  a public.adventure_players%rowtype;
  s public.adventure_spots%rowtype;
  m public.adventure_minis%rowtype;
  is_boss boolean;
  is_mini boolean;
  boss_key text;
  fresh boolean := false;
  first_kill boolean := false;
  bp_gain integer := 0;
  lv numeric;
  d numeric;
  hp_mul double precision := 1;
  atk_mul double precision := 1;
  exp_mul numeric := 1;
  drop_mul numeric := 1;
  pw jsonb;
  p_hp double precision; p_atk double precision; p_def double precision; p_agi double precision; p_luc double precision;
  m_hp double precision; m_atk double precision;
  combo double precision; crit double precision; hit double precision; crit_mul double precision; leech double precision;
  hunt double precision; first_hit double precision;
  saves jsonb;
  save_left integer;
  saved boolean;
  back double precision;
  my double precision;
  mon double precision;
  dmg double precision;
  is_crit boolean;
  hits integer;
  turns jsonb := '[]';
  won boolean := false;
  luc numeric;
  gain numeric := 0;
  new_level numeric;
  got_points numeric := 0;
  gold_gain numeric := 0;
  parts integer;
  unit numeric;
  ratio integer[];
  dropped text;
  drop_copies integer := 0;
  roll double precision;
  settled jsonb;
  -- 설정 표 값(위 1번의 key)
  t_drop_normal numeric; t_drop_boss numeric; t_exp_base numeric; t_exp_boss numeric;
  t_foe_hp numeric; t_foe_atk numeric; t_foe numeric;
  t_exp3 numeric; t_exp2 numeric; t_exp15 numeric; t_drop3 numeric; t_drop2 numeric; t_foe_hp_half numeric; t_foe_atk_half numeric;
  t_bp_boss numeric; t_bp_mini numeric;
begin
  -- 정각이 지났으면 랭킹 칭호를 먼저 다시 정한다(프로필을 잠그기 전에, 2026-11-28). 칭호 효과는 adventure_power가 본다.
  perform public.refresh_rank_titles();
  select * into me from public.profiles as p where p.id = auth.uid() for update;
  if not found then
    raise exception 'no profile';
  end if;
  select * into s from public.adventure_spots as q where q.map = adventure_battle.map and q.x = adventure_battle.x and q.y = adventure_battle.y;
  if not found then
    raise exception 'no monster';
  end if;
  select * into strict z from public.adventure_zones as q where q.id = s.zone;
  if me.map <> s.map then
    raise exception 'not in the field';
  end if;
  a := public.adventure_prepare(me.id);
  if not a.in_run then
    raise exception 'no run';
  end if;
  if a.run_map is distinct from s.map then
    raise exception 'not in the field';
  end if;
  -- 지역 잠금(앞 지역 보스를 계정이 잡았는지)은 보지 않는다(2026-11-19 사용자 "싸움이 가능해야 한다"). 판이 갈 수 있는 맵은 adventure_move가 정하고
  -- (다음 지역은 이번 판에 보스를 잡아야), 그 맵에 있으면 싸운다. 높은 지역 포탈로 간 판이 화산 폭풍과 앞 지역 포탈로 걸어 돌아간 곳에서 싸울 수 있다.
  is_boss := s.kind = 'boss';
  is_mini := s.kind = 'mini';
  if is_mini then
    select * into strict m from public.adventure_minis as q where q.zone = z.id and q.idx = s.mini;
  end if;
  lv := s.level;
  d := case when is_mini then m.strength when is_boss then z.boss_strength else z.strength end;
  if lv is null then
    raise exception 'no monster';
  end if;
  -- 보스·중간 보스는 판마다 한 번(2026-11-21 사용자 "중간보스, 보스 는 게임 한판 당 한번씩만 잡을수있게"): 이번 판에 이긴 것(run_bosses에 키)과는 싸우지 않는다.
  -- 수문장도 같다(화면은 이긴 뒤 숨김). 별 하늘 보스 둘은 키가 하나('adv_7')라 하나를 이기면 둘 다 못 싸운다. 진 싸움은 키가 붙지 않아 다시 싸운다.
  -- BP·last_battle_at을 쓰기 전에 돌려보낸다. 키는 이긴 뒤 붙이는 것과 같다(보스 'adv_N', 중간 보스 'adv_N#idx', 수문장 'gate:맵').
  boss_key := case when is_boss then z.id when is_mini then z.id || '#' || m.idx end;
  if coalesce(boss_key, case when s.kind = 'gate' then 'gate:' || s.map end) = any (a.run_bosses) then
    raise exception 'already won';
  end if;
  if a.bp <= 0 then
    raise exception 'no bp';
  end if;
  -- 너무 빨리 누름 막기(기획 8장, 연출과 결과 줄을 합한 가장 짧은 시간)
  if a.last_battle_at > now() - interval '2.5 seconds' then
    raise exception 'too fast';
  end if;
  -- 숫자 설정 표(2026-11-23 사용자 "옮겨"): 전투 한 번에 한 번 읽는다(16줄, bp_boss·bp_mini는 2026-11-24). 줄이 빠졌으면 싸우지 않는다.
  select
    max(q.value) filter (where q.key = 'drop_normal'), max(q.value) filter (where q.key = 'drop_boss'),
    max(q.value) filter (where q.key = 'exp_base'), max(q.value) filter (where q.key = 'exp_boss_x'),
    max(q.value) filter (where q.key = 'foe_hp_x'), max(q.value) filter (where q.key = 'foe_atk_x'), max(q.value) filter (where q.key = 'foe_x'),
    max(q.value) filter (where q.key = 'bonus_exp3'), max(q.value) filter (where q.key = 'bonus_exp2'), max(q.value) filter (where q.key = 'bonus_exp15'),
    max(q.value) filter (where q.key = 'bonus_drop3'), max(q.value) filter (where q.key = 'bonus_drop2'),
    max(q.value) filter (where q.key = 'bonus_foe_hp'), max(q.value) filter (where q.key = 'bonus_foe_atk'),
    max(q.value) filter (where q.key = 'bp_boss'), max(q.value) filter (where q.key = 'bp_mini')
  into t_drop_normal, t_drop_boss, t_exp_base, t_exp_boss, t_foe_hp, t_foe_atk, t_foe,
    t_exp3, t_exp2, t_exp15, t_drop3, t_drop2, t_foe_hp_half, t_foe_atk_half, t_bp_boss, t_bp_mini
  from public.adventure_tuning as q;
  if t_drop_normal is null or t_drop_boss is null or t_exp_base is null or t_exp_boss is null or t_foe_hp is null or t_foe_atk is null or t_foe is null
    or t_exp3 is null or t_exp2 is null or t_exp15 is null or t_drop3 is null or t_drop2 is null or t_foe_hp_half is null or t_foe_atk_half is null
    or t_bp_boss is null or t_bp_mini is null then
    raise exception 'no tuning';
  end if;
  -- 구역 보너스는 일반 몬스터 자리에만 있다(일곱 빛 들판의 빛, 지옥 첫 띠 경험치 방). 배수는 설정 표 bonus_*(처음 값 3, 2, 1.5, 3, 2, 0.5, 0.5).
  case s.bonus
    when 'exp3' then exp_mul := t_exp3;
    when 'exp2' then exp_mul := t_exp2;
    when 'exp15' then exp_mul := t_exp15;
    when 'drop3' then drop_mul := t_drop3;
    when 'drop2' then drop_mul := t_drop2;
    when 'foeHp' then hp_mul := t_foe_hp_half;
    when 'foeAtk' then atk_mul := t_foe_atk_half;
    else null;
  end case;
  -- 몬스터 체력 × 2, 공격 × 1.5(2026-11-20 사용자 "공격 1.5, 체력 *2 로", 보통·중간 보스·보스·수문장 모두). 지역 세기는 그대로 두고 여기서 곱한다(에이전트가 정함).
  -- 그 위에 × 0.8(2026-11-23 사용자 "몬스터들의 세기를 지금보다 20% 약하게 만든다.", 체력·공격 모두, 보통·중간 보스·보스·수문장 모두).
  -- 표의 세기 값과 레벨은 그대로 두고 여기서 곱한다(기획이 정함). 결과의 'mon' 체력·공격도 줄어든 값이다.
  -- 2와 1.5는 설정 표 foe_hp_x·foe_atk_x, 0.8은 foe_x(2026-11-23 사용자 "옮겨"). 곱하는 차례는 예전 식과 같다.
  m_hp := d * (30 + 10 * lv) * hp_mul * t_foe_hp * t_foe;
  m_atk := d * (5 + 1.5 * lv) * atk_mul * t_foe_atk * t_foe;

  pw := public.adventure_power(me.id);
  p_hp := (pw ->> 'hp')::double precision;
  p_atk := (pw ->> 'atk')::double precision;
  p_def := (pw ->> 'def')::double precision;
  p_agi := (pw ->> 'agi')::double precision;
  p_luc := (pw ->> 'luc')::double precision;
  crit_mul := (pw -> 'fx' ->> 'critMul')::double precision;
  leech := (pw -> 'fx' ->> 'leech')::double precision;
  -- 사냥꾼 부적(보스·중간 보스·수문장에게 주는 피해 +), 선제 반지(첫 턴 모든 연타 피해 +)(2026-12-01)
  hunt := coalesce((pw -> 'fx' ->> 'hunt')::double precision, 0);
  first_hit := coalesce((pw -> 'fx' ->> 'first')::double precision, 0);
  saves := pw -> 'fx' -> 'endure';
  save_left := jsonb_array_length(saves);

  -- 전투(dungeon-run.js fightOnce). 콤보·크리티컬 식의 몬스터 레벨 × 2 → × 4(2026-11-19 사용자 "agi 의 효과를 줄이고 세기는 5%만 낮춘다.", 기획 17장 'AGI와 장신구 조정의 안' 1)
  combo := least((pw -> 'fx' ->> 'comboMax')::double precision, p_agi / (p_agi + lv * 4) + (pw -> 'fx' ->> 'comboAdd')::double precision);
  crit := least(0.5, (p_agi + p_luc) / (p_agi + p_luc + lv * 4));
  -- 받는 피해 = 몬스터 ATK² ÷ (몬스터 ATK + 내 DEF) × (1 − 장착 무기의 받는 피해 줄임)(기획 5장, 19장 '컬렉션 무기 장착')
  hit := m_atk * m_atk / (m_atk + p_def) * (1 - coalesce((pw -> 'fx' ->> 'guard')::double precision, 0));
  my := p_hp;
  mon := m_hp;
  <<fight>>
  for turn in 1..20 loop
    hits := 1;
    while hits < 5 and random() < combo loop
      hits := hits + 1;
    end loop;
    for h in 1..hits loop
      is_crit := random() < crit;
      dmg := least(mon, p_atk * (case when s.kind <> 'normal' then 1 + hunt else 1 end) * (case when turn = 1 then 1 + first_hit else 1 end)
        * (0.9 + 0.2 * random()) * case when is_crit then crit_mul else 1 end);
      mon := mon - dmg;
      if mon > 0 and leech > 0 then
        my := least(p_hp, my + dmg * leech);
      end if;
      turns := turns || jsonb_build_array(jsonb_build_array(0, round(dmg), is_crit::integer, ceil(my), ceil(greatest(mon, 0))));
      if mon <= 0 then
        won := true;
        exit fight;
      end if;
    end loop;
    dmg := hit * (0.9 + 0.2 * random());
    my := my - dmg;
    turns := turns || jsonb_build_array(jsonb_build_array(1, round(dmg), 0, ceil(greatest(my, 0)), ceil(mon)));
    if my <= 0 then
      saved := false;
      while not saved and save_left > 0 loop
        saved := random() < (saves -> (save_left - 1) ->> 0)::double precision;
        back := (saves -> (save_left - 1) ->> 1)::double precision;
        save_left := save_left - 1;
      end loop;
      exit fight when not saved;
      my := greatest(1, p_hp * back);
      turns := turns || jsonb_build_array(jsonb_build_array(2, 0, 0, ceil(my), ceil(mon)));
    end if;
  end loop;

  if won then
    a.bp := greatest(0, a.bp - 1);
    a.run_wins := a.run_wins + 1;
    -- 경험치: expOf × (보스·중간 보스 3, 이길 때마다) × (1 + 배움의 보석) × 구역 보너스. 판 레벨로 줄지 않는다(2026-11-18 사용자 "레벨의 2배가 되더라도, 경험치 못얻거나, 아이템 못얻는건 없다. 무조건 얻는다").
    -- 얻는 경험치 40 → 20(2026-11-19 사용자 "…50%를 줄이거나…") → 10(2026-11-20 사용자 "레벨업 경험치 얻는량을 지금 보다 다시 50% 줄여라", 보통·중간 보스·보스·수문장 모두)
    -- 10과 보스·중간 보스 3은 설정 표 exp_base·exp_boss_x(2026-11-23 사용자 "옮겨").
    gain := round(t_exp_base * (lv + 3) ^ 2 * case when is_boss or is_mini then t_exp_boss else 1 end
      * (1 + (pw -> 'fx' ->> 'exp')::numeric) * exp_mul);
    a.run_exp := a.run_exp + gain;
    -- levelFromExp: 레벨 n까지 쌓인 경험치가 50n(n − 1)
    new_level := floor((1 + sqrt(1 + 8 * a.run_exp / 100)) / 2);
    if new_level > a.run_level then
      got_points := (new_level - a.run_level) * 5;
      a.run_points := a.run_points + got_points;
      a.run_level := new_level;
      if a.auto_split then
        -- 저절로 나누기는 auto_preset의 비율(0 추천대로 HP 3 : ATK 3 : DEF 1 : AGI 1 : LUC 0, 1~3 나누기 1~3, 2026-11-28 기획 growth-1127.md 8-5).
        -- LUC도 나눈다. parts = 다섯 합, 나눈 나머지는 남긴다. 예전: 추천대로만(parts 8, 2026-11-18 사용자 결정).
        ratio := public.adventure_split_ratio(a.presets, a.auto_preset);
        parts := ratio[1] + ratio[2] + ratio[3] + ratio[4] + ratio[5];
        unit := floor(a.run_points / parts);
        a.run_hp := a.run_hp + unit * ratio[1];
        a.run_atk := a.run_atk + unit * ratio[2];
        a.run_def := a.run_def + unit * ratio[3];
        a.run_agi := a.run_agi + unit * ratio[4];
        a.run_luc := a.run_luc + unit * ratio[5];
        a.run_points := a.run_points - unit * parts;
      end if;
    end if;

    if is_boss then
      boss_key := z.id;
      first_kill := not exists (select 1 from public.adventure_bosses as b where b.player = me.id and b.zone = z.id);
      insert into public.adventure_bosses (player, zone) values (me.id, z.id)
        on conflict on constraint adventure_bosses_pkey do update set kills = public.adventure_bosses.kills + 1;
      -- 보스 BP(2026-11-24 사용자 "보스를 잡으면 bp+3 (즉 bp1 소모되니깐 bp+2)", 예전 5): 설정 표 bp_boss(처음 값 3, 정수로 반올림).
      bp_gain := round(t_bp_boss)::integer;
    elsif is_mini then
      boss_key := z.id || '#' || m.idx;
      first_kill := not exists (
        select 1 from public.adventure_mini_kills as k where k.player = me.id and k.zone = z.id and k.idx = m.idx
      );
      insert into public.adventure_mini_kills (player, zone, idx) values (me.id, z.id, m.idx)
        on conflict on constraint adventure_mini_kills_pkey do update set kills = public.adventure_mini_kills.kills + 1;
      -- 중간 보스 BP(같은 날 "중간보스를 잡으면 bp + 2 ( bp1 소모되니깐 bp + 1)", 예전과 같음): 설정 표 bp_mini(처음 값 2).
      bp_gain := round(t_bp_mini)::integer;
    end if;
    fresh := boss_key is not null and not (boss_key = any (a.run_bosses));

    -- 판 금화: 332 × (L ÷ 20,000)^0.08 × lucGold × (1 + 금화 주머니)(166 → 332, 2026-11-19 사용자 "가져오는 재화는 100%로 같게하고, 금화를 현재보다 2배로 늘려라."). 예전: 166(2026-11-18 결과 칸 클릭 규칙 뒤 다시 맞춤, 기획 17장 '결과 칸 클릭 규칙의 안', 사용자 "추천안으로"). 보스·중간 보스를 처음 잡을 때만 × 5(금화 방 × 10).
    luc := (pw ->> 'luc')::numeric;
    gold_gain := round(332 * power(lv / 20000, 0.08) * (1 + 3 * luc / (luc + 4 * lv))
      * case when first_kill then 5 * coalesce(m.gold, 1) else 1 end
      * (1 + (pw -> 'fx' ->> 'gold')::numeric));
    a.run_gold := a.run_gold + gold_gain;

    if boss_key is not null then
      -- 보스·중간 보스 무기: 일반 몬스터 드랍 식에서 0.002만 0.15로, 이길 때마다(이제 판마다 한 번). 2026-11-21 사용자 "보스 한판당 한번이니깐 드롭률을 15% 정도로 올려라.",
      -- "LUC, 장착무기의 드랍효과는 적용되야한다."(중간 보스도 같음은 PM이 정함). 상한은 두지 않는다(가장 높으면 약 0.15 × 2 × 1.75 ≈ 52%).
      -- 예전: 0.002(같은 날 "안 2: 일반 몹과 같은 식 (추천)", 처음 잡을 때 반드시 주던 것과 판마다 처음 이길 때만(fresh) 2%는 없앴다).
      -- 보스 자리에는 구역 보너스가 없어 drop_mul은 1이다. 처음 잡을 때 금화 × 5, BP, firstBoss·firstMini·firstKill, 나오는 무기, 가진 수 5에서 멈춤은 그대로다.
      -- 0.15는 설정 표 drop_boss(2026-11-23 사용자 "옮겨").
      if random() < t_drop_boss * (1 + luc / (luc + 4 * lv)) * drop_mul * (1 + coalesce((pw -> 'fx' ->> 'drop')::numeric, 0)) then
        if is_boss then
          select w.id into dropped from public.adventure_weapons as w where w.zone = z.id and w.boss order by w.id limit 1;
        else
          dropped := m.weapon;
        end if;
      end if;
    elsif random() < t_drop_normal * (1 + luc / (luc + 4 * lv)) * drop_mul * (1 + coalesce((pw -> 'fx' ->> 'drop')::numeric, 0)) then
      -- 0.08은 설정 표 drop_normal(2026-11-23 사용자 "옮겨").
      -- 보통 몬스터 무기 기본값 8%(2026-11-23 사용자 "일반 몬스터 무기 드랍 비율을 지금의 10배로 올린다." 뒤 "일반 몬스터 무기 드롭률 8%로 올리자.", 예전 0.2%).
      -- LUC 몫, 구역 drop_mul(일곱 빛 드롭 방 × 2·× 3), 장착 무기 드랍 효과는 그대로 곱한다(가장 높으면 약 0.08 × 2 × 3 × 1.75 ≈ 84%, 1을 넘지 않음).
      -- 장착 무기 드랍 +25~75%는 보통 몬스터 드랍과 보스·중간 보스 무기에 똑같이 붙는다(2026-11-21부터, 위 식)
      -- 별 비율(★1 40, ★2 30, ★3 18, ★4 9, ★5 3) × 0.55^가진 수. 다 모은(+4) 무기와 지역 보스 무기는 빠진다(중간 보스 무기는 들어감).
      roll := random();
      with pool as (
        select w.id, (case w.star when 1 then 40 when 2 then 30 when 3 then 18 when 4 then 9 else 3 end)
          * power(0.55::double precision, coalesce(c.copies, 0)) as weight
        from public.adventure_weapons as w
        left join public.adventure_collection as c on c.weapon = w.id and c.player = me.id
        where w.zone = z.id and not w.boss and coalesce(c.copies, 0) < 5
      ), ranges as (
        select pool.id, sum(pool.weight) over (order by pool.id) as upto, sum(pool.weight) over () as total from pool
      )
      select ranges.id into dropped from ranges where ranges.upto > roll * ranges.total order by ranges.upto limit 1;
    end if;
    -- 수문장(평원 1, 2026-11-19 사용자 "통로에 길을 막고 있는 화산폭풍의 일반몹 수문장"): 이기면 이번 판에 그 맵의 높은 지역 포탈이 열린다('gate:맵'). BP는 없다.
    if s.kind = 'gate' and not (('gate:' || s.map) = any (a.run_bosses)) then
      a.run_bosses := a.run_bosses || ('gate:' || s.map);
    end if;
    -- 보스 BP는 한 판에 보스마다 한 번(위에서 이긴 보스와는 싸우지 않으므로 fresh는 늘 참이다)
    if fresh then
      a.run_bosses := a.run_bosses || boss_key;
      a.bp := a.bp + bp_gain;
    else
      bp_gain := 0;
    end if;
    if dropped is not null then
      insert into public.adventure_collection (player, weapon) values (me.id, dropped)
        on conflict (player, weapon) do update set copies = public.adventure_collection.copies + 1
        where public.adventure_collection.copies < 5;
      if found then
        a.run_drops := a.run_drops || to_jsonb(dropped);
        select c.copies into drop_copies from public.adventure_collection as c where c.player = me.id and c.weapon = dropped;
      else
        dropped := null;
      end if;
    end if;
  else
    a.bp := greatest(0, a.bp - 3);
    a.run_losses := a.run_losses + 1;
  end if;

  update public.adventure_players as q set
    bp = a.bp, run_level = a.run_level, run_exp = a.run_exp, run_points = a.run_points,
    run_hp = a.run_hp, run_atk = a.run_atk, run_def = a.run_def, run_agi = a.run_agi, run_luc = a.run_luc,
    run_gold = a.run_gold, run_wins = a.run_wins, run_losses = a.run_losses, run_drops = a.run_drops,
    run_bosses = a.run_bosses, last_battle_at = now(),
    -- 최고 레벨: 판 레벨이 지금까지보다 오르면 함께 올린다(같은 레벨이면 먼저 닿은 때를 남김).
    best_level = greatest(q.best_level, a.run_level),
    best_at = case when a.run_level > q.best_level then now() else q.best_at end
    where q.player = me.id;

  if a.bp = 0 then
    -- 판 끝. 결과는 last_result에 남고, 화면은 연출 뒤 adventure_state로 한 번 받는다(새로고침해도 남음).
    settled := public.adventure_settle(me.id, 'bp');
  end if;

  return jsonb_build_object(
    'win', won,
    'turns', turns,
    'me', jsonb_build_object('hp', p_hp, 'atk', p_atk, 'def', p_def, 'agi', p_agi, 'luc', p_luc),
    'mon', jsonb_build_object(
      'map', s.map, 'zone', z.id, 'x', s.x, 'y', s.y, 'kind', s.kind, 'art', s.art, 'mini', s.mini, 'bonus', s.bonus,
      'level', lv, 'boss', is_boss or is_mini, 'hp', m_hp, 'atk', m_atk
    ),
    'exp', gain::text,
    'level', a.run_level::text,
    'points', got_points::text,
    'gold', gold_gain::text,
    'drop', dropped,
    'dropCopies', drop_copies,
    'firstBoss', is_boss and first_kill,
    'firstMini', is_mini and first_kill,
    'firstKill', first_kill,
    'bpGain', bp_gain,
    'ended', settled is not null,
    'state', public.adventure_view(me.id)
  );
end;
$$;

-- ───────── 4. 장신구 끼기 ─────────
-- adventure_equip: 20261117000000_adventure.sql 본문 + 판 중 필드 허용.
-- 보석이 아닌 장신구는 한 종류에 하나만 낀다.
create or replace function public.adventure_equip(slot integer, item bigint) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  a public.adventure_players%rowtype;
  it public.adventure_items%rowtype;
begin
  select * into me from public.profiles as p where p.id = auth.uid() for update;
  if not found then
    raise exception 'no profile';
  end if;
  a := public.adventure_prepare(me.id);
  -- 판 중에는 그 판의 필드에서 끼고 뺀다(2026-12-01 사용자 "A 전투 사이 무료"). 판 밖은 예전처럼 시작마을에서만.
  -- 전투는 걸 때 adventure_power를 읽으므로 바꾼 장신구는 다음 전투부터 든다. 횟수·비용 제한 없음(무기 장착과 같음).
  if a.in_run then
    if me.map is distinct from a.run_map then
      raise exception 'not in the field';
    end if;
  elsif me.map <> 'plains' then
    raise exception 'not at the gate';
  end if;
  if adventure_equip.slot is null or adventure_equip.slot < 1 or adventure_equip.slot > a.slots then
    raise exception 'bad slot';
  end if;
  if adventure_equip.item is not null then
    select i.* into it from public.adventure_owned as o join public.adventure_items as i on i.id = o.item
      where o.id = adventure_equip.item and o.player = me.id;
    if not found then
      raise exception 'not owned';
    end if;
    if not it.stack and exists (
      select 1 from public.adventure_owned as o join public.adventure_items as i on i.id = o.item
      where o.player = me.id and o.slot is not null and o.slot <> adventure_equip.slot and o.id <> adventure_equip.item and i.kind = it.kind
    ) then
      raise exception 'one of a kind';
    end if;
  end if;
  update public.adventure_owned as o set slot = null where o.player = me.id and o.slot = adventure_equip.slot;
  if adventure_equip.item is not null then
    update public.adventure_owned as o set slot = adventure_equip.slot where o.id = adventure_equip.item and o.player = me.id;
  end if;
  return public.adventure_view(me.id);
end;
$$;

-- ───────── 5. 권한(예전과 같음) ─────────
revoke execute on function public.adventure_power(uuid) from public, anon, authenticated;
revoke execute on function public.adventure_battle(text, integer, integer) from public, anon;
grant execute on function public.adventure_battle(text, integer, integer) to authenticated;
revoke execute on function public.adventure_equip(integer, bigint) from public, anon;
grant execute on function public.adventure_equip(integer, bigint) to authenticated;
