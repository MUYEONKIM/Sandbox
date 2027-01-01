-- 챕터 원정 3부(8~10챕터)의 줄. 20270410100000_chapters_two.sql 뒤에 넣고, 장면은 20270411200000_chapters_three_text.sql(docs/agent/game/chapter.md).
-- 넣기만 해서는 챕터가 열리지 않는다. 화면을 배포한 뒤 select public.chapter_part(3,true); 끌 때는 select public.chapter_part(3,false); 플레이어의 기록은 그대로다.
-- 이 파일은 몇 번 돌려도 같고, 이미 켠 챕터를 끄지 않는다. 함수는 고치지 않는다.
do $$ begin
 if to_regprocedure('public.chapter_part(integer,boolean)') is null or (select count(*) from public.content_chapters where part=3 and no between 8 and 10)<>3 then
  raise exception 'put 20270410100000_chapters_two.sql first';
 end if;
end $$;

insert into public.content_settings(key,value,min_value,max_value,note) values
 ('chapter.shard_elite_8',9,0,20,'8챕터의 강적을 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_boss_8',9,0,20,'8챕터의 군주를 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_elite_9',9,0,20,'9챕터의 강적을 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_boss_9',9,0,20,'9챕터의 군주를 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_elite_10',10,0,20,'10챕터의 강적을 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_boss_10',11,0,20,'10챕터의 군주를 처음 이겼을 때 동료마다의 조각')
on conflict(key) do nothing;
insert into public.content_episodes(chapter,no,title,line,fights,turns,xp,before,after,known,bg,hints) values
 (8,1,'별이 떨어진 쪽','["달이 뜬 뼈 사막.", "모래에서 풍뎅이가 솟는다."]','[{"foes":["scarab","scarab"],"atk":179,"hp":46},{"foes":["jackal","scarab"],"atk":195,"hp":45}]',7,1440,'{e8.1.a}','{ch3.1}',null,'land-bone','{}'::text[]),
 (8,2,'덮어 둔 우물','["사막 한가운데의 우물.", "누가 천으로 덮어 두었다."]','[{"foes":["jackal"],"atk":207,"hp":72},{"foes":["hoodsnake","scarab"],"atk":225,"hp":37}]',7,1470,'{e8.2.a}','{e8.2.b}',null,'land-bone','{}'::text[]),
 (8,3,'칼잡이의 부탁','["신전으로 가는 모래 길.", "칼잡이가 가지 말라고 한다."]','[{"foes":["dustdevil"],"atk":281,"hp":58},{"foes":["dunerunner"],"atk":306,"hp":56}]',7,1500,'{e8.3.a}','{e8.3.b}',null,'land-bone','{}'::text[]),
 (8,4,'꺼지는 모래','["밟으면 꺼지는 모래밭.", "발자국이 멀리 돌아간다."]','[{"foes":["jackal","jackal"],"atk":246,"hp":32},{"foes":["antlion"],"atk":268,"hp":65}]',7,1530,'{e8.4.a}','{e8.4.b}',null,'land-bone','{}'::text[]),
 (8,5,'무덤의 왕','["모래에 묻힌 돌문.", "왕이 저를 부르라고 한다."]','[{"foes":["censer","scarab"],"atk":166,"hp":45},{"foes":["oldking"],"atk":215,"hp":58}]',10,1560,'{e8.5.a}','{e8.5.b}',null,'land-bone',array['한 차례 동안 기술을 쓰지 않은 사람은 발이 모래에 빠집니다. 빠진 사람은 다음 기술에 기력이 하나 더 듭니다.','이름 잊힌 왕이 파묻은 사람은 기술을 썼어도 발이 모래에 빠집니다. 기술을 한 번 쓰면 빠져나옵니다.']::text[]),
 (8,6,'채워진 물통','["사막의 빈 천막.", "물통이 다 비었다."]','[{"foes":["hoodsnake"],"atk":199,"hp":76},{"foes":["dustdevil","jackal"],"atk":216,"hp":38}]',7,1590,'{e8.6.a}','{e8.6.b}',null,'camp-bone','{}'::text[]),
 (8,7,'줄 선 붕대','["신전 쪽으로 늘어선 줄.", "오래 움직이지 않았다."]','[{"foes":["wrapped","scarab"],"atk":240,"hp":31},{"foes":["censer","wrapped"],"atk":240,"hp":30},{"foes":["tombguard"],"atk":261,"hp":54}]',11,1620,'{e8.7.a}','{e8.7.b}',null,'land-bone','{}'::text[]),
 (8,8,'피리가 된 뼈','["구멍 뚫린 큰 뼈.", "바람이 불면 소리가 난다."]','[{"foes":["antlion","scarab"],"atk":244,"hp":32},{"foes":["dustdevil","hoodsnake"],"atk":244,"hp":31},{"foes":["sandworm"],"atk":266,"hp":61}]',11,1650,'{e8.8.a}','{e8.8.b}',null,'land-bone','{}'::text[]),
 (8,9,'뼈로 된 다리','["골짜기에 놓인 큰 등뼈.", "밟는 사람을 세는 거상."]','[{"foes":["tombguard","jackal"],"atk":241,"hp":27},{"foes":["dustdevil","censer"],"atk":241,"hp":31},{"foes":["bonecolossus"],"atk":261,"hp":20}]',11,1680,'{e8.9.a}','{e8.9.b}',null,'land-bone','{}'::text[]),
 (8,10,'문 앞의 물음','["달빛 아래의 신전.", "스핑크스가 문을 막는다."]','[{"foes":["wrapped","hoodsnake"],"atk":100,"hp":41},{"foes":["tombguard","antlion"],"atk":100,"hp":37},{"foes":["sphinx"],"atk":127,"hp":91}]',15,1715,'{e8.10.a}','{duneguide.1}','{e8.10.b}','land-bone',array['스핑크스 군주의 큰 공격은 때려서 주황 눈금을 모두 없애면 끊깁니다. 끊기면 그 차례를 쉽니다.','스핑크스 군주가 파묻은 사람은 발이 모래에 빠져 다음 기술에 기력이 하나 더 듭니다.']::text[]),
 (9,1,'신전 밑의 굴','["신전에서 이어진 굴.", "바위에는 발자국이 없다."]','[{"foes":["cricket","cricket"],"atk":273,"hp":37},{"foes":["wormveil"],"atk":296,"hp":51}]',7,1745,'{e9.1.a}','{e9.1.b}',null,'land-cave','{}'::text[]),
 (9,2,'대답하는 벽','["메아리가 울리는 굴.", "부르면 대답이 돌아온다."]','[{"foes":["olm","cricket"],"atk":248,"hp":35},{"foes":["chanter"],"atk":270,"hp":88}]',7,1775,'{e9.2.a}','{e9.2.b}',null,'land-cave','{}'::text[]),
 (9,3,'걸어 나온 들소','["들소를 그린 벽 앞.", "그림이 벽에서 나왔다."]','[{"foes":["torchman"],"atk":319,"hp":64},{"foes":["aurochs"],"atk":347,"hp":70}]',7,1805,'{e9.3.a}','{e9.3.b}',null,'land-cave','{}'::text[]),
 (9,4,'막 꺼진 등잔','["등잔이 놓인 갈림길.", "하나에서 연기가 난다."]','[{"foes":["whipspider"],"atk":231,"hp":81},{"foes":["cricket","wormveil"],"atk":251,"hp":33}]',7,1835,'{e9.4.a}','{e9.4.b}',null,'land-cave','{}'::text[]),
 (9,5,'검치호의 길목','["하나뿐인 좁은 길.", "검치호가 누워 있다."]','[{"foes":["olm","whipspider"],"atk":165,"hp":46},{"foes":["sabertooth"],"atk":211,"hp":72}]',11,1865,'{e9.5.a}','{e9.5.b}',null,'land-cave',array['검치호의 큰 공격을 끊으면 싸움이 쉬워집니다. 때려서 주황 눈금을 모두 없애면 끊기고, 다음 차례에 되풀이할 공격도 없어집니다.','검치호는 앞 차례에 한 공격을 절반의 힘으로 되풀이합니다.']::text[]),
 (9,6,'개어 둔 물감','["맑은 물이 고인 곳.", "붉은 물감이 놓여 있다."]','[{"foes":["starmole"],"atk":223,"hp":56},{"foes":["cricket","olm"],"atk":243,"hp":40}]',7,1900,'{e9.6.a}','{e9.6.b}',null,'land-cave','{}'::text[]),
 (9,7,'흙으로 빚은 마을','["사람들이 서 있는 굴.", "모두 흙으로 빚었다."]','[{"foes":["clayman"],"atk":200,"hp":61},{"foes":["chanter","clayman"],"atk":200,"hp":34},{"foes":["starmole","torchman"],"atk":218,"hp":35}]',10,1930,'{e9.7.a}','{e9.7.b}',null,'land-cave','{}'::text[]),
 (9,8,'돌이 자란 등','["길을 막은 큰 바위.", "바위가 숨을 쉰다."]','[{"foes":["whipspider","cricket"],"atk":219,"hp":44},{"foes":["aurochs","wormveil"],"atk":219,"hp":31},{"foes":["tortoise"],"atk":238,"hp":63}]',10,1960,'{e9.8.a}','{e9.8.b}',null,'land-cave','{}'::text[]),
 (9,9,'하나 많은 그림자','["등불이 비추는 벽.", "그림자가 하나 더 있다."]','[{"foes":["torchman","torchman"],"atk":184,"hp":46},{"foes":["clayman","chanter"],"atk":184,"hp":37},{"foes":["bigshadow"],"atk":199,"hp":23}]',10,1990,'{e9.9.a}','{e9.9.b}',null,'land-cave','{}'::text[]),
 (9,10,'비어 있는 벽','["굴에서 가장 큰 벽화.", "한가운데가 비어 있다."]','[{"foes":["olm","starmole"],"atk":100,"hp":40},{"foes":["tortoise","cricket"],"atk":100,"hp":41},{"foes":["mammoth"],"atk":128,"hp":100}]',15,2025,'{e9.10.a}','{cavepainter.1}','{e9.10.b}','land-cave',array['차례의 마지막에 쓴 기술은 메아리가 되어 절반의 힘으로 한 번 더 울립니다.','매머드 군주는 앞 차례에 한 공격을 절반의 힘으로 되풀이합니다. 모두를 때린 다음 차례에도 모두가 다칩니다.']::text[]),
 (10,1,'짠 강물','["바다 밑으로 난 돌계단.", "바닥의 돌이 움직인다."]','[{"foes":["urchin"],"atk":228,"hp":76},{"foes":["mantisprawn"],"atk":248,"hp":88}]',7,2055,'{e10.1.a}','{e10.1.b}',null,'land-abyss','{}'::text[]),
 (10,2,'쌓인 유리병','["무너진 아치 밑.", "편지가 든 병이 쌓였다."]','[{"foes":["lionfish","urchin"],"atk":200,"hp":40},{"foes":["netcaster"],"atk":218,"hp":75}]',7,2085,'{e10.2.a}','{e10.2.b}',null,'land-abyss','{}'::text[]),
 (10,3,'그물 던지는 자','["그물이 쳐진 바다 밑.", "무엇이든 다 건져 간다."]','[{"foes":["netcaster","mantisprawn"],"atk":143,"hp":57},{"foes":["lionfish","netcaster"],"atk":156,"hp":53}]',7,2120,'{e10.3.a}','{e10.3.b}',null,'land-abyss','{}'::text[]),
 (10,4,'불 켜진 거리','["바다 밑의 거리.", "창 안에 저녁상이 있다."]','[{"foes":["angler"],"atk":213,"hp":87},{"foes":["tidepriest","lionfish"],"atk":232,"hp":42}]',7,2150,'{e10.4.a}','{e10.4.b}',null,'land-abyss','{}'::text[]),
 (10,5,'세이렌의 노래','["노래가 들리는 바다 밑.", "들으면 길을 잊는다."]','[{"foes":["urchin","tidepriest"],"atk":122,"hp":64},{"foes":["siren"],"atk":158,"hp":102}]',10,2180,'{e10.5.a}','{e10.5.b}',null,'land-abyss',array['수압은 차례마다 올라 우리와 적의 공격을 함께 키웁니다. 여섯째 차례부터는 두 배에서 더 오르지 않습니다.','세이렌의 큰 공격은 때려서 주황 눈금을 모두 없애면 끊깁니다. 끊기면 그 차례를 쉽니다.']::text[]),
 (10,6,'조개 속의 방','["집채만 한 조개.", "안에 이불과 등이 있다."]','[{"foes":["seahorse"],"atk":323,"hp":59},{"foes":["nautilus"],"atk":351,"hp":59}]',7,2210,'{e10.6.a}','{e10.6.b}',null,'camp-abyss','{}'::text[]),
 (10,7,'길을 묻는 선장','["항구 앞의 바다 밑.", "선장이 항구를 찾는다."]','[{"foes":["captain","mantisprawn"],"atk":170,"hp":49},{"foes":["nautilus","lionfish"],"atk":170,"hp":41},{"foes":["captain","urchin"],"atk":185,"hp":54}]',10,2240,'{e10.7.a}','{e10.7.b}',null,'land-abyss','{}'::text[]),
 (10,8,'모레 서는 장','["물시계가 있는 광장.", "장을 준비하다 말았다."]','[{"foes":["angler","urchin"],"atk":236,"hp":40},{"foes":["isopod"],"atk":236,"hp":57},{"foes":["tidepriest","nautilus"],"atk":256,"hp":39}]',10,2275,'{e10.8.a}','{e10.8.b}',null,'land-abyss','{}'::text[]),
 (10,9,'문을 지키는 갑옷','["활짝 열린 항구의 문.", "갑주 상어가 지킨다."]','[{"foes":["seahorse","netcaster"],"atk":166,"hp":41},{"foes":["isopod","lionfish"],"atk":166,"hp":39},{"foes":["armorshark"],"atk":180,"hp":29}]',10,2305,'{e10.9.a}','{e10.9.b}',null,'land-abyss','{}'::text[]),
 (10,10,'배를 안은 크라켄','["배가 가라앉은 항구.", "크라켄이 배를 안 놓는다."]','[{"foes":["nautilus","angler"],"atk":66,"hp":48},{"foes":["mantisprawn","isopod"],"atk":66,"hp":52},{"foes":["kraken"],"atk":81,"hp":215}]',12,2335,'{e10.10.a}','{letterdiver.1,ch3.2}','{e10.10.b,ch3.2}','land-abyss',array['크라켄 군주의 큰 공격을 끊으면 싸움이 쉬워집니다. 때려서 주황 눈금을 모두 없애면 끊깁니다.','크라켄 군주가 물을 더 깊게 하면 다음 차례의 수압이 더 많이 오릅니다. 우리의 공격도 그만큼 세집니다.']::text[])
on conflict(chapter,no) do update set title=excluded.title,line=excluded.line,fights=excluded.fights,turns=excluded.turns,xp=excluded.xp,
 before=excluded.before,after=excluded.after,known=excluded.known,bg=excluded.bg,hints=excluded.hints;
