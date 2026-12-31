-- 사건의 이름(0), 결과(1), 할 일(3)만 바꾼다. 이미 고친 글은 그대로 둔다.
do $do$
declare r record; t text;
begin
 for r in select * from (values
  ('wind',4,0,'톱니','저울'),
  ('tree',4,0,'잎맥','뿌리 물길'),
  ('tree',4,3,'별에서 다음 잎까지 이어 그으세요','별에서 다음 그림까지 이어 그으세요'),
  ('snow',4,0,'썰매','썰매 짐함'),
  ('wreck',4,0,'선창 자물쇠','화물칸 자물쇠'),
  ('wreck',4,1,'물결이 빠지고 선창의 걸쇠가 풀린다.','물결이 빠지고 화물칸의 걸쇠가 풀린다.'),
  ('wreck',11,0,'선창 낚시','화물칸 낚시'),
  ('cape',1,0,'무적','안개 나팔'),
  ('train',2,0,'기적','기차 기적'),
  ('train',4,0,'신호기','발판'),
  ('tea',2,0,'차선','찻솔'),
  ('tea',4,0,'대통','대나무통'),
  ('pagoda',2,0,'발','대나무 발'),
  ('mush',4,0,'균사','포자 길'),
  ('ice',4,0,'결빙석','얼음 바위'),
  ('ice',4,1,'따뜻해진 결빙석이 갈라지며 틈이 생긴다.','따뜻해진 얼음 바위가 갈라지며 틈이 생긴다.'),
  ('hill',10,1,'문틈으로 양털 한 줌이 굴러온다. 양털을 따라 어미를 찾는다.','열린 문 앞에 어미 양이 서 있다.'),
  ('tea',1,1,'물이 끓어 뚜껑이 들썩인다.','주전자에서 찻잔으로 차가 흐른다.')
 ) as w(place,i,j,old,new) loop
  select c.events->r.i->>r.j into t from public.content_landmark_events c where c.place=r.place for update;
  if t is null or t not in (r.old,r.new) then
   raise exception '사건의 글이 예상과 다르다: % % %',r.place,r.i,r.j;
  end if;
  update public.content_landmark_events set events=jsonb_set(events,array[r.i::text,r.j::text],to_jsonb(r.new))
   where place=r.place and t<>r.new;
 end loop;
end $do$;
