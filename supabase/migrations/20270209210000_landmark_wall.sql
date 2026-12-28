-- 한 사람이 남긴 손도장은 가장 최근의 모양과 색만 공개한다.
create table if not exists public.player_landmark_prints(
  player uuid primary key references public.profiles(id) on delete cascade,
  shape smallint not null check (shape between 0 and 3),
  pigment smallint not null check (pigment between 0 and 5)
);
alter table public.player_landmark_prints enable row level security;
revoke all on public.player_landmark_prints from public, anon, authenticated;

create or replace function public.landmark_wall(p_shape integer default null, p_pigment integer default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
begin
  if not exists(select from public.profiles p join public.content_landmark_events c on p.map=any(c.rooms)
    where p.id=v_me and c.place='old' and c.enabled) then return null; end if;
  if p_shape is not null or p_pigment is not null then
    if p_shape is null or p_shape not between 0 and 3 or p_pigment is null or p_pigment not between 0 and 5 then return null; end if;
    insert into public.player_landmark_prints(player,shape,pigment) values(v_me,p_shape,p_pigment)
      on conflict(player) do update set shape=excluded.shape,pigment=excluded.pigment;
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_array(p.shape,p.pigment) order by p.mine desc,p.player),'[]'::jsonb)
    from (select h.shape,h.pigment,h.player,h.player=v_me as mine
      from public.player_landmark_prints h order by mine desc,h.player limit 24) p);
end $$;
revoke all on function public.landmark_wall(integer,integer) from public,anon;
grant execute on function public.landmark_wall(integer,integer) to authenticated;
