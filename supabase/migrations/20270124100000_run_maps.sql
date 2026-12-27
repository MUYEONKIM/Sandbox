-- 블록을 놓을 수 없는 작은 맵: 이름이 <지역>run_으로 시작하는 맵은 칸을 가리지 않고 모두 막는다(2026-12-27, src/game/runMaps.ts).
-- 맵이 늘어도 이름만 보므로 다시 넣을 것이 없다. 두 번 실행해도 된다.
begin;

create or replace function public.map_block_open(pmap text, px integer, py integer, pz integer, pblock text)
 returns boolean
 language sql
 stable security definer
 set search_path to ''
as $function$
  select case
    when pmap ~ '^[a-z]+run_' then false
    when not exists (select 1 from public.map_closed_rows as r where r.map = pmap) then true
    else coalesce((
      select case substr(r.cells, px + 1, 1)
        when '0' then true
        when 't' then pz = 0 and left(pblock, 8) = 'rd_tile_'
        else false
      end
      from public.map_closed_rows as r
      where r.map = pmap and r.y = py
    ), false)
  end;
$function$;

commit;

select not public.map_block_open('plainrun_camp', 11, 13, 0, 'stone') and not public.map_block_open('plainrun_court', 0, 0, 9, 'rd_tile_a') as run_closed,
  public.map_block_open('plains', 1, 1, 0, 'stone') = (not exists (select 1 from public.map_closed_rows where map = 'plains')) as plains_same,
  not exists (select 1 from public.blocks where map ~ '^[a-z]+run_') as no_blocks_there,
  has_function_privilege('authenticated', 'public.map_block_open(text, integer, integer, integer, text)', 'execute') as players_can_call,
  not has_function_privilege('anon', 'public.map_block_open(text, integer, integer, integer, text)', 'execute') as anon_cannot;
