-- 챕터 원정 4부(11~14챕터)의 줄. 20270411100000_chapters_three.sql 뒤에 넣고, 장면은 20270412200000_chapters_four_text.sql(docs/agent/game/chapter.md).
-- 넣기만 해서는 챕터가 열리지 않는다. 화면을 배포한 뒤 select public.chapter_part(4,true); 끌 때는 select public.chapter_part(4,false); 플레이어의 기록은 그대로다.
-- 이 파일은 몇 번 돌려도 같고, 이미 켠 챕터를 끄지 않는다. chapter_boost는 설정을 읽는 횟수만 줄인다.
do $$ begin
 if to_regprocedure('public.chapter_part(integer,boolean)') is null or (select count(*) from public.content_chapters where part=4 and no between 11 and 14)<>4 or (select count(*) from public.content_episodes where chapter between 8 and 10)<>30 then
  raise exception 'put 20270411100000_chapters_three.sql first';
 end if;
end $$;

-- 같은 원정에서 모두에게 쓰는 계수 셋을 한 번만 읽는다. 공식과 결과는 그대로다.
do $$
declare
 body text:=pg_get_functiondef('public.chapter_boost(jsonb,jsonb)'::regprocedure);
 src text:='with s as (select public.chapter_setting(''grade_pct'',4)';
 dst text:='with s as materialized (select public.chapter_setting(''grade_pct'',4)';
begin
 if strpos(body,src)>0 then
  execute replace(body,src,dst);
 elsif strpos(body,dst)=0 then
  raise exception 'check chapter_boost first';
 end if;
end $$;

insert into public.content_settings(key,value,min_value,max_value,note) values
 ('chapter.shard_elite_11',7,0,20,'11챕터의 강적을 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_boss_11',7,0,20,'11챕터의 군주를 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_elite_12',7,0,20,'12챕터의 강적을 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_boss_12',8,0,20,'12챕터의 군주를 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_elite_13',5,0,20,'13챕터의 강적을 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_boss_13',6,0,20,'13챕터의 군주를 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_elite_14',5,0,20,'14챕터의 강적을 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_boss_14',6,0,20,'14챕터의 군주를 처음 이겼을 때 동료마다의 조각')
on conflict(key) do nothing;
insert into public.content_episodes(chapter,no,title,line,fights,turns,xp,before,after,known,bg,hints) values
 (11,1,'언 바다','["얼어붙은 바다 끝.", "굴 저쪽에 불빛이 보인다."]','[{"foes":["icewolf"],"atk":125,"hp":278},{"foes":["iceserpent","icewolf"],"atk":131,"hp":144}]',10,2440,'{e11.1.a}','{harbor.1,harbor.2}',null,'land-dragon','{}'::text[]),
 (11,2,'산으로 난 발자국','["항구에서 산으로 난 길.", "설인이 발자국을 재고 있다."]','[{"foes":["icewolf"],"atk":98,"hp":349},{"foes":["snowape","icewolf"],"atk":106,"hp":165}]',10,2480,'{e11.2.a}','{ch4.1}',null,'land-dragon','{}'::text[]),
 (11,3,'코볼트의 수레','["얼음 산의 굴.", "도굴꾼들이 금화를 퍼 담는다."]','[{"foes":["kobold","kobold"],"atk":113,"hp":175},{"foes":["kobold","chestmaw"],"atk":124,"hp":137}]',10,2520,'{e11.3.a}','{e11.3.b}',null,'land-dragon','{}'::text[]),
 (11,4,'검이 깨운 기사','["기사가 갇힌 얼음벽.", "검이 혼자 벽을 두드린다."]','[{"foes":["relicblade","iceserpent"],"atk":159,"hp":122},{"foes":["frozenknight"],"atk":173,"hp":246}]',11,2565,'{e11.4.a}','{e11.4.b}',null,'land-dragon','{}'::text[]),
 (11,5,'와이번의 길목','["굴 안쪽으로 가는 길.", "어린 용이 끈을 물고 놓지 않는다."]','[{"foes":["whelp","icewolf"],"atk":133,"hp":73},{"foes":["wyvern"],"atk":177,"hp":106}]',10,2605,'{e11.5.a}','{e11.5.b}',null,'land-dragon',array['금빛으로 벌어진 비늘을 때리면 피해가 커집니다. 살아남은 적은 성이 나서 다음 공격이 한 번 세집니다.','와이번이 몸을 말면 다음 차례에는 비늘이 벌어지지 않습니다.']::text[]),
 (11,6,'따뜻한 자리','["금화 사이에 움푹 팬 자리.", "얼음 뱀이 먼저 와 있다."]','[{"foes":["iceserpent","iceserpent"],"atk":209,"hp":81},{"foes":["snowape"],"atk":204,"hp":153}]',10,2645,'{e11.6.a}','{e11.6.b}',null,'land-dragon','{}'::text[]),
 (11,7,'굴을 쓰는 사람들','["금화를 쓸어 모으는 사람들.", "용을 만날 수 없다고 한다."]','[{"foes":["wyrmkeeper","kobold"],"atk":125,"hp":150},{"foes":["relicblade","wyrmkeeper"],"atk":125,"hp":153},{"foes":["chestmaw","wyrmkeeper"],"atk":135,"hp":128}]',14,2690,'{e11.7.a}','{e11.7.b}',null,'land-dragon','{}'::text[]),
 (11,8,'부러진 창 앞','["바위에 박힌 창 한 자루.", "창 주인을 기다리는 용잡이들."]','[{"foes":["slayer"],"atk":108,"hp":296},{"foes":["frozenknight","icewolf"],"atk":108,"hp":144},{"foes":["slayer","relicblade"],"atk":118,"hp":175}]',13,2730,'{e11.8.a}','{e11.8.b}',null,'land-dragon','{}'::text[]),
 (11,9,'껍데기 맞추는 거인','["집채만 한 알.", "거인이 껍데기를 맞추고 있다."]','[{"foes":["chestmaw","kobold"],"atk":127,"hp":115},{"foes":["whelp","snowape"],"atk":127,"hp":122},{"foes":["frostgiant"],"atk":138,"hp":75}]',13,2775,'{e11.9.a}','{e11.9.b}',null,'land-dragon','{}'::text[]),
 (11,10,'금화 위의 용','["금화 위에 앉은 흑룡.", "날개를 펴서 금화를 덮는다."]','[{"foes":["frozenknight","relicblade"],"atk":78,"hp":60},{"foes":["wyrmkeeper","iceserpent"],"atk":78,"hp":74},{"foes":["blackdragon"],"atk":105,"hp":144}]',15,2815,'{e11.10.a}','{eggkeeper.1}','{e11.10.b}','land-dragon',array['흑룡 군주의 큰 공격은 때려서 주황 눈금을 모두 없애면 끊깁니다.','성이 난 흑룡 군주는 공격이 끊겨도 성이 풀리지 않습니다. 다음 공격이 한 번 세집니다.']::text[]),
 (12,1,'눈처럼 오는 재','["얼음 산 너머 불의 산.", "손에 받은 눈이 까맣다."]','[{"foes":["sparkflock"],"atk":120,"hp":315},{"foes":["cinderhound","sparkflock"],"atk":130,"hp":147}]',10,2860,'{e12.1.a}','{e12.1.b}',null,'land-volcano','{}'::text[]),
 (12,2,'먼저 우는 돌','["검은 돌을 매단 나무.", "돌이 울면 번개가 친다."]','[{"foes":["glassblade","sparkflock"],"atk":172,"hp":100},{"foes":["boltcatcher"],"atk":186,"hp":212}]',9,2905,'{e12.2.a}','{e12.2.b}',null,'land-volcano','{}'::text[]),
 (12,3,'재에 묻힌 집','["재에 반쯤 묻힌 오두막.", "창 하나에 불이 켜져 있다."]','[{"foes":["smokewraith"],"atk":133,"hp":240},{"foes":["lavaslug","smokewraith"],"atk":145,"hp":137}]',10,2950,'{e12.3.a}','{e12.3.b}',null,'land-volcano','{}'::text[]),
 (12,4,'재 속의 유리꽃','["언덕에 선 유리꽃 한 송이.", "그 둘레에서 불씨가 춤춘다."]','[{"foes":["emberdancer","sparkflock"],"atk":129,"hp":159},{"foes":["emberdancer","cinderhound"],"atk":141,"hp":156}]',10,2990,'{e12.4.a}','{e12.4.b}',null,'land-volcano','{}'::text[]),
 (12,5,'재구름의 짐승','["구름에 덮인 산길.", "구름 속에 눈 두 개가 보인다."]','[{"foes":["glassblade","cinderhound"],"atk":106,"hp":81},{"foes":["thunderbeast"],"atk":141,"hp":127}]',10,3035,'{e12.5.a}','{e12.5.b}',null,'land-volcano',array['때리는 기술을 쓰면 열기가 한 칸 오릅니다. 열기가 오르면 우리와 적의 공격이 함께 세집니다.','재구름의 짐승이 모두를 때리는 차례에는 방패를 먼저 쓰면 좋습니다. 열기가 가득 차서 땅이 터질 때도 방패가 막아 줍니다.']::text[]),
 (12,6,'화덕에 든 집게','["빵 냄새가 나는 쉼터.", "화덕 안에 집게가 있다."]','[{"foes":["magmacrab"],"atk":169,"hp":144},{"foes":["lavaslug","magmacrab"],"atk":183,"hp":94}]',10,3080,'{e12.6.a}','{ch4.2}',null,'camp-volcano','{}'::text[]),
 (12,7,'사흘 동안 탄 책','["재를 밟아 다지는 사람들.", "책이 타던 날을 기억한다."]','[{"foes":["ashwalker","sparkflock"],"atk":153,"hp":106},{"foes":["smokewraith","ashwalker"],"atk":153,"hp":103},{"foes":["glassblade","ashwalker"],"atk":153,"hp":112}]',13,3125,'{e12.7.a}','{e12.7.b}',null,'land-volcano','{}'::text[]),
 (12,8,'기둥 던지는 원숭이','["돌기둥이 늘어선 비탈.", "원숭이가 기둥을 뽑아 던진다."]','[{"foes":["cinderhound","lavaslug"],"atk":171,"hp":97},{"foes":["glassblade","magmacrab"],"atk":171,"hp":84},{"foes":["basaltape"],"atk":186,"hp":190}]',14,3170,'{e12.8.a}','{e12.8.b}',null,'land-volcano','{}'::text[]),
 (12,9,'둑이 된 거인','["분화구 밑의 갈라진 땅.", "거인의 팔이 틈에 끼어 있다."]','[{"foes":["magmacrab","lavaslug"],"atk":146,"hp":94},{"foes":["smokewraith","sparkflock"],"atk":146,"hp":106},{"foes":["lavagiant"],"atk":159,"hp":62}]',14,3215,'{e12.9.a}','{e12.9.b}',null,'land-volcano','{}'::text[]),
 (12,10,'처음 보는 얼굴','["구름이 소용돌이치는 분화구.", "불사조가 고개를 갸웃한다."]','[{"foes":["basaltape","sparkflock"],"atk":64,"hp":62},{"foes":["boltcatcher","cinderhound"],"atk":64,"hp":73},{"foes":["phoenix"],"atk":83,"hp":257}]',13,3260,'{e12.10.a}','{glassblower.1}','{e12.10.b}','land-volcano',array['불사조 군주가 불을 돋우면 열기가 두 칸 오릅니다. 때려서 주황 눈금을 모두 없애면 끊깁니다.','때리지 않는 기술을 쓰면 열기가 내립니다. 열기가 가득 찬 채로 차례가 끝나면 땅이 터집니다.']::text[]),
 (13,1,'분화구 밑의 문','["분화구 밑으로 난 계단.", "문은 열렸는데 옥졸이 막는다."]','[{"foes":["emberimp","hellcrow"],"atk":168,"hp":94},{"foes":["jailer"],"atk":182,"hp":144}]',10,3310,'{e13.1.a}','{e13.1.b}',null,'land-hell','{}'::text[]),
 (13,2,'제자리로 오는 길','["등불이 이어지는 큰길.", "아까 지난 문이 또 나온다."]','[{"foes":["skullheap"],"atk":125,"hp":193},{"foes":["burden","emberimp"],"atk":135,"hp":125}]',10,3355,'{e13.2.a}','{e13.2.b}',null,'land-hell','{}'::text[]),
 (13,3,'졸아붙은 국','["혼자 끓는 가마솥.", "국자가 앞을 가로막는다."]','[{"foes":["cauldron","emberimp"],"atk":146,"hp":122},{"foes":["cauldron","skullheap"],"atk":158,"hp":97}]',10,3400,'{e13.3.a}','{e13.3.b}',null,'land-hell','{}'::text[]),
 (13,4,'열린 족쇄','["기둥 밑에 쌓인 족쇄.", "풀렸는데도 사슬을 끌고 간다."]','[{"foes":["chainbound"],"atk":142,"hp":190},{"foes":["jailer","chainbound"],"atk":155,"hp":75}]',10,3445,'{e13.4.a}','{e13.4.b}',null,'land-hell','{}'::text[]),
 (13,5,'세 머리 문지기','["심판의 단으로 가는 문.", "머리 하나가 가방에 코를 댄다."]','[{"foes":["hellcrow","hellcrow"],"atk":117,"hp":66},{"foes":["cerberus"],"atk":154,"hp":105}]',10,3490,'{e13.5.a}','{e13.5.b}',null,'land-hell',array['이번 차례에 기술로 준 피해를 더해 가장 많이 준 사람에게 다음 차례에 낙인이 찍힙니다.','세 머리 문지기가 한 사람을 때릴 때는 낙인이 찍힌 사람을 노립니다. 모두를 때리는 차례에는 방패를 먼저 쓰면 좋습니다.']::text[]),
 (13,6,'김이 오르는 상','["방석 하나를 놓은 밥상.", "까마귀가 밥을 노린다."]','[{"foes":["hellcrow","emberimp"],"atk":149,"hp":106},{"foes":["skullheap","hellcrow"],"atk":162,"hp":94}]',10,3540,'{e13.6.a}','{e13.6.b}',null,'land-hell','{}'::text[]),
 (13,7,'붓을 든 자','["쉬지 않고 움직이는 붓.", "장부 적는 자가 이름을 묻는다."]','[{"foes":["scribe","reaper"],"atk":113,"hp":144},{"foes":["scribe","hellcrow"],"atk":113,"hp":134},{"foes":["reaper","reaper"],"atk":123,"hp":134}]',13,3585,'{e13.7.a}','{e13.7.b}',null,'land-hell','{}'::text[]),
 (13,8,'땅을 두드리는 장수','["길에 흩어진 해골 더미.", "장수가 창으로 땅을 두드린다."]','[{"foes":["skullheap","emberimp"],"atk":172,"hp":75},{"foes":["reaper","skullheap"],"atk":172,"hp":78},{"foes":["headless"],"atk":187,"hp":209}]',14,3635,'{e13.8.a}','{e13.8.b}',null,'land-hell','{}'::text[]),
 (13,9,'날마다 가는 도끼','["심판의 단 바로 앞.", "망나니가 도끼를 갈고 있다."]','[{"foes":["jailer","burden"],"atk":149,"hp":69},{"foes":["reaper","cauldron"],"atk":149,"hp":103},{"foes":["executioner"],"atk":162,"hp":62}]',14,3680,'{e13.9.a}','{e13.9.b}',null,'land-hell','{}'::text[]),
 (13,10,'말이 없는 판결','["두루마리가 쌓인 심판의 단.", "염라 군주가 판결봉을 든다."]','[{"foes":["scribe","jailer"],"atk":75,"hp":53},{"foes":["reaper","hellcrow"],"atk":75,"hp":62},{"foes":["yama"],"atk":97,"hp":147}]',15,3730,'{e13.10.a}','{gatekeeper.1,ch4.3}','{e13.10.b,ch4.3}','land-hell',array['염라 군주의 판결은 낙인이 찍힌 사람만 때립니다. 다른 사람이 앞에 서도 대신 맞지 못합니다.','염라 군주의 판결을 끊으면 싸움이 쉬워집니다. 때려서 주황 눈금을 모두 없애면 끊깁니다.']::text[]),
 (14,1,'언덕 위의 성','["불이 하나도 없는 마을.", "언덕 위에 성이 보인다."]','[{"foes":["bloodbats"],"atk":134,"hp":203},{"foes":["walkarmor","bloodbats"],"atk":147,"hp":90}]',10,3780,'{darktown.1,darktown.2,e14.1.a}','{e14.1.b}',null,'land-castle','{}'::text[]),
 (14,2,'촛불 끄는 촛대','["촛불이 켜진 복도.", "뒤에서부터 하나씩 꺼진다."]','[{"foes":["candelabra"],"atk":111,"hp":178},{"foes":["walkarmor","candelabra"],"atk":121,"hp":97}]',10,3825,'{e14.2.a}','{e14.2.b}',null,'land-castle','{}'::text[]),
 (14,3,'이빨 난 책','["문이 열린 서재 앞.", "책들이 날아다니며 문다."]','[{"foes":["bitebook","bitebook"],"atk":107,"hp":131},{"foes":["bloodbats","bitebook"],"atk":115,"hp":140}]',10,3875,'{e14.3.a}','{e14.3.b}',null,'land-castle','{}'::text[]),
 (14,4,'멈춘 건반','["한 음만 나는 오르간.", "유령이 다음 음을 기다린다."]','[{"foes":["bloodbats","bitebook"],"atk":141,"hp":106},{"foes":["veilghost"],"atk":153,"hp":200}]',10,3925,'{e14.4.a}','{e14.4.b}',null,'land-castle','{}'::text[]),
 (14,5,'달이 드는 복도','["비구름 사이로 드는 달빛.", "손을 젓던 사람이 변한다."]','[{"foes":["walkarmor","bloodbats"],"atk":116,"hp":49},{"foes":["werewolf"],"atk":155,"hp":86}]',10,3970,'{e14.5.a}','{e14.5.b}',null,'land-castle',array['늑대인간은 우리에게서 닳은 체력만큼 체력을 되찾습니다. 방패로 막은 만큼은 되찾지 못합니다.','잔 표식이 붙은 공격은 들이켜기입니다. 우리에게서 닳은 체력의 두 배를 되찾습니다.']::text[]),
 (14,6,'부엌의 손님','["화덕이 따뜻한 부엌.", "집사가 앉지 못하게 한다."]','[{"foes":["butler"],"atk":119,"hp":237},{"foes":["housekeeper","butler"],"atk":129,"hp":112}]',10,4020,'{e14.6.a}','{e14.6.b}',null,'camp-castle','{}'::text[]),
 (14,7,'보내지 못한 인형','["계단에 쌓인 인형들.", "태엽 감기는 소리가 난다."]','[{"foes":["porcelain"],"atk":126,"hp":193},{"foes":["walkarmor","bitebook"],"atk":126,"hp":81},{"foes":["porcelain","porcelain"],"atk":137,"hp":103}]',14,4070,'{e14.7.a}','{e14.7.b}',null,'land-castle','{}'::text[]),
 (14,8,'액자 밖의 춤','["오르간 소리가 울리는 복도.", "초상들이 나와서 춤을 춘다."]','[{"foes":["framed","bitebook"],"atk":123,"hp":97},{"foes":["chandspider","bloodbats"],"atk":123,"hp":112},{"foes":["framed","framed"],"atk":133,"hp":87}]',14,4120,'{e14.8.a}','{e14.8.b}',null,'land-castle','{}'::text[]),
 (14,9,'비를 기다리는 손님','["비가 들이치는 창가.", "손님이 비가 그치기를 기다린다."]','[{"foes":["walkarmor","chandspider"],"atk":255,"hp":22},{"foes":["bitebook","bloodbats"],"atk":255,"hp":28},{"foes":["countess"],"atk":285,"hp":20}]',10,4170,'{e14.9.a}','{e14.9.b}',null,'land-castle','{}'::text[]),
 (14,10,'성의 주인','["긴 식탁에 켜진 촛불.", "성의 주인이 자리에서 일어난다."]','[{"foes":["walkarmor","bloodbats"],"atk":90,"hp":42},{"foes":["housekeeper","butler"],"atk":90,"hp":54},{"foes":["vampire"],"atk":118,"hp":84}]',14,4220,'{castle.1,castle.2}','{castle.3,namekeeper.1,home.1,home.2}','{castle.3,e14.10.b,home.1,home.2}','land-castle',array['흡혈귀 군주의 들이켜기는 때려서 주황 눈금을 모두 없애면 끊깁니다.','흡혈귀 군주가 모두를 때리면 우리에게서 닳은 체력을 더한 만큼 되찾습니다. 방패로 막은 만큼은 되찾지 못합니다.']::text[])
on conflict(chapter,no) do update set title=excluded.title,line=excluded.line,fights=excluded.fights,turns=excluded.turns,xp=excluded.xp,
 before=excluded.before,after=excluded.after,known=excluded.known,bg=excluded.bg,hints=excluded.hints;

-- 갈림길과 챕터에서 함께 읽는 장면. 첫 대사 바로 앞 지문에서 얼굴이 보인다.
update public.content_story_scenes set script=jsonb_set(script,'{1,세움}','"namekeeper"')
 where id='namekeeper.1' and script#>>'{1,지문}'='(얼굴이 처음으로 똑똑히 보인다.)' and not (script->1 ? '세움');
