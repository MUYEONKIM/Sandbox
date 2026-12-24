-- 모험을 깬 지역부터 시작하기(2026-12-24 사용자 "깬 지역부터 시작").
-- 있는 함수는 고치지 않는다. 새 함수 둘(adventure_start_zones, adventure_start_at)과 설정 표 줄 둘만 더한다.
-- 두 번 실행해도 결과가 같다(이미 고친 설정 값은 덮지 않는다).

-- 관리 화면에서 고칠 수 있는 값. 줄이 없으면 함수가 처음 값(1.25, 1)을 쓴다.
insert into public.adventure_tuning (key, value, note) values
  ('start_level_x', 1.25, '깬 지역부터 시작할 때 판 레벨 = 앞 지역 보스 레벨 × 이 값(버림)'),
  ('start_bp_skip', 1, '깬 지역부터 시작할 때 BP = 20 + 건너뛴 지역 수 × 이 값(반올림)')
on conflict (key) do nothing;

-- 내가 바로 시작할 수 있는 지역(그 지역 보스를 잡은 적이 있는 두 번째 지역부터)과 그때 판 레벨, BP
create or replace function public.adventure_start_zones()
returns table (zone text, name text, level text, bp integer)
language sql
stable security definer
set search_path to ''
as $function$
  with tune as (
    select coalesce(max(q.value) filter (where q.key = 'start_level_x'), 1.25) as level_x,
           coalesce(max(q.value) filter (where q.key = 'start_bp_skip'), 1) as bp_skip
    from public.adventure_tuning as q
  ), line as (
    select z.id, z.name, z.sort, lag(z.boss_level) over (order by z.sort) as before_boss,
           (row_number() over (order by z.sort) - 1) as skipped
    from public.adventure_zones as z
  )
  select l.id, l.name, greatest(1, floor(l.before_boss * t.level_x))::text, (20 + round(l.skipped * t.bp_skip))::integer
  from line as l cross join tune as t
  where l.skipped > 0
    and exists (select 1 from public.adventure_bosses as b where b.player = auth.uid() and b.zone = l.id)
  order by l.sort;
$function$;

-- 깬 지역에서 새 판을 연다. adventure_start가 판을 연 뒤 맵, 레벨, 포인트, BP만 바꾼다. 판 중이면 그대로 이어 한다.
-- 건너뛴 지역의 보스와 중간 보스는 이번 판에 이긴 것(run_bosses)으로만 적는다. 계정 기록(adventure_bosses 등)은 건드리지 않는다.
create or replace function public.adventure_start_at(zone text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  z public.adventure_zones%rowtype;
  s record;
  a public.adventure_players%rowtype;
  lv numeric;
  pts numeric;
  ratio integer[];
  parts integer;
  unit numeric := 0;
  skipped text[];
begin
  perform 1 from public.profiles as p where p.id = auth.uid() for update;
  if not found then
    raise exception 'no profile';
  end if;
  select * into z from public.adventure_zones as q where q.id = adventure_start_at.zone;
  if not found then
    raise exception 'bad zone';
  end if;
  select * into s from public.adventure_start_zones() as q where q.zone = z.id;
  if not found then
    raise exception 'zone locked';
  end if;
  a := public.adventure_prepare(auth.uid());
  if a.in_run then
    return public.adventure_view(auth.uid());
  end if;
  perform public.adventure_start();

  lv := s.level::numeric;
  pts := (lv - 1) * 5;
  ratio := public.adventure_split_ratio(a.presets, a.auto_preset);
  parts := ratio[1] + ratio[2] + ratio[3] + ratio[4] + ratio[5];
  if a.auto_split then
    unit := floor(pts / parts);
  end if;
  select coalesce(array_agg(k.key order by k.sort, k.key), '{}') into skipped from (
    select q.sort, q.id as key from public.adventure_zones as q where q.sort < z.sort
    union all
    select q.sort, m.zone || '#' || m.idx from public.adventure_minis as m join public.adventure_zones as q on q.id = m.zone where q.sort < z.sort
  ) as k;
  update public.adventure_players as x set
    bp = s.bp, run_map = z.map, run_bosses = skipped,
    -- 레벨 n까지 쌓인 경험치 50n(n − 1)(adventure_battle과 같은 식)
    run_level = lv, run_exp = 50 * lv * (lv - 1), run_points = pts - unit * parts,
    run_hp = unit * ratio[1], run_atk = unit * ratio[2], run_def = unit * ratio[3], run_agi = unit * ratio[4], run_luc = unit * ratio[5]
    where x.player = auth.uid();
  return public.adventure_view(auth.uid());
end;
$function$;

revoke all on function public.adventure_start_zones() from public, anon;
revoke all on function public.adventure_start_at(text) from public, anon;
grant execute on function public.adventure_start_zones() to authenticated;
grant execute on function public.adventure_start_at(text) to authenticated;

notify pgrst, 'reload schema';
