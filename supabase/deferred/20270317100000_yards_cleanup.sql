-- 다음 배포에서만 사용한다. 구 화면 종료와 이전 확인 후 migrations로 옮긴다.
begin;
set local lock_timeout='3s';
drop function if exists public.ranch_action(uuid,text,jsonb),public.ranch_state(int),public.ranch_pasture(),
 public.ranch_list(uuid),public.ranch_settle(uuid),public.ranch_ready(public.ranch_animals,public.ranch_species),
 public.ranch_day(),public.sell_goods(text,text),public.goods_state();
drop function if exists public.orchard_action(uuid,text,jsonb),public.orchard_state(uuid[]),public.orchard_snapshot(uuid);
drop view if exists public.orchard_growth;
drop table if exists public.orchard_plots;
alter table public.ranch_animals drop column if exists checked,drop column if exists hearts,
 drop column if exists fed,drop column if exists petted,drop column if exists collected;
alter table public.ranch_barns drop column if exists fodder;
alter table public.ranch_species drop column if exists period,drop column if exists ration;
alter table public.orchards drop column if exists watered,drop column if exists helped,drop column if exists visited,
 drop column if exists hives,drop column if exists level,drop column if exists starter,drop column if exists picked;
alter table public.orchard_trees drop column if exists grafted,drop column if exists care;
delete from public.map_closed_rows where map~'^barn([1-9]|[1-5][0-9]|60)$';
commit;
