-- 챕터 원정 3부(8~10챕터)의 줄. 20270410100000_chapters_two.sql 뒤에 넣고, 장면은 20270411200000_chapters_three_text.sql(docs/agent/game/chapter.md).
-- 넣기만 해서는 챕터가 열리지 않는다. 화면을 배포한 뒤 select public.chapter_part(3,true); 끌 때는 select public.chapter_part(3,false); 플레이어의 기록은 그대로다.
-- 이 파일은 몇 번 돌려도 같고, 이미 켠 챕터를 끄지 않는다. 함수는 고치지 않는다.
do $$ begin
 if to_regprocedure('public.chapter_part(integer,boolean)') is null or (select count(*) from public.content_chapters where part=3 and no between 8 and 10)<>3 then
  raise exception 'put 20270410100000_chapters_two.sql first';
 end if;
end $$;

insert into public.content_settings(key,value,min_value,max_value,note) values
 ('chapter.shard_elite_8',7,0,20,'8챕터의 강적을 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_boss_8',8,0,20,'8챕터의 군주를 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_elite_9',7,0,20,'9챕터의 강적을 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_boss_9',8,0,20,'9챕터의 군주를 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_elite_10',10,0,20,'10챕터의 강적을 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_boss_10',11,0,20,'10챕터의 군주를 처음 이겼을 때 동료마다의 조각')
on conflict(key) do nothing;
insert into public.content_episodes(chapter,no,title,line,fights,turns,xp,before,after,known,bg,hints) values
 (8,1,'별이 떨어진 쪽','["달이 뜬 뼈 사막.", "모래에서 풍뎅이가 솟는다."]','[{"foes":["scarab","scarab"],"atk":170,"hp":60},{"foes":["jackal","scarab"],"atk":185,"hp":60}]',7,875,'{e8.1.a}','{ch3.1}',null,'land-bone','{}'::text[]),
 (8,2,'덮어 둔 우물','["사막 한가운데의 우물.", "누가 천으로 덮어 두었다."]','[{"foes":["jackal"],"atk":170,"hp":60},{"foes":["hoodsnake","scarab"],"atk":185,"hp":60}]',7,900,'{e8.2.a}','{e8.2.b}',null,'land-bone','{}'::text[]),
 (8,3,'칼잡이의 부탁','["신전으로 가는 모래 길.", "칼잡이가 가지 말라고 한다."]','[{"foes":["dustdevil"],"atk":170,"hp":60},{"foes":["dunerunner"],"atk":185,"hp":60}]',7,920,'{e8.3.a}','{e8.3.b}',null,'land-bone','{}'::text[]),
 (8,4,'꺼지는 모래','["밟으면 꺼지는 모래밭.", "발자국이 멀리 돌아간다."]','[{"foes":["jackal","jackal"],"atk":170,"hp":60},{"foes":["antlion"],"atk":185,"hp":60}]',7,945,'{e8.4.a}','{e8.4.b}',null,'land-bone','{}'::text[]),
 (8,5,'무덤의 왕','["모래에 묻힌 돌문.", "왕이 저를 부르라고 한다."]','[{"foes":["censer","scarab"],"atk":130,"hp":55},{"foes":["oldking"],"atk":220,"hp":60}]',9,965,'{e8.5.a}','{e8.5.b}',null,'land-bone',array['가','나']::text[]),
 (8,6,'채워진 물통','["사막의 빈 천막.", "물통이 다 비었다."]','[{"foes":["hoodsnake"],"atk":170,"hp":60},{"foes":["dustdevil","jackal"],"atk":185,"hp":60}]',7,990,'{e8.6.a}','{e8.6.b}',null,'camp-bone','{}'::text[]),
 (8,7,'줄 선 붕대','["신전 쪽으로 늘어선 줄.", "오래 움직이지 않았다."]','[{"foes":["wrapped","scarab"],"atk":160,"hp":45},{"foes":["censer","wrapped"],"atk":160,"hp":45},{"foes":["tombguard"],"atk":160,"hp":45}]',9,1015,'{e8.7.a}','{e8.7.b}',null,'land-bone','{}'::text[]),
 (8,8,'피리가 된 뼈','["구멍 뚫린 큰 뼈.", "바람이 불면 소리가 난다."]','[{"foes":["antlion","scarab"],"atk":160,"hp":45},{"foes":["dustdevil","hoodsnake"],"atk":160,"hp":45},{"foes":["sandworm"],"atk":160,"hp":45}]',9,1035,'{e8.8.a}','{e8.8.b}',null,'land-bone','{}'::text[]),
 (8,9,'뼈로 된 다리','["골짜기에 놓인 큰 등뼈.", "밟는 사람을 세는 거상."]','[{"foes":["tombguard","jackal"],"atk":160,"hp":45},{"foes":["dustdevil","censer"],"atk":160,"hp":45},{"foes":["bonecolossus"],"atk":160,"hp":45}]',9,1060,'{e8.9.a}','{e8.9.b}',null,'land-bone','{}'::text[]),
 (8,10,'문 앞의 물음','["달빛 아래의 신전.", "스핑크스가 문을 막는다."]','[{"foes":["wrapped","hoodsnake"],"atk":80,"hp":45},{"foes":["tombguard","antlion"],"atk":80,"hp":45},{"foes":["sphinx"],"atk":170,"hp":60}]',13,1085,'{e8.10.a}','{duneguide.1}','{e8.10.b}','land-bone',array['가','나']::text[]),
 (9,1,'신전 밑의 굴','["신전에서 이어진 굴.", "바위에는 발자국이 없다."]','[{"foes":["cricket","cricket"],"atk":170,"hp":60},{"foes":["wormveil"],"atk":185,"hp":60}]',7,1110,'{e9.1.a}','{e9.1.b}',null,'land-cave','{}'::text[]),
 (9,2,'대답하는 벽','["메아리가 울리는 굴.", "부르면 대답이 돌아온다."]','[{"foes":["olm","cricket"],"atk":170,"hp":60},{"foes":["chanter"],"atk":185,"hp":60}]',7,1135,'{e9.2.a}','{e9.2.b}',null,'land-cave','{}'::text[]),
 (9,3,'걸어 나온 들소','["들소를 그린 벽 앞.", "그림이 벽에서 나왔다."]','[{"foes":["torchman"],"atk":170,"hp":60},{"foes":["aurochs"],"atk":185,"hp":60}]',7,1160,'{e9.3.a}','{e9.3.b}',null,'land-cave','{}'::text[]),
 (9,4,'막 꺼진 등잔','["등잔이 놓인 갈림길.", "하나에서 연기가 난다."]','[{"foes":["whipspider"],"atk":170,"hp":60},{"foes":["cricket","wormveil"],"atk":185,"hp":60}]',7,1185,'{e9.4.a}','{e9.4.b}',null,'land-cave','{}'::text[]),
 (9,5,'검치호의 길목','["하나뿐인 좁은 길.", "검치호가 누워 있다."]','[{"foes":["olm","whipspider"],"atk":130,"hp":55},{"foes":["sabertooth"],"atk":220,"hp":60}]',9,1210,'{e9.5.a}','{e9.5.b}',null,'land-cave',array['가','나']::text[]),
 (9,6,'개어 둔 물감','["맑은 물이 고인 곳.", "붉은 물감이 놓여 있다."]','[{"foes":["starmole"],"atk":170,"hp":60},{"foes":["cricket","olm"],"atk":185,"hp":60}]',7,1240,'{e9.6.a}','{e9.6.b}',null,'land-cave','{}'::text[]),
 (9,7,'흙으로 빚은 마을','["사람들이 서 있는 굴.", "모두 흙으로 빚었다."]','[{"foes":["clayman"],"atk":160,"hp":45},{"foes":["chanter","clayman"],"atk":160,"hp":45},{"foes":["starmole","torchman"],"atk":160,"hp":45}]',9,1265,'{e9.7.a}','{e9.7.b}',null,'land-cave','{}'::text[]),
 (9,8,'돌이 자란 등','["길을 막은 큰 바위.", "바위가 숨을 쉰다."]','[{"foes":["whipspider","cricket"],"atk":160,"hp":45},{"foes":["aurochs","wormveil"],"atk":160,"hp":45},{"foes":["tortoise"],"atk":160,"hp":45}]',9,1290,'{e9.8.a}','{e9.8.b}',null,'land-cave','{}'::text[]),
 (9,9,'하나 많은 그림자','["등불이 비추는 벽.", "그림자가 하나 더 있다."]','[{"foes":["torchman","torchman"],"atk":160,"hp":45},{"foes":["clayman","chanter"],"atk":160,"hp":45},{"foes":["bigshadow"],"atk":160,"hp":45}]',9,1320,'{e9.9.a}','{e9.9.b}',null,'land-cave','{}'::text[]),
 (9,10,'비어 있는 벽','["굴에서 가장 큰 벽화.", "한가운데가 비어 있다."]','[{"foes":["olm","starmole"],"atk":80,"hp":45},{"foes":["tortoise","cricket"],"atk":80,"hp":45},{"foes":["mammoth"],"atk":170,"hp":60}]',13,1345,'{e9.10.a}','{cavepainter.1}','{e9.10.b}','land-cave',array['가','나']::text[]),
 (10,1,'짠 강물','["바다 밑으로 난 돌계단.", "바닥의 돌이 움직인다."]','[{"foes":["urchin"],"atk":170,"hp":60},{"foes":["mantisprawn"],"atk":185,"hp":60}]',7,1375,'{e10.1.a}','{e10.1.b}',null,'land-abyss','{}'::text[]),
 (10,2,'쌓인 유리병','["무너진 아치 밑.", "편지가 든 병이 쌓였다."]','[{"foes":["lionfish","urchin"],"atk":170,"hp":60},{"foes":["netcaster"],"atk":185,"hp":60}]',7,1405,'{e10.2.a}','{e10.2.b}',null,'land-abyss','{}'::text[]),
 (10,3,'그물 던지는 자','["그물이 쳐진 바다 밑.", "무엇이든 다 건져 간다."]','[{"foes":["netcaster","mantisprawn"],"atk":170,"hp":60},{"foes":["lionfish","netcaster"],"atk":185,"hp":60}]',7,1430,'{e10.3.a}','{e10.3.b}',null,'land-abyss','{}'::text[]),
 (10,4,'불 켜진 거리','["바다 밑의 거리.", "창 안에 저녁상이 있다."]','[{"foes":["angler"],"atk":170,"hp":60},{"foes":["tidepriest","lionfish"],"atk":185,"hp":60}]',7,1460,'{e10.4.a}','{e10.4.b}',null,'land-abyss','{}'::text[]),
 (10,5,'세이렌의 노래','["노래가 들리는 바다 밑.", "들으면 길을 잊는다."]','[{"foes":["urchin","tidepriest"],"atk":130,"hp":55},{"foes":["siren"],"atk":220,"hp":60}]',9,1485,'{e10.5.a}','{e10.5.b}',null,'land-abyss',array['가','나']::text[]),
 (10,6,'조개 속의 방','["집채만 한 조개.", "안에 이불과 등이 있다."]','[{"foes":["seahorse"],"atk":170,"hp":60},{"foes":["nautilus"],"atk":185,"hp":60}]',7,1515,'{e10.6.a}','{e10.6.b}',null,'camp-abyss','{}'::text[]),
 (10,7,'길을 묻는 선장','["항구 앞의 바다 밑.", "선장이 항구를 찾는다."]','[{"foes":["captain","mantisprawn"],"atk":160,"hp":45},{"foes":["nautilus","lionfish"],"atk":160,"hp":45},{"foes":["captain","urchin"],"atk":160,"hp":45}]',9,1545,'{e10.7.a}','{e10.7.b}',null,'land-abyss','{}'::text[]),
 (10,8,'모레 서는 장','["물시계가 있는 광장.", "장을 준비하다 말았다."]','[{"foes":["angler","urchin"],"atk":160,"hp":45},{"foes":["isopod"],"atk":160,"hp":45},{"foes":["tidepriest","nautilus"],"atk":160,"hp":45}]',9,1575,'{e10.8.a}','{e10.8.b}',null,'land-abyss','{}'::text[]),
 (10,9,'문을 지키는 갑옷','["활짝 열린 항구의 문.", "갑주 상어가 지킨다."]','[{"foes":["seahorse","netcaster"],"atk":160,"hp":45},{"foes":["isopod","lionfish"],"atk":160,"hp":45},{"foes":["armorshark"],"atk":160,"hp":45}]',9,1605,'{e10.9.a}','{e10.9.b}',null,'land-abyss','{}'::text[]),
 (10,10,'배를 안은 크라켄','["배가 가라앉은 항구.", "크라켄이 배를 안 놓는다."]','[{"foes":["nautilus","angler"],"atk":80,"hp":45},{"foes":["mantisprawn","isopod"],"atk":80,"hp":45},{"foes":["kraken"],"atk":170,"hp":60}]',13,1635,'{e10.10.a}','{letterdiver.1,ch3.2}','{e10.10.b,ch3.2}','land-abyss',array['가','나']::text[])
on conflict(chapter,no) do update set title=excluded.title,line=excluded.line,fights=excluded.fights,turns=excluded.turns,xp=excluded.xp,
 before=excluded.before,after=excluded.after,known=excluded.known,bg=excluded.bg,hints=excluded.hints;
