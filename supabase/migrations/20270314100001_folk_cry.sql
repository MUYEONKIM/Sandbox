-- 지역 동료 열넷이 큰 기술을 쓸 때 외치는 말, 한 사람에 둘. 여러 번 돌려도 같다.
begin;
set local lock_timeout='5s';

insert into public.content_trip_lines as l (id,who,slot,region,text) values
('shepherd.cry1','shepherd','cry','plain','서른한 마리, 출발!'),
('shepherd.cry2','shepherd','cry','plain','얘들아, 이리 와!'),
('trapper.cry1','trapper','cry','plain','덫은 제가 거둬요.'),
('trapper.cry2','trapper','cry','plain','이제 다 풀렸어요.'),
('lamplighter.cry1','lamplighter','cry','plain','길을 밝힐게요.'),
('lamplighter.cry2','lamplighter','cry','plain','등 하나 더 켤게요.'),
('watcher.cry1','watcher','cry','plain','망루에서 다 봤어요.'),
('watcher.cry2','watcher','cry','plain','네 발이면 되겠죠.'),
('mirrorkeeper.cry1','mirrorkeeper','cry','plain','일곱 면에 다 비쳐요.'),
('mirrorkeeper.cry2','mirrorkeeper','cry','plain','거울을 보세요.'),
('rosekeeper.cry1','rosekeeper','cry','plain','활짝 피었어요!'),
('rosekeeper.cry2','rosekeeper','cry','plain','오늘 핀 거예요!'),
('ringsmith.cry1','ringsmith','cry','plain','다시 돌아요.'),
('ringsmith.cry2','ringsmith','cry','plain','맞물렸어요, 지금!'),
('duneguide.cry1','duneguide','cry','plain','건널 때입니다.'),
('duneguide.cry2','duneguide','cry','plain','발자국을 따르십시오.'),
('cavepainter.cry1','cavepainter','cry','plain','벽에서 나와!'),
('cavepainter.cry2','cavepainter','cry','plain','달려!'),
('letterdiver.cry1','letterdiver','cry','plain','답장이 왔어요!'),
('letterdiver.cry2','letterdiver','cry','plain','한꺼번에 밀려온대요!'),
('eggkeeper.cry1','eggkeeper','cry','plain','내 뒤에 있어라.'),
('eggkeeper.cry2','eggkeeper','cry','plain','한 걸음이면 된다.'),
('glassblower.cry1','glassblower','cry','plain','가마를 엽니다!'),
('glassblower.cry2','glassblower','cry','plain','하하, 불꽃이 핍니다!'),
('gatekeeper.cry1','gatekeeper','cry','plain','문 열었어요.'),
('gatekeeper.cry2','gatekeeper','cry','plain','오늘은 안 닫아요.'),
('namekeeper.cry1','namekeeper','cry','plain','이름을 부를게요.'),
('namekeeper.cry2','namekeeper','cry','plain','일어나요, 같이 가요.')
on conflict (id) do update set text=excluded.text,enabled=true where (l.text,l.enabled) is distinct from (excluded.text,true);

commit;
