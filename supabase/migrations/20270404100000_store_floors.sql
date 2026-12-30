-- 백화점의 새 층 셋(지하 식품관, 2층, 3층)을 함께 다니는 사람이 아는 곳에 더한다. 두 번 실행해도 된다.
-- 플레이어의 물건, 기록, 블록은 건드리지 않는다.
begin;
insert into public.content_mate_maps (map,place,name,see) values
  ('down_depart','talk-down','백화점','분수, 샹들리에, 향수와 보석, 에스컬레이터'),
  ('down_depart_b1','talk-down','지하 식품관','빵 굽는 화덕, 과일 산, 과자 유리병 벽'),
  ('down_depart_2f','talk-down','백화점 2층','옷걸이, 거울, 작은 무대, 난간 너머 분수'),
  ('down_depart_3f','talk-down','백화점 3층','장난감 기차, 인형 산, 그림책, 견본 방'),
  ('down_roof','talk-down','백화점 옥상','회전목마, 연못과 돌다리, 온실 찻집, 장미 길, 망원경')
on conflict (map) do update set place=excluded.place, name=excluded.name, see=excluded.see;
update public.content_mate_places as p
set maps = p.maps || (select array_agg(f.map order by f.n) from unnest(array['down_depart_b1','down_depart_2f','down_depart_3f']) with ordinality as f(map,n) where f.map <> all(p.maps))
where p.id='talk-down' and not p.maps @> array['down_depart_b1','down_depart_2f','down_depart_3f'];
commit;
