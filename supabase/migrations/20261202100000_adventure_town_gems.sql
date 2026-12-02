-- 모험: 마을 스텟 % 몫, 보석 값·값 다시 정하기, 몬스터 배수 foe_x(2026-11-30, 사용자 "2번으로 하는데 전체적인 밸런스가 맞도록 하고 보석도 … 가격을 좀 낮추고 스텟 올라가는 절대값을 늘려라").
-- 까닭: 무기 컬렉션 고정 포인트(× 2 × 지역 boss_level)가 커지면 마을 스텟(× 10 포인트)과 보석(고정 포인트)이 모험에서 거의 0이 됐다
--   (상위 계정 계산: 마을 str 299가 ATK +0.06%, 보석은 어느 단계에서도 도달 지역을 바꾸지 못함, 6단계 보석 8억 = 그 단계 계정의 판 금화 약 1만 6천 판).
-- 하는 일:
--   1. adventure_power: 마을 스텟 1마다 그 스텟 +0.1%를 컬렉션 %와 같은 괄호에 더한다(HP는 마을 max_hp − 100). 마을 스텟 × 10 고정 포인트는 그대로 둔다.
--      돌려주는 값에 townBonus(스텟마다 마을 % 몫)를 더한다. 나머지 본문은 20261128300000_adventure_presets.sql과 같다.
--      adventure_battle·adventure_combat·adventure_view는 adventure_power의 결과를 쓰므로 고치지 않는다.
--   2. adventure_items 보석 서른 줄(gem_<스텟>_<단계>)의 value(고정 포인트)와 price(마을 골드)를 새 값으로 넣는다(곱하지 않고 값을 넣어 다시 실행해도 같다).
--        단계: value 지금 → 새 / price 지금 → 새
--        1: 1,500 → 2,000 / 30,000 → 10,000
--        2: 3,000 → 6,000 / 200,000 → 50,000
--        3: 20,000 → 25,000 / 1,500,000 → 250,000
--        4: 40,000 → 120,000 / 12,000,000 → 1,000,000
--        5: 80,000 → 1,200,000 / 100,000,000 → 5,000,000
--        6: 750,000 → 12,000,000 / 800,000,000 → 25,000,000
--   3. adventure_tuning foe_x 0.8 → 0.85(몬스터 체력과 공격 모두 × 1.0625, 2026-12-01 사용자 "0.85로"). 1·2로 플레이어가 세진 만큼 되돌려, 기준 계정이 지금과 같은 지역까지 가게 한다.
--      처음 안 0.9는 로컬 시험(실제 서버 함수, 계정마다 60판)에서 보석 없는 계정이 지역 0.15~0.47 내려가 0.85로 낮췄다.
--      0.85 계산(마지막으로 잡은 보스 지역 평균, 중간 / 중간+ / 상위 / 상위+): 보석 0개 5.35 / 6.85 / 9.23 / 11.43, 보석 1개 5.82 / 7.00 / 9.42 / 11.48
--      (예전 값 보석 0개 5.60 / 6.88 / 9.20 / 11.48).
--      보석을 낀 계정은 뺀 계정보다 지역 하나쯤 더 간다.
-- 다시 실행해도 된다(함수 다시 만들기, 값 넣기).
--
-- ⚠ 되돌리기 어려운 것(운영 DB):
--   1. 보석 값이 바뀐다. 이미 산 보석의 효과는 새 value를 따른다(모두 커짐). 팔 때는 예전처럼 산 값(adventure_owned.paid)의 절반을 돌려받아 예전에 산 사람도 손해가 없다.
--   2. foe_x가 바뀌어 다음 전투부터 모든 몬스터가 1.0625배 세진다. 되돌리려면 adventure_tuning에서 foe_x를 0.8로 다시 넣는다.
--
-- 확인 쿼리(운영 DB에서 읽기만, 모든 칸 true):
--   select
--     coalesce((select md5(replace(prosrc, E'\r', '')) from pg_proc where oid = to_regprocedure('public.adventure_power(uuid)')) = '6e8b1fa7da5241ec20d545149c4e99d1', false) as f_power,
--     (select count(*) from public.adventure_items where kind = 'gem' and (stat, tier, value, price) in (select s, t, v, p from unnest(array['hp','atk','def','agi','luc']) s
--       cross join (values (1, 2000, 10000), (2, 6000, 50000), (3, 25000, 250000), (4, 120000, 1000000), (5, 1200000, 5000000), (6, 12000000, 25000000)) as x(t, v, p))) = 30 as gems_ok,
--     (select value from public.adventure_tuning where key = 'foe_x') = 0.85 as foe_x_ok,
--     coalesce(not has_function_privilege('authenticated', to_regprocedure('public.adventure_power(uuid)'), 'execute')
--       and not has_function_privilege('anon', to_regprocedure('public.adventure_power(uuid)'), 'execute'), false) as power_private,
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
--   칸 뜻: f_power 새 함수 본문, gems_ok 보석 서른 줄 값·값, foe_x_ok 몬스터 배수, power_private adventure_power는 화면이 직접 못 부름,
--     뒤 다섯 칸은 권한 확인(docs/agent/workflow.md 3절, 20261128410000_profiles_grants.sql).

-- ───────── 1. 전투 세기에 마을 스텟 % 몫 ─────────
-- adventure_power: 20261128300000_adventure_presets.sql 본문 + town_pct(마을 스텟 1 = +0.1%) + townBonus.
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
      'titleExp', t_exp, 'titleGold', t_gold
    ),
    -- 화면에 보일 장착 효과(숫자만). 장착이 없거나 가진 무기가 아니면 null
    'equip', case when eq_stat is null then null else jsonb_build_object(
      'weapon', a.main_weapon, 'stat', eq_stat, 'pct', eq_pct, 'flat', eq_flat, 'fx', eq_fx, 'value', eq_fx_value
    ) end
  );
end;
$$;

revoke execute on function public.adventure_power(uuid) from public, anon, authenticated;

-- ───────── 2. 보석 value·price ─────────
update public.adventure_items as i
set value = x.v, price = x.p
from (values
  (1, 2000, 10000),
  (2, 6000, 50000),
  (3, 25000, 250000),
  (4, 120000, 1000000),
  (5, 1200000, 5000000),
  (6, 12000000, 25000000)
) as x(t, v, p)
where i.kind = 'gem' and i.tier = x.t;

-- ───────── 3. 몬스터 배수 ─────────
update public.adventure_tuning set value = 0.85 where key = 'foe_x';
