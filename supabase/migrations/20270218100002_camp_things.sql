-- 야영지에 놓을 물건을 위해 이긴 지역의 식별자만 돌려준다.
create or replace function public.camp_things()
returns text[] language sql stable security definer set search_path = '' as $$
  select array(
    select g.id from public.content_plain_regions g
    join public.player_plains p on p.player = auth.uid() and p.beaten ? g.id
    where g.enabled and g.run order by g.sort
  );
$$;
revoke all on function public.camp_things() from public, anon, authenticated;
grant execute on function public.camp_things() to authenticated;
