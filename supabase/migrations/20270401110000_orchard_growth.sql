-- 묘목이 자라는 시간을 농장 작물과 같은 크기로 줄인다(2026-12-30 사용자 "과수원의 묘목들 자라는 시간이 너무 길다. 농장이랑 비슷하게 맞춰줘").
-- 하루에서 사흘이던 것을 농장의 감자부터 옥수수까지처럼 한 시간에서 하루로 한다. 비싼 묘목일수록 오래 자란다. 이름이 다른 나무는 밑나무와 같다.
-- 물과 거름은 여섯 시간마다가 아니라 자라는 시간의 넷째 몫마다 다시 준다(모두 네 번까지). 목장의 돌보기 간격은 그대로다.
-- 묘목 값, 열매 값, 한 번에 거두는 수, 다시 열리는 시간은 그대로다. 이미 심은 나무도 새 시간으로 셈한다. 두 번 실행해도 같다.
begin;

alter table public.orchard_kinds add column if not exists grow_hours int check (grow_hours between 1 and 720);
update public.orchard_kinds k set grow_hours=v.hours
from (values ('tangerine',1),('apple',4),('pear',8),('cherry',8),('peach',12),('persimmon',24)) v(base,hours)
where k.base=v.base;
alter table public.orchard_kinds alter column grow_hours set not null;
comment on column public.orchard_kinds.grow_hours is '심어서 첫 열매까지 걸리는 시간';
comment on column public.orchard_kinds.days is '2026-12-30부터 쓰지 않는다. 자라는 시간은 grow_hours';

create or replace view public.orchard_life with (security_invoker=true) as
 with base as (
   select t.player,t.slot,k.id kind,t.planted,t.harvested,t.picked,t.bonus,k.amount,k.hours,
     case when t.gift and t.watered_at is not null and t.soiled_at is not null
       then greatest(t.watered_at,t.soiled_at) else t.planted+k.grow_hours*interval '1 hour' end grown,
     coalesce(t.watered_at+k.grow_hours*interval '15 minutes',t.planted) water_at,
     coalesce(t.soiled_at+k.grow_hours*interval '15 minutes',t.planted) soil_at
   from public.orchard_trees t join public.orchard_kinds k on k.id=coalesce(t.kind,t.fruit)
 )
 select b.*,greatest(grown,harvested+hours*interval '1 hour') ripe from base b;

-- 가게에 보일 자라는 시간. days는 새로고침하기 전의 화면이 읽는다.
do $$
declare
 def text:=pg_get_functiondef('public.orchard_grove()'::regprocedure);
 was text:=$q$'days',days,'hours',hours$q$;
 now_ text:=$q$'days',ceil(grow_hours/24.0),'grow',grow_hours,'hours',hours$q$;
begin
 if position(now_ in def)>0 then return; end if;
 if cardinality(string_to_array(def,was))<>2 then raise exception 'unexpected orchard_grove'; end if;
 execute replace(def,was,now_);
end $$;

commit;
