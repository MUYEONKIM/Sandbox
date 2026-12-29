-- 지역 동료를 껐을 때는 이전에 이긴 사람의 야영지에도 소품을 놓지 않는다.
create or replace function public.camp_things()
returns text[] language sql stable security definer set search_path = '' as $$
  select array(
    select g.id from public.content_plain_regions g
    join public.player_plains p on p.player = auth.uid() and p.beaten ? g.id
    where public.run_setting('people',0)=1 and g.enabled and g.run order by g.sort
  );
$$;
revoke all on function public.camp_things() from public, anon, authenticated;
grant execute on function public.camp_things() to authenticated;
