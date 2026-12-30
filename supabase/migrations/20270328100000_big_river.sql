-- 강변 한 장(92×84). 옛 세 맵(산책로, 선착장, 다리 밑)을 cityriver 하나로 합치고 등불, 수레 여섯, 새 도장을 더한다. 두 번 실행해도 된다.
-- 사람이 놓은 블록이 옛 맵이나 새로 막히는 칸에 있으면 멈춘다. 플레이어의 물건과 기록은 지우지 않는다.
begin;
set local lock_timeout = '5s';
do $$
begin
  if exists (select 1 from public.blocks where map in ('riverdock','riverbridge')) then
    raise exception '이전 맵에 놓인 블록이 있습니다. 자리를 먼저 확인하세요.';
  end if;
end $$;

-- 옛 맵에 있던 사람과 떨어진 물건은 다리 앞 마당 (32, 56)으로 옮긴다. 옛 산책로(cityriver)의 자리는 첫 실행 때만 옮긴다.
update public.profiles set map='cityriver', x=32, y=56
where map in ('riverdock','riverbridge')
   or (map='cityriver' and not exists (select 1 from public.map_closed_rows where map='cityriver' and y=83));
update public.ground_items set map='cityriver', x=32, y=56
where map in ('riverdock','riverbridge')
   or (map='cityriver' and not exists (select 1 from public.map_closed_rows where map='cityriver' and y=83));

delete from public.map_closed_rows where map in ('cityriver','riverdock','riverbridge');
insert into public.map_closed_rows (map,y,cells) values
  ('cityriver', 0, '11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111'),
  ('cityriver', 1, '11111111111111111111111111101111111111111111111110000000000111111111111111111111111111111111'),
  ('cityriver', 2, '11111111111111111111111111101111111100111111111100000001100111111111111111111111111111111111'),
  ('cityriver', 3, '11111111111111111111111111000000000001111111111000000000000111111111111111111111111111111111'),
  ('cityriver', 4, '111111111111111111111111111011000010011111111111000tt000001111111111011111100111111111111111'),
  ('cityriver', 5, '11101011001111111111101111111100000011111111111100011100000111111100001110001111111111111111'),
  ('cityriver', 6, '111000100000001111110011111111000000011111111111110tt001101111111110011110000111111111111111'),
  ('cityriver', 7, '11100100010111111110000011101000001001111111111100000000000111111100011110001011111111111111'),
  ('cityriver', 8, '10100010000000011100010100000000000011111111111111100000101111111110011100000011101111111111'),
  ('cityriver', 9, '100100000000000000000000000000000011011111111111000tt010011111111111000001110000000011111111'),
  ('cityriver', 10, '10001000000000000000000000000000000001111111111011011100111111111111000010000000000111111111'),
  ('cityriver', 11, '100000000000000000000000000000000000011111111100000tt001111111111111100010110100010111111111'),
  ('cityriver', 12, '10000000100010010001100000101000000001111111111100100001111111111111100010110100010111111001'),
  ('cityriver', 13, '11100000000001011111110000001000000001111111111100100001111111111111100000000101110011111001'),
  ('cityriver', 14, '11010011000011001111100011001100001001111111111110100011111111111110000100111001110011110011'),
  ('cityriver', 15, '10000000100010011111101011101100000111111111111110100011111111111111000000000001111011100001'),
  ('cityriver', 16, '10000010010111011111111011100000000001111111101100100101111111011000011100001010001000011001'),
  ('cityriver', 17, '10100000011111011111000011001000001100111100000100000001111111000010100000000100001100000011'),
  ('cityriver', 18, '100000000010100011110011111001000000100111000100110000011111110011101000tttt0010000110010001'),
  ('cityriver', 19, '10010000000001010000101111100100001000001000010011001001111111110001000111111101001110000111'),
  ('cityriver', 20, '10000000110100110001111111101100000000000001000000100000tttt11t001000000tttt0000000000000011'),
  ('cityriver', 21, '10000000000010000000001110111100000000000000000000000000000t11t00000000000000000000000000111'),
  ('cityriver', 22, '10100000000000000000000000000000000000000000000000000000000t11t0000000000000000000011t111111'),
  ('cityriver', 23, '11010000000000000000000000000000001011100011111111100100010111110000110100001111111111111111'),
  ('cityriver', 24, '10000000000000000000000000000000000001010011111111111101001111000110010000000011111111111111'),
  ('cityriver', 25, '111000001001010tttt01000010101000000000100111111111110001011111000001101000t1t1t111111111111'),
  ('cityriver', 26, '110000000100100111100100101000000010100000111111111110001111111110111100000t1t11111111111111'),
  ('cityriver', 27, '111100010111000tttt0100100000100000010111111111111111111111111111111110010011111111111111111'),
  ('cityriver', 28, '111001111111000000000011111011tttt1111111111111111111111111111111111100110011111111111111111'),
  ('cityriver', 29, '11111111111100000000000111111111111111111111111111011111111111111111111110011111111111111111'),
  ('cityriver', 30, '111111111111110000001111111111tttt1111111111111111111111111111111111111110011111111111111111'),
  ('cityriver', 31, '111111111111111111111111111111tttt1111111111111111111111111111111111111100011111111111111111'),
  ('cityriver', 32, '11111111111111111111111111111111111111111111111111111111111111111111111100001111111111111111'),
  ('cityriver', 33, '111111111111111111111111111111tttt1111111111111111111111111111111111111100001111111111111111'),
  ('cityriver', 34, '111111111111111111111111111111tttt1111111111111111111111111111111111111100001111111111011111'),
  ('cityriver', 35, '11111111111111111111111111111111111111111111111111111111111111111111111111111111111111011111'),
  ('cityriver', 36, '111111111111111111111111111111tttt1111111111111111111111111111111111111111111111111111011111'),
  ('cityriver', 37, '11111111111111111111111111111111111111111111111111111111111111111111111111111111111111011111'),
  ('cityriver', 38, '1111111111111111111111111111111tt11111111111111111111111111111111111111111111111111111011111'),
  ('cityriver', 39, '11111111111111111111111111111110011111111111111111111111111111111111111111111111111111111111'),
  ('cityriver', 40, '1111111111111111111111111111111tt11111111111111111111111111111111111111111111111110001111111'),
  ('cityriver', 41, '11111111111111111111111111111111111111111111111111111111111111111111111111111111111001111111'),
  ('cityriver', 42, '111111111111111111111111111111tttt1111111111111111111111111111111111111111111111111001111111'),
  ('cityriver', 43, '11111111111111111111111111111111111111111111111111111111111111111111111111111111111001111111'),
  ('cityriver', 44, '111111111111111111111111111111tttt1111111111111111111111111111111111111111111111111001111111'),
  ('cityriver', 45, '111111111111111111111111111111tttt1111111111111111111111111111111111111111111111111001111111'),
  ('cityriver', 46, '11111111111111100000011111111111111111111111111111111111111111111111111111111111111001111111'),
  ('cityriver', 47, '111111111111111000000111111111tttt1111111111111111111111111111111111111111111111111001111111'),
  ('cityriver', 48, '11111111111111tttttttt11111111tttt1111111111101010111111111011011111111111111111111001111111'),
  ('cityriver', 49, '11111111111111111111111111111111111111111110000000001111100000000111111011111111110000111111'),
  ('cityriver', 50, '10000000000000tttttttt00000000tttt0000000000000000000000000000000000000011111000000000000111'),
  ('cityriver', 51, '10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000111'),
  ('cityriver', 52, '10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000111'),
  ('cityriver', 53, '10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000111'),
  ('cityriver', 54, '10100011001000110010001100100000000111110010001100000011001000110010001100100011001000000111'),
  ('cityriver', 55, '11111000000100000000000101101100000111111000001000010111110101110110111101011000100011111111'),
  ('cityriver', 56, '11111001000000000001100000000000000111110000000000001100000000000000010011011110010011111001'),
  ('cityriver', 57, '11111000000001000000001001100000000111110110011001101100000000000000000000011000000011111101'),
  ('cityriver', 58, '11111000010000000000000011000000000111110000000000001100000000000000001101111110101011111001'),
  ('cityriver', 59, '11111000000000000010000000000000000000101000001000010000000000000000000100111111000011111001'),
  ('cityriver', 60, '11111000000010011000000011110000000000000000000000000001000000000000001111111111010011111101'),
  ('cityriver', 61, '11111000000000000000000011110000000000000110011001101100000000000010011111111111111100000001'),
  ('cityriver', 62, '11111000010000100000000011110000000011000000000000000000000000000000011111111111111000000011'),
  ('cityriver', 63, '11111000000000000100100011110000000001101000001000011100010000000000011111111111111010000001'),
  ('cityriver', 64, '11111000000000000000000011110000000100010000000000000100000000000000001111111111111100000001'),
  ('cityriver', 65, '11111000000100110011000111100000001000000100000100000000000000000000011111111111111100100011'),
  ('cityriver', 66, '11111010001111000111101111101100001001000000100000100000000000100000111111111111111110000001'),
  ('cityriver', 67, '11111000011110011111111111101100001011100011000010000100000000000000001111111111111100000001'),
  ('cityriver', 68, '11111000011110000111111100000000000111001100000010000000000000000000011111111111111001100011'),
  ('cityriver', 69, '11111000110000000011011000000000000010001110001111100101000100000000001111111111111100000001'),
  ('cityriver', 70, '11111000010000000000000000001000000110011110010010000100000000001000010111111111110001100001'),
  ('cityriver', 71, '11111000000000100000000001011100000000111111110100000101000110100010010111111001000100000001'),
  ('cityriver', 72, '11111010000000110000000000111000000001100110100000000010010100101011010111101100000110000101'),
  ('cityriver', 73, '11111000000001110111100001111000000000000000110000000001100011110010000001001011101100000011'),
  ('cityriver', 74, '11111000100001010111111111111100001100101010001001000011100000100100110011001001000010000001'),
  ('cityriver', 75, '11111000010000000111110011111100001110001010011111000001101000000010000100010000000000000111'),
  ('cityriver', 76, '11111000000000000111100011111000000000000011111000000000000000000000010100110000000000001001'),
  ('cityriver', 77, '11111000001100000000000001111000000000000000000000000000000000000000000000000000000000100001'),
  ('cityriver', 78, '11111010001101100000010000000100001000000000000000000000000100000000000000000000001000000001'),
  ('cityriver', 79, '11111000011101111000111000000000001010001000000001001010011000001010000000000000000010001101'),
  ('cityriver', 80, '11000000111111111111111010000000000100011100001101001101101000100100001000110001001000001111'),
  ('cityriver', 81, '11010000011111111111111110001111111100110000111101110000000110011100101000010001100000100001'),
  ('cityriver', 82, '11111010001111111111111111111111111100100000001000000111101100111111100101111111111110010111'),
  ('cityriver', 83, '11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111');
-- 없앤 맵은 한 줄로 모두 막는다. 줄이 하나도 없는 맵은 모든 칸이 열린 것으로 보기 때문이다.
insert into public.map_closed_rows (map,y,cells) values ('riverdock',0,'1'), ('riverbridge',0,'1');

do $$
begin
  if exists (select 1 from public.blocks b where b.map='cityriver' and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) then
    raise exception '새 강변의 금지 칸에 블록이 있습니다.';
  end if;
end $$;

-- 등불: 사람마다 마지막 하나. 밤 하나는 그날 18시부터 다음 날 5시까지(한국 시각)이고 때는 서버가 잰다.
create table if not exists public.river_lanterns (
  player uuid primary key references public.profiles (id) on delete cascade,
  tint smallint not null check (tint between 0 and 3),
  at timestamptz not null default now()
);
create index if not exists river_lanterns_at on public.river_lanterns (at desc);
comment on table public.river_lanterns is '강변의 등불. 사람마다 마지막으로 띄운 것 하나(빛깔 0~3, 띄운 때). 읽고 쓰는 것은 river_lanterns_tonight, river_lantern_launch로만 한다.';
alter table public.river_lanterns enable row level security;
revoke all on public.river_lanterns from public, anon, authenticated;

-- 지금 밤이 시작한 때. 등불을 띄우는 때가 아니면 null (속 함수)
create or replace function public.river_night(moment timestamptz)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select case when extract(hour from moment at time zone 'Asia/Seoul') between 5 and 17 then null
    else (date_trunc('day', (moment at time zone 'Asia/Seoul') - interval '5 hours') + interval '18 hours') at time zone 'Asia/Seoul' end;
$$;

create or replace function public.river_lanterns_tonight()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  night timestamptz := public.river_night(now());
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  if night is null then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', q.player, 'tint', q.tint, 'at', q.at, 'name', q.nickname) order by q.at, q.player)
    from (
      -- 화면은 서른까지만 그린다. 내 것은 늘 넣는다
      select l.player, l.tint, l.at, p.nickname
      from public.river_lanterns as l join public.profiles as p on p.id = l.player
      where l.at >= night
      order by (l.player = auth.uid()) desc, l.at desc
      limit 30
    ) as q
  ), '[]'::jsonb);
end;
$$;

create or replace function public.river_lantern_launch(tint integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  night timestamptz := public.river_night(now());
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if river_lantern_launch.tint is null or river_lantern_launch.tint not between 0 and 3 then
    raise exception 'unknown tint';
  end if;
  if not exists (select 1 from public.profiles as p where p.id = me and p.map = 'cityriver') then
    raise exception 'not here';
  end if;
  if night is null then
    raise exception 'not now';
  end if;
  insert into public.river_lanterns as l (player, tint, at) values (me, river_lantern_launch.tint, now())
    on conflict on constraint river_lanterns_pkey do update set tint = excluded.tint, at = excluded.at where l.at < night;
  if not found then
    raise exception 'already tonight';
  end if;
  return public.river_lanterns_tonight();
end;
$$;
revoke all on function public.river_night(timestamptz), public.river_lanterns_tonight(), public.river_lantern_launch(integer) from public, anon, authenticated;
grant execute on function public.river_lanterns_tonight(), public.river_lantern_launch(integer) to authenticated;

-- 도장: 옛 둘은 맵과 체험 이름만 바꾸고 새 다섯을 더한다. 받은 도장은 그대로다.
update public.city_stamps set maps=array['cityriver'] where id in ('river-boat','river-fish');
update public.city_stamps set acts=array['fish:cityriver'] where id='river-fish';
insert into public.city_stamps (id,name,zone,maps,acts,fish,art,sort,enabled) values
  ('river-bike', '강변 자전거', 'cityriver', array['cityriver'], array['river-bike'], false, 30, 122, true),
  ('river-lantern', '강 위의 등불', 'cityriver', array['cityriver'], array['river-lantern'], false, 31, 124, true),
  ('river-skip', '물수제비', 'cityriver', array['cityriver'], array['river-skip'], false, 32, 126, true),
  ('river-kite', '연', 'cityriver', array['cityriver'], array['river-kite'], false, 33, 128, true),
  ('river-scope', '등대 망원경', 'cityriver', array['river_light'], array['river-scope'], false, 34, 129, true)
on conflict (id) do update set name=excluded.name, zone=excluded.zone, maps=excluded.maps, acts=excluded.acts,
  fish=excluded.fish, art=excluded.art, sort=excluded.sort;
insert into public.city_fish_catches (player, map, at)
  select c.player, 'cityriver', c.at from public.city_fish_catches as c where c.map='riverbridge'
on conflict (player, map) do nothing;

-- 낚시: 다리 밑의 물고기를 나무 낚시 다리로
insert into public.fish_places (fish, map, slot) select fish, 'cityriver', slot from public.fish_places where map='riverbridge' on conflict do nothing;
delete from public.fish_spots where map in ('cityriver','riverbridge');
insert into public.fish_spots (map,x0,y0,x1,y1,water,enabled) values ('cityriver',69,32,78,37,'fresh',true);
delete from public.fish_places where map='riverbridge';

-- 야시장 수레 여섯. 이미 있는 줄은 그대로 두므로 관리 화면에서 고친 값이 되돌아가지 않는다.
insert into public.content_stalls (id, name, map, npc_id, sort) values
  ('rv-pojang', '포장마차', 'cityriver', null, 11),
  ('rv-bread', '붕어빵 수레', 'cityriver', null, 12),
  ('rv-cotton', '솜사탕 수레', 'cityriver', null, 13),
  ('rv-noodle', '국수 수레', 'cityriver', null, 14),
  ('rv-snack', '간식 수레', 'cityriver', null, 15),
  ('rv-mandu', '만두 수레', 'cityriver', null, 16)
on conflict (id) do nothing;
insert into public.content_stall_items (id, stall, food, price, sort) values
  ('rv-pojang:st_fishcake', 'rv-pojang', 'st_fishcake', 700, 1),
  ('rv-pojang:st_tteokbokki', 'rv-pojang', 'st_tteokbokki', 1800, 2),
  ('rv-pojang:st_sundae', 'rv-pojang', 'st_sundae', 900, 3),
  ('rv-bread:st_fishbread', 'rv-bread', 'st_fishbread', 600, 1),
  ('rv-bread:st_hotteok', 'rv-bread', 'st_hotteok', 700, 2),
  ('rv-bread:st_churros', 'rv-bread', 'st_churros', 800, 3),
  ('rv-cotton:st_cotton_pink', 'rv-cotton', 'st_cotton_pink', 900, 1),
  ('rv-cotton:st_cotton_sky', 'rv-cotton', 'st_cotton_sky', 1500, 2),
  ('rv-cotton:st_cotton_cloud', 'rv-cotton', 'st_cotton_cloud', 2500, 3),
  ('rv-noodle:st_janchi', 'rv-noodle', 'st_janchi', 1800, 1),
  ('rv-noodle:st_kalguksu', 'rv-noodle', 'st_kalguksu', 2200, 2),
  ('rv-snack:st_popcorn', 'rv-snack', 'st_popcorn', 700, 1),
  ('rv-snack:st_icecream', 'rv-snack', 'st_icecream', 800, 2),
  ('rv-mandu:st_mandu', 'rv-mandu', 'st_mandu', 900, 1),
  ('rv-mandu:st_hotdog', 'rv-mandu', 'st_hotdog', 1000, 2)
on conflict do nothing;
insert into public.content_stall_lines (id, stall, text) values
  ('rv-pojang:1', 'rv-pojang', '뜨거우니 천천히 드세요.'),
  ('rv-pojang:2', 'rv-pojang', '국물은 여기 있어요.'),
  ('rv-pojang:3', 'rv-pojang', '강바람이 차죠. 불 앞으로 오세요.'),
  ('rv-bread:1', 'rv-bread', '봉투가 뜨거워요. 끝을 잡으세요.'),
  ('rv-bread:2', 'rv-bread', '방금 구운 거예요.'),
  ('rv-bread:3', 'rv-bread', '꼬리까지 팥이 들었어요.'),
  ('rv-cotton:1', 'rv-cotton', '바람 부는 쪽은 등지고 드세요.'),
  ('rv-cotton:2', 'rv-cotton', '막대는 저 통에 넣으시면 됩니다.'),
  ('rv-cotton:3', 'rv-cotton', '오늘은 설탕이 잘 감기네요.'),
  ('rv-noodle:1', 'rv-noodle', '그릇은 그대로 두세요.'),
  ('rv-noodle:2', 'rv-noodle', '김치는 옆에 있어요.'),
  ('rv-noodle:3', 'rv-noodle', '면이 불기 전에 드세요.'),
  ('rv-snack:1', 'rv-snack', '흘려도 괜찮아요. 천천히 드세요.'),
  ('rv-snack:2', 'rv-snack', '휴지는 앞에 있어요.'),
  ('rv-snack:3', 'rv-snack', '방금 튀겼어요.'),
  ('rv-mandu:1', 'rv-mandu', '속이 뜨거워요.'),
  ('rv-mandu:2', 'rv-mandu', '간장은 왼쪽 병이에요.'),
  ('rv-mandu:3', 'rv-mandu', '한 판 새로 찌는 중이에요.')
on conflict (id) do nothing;

-- 도감의 맛본 음식: 여러 가게에서 파는 음식도 한 줄(차례가 앞선 가게)만 낸다.
create or replace function public.taste_book()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', q.food, 'stall', q.stall, 'place', q.place, 'count', q.count)
      || case when q.tasted then jsonb_build_object('name', q.name) else '{}'::jsonb end
      order by q.stall_sort, q.stall, q.sort, q.item)
    from (
      select distinct on (f.id) f.id as food, f.name, s.id as stall, s.name as place, s.sort as stall_sort, i.sort, i.id as item,
        coalesce(t.count, 0) as count, t.player is not null as tasted
      from public.content_stall_items as i
      join public.content_stalls as s on s.id = i.stall
      join public.foods as f on f.id = i.food
      left join public.player_tastes as t on t.player = me and t.food = i.food
      where (i.enabled and s.enabled) or t.player is not null
      order by f.id, (i.enabled and s.enabled) desc, s.sort, s.id, i.sort, i.id
    ) as q
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.taste_book() from public, anon, authenticated;
grant execute on function public.taste_book() to authenticated;

-- 사람 자리와 그 자리를 말하는 글
update public.content_npcs n set maps=array['cityriver'], place=p.place
from (values ('angler','강변 나무 낚시 다리'), ('walker','강변 물가 산책로')) p(id,place)
where n.id=p.id and (n.maps, n.place) is distinct from (array['cityriver'], p.place);
update public.content_npc_cards set persona=replace(persona, '큰 돌다리 동쪽의 돌 둔치에', '강변의 나무 낚시 다리에') where npc_id='angler' and position('큰 돌다리 동쪽의 돌 둔치에' in persona)>0;
update public.content_npc_cards set stage0=replace(stage0, '둔치의 모습', '낚시 다리의 모습') where npc_id='angler' and position('둔치의 모습' in stage0)>0;
update public.content_npc_cards set special_rules=replace(special_rules, '큰 돌다리 밑 돌 둔치는', '강변의 나무 낚시 다리는') where npc_id='angler' and position('큰 돌다리 밑 돌 둔치는' in special_rules)>0;
update public.content_npc_cards set special_rules=replace(special_rules, '둔치는 큰 돌다리의 동쪽 물가에 있고 넓적한 돌이 깔려 있으며 바로 앞이 강이다. 강을 따라 서쪽으로 가면 선착장과 둑 위 산책로가 있다.', '낚시 다리는 강 북쪽 언덕 아래에서 강으로 뻗은 나무다리이고 삼면이 강이다. 서쪽에는 물레방앗간과 큰 돌다리가, 동쪽에는 선착장과 등대가 있다.') where npc_id='angler' and position('둔치는 큰 돌다리의 동쪽 물가에 있고 넓적한 돌이 깔려 있으며 바로 앞이 강이다. 강을 따라 서쪽으로 가면 선착장과 둑 위 산책로가 있다.' in special_rules)>0;
update public.content_npc_cards set persona=replace(persona, '강변 둑 위 산책로를', '강변 물가 산책로를') where npc_id='walker' and position('강변 둑 위 산책로를' in persona)>0;
update public.content_npc_cards set persona=replace(persona, '다시 둑으로 올라와', '다시 산책로로 올라와') where npc_id='walker' and position('다시 둑으로 올라와' in persona)>0;
update public.content_npc_cards set special_rules=replace(special_rules, '강변 둑 위 산책로는', '강변 물가 산책로는') where npc_id='walker' and position('강변 둑 위 산책로는' in special_rules)>0;
update public.content_npc_cards set special_rules=replace(special_rules, '산책로는 둑 위에 있고 아래로 잔디 비탈과 돌계단 셋, 물가의 자전거길이 있으며 북쪽이 강이다. 산책로 곁에는 강변 카페와 테라스, 연 날리는 자리가 있다. 강을 따라가면 선착장과 큰 돌다리가 있다.', '산책로는 강의 남쪽 물가에 있고 곁에 자전거길과 돌계단이 있으며 북쪽이 강이다. 가까이에 큰 돌다리와 야시장, 연 날리는 들판이 있다. 동쪽으로 가면 강변 카페와 선착장, 등대가 있다.') where npc_id='walker' and position('산책로는 둑 위에 있고 아래로 잔디 비탈과 돌계단 셋, 물가의 자전거길이 있으며 북쪽이 강이다. 산책로 곁에는 강변 카페와 테라스, 연 날리는 자리가 있다. 강을 따라가면 선착장과 큰 돌다리가 있다.' in special_rules)>0;
update public.content_npc_cards set special_rules=replace(special_rules, '둑 위 산책로와 강변 카페, 큰 돌다리가 있다', '물가 산책로와 강변 카페, 등대, 큰 돌다리가 있다') where npc_id='ticketclerk' and position('둑 위 산책로와 강변 카페, 큰 돌다리가 있다' in special_rules)>0;
update public.content_npc_cards set persona=replace(persona, '둑 위 산책로 곁의', '물가 산책로 곁의') where npc_id='rivercafe' and position('둑 위 산책로 곁의' in persona)>0;
update public.content_npc_cards set special_rules=replace(special_rules, '밖은 둑 위 산책로이고 아래로 잔디 비탈과 돌계단, 물가의 자전거길이 있다. 강가에는 선착장과 큰 돌다리도 있다.', '밖은 물가 산책로와 자전거길이다. 강가에는 선착장과 등대, 큰 돌다리도 있다.') where npc_id='rivercafe' and position('밖은 둑 위 산책로이고 아래로 잔디 비탈과 돌계단, 물가의 자전거길이 있다. 강가에는 선착장과 큰 돌다리도 있다.' in special_rules)>0;
update public.content_npc_topics set text=replace(text, '둔치의 돌이', '낚시 다리의 널빤지가') where id='an_l05' and position('둔치의 돌이' in text)>0;
update public.content_npc_topics set text=replace(text, '둔치 돌의 넓이', '낚시 다리의 길이') where id='an_n03' and position('둔치 돌의 넓이' in text)>0;
update public.content_npc_topics set text=replace(text, '둑 위에서', '돌다리 위에서') where id='wk_l01' and position('둑 위에서' in text)>0;
update public.content_npc_topics set text=replace(text, '둑에 길게', '산책로에 길게') where id='wk_l11' and position('둑에 길게' in text)>0;
update public.content_npc_topics set text=replace(text, '둑길의 폭', '산책로의 폭') where id='wk_n03' and position('둑길의 폭' in text)>0;
update public.content_lines set text=replace(text, '이 둔치가', '이 낚시 다리가') where id='angler.acquaint' and position('이 둔치가' in text)>0;
update public.content_lines set text=replace(text, '이 둔치가', '이 낚시 다리가') where id='angler.always.2' and position('이 둔치가' in text)>0;
update public.content_lines set text=replace(text, '둑 위에서', '돌다리 위에서') where id='walker.always.5' and position('둑 위에서' in text)>0;
update public.content_lines set text=replace(text, '둑에 풀이', '강가에 풀이') where id='walker.spring' and position('둑에 풀이' in text)>0;
update public.content_mate_lines set text=replace(text, '둑 위가', '산책로가') where id='talk.river.sida.2' and position('둑 위가' in text)>0;
update public.content_lines set text=replace(text, '둑길', '강변길') where id like 'walker.%' and position('둑길' in text)>0;
update public.content_mate_lines set text=replace(text, '둑길', '강변길') where place in ('river','talk-river') and position('둑길' in text)>0;

-- 함께 다니는 사람: 맵 이름과 하고 싶은 일
update public.content_mate_places set maps=array['cityriver'] where id in ('river','boat');
update public.content_mate_places set maps=array['cityriver','river_ticket','river_boathouse','river_mill','river_light'] where id='talk-river';
delete from public.content_mate_maps where map in ('riverdock','riverbridge');
insert into public.content_mate_maps (map,place,name,see) values
  ('cityriver','talk-river','강변','큰 돌다리, 야시장, 음악 분수, 유람선, 등대, 물레방아, 야영장, 억새밭'),
  ('river_boathouse','talk-river','배 창고','매달린 배, 노 걸이, 밧줄 더미'),
  ('river_mill','talk-river','물레방앗간','맞물려 도는 톱니, 맷돌, 밀가루 자루'),
  ('river_light','talk-river','등대','나선 계단, 큰 등, 망원경')
on conflict (map) do update set place=excluded.place, name=excluded.name, see=excluded.see;
update public.content_mate_wishes set map='cityriver', name='유람선 타기' where id='riverdock.1';
update public.content_mate_wishes set map='cityriver', name='낚시 다리에서 낚시하기', acts=array['fish:cityriver'] where id='riverbridge.1';
update public.content_mate_wishes set map='cityriver', enabled=false where id in ('riverdock.2','riverbridge.2');
insert into public.content_mate_wishes (id,map,name,acts,kind,sort) values
  ('cityriver.2','cityriver','자전거 타기',array['river-bike'],'ride',2),
  ('cityriver.3','cityriver','등불 띄우기',array['river-lantern'],'play',3),
  ('cityriver.4','cityriver','물수제비 뜨기',array['river-skip'],'play',4),
  ('cityriver.5','cityriver','연 날리기',array['river-kite'],'play',5),
  ('river_light.1','river_light','망원경으로 강 보기',array['river-scope'],'scope',1)
on conflict (id) do update set map=excluded.map, name=excluded.name, acts=excluded.acts, kind=excluded.kind, sort=excluded.sort;

-- AI가 읽는 마을 설명의 강변 줄. 정한 줄이 있을 때만 바꾼다. version은 트리거가 올린다.
update public.content_ai_texts set text=replace(text, '- 강변: 둑 위 산책로와 강변 카페, 선착장의 매표소와 유람선, 큰 돌다리와 다리 밑 낚시 자리', '- 강변: 물가 산책로와 강변 카페, 선착장의 매표소와 유람선, 등대, 큰 돌다리와 나무 낚시 다리, 배 창고, 물레방앗간, 강 가운데의 음악 분수, 수레가 모인 야시장'), updated_at=now()
where key='world' and position('- 강변: 둑 위 산책로와 강변 카페, 선착장의 매표소와 유람선, 큰 돌다리와 다리 밑 낚시 자리' in text)>0;

notify pgrst, 'reload schema';
commit;
