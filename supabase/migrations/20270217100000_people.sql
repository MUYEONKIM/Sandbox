begin;
set local lock_timeout='5s';
-- 이야기와 같은 인물 표를 쓴다. 이름과 개인별 호칭은 이야기 쪽에서만 정한다.
insert into public.content_settings(key,value,min_value,max_value,note)
values('run.people',0,0,1,'지역 동료와 초대장') on conflict(key) do nothing;

create table if not exists public.content_hero_people (
  hero text primary key references public.content_hero_roster(hero),
  region text unique not null references public.content_plain_regions(id),
  food text not null references public.foods(id)
);
-- 같은 요청의 결과는 뒤에 다른 초대장을 써도 바뀌지 않는다.
create table if not exists public.player_hero_receipts (
  player uuid references public.profiles(id) on delete cascade,
  pool text not null, request uuid not null,
  hero text not null references public.content_hero_roster(hero),
  result jsonb not null, drawn_at timestamptz not null default now(),
  primary key(player,pool,request)
);
alter table public.content_hero_people enable row level security;
alter table public.player_hero_receipts enable row level security;
revoke all on public.content_hero_people,public.player_hero_receipts from public,anon,authenticated;

-- 옛 모험의 명단에는 넣지 않는다. 이름은 content_npcs에서 읽는다.
insert into public.content_trip_heroes(id,npc,name,tone,hp,sort,enabled) values
  ('shepherd','shepherd','동료','yo',47,7,false),
  ('trapper','trapper','동료','yo',39,8,false),
  ('lamplighter','lamplighter','동료','yo',42,9,false),
  ('watcher','watcher','동료','yo',37,10,false),
  ('mirrorkeeper','mirrorkeeper','동료','yo',43,11,false),
  ('rosekeeper','rosekeeper','동료','yo',37,12,false),
  ('ringsmith','ringsmith','동료','yo',43,13,false),
  ('duneguide','duneguide','동료','sida',39,14,false),
  ('cavepainter','cavepainter','동료','yo',44,15,false),
  ('letterdiver','letterdiver','동료','yo',44,16,false),
  ('eggkeeper','eggkeeper','동료','yo',42,17,false),
  ('glassblower','glassblower','동료','yo',45,18,false),
  ('gatekeeper','gatekeeper','동료','yo',40,19,false),
  ('namekeeper','namekeeper','동료','yo',32,20,false)
on conflict(id) do update set hp=excluded.hp,tone=excluded.tone,sort=excluded.sort,enabled=false;

insert into public.content_hero_roster(hero,initial) values
  ('shepherd',0),
  ('trapper',0),
  ('lamplighter',1),
  ('watcher',1),
  ('mirrorkeeper',2),
  ('rosekeeper',0),
  ('ringsmith',2),
  ('duneguide',2),
  ('cavepainter',1),
  ('letterdiver',2),
  ('eggkeeper',3),
  ('glassblower',2),
  ('gatekeeper',3),
  ('namekeeper',3)
on conflict(hero) do update set initial=excluded.initial;

insert into public.content_hero_people(hero,region,food) values
  ('shepherd','plain','grilled_corn'),
  ('trapper','forest','mushroom_skewer'),
  ('lamplighter','marsh','clear_fish_soup'),
  ('watcher','cliff','baked_potato'),
  ('mirrorkeeper','prism','sweetfish_plate'),
  ('rosekeeper','cloud','veggie_salad'),
  ('ringsmith','star','fish_chips'),
  ('duneguide','bone','potato_soup'),
  ('cavepainter','cave','carrot_stirfry'),
  ('letterdiver','abyss','octopus_salad'),
  ('eggkeeper','dragon','grilled_crucian'),
  ('glassblower','volcano','veggie_gratin'),
  ('gatekeeper','hell','tomato_fish_stew'),
  ('namekeeper','castle','set_meal')
on conflict(hero) do update set region=excluded.region,food=excluded.food;

insert into public.content_gift_prefs(npc_id,bundle_id,enabled)
select h.hero,'fd_'||h.food,true from public.content_hero_people h on conflict(npc_id,bundle_id) do nothing;

insert into public.content_lunch_lines(speaker,liked,other) values
  ('shepherd','옥수수는 한 줄씩 먹어야 해요. 저랑 같이 세어 볼래요?','다들 한 입씩 먹었죠? 저도 이제 먹을게요.'),
  ('trapper','버섯 꼬치네요. 저 끝에 작은 것 하나만요. …괜찮으면요.','남은 건 제가 싸 둘게요. …괜찮으면요.'),
  ('lamplighter','맑은 국에 등불이 비쳐요. 좋아하는 국이라 한참 보고 싶네요.','안 급해요. 천천히 드세요. 등은 켜 둘게요.'),
  ('watcher','군감자 냄새는 망루 위에서도 알아요. 오늘은 꽤 가까웠네요.','딱 밥 먹을 시간이었어요. 어떻게 아셨어요?'),
  ('mirrorkeeper','은어 껍질이 반짝이네요. 이렇게 구우면 저도 두 마리 먹어요.','가만히 있어 봐요. 입가에 한 알 묻었어요.'),
  ('rosekeeper','채소가 아직 아삭해요! 이 잎도 먹어 봐요.','다 먹고 물 한 잔 더 마셔요. 제가 따라 올게요.'),
  ('ringsmith','감자부터 먹을게요. 식으면 바삭한 데가 없어져요.','됐고, 그릇 줘요. 금 간 데부터 붙여 줄게요.'),
  ('duneguide','감자 수프군요. 한 그릇 더 청해도 되겠습니까?','따뜻합니다. 차를 좀 올려도 되겠습니까?'),
  ('cavepainter','이 주황색 좀 봐. 내가 제일 좋아하는 색이야. 맛도.','잠깐. 그릇 그림자만 그려 놓고 먹을게.'),
  ('letterdiver','문어가 이렇게 부드러울 수도 있네요. 추신. 한 입 더 먹었어요.','잘 먹었어요. 추신. 같이 먹어서 좋았어요.'),
  ('eggkeeper','붕어구이군. 가시는 내가 바른다. 살은 이쪽에 둬.','따뜻할 때 먹어. 내 몫은 여기 있다.'),
  ('glassblower','노릇한 데가 제일 맛있어요. 뜨거워요, 진짜로.','불 앞에서 먹던 밥 생각이 나요. 잘 먹었습니다.'),
  ('gatekeeper','토마토에 생선까지 넣었네요. 오늘은 그릇을 늦게 돌려드릴게요.','제 몫도 있네요. 문은 조금 더 열어 둘게요.'),
  ('namekeeper','한 상에 이렇게 여러 가지를요? 하나씩 적어 둬야겠어요.','제 숟가락도 놓아 주셨네요. 잘 먹을게요.')
on conflict(speaker) do update set liked=excluded.liked,other=excluded.other;

insert into public.content_hero_moves(id,hero,pos,name,act,grade,effect,normal,fine) values
  ('shepherd_1','shepherd',1,'지팡이 끝','attack',0,'{"to":"foe","cost":1,"shield":3,"dmg":8}','{"dmg":11}','{"dmg":15}'),
  ('shepherd_2','shepherd',2,'긴 휘파람','skill',0,'{"to":"self","cost":1,"taunt":1,"summon":7}','{"summon":10}','{"summon":14}'),
  ('shepherd_3','shepherd',3,'우리 지키기','guard',0,'{"to":"self","cost":1,"cover":1,"shield":10}','{"shield":15}','{"shield":21}'),
  ('shepherd_4','shepherd',4,'뿔 받기','skill',0,'{"to":"foe","cost":2,"brk":2,"taunt":1,"dmg":15}','{"dmg":20}','{"dmg":28}'),
  ('shepherd_5','shepherd',5,'돌팔매','attack',1,'{"to":"foe","cost":1,"mark":1,"dmg":6}','{"dmg":9}','{"dmg":14}'),
  ('shepherd_6','shepherd',6,'언덕 내리달리기','skill',2,'{"to":"foes","cost":2,"summon":5,"dmg":8}','{"dmg":11}','{"dmg":15}'),
  ('shepherd_7','shepherd',7,'양털 덮기','guard',3,'{"to":"ally","cost":1,"heal":4,"shield":9}','{"shield":13}','{"shield":19}'),
  ('shepherd_8','shepherd',8,'울타리 넘기','skill',4,'{"to":"self","cost":1,"shield":6,"taunt":1,"counter":10}','{"counter":14}','{"counter":20}'),
  ('shepherd_9','shepherd',9,'서른한 마리','special',3,'{"to":"foes","cost":0,"special":1,"big":1,"taunt":1,"dmg":15,"summon":10}',null,'{"dmg":23,"summon":15}'),
  ('shepherd_10','shepherd',10,'끝까지 세기','trait',0,'{"lowShield":5}',null,null),
  ('shepherd_11','shepherd',11,'익숙한 소리','trait',2,'{"extraSummon":4}',null,null),
  ('shepherd_12','shepherd',12,'울타리 안쪽','trait',4,'{"firstShield":12}',null,null),
  ('trapper_1','trapper',1,'쇠고리 던지기','attack',0,'{"to":"foe","cost":1,"brk":1,"dmg":7}','{"dmg":10}','{"dmg":15}'),
  ('trapper_2','trapper',2,'발목 덫','skill',0,'{"to":"foe","cost":2,"delay":1,"mark":1,"dmg":10}','{"dmg":15}','{"dmg":22}'),
  ('trapper_3','trapper',3,'매듭 풀기','guard',0,'{"to":"allies","cost":1,"heal":3}','{"heal":5}','{"heal":8}'),
  ('trapper_4','trapper',4,'톱니 걸기','skill',0,'{"to":"foe","cost":2,"brk":3,"dmg":14}','{"dmg":19}','{"dmg":26}'),
  ('trapper_5','trapper',5,'덫줄 당기기','attack',1,'{"to":"foe","cost":1,"weak":1,"dmg":5}','{"dmg":8}','{"dmg":12}'),
  ('trapper_6','trapper',6,'한 걸음 뒤로','skill',2,'{"to":"ally","cost":1,"heal":6,"boost":5}','{"boost":8}','{"boost":12}'),
  ('trapper_7','trapper',7,'손 내밀기','guard',3,'{"to":"ally","cost":1,"shield":10,"heal":3}','{"heal":7}','{"heal":12}'),
  ('trapper_8','trapper',8,'덫줄 잇기','skill',4,'{"to":"foes","cost":2,"mark":1,"dmg":8}','{"dmg":12}','{"dmg":16}'),
  ('trapper_9','trapper',9,'덫 거두는 날','special',3,'{"to":"foes","cost":0,"special":1,"big":1,"brk":3,"weak":1,"dmg":16}',null,'{"dmg":25}'),
  ('trapper_10','trapper',10,'덫 숨기기','trait',0,'{"delayDamage":4}',null,null),
  ('trapper_11','trapper',11,'굳은살','trait',2,'{"guardShield":2}',null,null),
  ('trapper_12','trapper',12,'빈틈 보기','trait',4,'{"weakDamage":3}',null,null),
  ('lamplighter_1','lamplighter',1,'심지 붙이기','attack',0,'{"to":"foe","cost":1,"burn":3,"dmg":6}','{"dmg":9}','{"dmg":14}'),
  ('lamplighter_2','lamplighter',2,'등불 나누기','skill',0,'{"to":"allies","cost":2,"heal":5,"shield":5}','{"shield":8}','{"shield":12}'),
  ('lamplighter_3','lamplighter',3,'곁불 쬐기','guard',0,'{"to":"ally","cost":1,"shield":6,"heal":7}','{"heal":12}','{"heal":18}'),
  ('lamplighter_4','lamplighter',4,'푸른 불길','skill',0,'{"to":"foe","cost":2,"brk":1,"vs_burn":8,"weak":1,"dmg":15}','{"dmg":21}','{"dmg":29}'),
  ('lamplighter_5','lamplighter',5,'등잔 흔들기','attack',1,'{"to":"foes","cost":1,"burn":1,"dmg":4}','{"dmg":6}','{"dmg":9}'),
  ('lamplighter_6','lamplighter',6,'심지 돋우기','skill',2,'{"to":"ally","cost":1,"heal":4,"boost":7}','{"boost":10}','{"boost":15}'),
  ('lamplighter_7','lamplighter',7,'바람 가리기','guard',3,'{"to":"self","cost":0,"boost":3,"shield":5}','{"shield":8}','{"shield":12}'),
  ('lamplighter_8','lamplighter',8,'등잔 기름','skill',4,'{"to":"foes","cost":2,"dmg":7,"burn":4}','{"burn":6}','{"burn":9}'),
  ('lamplighter_9','lamplighter',9,'늪길의 등불','special',3,'{"to":"allies","cost":0,"special":1,"big":1,"heal":8,"shield":9,"boost":4}',null,'{"heal":12,"shield":13,"boost":6}'),
  ('lamplighter_10','lamplighter',10,'밤길 말벗','trait',0,'{"clearSap":1}',null,null),
  ('lamplighter_11','lamplighter',11,'긴 심지','trait',2,'{"extraBurn":2}',null,null),
  ('lamplighter_12','lamplighter',12,'환한 등잔','trait',4,'{"extraShield":2}',null,null),
  ('watcher_1','watcher',1,'두 발 쏘기','attack',0,'{"to":"foe","cost":1,"hits":2,"dmg":4}','{"dmg":5}','{"dmg":7}'),
  ('watcher_2','watcher',2,'쇠뇌 연사','skill',0,'{"to":"foe","cost":2,"hits":4,"dmg":4}','{"dmg":5}','{"dmg":7}'),
  ('watcher_3','watcher',3,'낮은 난간','guard',0,'{"to":"self","cost":1,"boost":3,"shield":8}','{"shield":12}','{"shield":18}'),
  ('watcher_4','watcher',4,'틈새 겨냥','skill',0,'{"to":"foe","cost":2,"mark":1,"brk":1,"dmg":14}','{"dmg":19}','{"dmg":26}'),
  ('watcher_5','watcher',5,'깃화살','attack',1,'{"to":"foe","cost":1,"mark":1,"dmg":6}','{"dmg":10}','{"dmg":15}'),
  ('watcher_6','watcher',6,'큰 쇠살','skill',2,'{"to":"foe","cost":2,"brk":2,"dmg":19}','{"dmg":25}','{"dmg":33}'),
  ('watcher_7','watcher',7,'횃불 신호','guard',3,'{"to":"ally","cost":1,"shield":7,"boost":4}','{"boost":7}','{"boost":10}'),
  ('watcher_8','watcher',8,'망루 위에서','skill',4,'{"to":"foes","cost":2,"hits":2,"dmg":4}','{"dmg":6}','{"dmg":8}'),
  ('watcher_9','watcher',9,'일제 사격','special',3,'{"to":"foe","cost":0,"special":1,"big":1,"hits":4,"brk":1,"dmg":7}',null,'{"dmg":11}'),
  ('watcher_10','watcher',10,'정확한 시각','trait',0,'{"breakDmg":2}',null,null),
  ('watcher_11','watcher',11,'먼 눈','trait',2,'{"firstBoost":2}',null,null),
  ('watcher_12','watcher',12,'끝까지 겨냥','trait',4,'{"single":1}',null,null),
  ('mirrorkeeper_1','mirrorkeeper',1,'햇빛 비추기','attack',0,'{"to":"foes","cost":1,"brk":1,"dmg":6}','{"dmg":8}','{"dmg":11}'),
  ('mirrorkeeper_2','mirrorkeeper',2,'마주 보기','skill',0,'{"to":"self","cost":1,"shield":6,"taunt":1,"counter":9}','{"counter":14}','{"counter":20}'),
  ('mirrorkeeper_3','mirrorkeeper',3,'손거울','guard',0,'{"to":"self","cost":1,"counter":8,"shield":9}','{"shield":14}','{"shield":21}'),
  ('mirrorkeeper_4','mirrorkeeper',4,'거울 나란히','skill',0,'{"to":"foes","cost":2,"mark":1,"dmg":8}','{"dmg":12}','{"dmg":17}'),
  ('mirrorkeeper_5','mirrorkeeper',5,'거울 모서리','attack',1,'{"to":"foe","cost":1,"weak":1,"dmg":8}','{"dmg":11}','{"dmg":15}'),
  ('mirrorkeeper_6','mirrorkeeper',6,'빛 모으기','skill',2,'{"to":"foe","cost":2,"convert":30,"dmg":16}','{"dmg":22}','{"dmg":30}'),
  ('mirrorkeeper_7','mirrorkeeper',7,'옷깃 고치기','guard',3,'{"to":"ally","cost":1,"boost":4,"shield":14}','{"shield":18}','{"shield":24}'),
  ('mirrorkeeper_8','mirrorkeeper',8,'마주 선 거울','skill',4,'{"to":"foe","cost":2,"mark":1,"counter":10,"dmg":12}','{"dmg":17}','{"dmg":24}'),
  ('mirrorkeeper_9','mirrorkeeper',9,'일곱 면 거울','special',3,'{"to":"foes","cost":0,"special":1,"big":1,"dmg":16,"shield":9,"counter":12}',null,'{"dmg":24,"shield":13,"counter":18}'),
  ('mirrorkeeper_10','mirrorkeeper',10,'흠 없는 거울','trait',0,'{"extraCounter":6}',null,null),
  ('mirrorkeeper_11','mirrorkeeper',11,'은 뒷판','trait',2,'{"firstShield":12}',null,null),
  ('mirrorkeeper_12','mirrorkeeper',12,'눈부신 빛','trait',4,'{"attackDamage":3}',null,null),
  ('rosekeeper_1','rosekeeper',1,'가시 찌르기','attack',0,'{"to":"foe","cost":1,"dmg":8}','{"dmg":12}','{"dmg":17}'),
  ('rosekeeper_2','rosekeeper',2,'꽃잎 뿌리기','skill',0,'{"to":"allies","cost":1,"heal":4}','{"heal":6}','{"heal":9}'),
  ('rosekeeper_3','rosekeeper',3,'큰 잎 우산','guard',0,'{"to":"ally","cost":1,"heal":4,"shield":8}','{"shield":13}','{"shield":19}'),
  ('rosekeeper_4','rosekeeper',4,'가지 치기','skill',0,'{"to":"foe","cost":2,"weak":2,"dmg":15}','{"dmg":21}','{"dmg":28}'),
  ('rosekeeper_5','rosekeeper',5,'가위질','attack',1,'{"to":"foe","cost":1,"hits":2,"dmg":4}','{"dmg":5}','{"dmg":7}'),
  ('rosekeeper_6','rosekeeper',6,'흰 장미 한 송이','skill',2,'{"to":"ally","cost":1,"boost":5,"heal":7}','{"heal":11}','{"heal":16}'),
  ('rosekeeper_7','rosekeeper',7,'장미 울타리','guard',3,'{"to":"allies","cost":2,"heal":2,"shield":7}','{"shield":10}','{"shield":14}'),
  ('rosekeeper_8','rosekeeper',8,'가시 덤불','skill',4,'{"to":"foes","cost":2,"weak":1,"dmg":8}','{"dmg":11}','{"dmg":16}'),
  ('rosekeeper_9','rosekeeper',9,'꽃이 핀 아침','special',3,'{"to":"allies","cost":0,"special":1,"big":1,"energy":1,"heal":11,"shield":6}',null,'{"heal":17,"shield":9}'),
  ('rosekeeper_10','rosekeeper',10,'이슬 털기','trait',0,'{"clearWet":1,"healShield":1}',null,null),
  ('rosekeeper_11','rosekeeper',11,'가시 끝','trait',2,'{"weakDamage":3}',null,null),
  ('rosekeeper_12','rosekeeper',12,'새로 난 잎','trait',4,'{"extraHeal":2}',null,null),
  ('ringsmith_1','ringsmith',1,'고리 튕기기','attack',0,'{"to":"foe","cost":0,"dmg":5}','{"dmg":8}','{"dmg":12}'),
  ('ringsmith_2','ringsmith',2,'고리 돌리기','skill',0,'{"to":"ally","cost":0,"energy":1,"boost":3}','{"boost":5}','{"boost":8}'),
  ('ringsmith_3','ringsmith',3,'나사 조이기','guard',0,'{"to":"ally","cost":1,"shield":11}','{"shield":16}','{"shield":23}'),
  ('ringsmith_4','ringsmith',4,'고리 걸기','skill',0,'{"to":"foe","cost":2,"delay":1,"dmg":12}','{"dmg":18}','{"dmg":25}'),
  ('ringsmith_5','ringsmith',5,'놋쇠 자','attack',1,'{"to":"foe","cost":1,"brk":1,"dmg":7}','{"dmg":10}','{"dmg":15}'),
  ('ringsmith_6','ringsmith',6,'엇갈린 톱니','skill',2,'{"to":"foe","cost":2,"hits":2,"brk":1,"dmg":8}','{"dmg":11}','{"dmg":15}'),
  ('ringsmith_7','ringsmith',7,'빈칸 메우기','guard',3,'{"to":"self","cost":0,"shield":5,"boost":3}','{"boost":5}','{"boost":8}'),
  ('ringsmith_8','ringsmith',8,'축 맞추기','skill',4,'{"to":"foe","cost":1,"mark":1,"energy":1,"dmg":8}','{"dmg":11}','{"dmg":16}'),
  ('ringsmith_9','ringsmith',9,'다시 도는 하늘','special',3,'{"to":"foes","cost":0,"special":1,"big":1,"brk":2,"energy":1,"dmg":17}',null,'{"dmg":26}'),
  ('ringsmith_10','ringsmith',10,'빠른 손','trait',0,'{"lead":1}',null,null),
  ('ringsmith_11','ringsmith',11,'기름칠','trait',2,'{"extraBoost":3}',null,null),
  ('ringsmith_12','ringsmith',12,'맞물린 톱니','trait',4,'{"skillDmg":3}',null,null),
  ('duneguide_1','duneguide',1,'길막대','attack',0,'{"to":"foe","cost":1,"shield":3,"dmg":7}','{"dmg":10}','{"dmg":15}'),
  ('duneguide_2','duneguide',2,'긴 천 내리기','skill',0,'{"to":"allies","cost":1,"heal":3,"shield":2}','{"shield":4}','{"shield":7}'),
  ('duneguide_3','duneguide',3,'천막 그늘','guard',0,'{"to":"ally","cost":1,"shield":7,"heal":6}','{"heal":10}','{"heal":16}'),
  ('duneguide_4','duneguide',4,'모래 언덕','skill',0,'{"to":"foe","cost":2,"delay":1,"weak":1,"dmg":10}','{"dmg":16}','{"dmg":23}'),
  ('duneguide_5','duneguide',5,'발밑 쓸기','attack',1,'{"to":"foe","cost":1,"weak":1,"dmg":6}','{"dmg":9}','{"dmg":14}'),
  ('duneguide_6','duneguide',6,'긴 밤 걷기','skill',2,'{"to":"foe","cost":2,"drain":40,"dmg":15}','{"dmg":21}','{"dmg":29}'),
  ('duneguide_7','duneguide',7,'차 한 모금','guard',3,'{"to":"self","cost":0,"heal":4,"boost":4}','{"boost":7}','{"boost":11}'),
  ('duneguide_8','duneguide',8,'돌아오는 길','skill',4,'{"to":"foe","cost":2,"brk":2,"shield":5,"dmg":17}','{"dmg":23}','{"dmg":31}'),
  ('duneguide_9','duneguide',9,'밤길 건너기','special',3,'{"to":"allies","cost":0,"special":1,"big":1,"energy":1,"heal":9,"boost":5}',null,'{"heal":14,"boost":8}'),
  ('duneguide_10','duneguide',10,'발자국 찾기','trait',0,'{"clearSand":1,"healShield":1}',null,null),
  ('duneguide_11','duneguide',11,'긴 걸음','trait',2,'{"slowTide":3}',null,null),
  ('duneguide_12','duneguide',12,'오래 우린 차','trait',4,'{"lowDamage":3}',null,null),
  ('cavepainter_1','cavepainter',1,'숯으로 긋기','attack',0,'{"to":"foe","cost":1,"mark":1,"dmg":6}','{"dmg":9}','{"dmg":14}'),
  ('cavepainter_2','cavepainter',2,'덧그리기','skill',0,'{"to":"foe","cost":1,"brk":1,"trace":35,"dmg":6}','{"dmg":10}','{"dmg":15}'),
  ('cavepainter_3','cavepainter',3,'흙손 자국','guard',0,'{"to":"self","cost":1,"boost":4,"shield":9}','{"shield":14}','{"shield":20}'),
  ('cavepainter_4','cavepainter',4,'벽 속의 사슴','skill',0,'{"to":"self","cost":1,"shield":3,"summon":8}','{"summon":11}','{"summon":15}'),
  ('cavepainter_5','cavepainter',5,'붉은 흙칠','attack',1,'{"to":"foe","cost":1,"burn":2,"dmg":8}','{"dmg":11}','{"dmg":15}'),
  ('cavepainter_6','cavepainter',6,'떼 지어 나는 새','skill',2,'{"to":"foes","cost":2,"summon":6,"dmg":7}','{"dmg":10}','{"dmg":15}'),
  ('cavepainter_7','cavepainter',7,'손바닥 찍기','guard',3,'{"to":"ally","cost":1,"boost":5,"shield":12}','{"shield":17}','{"shield":23}'),
  ('cavepainter_8','cavepainter',8,'선 잇기','skill',4,'{"to":"foe","cost":2,"brk":2,"trace":50,"dmg":12}','{"dmg":18}','{"dmg":25}'),
  ('cavepainter_9','cavepainter',9,'벽을 달리는 말','special',3,'{"to":"foe","cost":0,"special":1,"big":1,"trace":50,"dmg":17,"summon":8}',null,'{"dmg":25,"summon":12}'),
  ('cavepainter_10','cavepainter',10,'밑그림','trait',0,'{"sketch":1,"firstBoost":6}',null,null),
  ('cavepainter_11','cavepainter',11,'또렷한 선','trait',2,'{"extraSummon":5}',null,null),
  ('cavepainter_12','cavepainter',12,'붉은 흙가루','trait',4,'{"vsFire":4}',null,null),
  ('letterdiver_1','letterdiver',1,'물병 던지기','attack',0,'{"to":"foe","cost":1,"drain":30,"dmg":8}','{"dmg":11}','{"dmg":15}'),
  ('letterdiver_2','letterdiver',2,'병마개 열기','skill',0,'{"to":"foes","cost":2,"brk":1,"dmg":9}','{"dmg":13}','{"dmg":18}'),
  ('letterdiver_3','letterdiver',3,'구명줄','guard',0,'{"to":"ally","cost":1,"heal":3,"shield":10}','{"shield":14}','{"shield":20}'),
  ('letterdiver_4','letterdiver',4,'물살 가르기','skill',0,'{"to":"foe","cost":2,"brk":1,"drain":40,"dmg":16}','{"dmg":22}','{"dmg":30}'),
  ('letterdiver_5','letterdiver',5,'갈고리 줄','attack',1,'{"to":"foe","cost":1,"brk":1,"dmg":6}','{"dmg":10}','{"dmg":15}'),
  ('letterdiver_6','letterdiver',6,'편지 말리기','skill',2,'{"to":"ally","cost":1,"shield":7,"boost":5}','{"boost":8}','{"boost":12}'),
  ('letterdiver_7','letterdiver',7,'잠수모 쓰기','guard',3,'{"to":"self","cost":1,"shield":13,"boost":6}','{"shield":18}','{"shield":24}'),
  ('letterdiver_8','letterdiver',8,'바닥 차기','skill',4,'{"to":"foe","cost":2,"convert":30,"mark":1,"dmg":16}','{"dmg":22}','{"dmg":29}'),
  ('letterdiver_9','letterdiver',9,'밀려오는 답장','special',3,'{"to":"foes","cost":0,"special":1,"big":1,"drain":25,"dmg":20}',null,'{"dmg":30}'),
  ('letterdiver_10','letterdiver',10,'깊은 물살','trait',0,'{"tide":2}',null,null),
  ('letterdiver_11','letterdiver',11,'단단한 매듭','trait',2,'{"guardShield":3}',null,null),
  ('letterdiver_12','letterdiver',12,'추신','trait',4,'{"extraBoost":3}',null,null),
  ('eggkeeper_1','eggkeeper',1,'창끝 밀기','attack',0,'{"to":"foe","cost":1,"brk":1,"dmg":7}','{"dmg":10}','{"dmg":15}'),
  ('eggkeeper_2','eggkeeper',2,'비늘 사이','skill',0,'{"to":"foe","cost":2,"mark":1,"dmg":19}','{"dmg":25}','{"dmg":34}'),
  ('eggkeeper_3','eggkeeper',3,'알 품기','guard',0,'{"to":"self","cost":1,"cover":1,"shield":10}','{"shield":15}','{"shield":22}'),
  ('eggkeeper_4','eggkeeper',4,'어깨 위의 용','skill',0,'{"to":"self","cost":1,"shield":5,"summon":7}','{"summon":10}','{"summon":14}'),
  ('eggkeeper_5','eggkeeper',5,'창대 돌리기','attack',1,'{"to":"foe","cost":1,"weak":1,"dmg":6}','{"dmg":9}','{"dmg":14}'),
  ('eggkeeper_6','eggkeeper',6,'둥지 지키기','skill',2,'{"to":"foe","cost":2,"taunt":1,"shield":9,"dmg":13}','{"dmg":19}','{"dmg":26}'),
  ('eggkeeper_7','eggkeeper',7,'창 고쳐 쥐기','guard',3,'{"to":"self","cost":1,"shield":7,"boost":7}','{"boost":11}','{"boost":16}'),
  ('eggkeeper_8','eggkeeper',8,'긴 창 내밀기','skill',4,'{"to":"foe","cost":2,"brk":2,"dmg":16,"counter":9}','{"counter":14}','{"counter":20}'),
  ('eggkeeper_9','eggkeeper',9,'한 걸음 내딛기','special',3,'{"to":"foe","cost":0,"special":1,"big":1,"cover":1,"dmg":30,"shield":10}',null,'{"dmg":44,"shield":15}'),
  ('eggkeeper_10','eggkeeper',10,'오랜 솜씨','trait',0,'{"single":2}',null,null),
  ('eggkeeper_11','eggkeeper',11,'털가죽 어깨','trait',2,'{"firstShield":7}',null,null),
  ('eggkeeper_12','eggkeeper',12,'첫 날갯짓','trait',4,'{"extraSummon":4}',null,null),
  ('glassblower_1','glassblower',1,'달군 구슬','attack',0,'{"to":"foe","cost":1,"burn":3,"dmg":6}','{"dmg":9}','{"dmg":14}'),
  ('glassblower_2','glassblower',2,'유리 불기','skill',0,'{"to":"foes","cost":2,"burn":4,"dmg":7}','{"dmg":11}','{"dmg":15}'),
  ('glassblower_3','glassblower',3,'찬물 담그기','guard',0,'{"to":"self","cost":1,"cool":1,"shield":9}','{"shield":14}','{"shield":21}'),
  ('glassblower_4','glassblower',4,'유리 꽃','skill',0,'{"to":"foe","cost":2,"brk":2,"vs_burn":10,"dmg":15}','{"dmg":21}','{"dmg":29}'),
  ('glassblower_5','glassblower',5,'쇠대롱','attack',1,'{"to":"foe","cost":1,"shield":3,"dmg":8}','{"dmg":11}','{"dmg":16}'),
  ('glassblower_6','glassblower',6,'유리창 세우기','skill',2,'{"to":"allies","cost":2,"cool":1,"shield":7}','{"shield":10}','{"shield":14}'),
  ('glassblower_7','glassblower',7,'숨 멈추기','guard',3,'{"to":"self","cost":0,"shield":9,"boost":5}','{"shield":13}','{"shield":18}'),
  ('glassblower_8','glassblower',8,'유리 깨기','skill',4,'{"to":"foes","cost":2,"brk":1,"convert":30,"dmg":7}','{"dmg":10}','{"dmg":15}'),
  ('glassblower_9','glassblower',9,'꽃 피는 가마','special',3,'{"to":"foes","cost":0,"special":1,"big":1,"dmg":16,"burn":5,"shield":8}',null,'{"dmg":24,"burn":8,"shield":12}'),
  ('glassblower_10','glassblower',10,'고른 숨','trait',0,'{"skillDmg":3}',null,null),
  ('glassblower_11','glassblower',11,'남은 불씨','trait',2,'{"extraBurn":3}',null,null),
  ('glassblower_12','glassblower',12,'두꺼운 유리','trait',4,'{"extraShield":4}',null,null),
  ('gatekeeper_1','gatekeeper',1,'열쇠 꾸러미','attack',0,'{"to":"foe","cost":1,"brk":1,"dmg":7}','{"dmg":10}','{"dmg":15}'),
  ('gatekeeper_2','gatekeeper',2,'문 닫기','skill',0,'{"to":"foe","cost":2,"delay":1,"drain":40,"dmg":11}','{"dmg":16}','{"dmg":23}'),
  ('gatekeeper_3','gatekeeper',3,'문턱에 서기','guard',0,'{"to":"self","cost":1,"cover":1,"counter":8,"shield":7}','{"shield":11}','{"shield":16}'),
  ('gatekeeper_4','gatekeeper',4,'빗장 걸기','skill',0,'{"to":"foe","cost":2,"brk":3,"dmg":14}','{"dmg":20}','{"dmg":28}'),
  ('gatekeeper_5','gatekeeper',5,'붉은 등','attack',1,'{"to":"foe","cost":1,"drain":40,"dmg":7}','{"dmg":10}','{"dmg":15}'),
  ('gatekeeper_6','gatekeeper',6,'족쇄 풀기','skill',2,'{"to":"ally","cost":1,"energy":1,"heal":7}','{"heal":11}','{"heal":16}'),
  ('gatekeeper_7','gatekeeper',7,'문틈 남기기','guard',3,'{"to":"ally","cost":1,"boost":3,"shield":10}','{"shield":15}','{"shield":21}'),
  ('gatekeeper_8','gatekeeper',8,'되돌아온 열쇠','skill',4,'{"to":"foe","cost":2,"taunt":1,"counter":11,"dmg":14}','{"dmg":20}','{"dmg":27}'),
  ('gatekeeper_9','gatekeeper',9,'닫히지 않는 문','special',3,'{"to":"foes","cost":0,"special":1,"big":1,"brk":3,"dmg":16,"counter":13}',null,'{"dmg":25,"counter":20}'),
  ('gatekeeper_10','gatekeeper',10,'남은 몫','trait',0,'{"extraDrain":15}',null,null),
  ('gatekeeper_11','gatekeeper',11,'문지방','trait',2,'{"guardShield":3}',null,null),
  ('gatekeeper_12','gatekeeper',12,'되돌려 주기','trait',4,'{"extraCounter":5}',null,null),
  ('namekeeper_1','namekeeper',1,'먹점 찍기','attack',0,'{"to":"foe","cost":1,"mark":1,"dmg":6}','{"dmg":9}','{"dmg":14}'),
  ('namekeeper_2','namekeeper',2,'이름 부르기','skill',0,'{"to":"ally","cost":1,"heal":5,"boost":6}','{"boost":9}','{"boost":14}'),
  ('namekeeper_3','namekeeper',3,'책 덮기','guard',0,'{"to":"ally","cost":1,"shield":11}','{"shield":16}','{"shield":23}'),
  ('namekeeper_4','namekeeper',4,'줄 긋기','skill',0,'{"to":"foe","cost":2,"weak":2,"dmg":14}','{"dmg":19}','{"dmg":26}'),
  ('namekeeper_5','namekeeper',5,'펜촉 세우기','attack',1,'{"to":"foe","cost":1,"brk":1,"dmg":7}','{"dmg":10}','{"dmg":15}'),
  ('namekeeper_6','namekeeper',6,'여백 남기기','skill',2,'{"to":"allies","cost":2,"boost":3,"shield":6}','{"shield":9}','{"shield":13}'),
  ('namekeeper_7','namekeeper',7,'책갈피','guard',3,'{"to":"self","cost":1,"heal":6,"shield":7}','{"shield":12}','{"shield":18}'),
  ('namekeeper_8','namekeeper',8,'날짜 적기','skill',4,'{"to":"foe","cost":2,"brk":2,"drain":30,"dmg":17}','{"dmg":23}','{"dmg":31}'),
  ('namekeeper_9','namekeeper',9,'다시 부르기','special',3,'{"to":"allies","cost":0,"special":1,"big":1,"recall":1,"heal":8,"boost":3}',null,'{"heal":10,"boost":4}'),
  ('namekeeper_10','namekeeper',10,'돌려받는 몫','trait',0,'{"reclaim":1,"healShield":1}',null,null),
  ('namekeeper_11','namekeeper',11,'꼼꼼한 글씨','trait',2,'{"extraBoost":2}',null,null),
  ('namekeeper_12','namekeeper',12,'두꺼운 표지','trait',4,'{"firstShield":8}',null,null)
on conflict(id) do update set name=excluded.name,act=excluded.act,grade=excluded.grade,
  effect=excluded.effect,normal=excluded.normal,fine=excluded.fine;

-- 처음 이긴 기록을 옮긴다. 이야기 장면을 보았다는 표시는 여기서 쓰지 않는다.
create or replace function public.people_sync(uid uuid) returns text[]
language plpgsql set search_path='' as $$
declare
  joined text[];
begin
  if public.run_setting('people',0)<>1 then return '{}'; end if;
  with met as (
    insert into public.player_heroes(player,hero,grade,learned,equipped)
    select uid,h.hero,r.initial,
      array_agg(m.id order by m.pos),
      array_agg(m.id order by array_position(array[1,2,4,3],m.pos)) filter(where m.pos<=4)
    from public.player_plains b join public.content_hero_people h on b.beaten ? h.region
    join public.content_hero_roster r on r.hero=h.hero
    join public.content_hero_moves m on m.hero=h.hero and m.pos<=8 and m.grade<=r.initial
    where b.player=uid and not exists(select from public.player_heroes p where p.player=uid and p.hero=h.hero)
    group by h.hero,r.initial order by h.hero
    on conflict(player,hero) do nothing returning hero
  ) select coalesce(array_agg(hero order by hero),'{}') into joined from met;
  if cardinality(joined)>0 then
    insert into public.npc_affinity(player,npc,last_day,day_gain)
      select uid,x,public.plain_day(),0 from unnest(joined) x
      on conflict(player,npc) do nothing;
  end if;
  return joined;
end $$;

-- 새 판에서는 출발할 때 아는 사람만 교대할 수 있다.
create or replace function public.people_two(companions text[], roster jsonb) returns text[]
language plpgsql stable set search_path='' as $$
declare
  two text[]:=array(select t.id from public.content_trip_heroes t
      where t.id<>'me' and t.id=any(companions) and roster ? t.id order by t.sort);
begin
  if cardinality(companions) is distinct from 2 or cardinality(two)<>2 then raise exception 'bad party'; end if;
  return two;
end $$;

create or replace function public.people_invites(uid uuid) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('invites',coalesce(d.invites,0),'remaining',10-coalesce(d.pity,0),
    'eligible',exists(select from public.player_heroes p join public.content_hero_people h using(hero)
        join public.content_hero_roster r using(hero) where p.player=uid and r.initial>=2))
  from (values(uid)) q(id) left join public.player_hero_draws d on d.player=q.id and d.pool='land';
$$;

create or replace function public.hero_draw(request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=public.run_me();
  d public.player_hero_draws;
  result jsonb;
  eligible boolean;
  winner record;
  total int;
begin
  if request is null then raise exception 'bad request'; end if;
  select * into d from public.player_hero_draws b where b.player=uid and b.pool='land' for update;
  if d.player is null then raise exception 'no invite'; end if;
  select a.result into result from public.player_hero_receipts a
    where a.player=uid and a.pool='land' and a.request=hero_draw.request;
  if found then return result; end if;
  if public.run_setting('people',0)<>1 then raise exception 'off'; end if;
  if d.invites<1 then raise exception 'no invite'; end if;
  eligible:=(public.people_invites(uid)->>'eligible')::boolean;
  select h.hero,r.initial,g.label into winner
    from public.player_heroes p join public.content_hero_people h using(hero)
    join public.content_hero_roster r using(hero) join public.content_hero_ranks g on g.grade=r.initial
    where p.player=uid and (d.pity<9 or not eligible or r.initial>=2)
    order by random() limit 1;
  if not found then raise exception 'no companion'; end if;
  update public.player_heroes p set shards=p.shards+1 where p.player=uid and p.hero=winner.hero
    returning p.shards into strict total;
  update public.player_hero_draws b set invites=d.invites-1,
    pity=case when winner.initial>=2 then 0 when not eligible then d.pity else d.pity+1 end
    where b.player=uid and b.pool='land';
  result:=public.people_invites(uid)||jsonb_build_object('hero',winner.hero,'grade',winner.label,'gain',1,'shards',total);
  insert into public.player_hero_receipts(player,pool,request,hero,result)
    values(uid,'land',request,winner.hero,result);
  return result;
end $$;

CREATE OR REPLACE FUNCTION public.trip_rules()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'heroes', (select jsonb_object_agg(h.id, jsonb_build_object('name', h.name, 'hp', h.hp,
        'skills', (select jsonb_agg(k.id order by k.sort) from public.content_trip_skills k where k.who = h.id))) from public.content_trip_heroes h where not exists(select from public.content_hero_people c where c.hero=h.id)),
    'crew', (select jsonb_agg(h.id order by h.sort) from public.content_trip_heroes h where h.enabled and h.id <> 'me'),
    'skills', (select jsonb_object_agg(k.id, to_jsonb(k) - 'target' - 'sort' - 'updated_at' || jsonb_build_object('to', k.target)) from public.content_trip_skills k),
    'foes', (select jsonb_object_agg(f.id, jsonb_build_object('name', f.name, 'hp', f.hp, 'start', f.starts, 'moves', f.moves) || f.traits) from public.content_trip_foes f where f.region = 'plain'),
    'packs', (select jsonb_object_agg(p.kind, p.list) from (select x.kind, jsonb_agg(to_jsonb(x.foes) order by x.sort) as list from public.content_trip_packs x where x.enabled group by x.kind) p),
    'gifts', (select jsonb_agg(jsonb_build_object('id', g.id, 'who', g.who, 'name', g.name, 'text', g.text, 'skill', g.skill, 'patch', g.patch) order by g.sort) from public.content_trip_gifts g where g.enabled),
    'steps', (select jsonb_agg(jsonb_build_object('always', to_jsonb(t.always), 'one_of', to_jsonb(t.one_of), 'early', t.early) order by t.step) from public.content_trip_steps t),
    'events', (select jsonb_agg(jsonb_build_object('id', e.id, 'hurt', e.hurt, 'heal', e.heal) order by e.sort) from public.content_trip_events e where e.enabled and e.region = 'plain'),
    'cfg', jsonb_build_object('energy', public.trip_setting('energy', 4), 'mark', public.trip_setting('mark', 150), 'weak', public.trip_setting('weak', 65),
      'rest', public.trip_setting('rest', 40), 'revive', public.trip_setting('revive', 25), 'bond', public.trip_setting('bond', 4)));
$function$;

CREATE OR REPLACE FUNCTION public.plain_pow(who uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with g as (select public.plain_grow(p.str, p.def, p.agi, p.luk, p.max_hp, (select max(x.level) from public.gear x where x.player = p.id)::integer) as v from public.profiles p where p.id = who),
    m as (select (g.v ->> 'atk')::integer as atk, (g.v ->> 'hp')::integer as hp from g)
  select jsonb_build_object('me', jsonb_build_object('atk', m.atk, 'hp', m.hp), 'might', (m.atk + m.hp) / 2)
    || (select jsonb_object_agg(h.id, jsonb_build_object('atk', 100 + (m.atk - 100) * q.share / 100 + q.up, 'hp', 100 + (m.hp - 100) * q.share / 100 + q.up))
      from public.content_trip_heroes h
      cross join lateral (select public.plain_setting('share', 60) as share, public.plain_setting('heart', 5)
        * coalesce((select public.npc_stage(a.points) from public.npc_affinity a where a.player = who and a.npc = h.npc), 0) as up) q
      where h.id <> 'me' and not exists(select from public.content_hero_people c where c.hero=h.id))
    from m;
$function$;

CREATE OR REPLACE FUNCTION public.hero_pow(who uuid, loadout jsonb)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with g as (select public.hero_grow(p.str, p.def, p.agi, p.luk, p.max_hp, (select max(x.level) from public.gear x where x.player = p.id)::integer) as v from public.profiles p where p.id = who),
    m as (select (g.v ->> 'atk')::integer as atk, (g.v ->> 'hp')::integer as hp from g)
  select jsonb_build_object('loadout',loadout,'me', jsonb_build_object('atk', m.atk, 'hp', m.hp), 'might', (m.atk + m.hp) / 2)
    || (select jsonb_object_agg(h.id, jsonb_build_object('atk', ((100 + (m.atk - 100) * q.share / 100 + q.up)*q.mult+50)/100, 'hp', ((100 + (m.hp - 100) * q.share / 100 + q.up)*q.mult+50)/100))
      from public.content_trip_heroes h
      cross join lateral (select 100+4*(loadout->h.id->>'level')::int as mult,public.plain_setting('share', 60) as share, public.plain_setting('heart', 5)
        * coalesce((select public.npc_stage(a.points) from public.npc_affinity a where a.player = who and a.npc = h.npc), 0) as up) q
      where h.id <> 'me' and loadout ? h.id)
    from m;
$function$;

CREATE OR REPLACE FUNCTION public.hero_list(uid uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with wins as (select count(*) as n from jsonb_object_keys((public.run_book(uid,'plain')).beaten)),
 roster as (
  select h.hero,case when c.hero is not null then public.story_display(uid,h.hero,n.name) end as person,coalesce(p.shards,0) shards,p.equipped,
   case when h.hero='me' then (select max(grade) from public.content_hero_ranks where wins.n>=wins)
   else greatest(p.grade,h.initial) end grade,coalesce(public.npc_stage(a.points),0)::int hearts
  from public.content_hero_roster h cross join wins
  join public.content_trip_heroes t on t.id=h.hero
  left join public.content_hero_people c on c.hero=h.hero
  left join public.content_npcs n on n.id=c.hero
  left join public.player_heroes p on p.player=uid and p.hero=h.hero
  left join public.npc_affinity a on a.player=uid and a.npc=t.npc
  where case when c.hero is null then t.enabled else public.run_setting('people',0)=1 and p.hero is not null end)
 select jsonb_object_agg(q.hero,jsonb_strip_nulls(jsonb_build_object('level',q.grade,'name',q.person,
  'grade',case when q.hero<>'me' then g.label end,'shards',q.shards,'hearts',q.hearts,
  'cost',case when q.hero<>'me' then (g.cost*(100-5*least(4,q.hearts))+99)/100 else 0 end,
  'learned',x.learned,'skills',coalesce(q.equipped,x.initial),'traits',x.traits,'special',x.special,
  'gauge',g.gauge,'gear',jsonb_build_object('power',0,'effects','{}'::jsonb))))
 from roster q join public.content_hero_ranks g on g.grade=q.grade
 cross join lateral (
  select array_agg(m.id order by m.pos) filter(where m.pos<=8) learned,
   array_agg(m.id order by array_position(array[1,2,4,3],m.pos)) filter(where m.pos<=4) initial,
   array_agg(m.id order by m.pos) filter(where m.act='trait') traits,
   max(m.id) filter(where m.act='special') special
  from public.content_hero_moves m where m.hero=q.hero and m.grade<=q.grade) x;
$function$;

CREATE OR REPLACE FUNCTION public.hero_open()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 uid uuid:=public.run_me();
 roster jsonb;
 legacy jsonb:=public.trip_rules()->'skills';
begin
 perform public.people_sync(uid);
 roster:=public.hero_list(uid);
 return jsonb_build_object('roster',roster,
 'lands',(select jsonb_object_agg(h.region,h.might) from public.content_hero_floors h
   join public.content_plain_regions g on g.id=h.region and g.enabled and g.run where h.floor=1), 'ranks',(select jsonb_agg(g order by grade) from public.content_hero_ranks g),
 'moves',(select jsonb_object_agg(m.id,to_jsonb(m)||case when legacy ? m.id then jsonb_build_object('effect',legacy->m.id,
 'normal',(select patch from public.content_trip_gifts where skill=m.id),'fine',(select patch from public.content_run_gifts where skill=m.id)) else '{}' end)
 from public.content_hero_moves m where roster ? m.hero))
 || case when public.run_setting('people',0)=1 then jsonb_build_object('draw',public.people_invites(uid)) else '{}'::jsonb end;
end;
$function$;

CREATE OR REPLACE FUNCTION public.hero_scale(e jsonb, a integer, h integer)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 select coalesce(jsonb_object_agg(k,case
 when k in ('shield','heal','firstShield','guardShield','lowShield','extraHeal','extraShield','healShield') then to_jsonb(((v::text)::int*h+50)/100)
 when k in ('dmg','counter','summon','boost','vs_burn','lowDamage','firstBoost','extraBoost','weakDamage','attackDamage','extraSummon','vsFire',
 'tide','slowTide','single','delayDamage','breakDmg','skillDmg','extraCounter')
 then to_jsonb(((v::text)::int*a+50)/100)
 when k in ('burn','extraBurn') then to_jsonb(((v::text)::int*((100+a)/2)+50)/100)
 else v end),'{}') from jsonb_each(e) x(k,v)
$function$;

CREATE OR REPLACE FUNCTION public.hero_rules(r jsonb, loadout jsonb, pow jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
 heroes jsonb:=r->'heroes'; moves jsonb:='{}'; acts jsonb:='{}'; gifts jsonb[]:='{}'; traits jsonb;
 m record; a int; h int; e jsonb; p jsonb; g jsonb; fine boolean; t text;
 empty_move jsonb:='{"dmg":0,"hits":1,"brk":0,"burn":0,"mark":0,"weak":0,"vs_burn":0,"heal":0,"shield":0,"boost":0,"energy":0,"cover":0,"big":0}';
begin
 -- 옛 모험의 여섯 명에 출발할 때 고정한 지역 동료만 합친다.
 select heroes||coalesce(jsonb_object_agg(t.id,jsonb_build_object('hp',(t.hp*(pow->t.id->>'hp')::int+50)/100)),'{}')
 into heroes from public.content_hero_people c join public.content_trip_heroes t on t.id=c.hero where loadout ? c.hero;
 for m in select x.*,loadout->x.hero as crew from public.content_hero_moves x where
  loadout->x.hero->'skills' ? x.id or loadout->x.hero->>'special'=x.id or loadout->x.hero->'traits' ? x.id order by x.hero,x.pos loop
  a:=(pow->m.hero->>'atk')::int; h:=(pow->m.hero->>'hp')::int;
  if m.act='trait' then
   traits:=coalesce(heroes->m.hero->'perks','{}')||public.hero_scale(m.effect,a,h);
   heroes:=jsonb_set(heroes,array[m.hero],heroes->m.hero||(m.crew-'learned'-'shards'-'cost'-'hearts')||jsonb_build_object('perks',traits));
   continue;
  end if;
  e:=case when r->'skills' ? m.id then r->'skills'->m.id else empty_move||public.hero_scale(m.effect||
    case when m.act='special' and m.crew->>'level'='5' then m.fine else '{}' end,a,h) end;
  moves:=moves||jsonb_build_object(m.id,e||jsonb_build_object('id',m.id,'who',m.hero,'name',m.name));
  acts:=acts||jsonb_build_object(m.id,case when m.act='special' then 'skill' else m.act end);
  if m.normal is null then continue; end if;
  foreach fine in array array[false,true] loop
   p:=public.hero_scale(case when fine then m.fine else m.normal end,a,h);
   select string_agg(case key when 'counter' then '반격' when 'boost' then '다음 공격' when 'shield' then '방패'
    when 'heal' then '회복' when 'burn' then '불' when 'summon' then '부르기' else '피해' end||' '||value,', ' order by key)
    into t from jsonb_each_text(p);
   gifts:=array_append(gifts,jsonb_build_object('id',case when fine then 'r_' else 'u_' end||m.id,
    'who',m.hero,'name',m.name,'skill',m.id,'text',t,'fine',fine,'patch',p));
  end loop;
 end loop;
 select coalesce(jsonb_agg(x.v order by x.i),'[]') into g from jsonb_array_elements(r->'gifts') with ordinality x(v,i)
 where x.v->>'skill' is null or moves ? (x.v->>'skill');
 return r||jsonb_build_object('heroes',heroes,
   'crew',(select jsonb_agg(t.id order by t.sort) from public.content_trip_heroes t where t.id<>'me' and loadout ? t.id),
   'skills',moves,'acts',acts,'gifts',g||to_jsonb(gifts));
end $function$;

CREATE OR REPLACE FUNCTION public.lunch_gain(uid uuid, person text)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  today date:=(now() at time zone 'Asia/Seoul')::date;
  a public.content_affinity_actions%rowtype;
  extra_npc_max int:=coalesce((select floor(s.value) from public.content_settings s
    where s.key='affinity.extra_npc_daily_max' and s.enabled),2);
  extra_account_max int:=coalesce((select floor(s.value) from public.content_settings s
    where s.key='affinity.extra_account_daily_max' and s.enabled),6);
  allowed boolean;
begin
  select x.* into a from public.content_affinity_actions x
    join public.content_npcs n on n.id=person and (n.enabled or exists(
      select 1 from public.content_hero_people h join public.player_heroes p using(hero)
      where p.player=uid and h.hero=person)) and x.target in ('both',n.kind)
    where x.action='gift' and x.enabled;
  if not found or a.points<1 then return 0; end if;
  select coalesce(sum(d.times) filter(where d.npc=person and d.action='gift'),0)<a.npc_daily_times
    and coalesce(sum(d.points) filter(where d.npc=person and d.action='gift'),0)<a.npc_daily_points
    and (a.account_daily_times is null or coalesce(sum(d.times) filter(where d.action='gift'),0)<a.account_daily_times)
    and (a.account_daily_points is null or coalesce(sum(d.points) filter(where d.action='gift'),0)<a.account_daily_points)
    and coalesce(sum(d.points) filter(where d.npc=person and d.action not in ('walk','trip')),0)<extra_npc_max
    and coalesce(sum(d.points) filter(where d.action not in ('walk','trip')),0)<extra_account_max
    into allowed from public.player_affinity_daily d where d.player=uid and d.day=today;
  if allowed is not true then return 0; end if;
  -- 처음 함께 먹은 동료도 오늘 대화 점수는 그대로 받을 수 있다.
  insert into public.npc_affinity(player,npc,last_day,day_gain)
    values(uid,person,today,0) on conflict(player,npc) do nothing;
  if (select f.points from public.npc_affinity f where f.player=uid and f.npc=person for update)>=public.npc_max_points()
    then return 0; end if;
  return public.npc_add_points(uid,person,'gift',1);
end $function$;

CREATE OR REPLACE FUNCTION public.run_open()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  p public.player_runs%rowtype;
  book public.player_plains;
  lands jsonb;
  land text;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if public.run_setting('on', 0) < 1 then
    return null;
  end if;
  if not exists (select 1 from public.profiles x where x.id = me) then
    raise exception 'no profile';
  end if;
  perform public.people_sync(me);
  -- 하던 판, 없으면 끝 화면을 아직 닫지 않은 마지막 판
  select * into p from public.player_runs x where x.player = me order by (x.status = 'on') desc, x.created_at desc limit 1;
  if p.status = 'quit' or p.seen or p.road is null then p := null; end if;
  book := public.run_book(me, coalesce(p.land, 'plain'));
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'open', public.plain_is_open(book, g.id), 'beaten', book.beaten ? g.id) order by g.sort), '[]'),
      coalesce(p.land, (array_agg(g.id order by g.sort))[1], 'plain')
    into lands, land from public.content_plain_regions g where g.enabled and g.run;
  return jsonb_build_object('run', case when p.id is not null then public.run_view(p) end, 'lands', lands,
    'rules', public.run_rules(coalesce(p.pow, public.plain_pow(me)), land, public.run_node(p)),
    'words', jsonb_build_object('tones', (select jsonb_object_agg(h.id, h.tone) from public.content_trip_heroes h where h.enabled or p.pow->'loadout' ? h.id
      or (public.run_setting('people',0)=1 and exists (select 1 from public.player_heroes b where b.player=me and b.hero=h.id))), 'events', '{}'::jsonb, 'tales', '{}'::jsonb,
      'lines', (select jsonb_object_agg(l.who, l.slots) from (select y.who, jsonb_object_agg(y.slot, y.list) as slots
        from (select x.who, x.slot || case when x.region = 'plain' then '' else '_' || x.region end as slot, jsonb_agg(x.text order by x.id) as list
          from public.content_trip_lines x join public.content_plain_regions g on g.id = x.region where x.enabled and (g.enabled or g.id = land) group by x.who, x.slot, x.region) y group by y.who) l)),
    'now', public.plain_ms());
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_start(companions text[], land text, heroes boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := public.run_me();
  p public.player_runs%rowtype;
  roster jsonb;
  two text[];
  dice bigint := 1 + floor(random() * 2147483645)::bigint;
begin
  if not exists (select 1 from public.profiles x where x.id = me) then
    raise exception 'no profile';
  end if;
  if exists (select 1 from public.profiles x where x.id = me and x.hp <= 0) then
    raise exception 'player is down';
  end if;
  if not exists (select 1 from public.content_plain_regions g where g.id = run_start.land and g.enabled and g.run) or not public.plain_is_open(public.run_book(me, run_start.land), run_start.land) then
    raise exception 'not open';
  end if;
  if heroes then
    -- 출발 직후 응답을 놓친 사이 설정이 바뀌어도 그 판의 명단으로 확인한다.
    select x.pow->'loadout' into roster from public.player_runs x
      where x.player=me and x.status='on' and x.step=0 for update;
    roster:=coalesce(roster,public.hero_list(me));
    two:=public.people_two(companions,roster);
  else
    two:=public.plain_two(companions);
  end if;
  insert into public.player_runs (player, land, seed, road, party, items) values (me, run_start.land, dice, public.run_road(run_start.land, dice), two, public.plain_items())
    on conflict (player) where status = 'on' do nothing returning * into p;
  if not found then
    -- 답을 못 받아 다시 부른 것이면 방금 만든 판을 준다
    select * into p from public.player_runs x where x.player = me and x.status = 'on' for update;
    if p.step is distinct from 0 or p.land <> run_start.land or p.party <> two then
      raise exception 'already on';
    end if;
  else
    -- 지난 판은 기록만 남긴다
    update public.player_runs x set road = null, seen = true, fight = null, fight_status = null, fight_state = null, fight_moves = '{}', last = null, offer = '{}' where x.player = me and x.id <> p.id and x.road is not null;
    if heroes then
      p.pow:=jsonb_build_object('loadout',public.gear_load(me,roster));
      p.road:=public.gear_road(p.road);
    end if;
    p := public.run_fit(p, true);
    update public.player_runs x set hp = p.hp, pow = p.pow, road = p.road where x.id = p.id;
  end if;
  return public.run_answer(p) || jsonb_build_object('rules', public.run_rules(p.pow, p.land, null));
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_start(companions text[], land text, heroes boolean, food text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := public.run_me();
  p public.player_runs%rowtype;
  roster jsonb;
  two text[];
  selected jsonb;
  dice bigint := 1 + floor(random() * 2147483645)::bigint;
begin
  if heroes is not true or run_start.food is null then raise exception 'bad food'; end if;
  if not exists (select 1 from public.profiles x where x.id = me) then
    raise exception 'no profile';
  end if;
  if exists (select 1 from public.profiles x where x.id = me and x.hp <= 0) then
    raise exception 'player is down';
  end if;
  if not exists (select 1 from public.content_plain_regions g where g.id = run_start.land and g.enabled and g.run) or not public.plain_is_open(public.run_book(me, run_start.land), run_start.land) then
    raise exception 'not open';
  end if;
  if heroes then
    -- 출발 직후 응답을 놓친 사이 설정이 바뀌어도 그 판의 명단으로 확인한다.
    select x.pow->'loadout' into roster from public.player_runs x
      where x.player=me and x.status='on' and x.step=0 for update;
    roster:=coalesce(roster,public.hero_list(me));
    two:=public.people_two(companions,roster);
  else
    two:=public.plain_two(companions);
  end if;
  insert into public.player_runs (player, land, seed, road, party, items) values (me, run_start.land, dice, public.run_road(run_start.land, dice), two, public.plain_items())
    on conflict (player) where status = 'on' do nothing returning * into p;
  if not found then
    -- 답을 못 받아 다시 부른 것이면 방금 만든 판을 준다
    select * into p from public.player_runs x where x.player = me and x.status = 'on' for update;
    if p.step is distinct from 0 or p.land <> run_start.land or p.party <> two or p.pow#>>'{lunch,id}' is distinct from run_start.food then
      raise exception 'already on';
    end if;
  else
    select jsonb_build_object('id',f.id,'name',f.name,'stat',f.stat,'pct',f.pct,'eaten',false)
      into selected from public.food_stock s join public.foods f on f.id=s.food
      where s.player=me and s.food=run_start.food and s.count>0 and f.enabled;
    if not found then raise exception 'bad food'; end if;
    -- 지난 판은 기록만 남긴다
    update public.player_runs x set road = null, seen = true, fight = null, fight_status = null, fight_state = null, fight_moves = '{}', last = null, offer = '{}' where x.player = me and x.id <> p.id and x.road is not null;
    p.pow:=jsonb_build_object('loadout',public.gear_load(me,roster),'lunch',selected);
    p.road:=public.gear_road(p.road);
    p := public.run_fit(p, true);
    update public.player_runs x set hp = p.hp, pow = p.pow, road = p.road where x.id = p.id;
  end if;
  return public.run_answer(p) || jsonb_build_object('rules', public.run_rules(p.pow, p.land, null));
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_swap(run uuid, step integer, companions text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  call text := 'swap:' || coalesce(array_to_string(run_swap.companions, ','), '');
  p public.player_runs := public.run_enter(run_swap.run, run_swap.step, call);
  two text[];
  gone text[];
  came text[];
  was jsonb;
begin
  if p.step <> run_swap.step then
    return public.run_answer(p);
  end if;
  perform public.run_at(p, array['rest']);
  two := case when p.pow ? 'loadout' then public.people_two(run_swap.companions,p.pow->'loadout')
    else public.plain_two(run_swap.companions) end;
  gone := array(select x.id from unnest(p.party) with ordinality as x (id, n) where x.id <> all (two) order by x.n);
  came := array(select x.id from unnest(two) with ordinality as x (id, n) where x.id <> all (p.party) order by x.n);
  was := p.hp;
  p.party := two;
  p.hp := (select jsonb_object_agg(h.key, h.value) from jsonb_each(was) h where h.key = 'me' or h.key = any (two));
  p := public.run_fit(p, false);
  -- 새로 온 사람은 바뀐 사람과 같은 비율의 체력으로 온다(다친 사람을 바꿔 채우지 못한다)
  for i in 1..cardinality(came) loop
    p.hp := jsonb_set(p.hp, array[came[i], 'hp'], to_jsonb(greatest(1, ((p.hp -> came[i] ->> 'max')::integer * (was -> gone[i] ->> 'hp')::integer / (was -> gone[i] ->> 'max')::integer))));
  end loop;
  return public.run_save(p, call, null);
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_view(p player_runs)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object('id', p.id, 'step', p.step, 'land', p.land, 'status', p.status, 'stage', p.stage,
    'road', (select jsonb_agg(n.v - 'event' order by n.i) from jsonb_array_elements(p.road) with ordinality as n (v, i)),
    'at', p.at, 'path', to_jsonb(p.path), 'next', to_jsonb(public.run_next(p)), 'party', to_jsonb(p.party), 'hp', p.hp, 'bag', to_jsonb(p.bag), 'items', p.items, 'offer', to_jsonb(p.offer),
    'talked', to_jsonb(array(select distinct t.who from public.player_plain_tales t where t.player = p.player and t.day = public.plain_day() order by 1)),
    'here', public.run_here(p),
    'fight', case when p.status = 'on' and p.stage = 'fight' then jsonb_build_object('run', public.run_row(p)) end,
    'end', case when p.status <> 'on' then jsonb_build_object('ms', p.ms, 'turns', p.turns, 'wins', p.wins, 'gains', p.gains,
      'opened', (select jsonb_build_object('id', g.id, 'name', g.name) from public.content_plain_regions g where g.id = p.opened)) end)
    || case when p.pow ? 'lunch' then jsonb_build_object('lunch',p.pow->'lunch') else '{}' end
    || case when p.last#>'{more,people}' is not null then jsonb_build_object('people',p.last#>'{more,people}') else '{}' end
    || case when p.last#>'{more,gear}' is not null then jsonb_build_object('gear',p.last#>'{more,gear}') else '{}' end;
$function$;

CREATE OR REPLACE FUNCTION public.run_save(p player_runs, call text, more jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  reward jsonb;
  joined text[];
  earned int:=0;
  met int;
begin
  if p.status='won' and call='moves' and public.run_setting('people',0)=1 then
    -- 초대장 먼저, 조각은 그 다음에 잠근다. 뽑기도 같은 순서다.
    insert into public.player_hero_draws(player,pool) values(p.player,'land') on conflict(player,pool) do nothing;
    perform 1 from public.player_hero_draws d where d.player=p.player and d.pool='land' for update;
    joined:=public.people_sync(p.player);
    select count(*) into met from public.player_heroes b join public.content_hero_people c using(hero) where b.player=p.player;
    if p.pow ? 'loadout' and met>0 and (cardinality(joined)>0 or random()*7<met) then
      update public.player_hero_draws d set invites=d.invites+1 where d.player=p.player and d.pool='land';
      earned:=1;
    end if;
    more:=coalesce(more,'{}')||jsonb_build_object('people',
      public.people_invites(p.player)||jsonb_build_object('joined',joined,'earned',earned));
  end if;
  -- 군주를 이긴 판마다 끝까지 함께한 두 사람에게 한 조각씩.
  if p.status='won' and call='moves' and p.pow ? 'loadout' then
    insert into public.player_heroes as h(player,hero,grade,shards,learned,equipped)
      select p.player,t.id,(t.v->>'level')::int,1,array(select jsonb_array_elements_text(t.v->'learned')),
        array(select jsonb_array_elements_text(t.v->'skills'))
      from jsonb_each(p.pow->'loadout') t(id,v) where t.id=any(p.party) order by t.id
      on conflict(player,hero) do update set shards=h.shards+1;
  end if;
  if p.pow#>>'{loadout,me,gear,version}'='1' and (call='moves' or call like 'chest:%') then
    reward:=public.gear_drop(p,call);
    if reward is not null then more:=coalesce(more,'{}')||jsonb_build_object('gear',reward); end if;
  end if;
  p.step := p.step + 1;
  p.last := jsonb_build_object('call', call, 'more', coalesce(more, '{}'));
  -- 두 분 넘게 손을 놓은 때는 두 분으로 센다
  p.ms := p.ms + least(120000, greatest(0, floor(extract(epoch from clock_timestamp() - p.updated_at) * 1000)))::bigint;
  p.updated_at := clock_timestamp();
  if p.status <> 'on' then p.ended_at := coalesce(p.ended_at, p.updated_at); end if;
  update public.player_runs x set status = p.status, stage = p.stage, step = p.step, at = p.at, path = p.path, party = p.party, hp = p.hp, pow = p.pow, bag = p.bag, items = p.items, offer = p.offer, used = p.used,
    fight = p.fight, fight_status = p.fight_status, fight_state = p.fight_state, fight_moves = p.fight_moves, wins = p.wins, turns = p.turns, ms = p.ms, gains = p.gains, opened = p.opened, seen = p.seen, last = p.last,
    updated_at = p.updated_at, ended_at = p.ended_at
    where x.id = p.id;
  return public.run_answer(p);
end;
$function$;

CREATE OR REPLACE FUNCTION public.trip_play(r jsonb, s jsonb, picks text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
#variable_conflict use_variable
declare
  -- 판
  seed bigint := (s ->> 'seed')::bigint;
  step integer := (s ->> 'step')::integer;
  phase text := s ->> 'phase';
  kinds text[] := array(select jsonb_array_elements_text(s -> 'kinds'));
  gifts text[] := array(select jsonb_array_elements_text(s -> 'gifts'));
  offer text[] := array(select jsonb_array_elements_text(s -> 'offer'));
  told text[] := array(select jsonb_array_elements_text(s -> 'told'));
  lefts integer := (s ->> 'left')::integer;
  ev_id text := s -> 'event' ->> 'id';
  ev_who text := s -> 'event' ->> 'who';
  turns integer := (s ->> 'turns')::integer;
  breaks integer := (s ->> 'breaks')::integer;
  best integer := (s ->> 'best')::integer;
  best_by text := s ->> 'by';
  won boolean := (s ->> 'won')::boolean;
  -- 우리 셋(1은 나)
  h_id text[]; h_hp integer[]; h_max integer[]; h_sh integer[]; h_bo integer[]; h_act boolean[]; h_bond integer[]; h_po integer[]; h_bind boolean[]; h_wet integer[];
  -- 싸움
  f_kind text := s -> 'fight' ->> 'kind';
  f_turn integer := (s -> 'fight' ->> 'turn')::integer;
  energy integer := (s -> 'fight' ->> 'energy')::integer;
  cover text := s -> 'fight' ->> 'cover';
  e_kind text[]; e_hp integer[]; e_max integer[]; e_sh integer[]; e_burn integer[]; e_mark boolean[]; e_weak integer[]; e_up integer[];
  e_turn integer[]; e_move integer[]; e_dmg integer[]; e_at text[]; e_brk integer[]; e_broken boolean[]; e_under boolean[]; e_droop integer[]; e_thorn integer[];
  e_air integer[]; e_fell boolean[]; e_crust integer[];
  e_veil boolean[]; e_whole boolean[]; e_born boolean[]; e_glow integer[];
  e_wet integer[]; e_charge integer[]; e_open boolean[]; e_was integer[]; e_did integer[];
  -- 셈에 쓰는 값
  c_mark integer := (r -> 'cfg' ->> 'mark')::integer;
  c_weak integer := (r -> 'cfg' ->> 'weak')::integer;
  c_bond integer := (r -> 'cfg' ->> 'bond')::integer;
  -- 평원의 전투(plain_rules): 이기면 바로 끝나고, 무리의 힘이 막기와 힘 모으기에도 든다
  c_plain integer := coalesce((r -> 'cfg' ->> 'plain')::integer, 0);
  -- 평원의 아이템: 남은 수와, 이번 차례에 썼는지
  items jsonb := s -> 'items';
  f_used boolean := coalesce((s -> 'fight' ->> 'used')::boolean, false);
  -- 쌓이는 독의 백분율(무리의 힘이 는 만큼의 절반만. 여정의 전투에서는 step이 바뀌지 않는다), 때리는 횟수
  c_venom integer := (100 + coalesce((r -> 'steps' -> step ->> 'early')::integer, 100)) / 2;
  swings integer;
  -- 기술의 기력(묶였으면 1 더), 맞은 적의 가시, 차례가 끝날 때 움직일 적(깨어난 부하는 다음 차례부터)
  k_cost integer; thorn integer; movers boolean[];
  -- 바람(부는 곳에만): 이번 차례, 다음 차례, 늘어나는 백분율. 날기, 떨어짐, 껍질이 깨지는 배수
  f_wind text := s -> 'fight' ->> 'wind';
  f_next text;
  c_wind integer := coalesce((r -> 'steps' -> step ->> 'wind')::integer, 0);
  c_fly integer := coalesce((r -> 'cfg' ->> 'fly')::integer, 100);
  c_fell integer := coalesce((r -> 'cfg' ->> 'fell')::integer, 100);
  c_crack integer := coalesce((r -> 'cfg' ->> 'crack')::integer, 1);
  broke boolean; shell integer;
  -- 겹빛(있는 곳에만): 흰빛의 피해. e_glow는 빛을 남긴 사람(1 나, 2 첫 동료, 4 둘째 동료의 합). 장막이 있는 적에게 들어가는 백분율
  c_glow integer := coalesce((r -> 'steps' -> step ->> 'glow')::integer, 0);
  c_veil integer := coalesce((r -> 'cfg' ->> 'veil')::integer, 100);
  alone boolean;
  -- 낙뢰(치는 곳에만): 번개의 피해, 모인 사람, 막아 두었는지, 사이, 튕긴 번개의 백분율. 젖은 쪽이 받는 번개의 백분율과 젖어 있는 차례. e_full은 이번에 방전할 적
  c_bolt integer := coalesce((r -> 'steps' -> step ->> 'bolt')::integer, 0);
  f_bolt text := s -> 'fight' ->> 'bolt';
  f_held boolean := coalesce((s -> 'fight' ->> 'held')::boolean, false);
  c_every integer := coalesce((r -> 'cfg' ->> 'every')::integer, 1);
  c_back integer := coalesce((r -> 'cfg' ->> 'back')::integer, 100);
  c_wet integer := coalesce((r -> 'cfg' ->> 'wet')::integer, 100);
  c_soak integer := coalesce((r -> 'cfg' ->> 'soak')::integer, 0);
  e_full boolean[]; blow integer;
  -- 별자리(뜨는 곳에만): 별 둘을 이은 별빛의 피해, 하나와 셋의 백분율, 셋이 뜨는 백분율, 별이 떨어지기까지의 차례, 튼 별의 백분율. 이번 별자리와 켜진 수, 떨어지는 별(부른 적은 0부터, sky_in이 0이면 없다)
  c_star integer := coalesce((r -> 'steps' -> step ->> 'star')::integer, 0);
  c_one integer := coalesce((r -> 'cfg' ->> 'one')::integer, 100);
  c_three integer := coalesce((r -> 'cfg' ->> 'three')::integer, 100);
  c_often integer := coalesce((r -> 'cfg' ->> 'often')::integer, 0);
  c_far integer := coalesce((r -> 'cfg' ->> 'far')::integer, 1);
  c_swerve integer := coalesce((r -> 'cfg' ->> 'swerve')::integer, 100);
  f_stars text[] := case when s -> 'fight' ? 'stars' then array(select jsonb_array_elements_text(s -> 'fight' -> 'stars')) end;
  f_lit integer := coalesce((s -> 'fight' ->> 'lit')::integer, 0);
  sky_by integer := (s -> 'fight' -> 'comet' ->> 'by')::integer;
  sky_n integer := (s -> 'fight' -> 'comet' ->> 'n')::integer;
  sky_in integer := coalesce((s -> 'fight' -> 'comet' ->> 'in')::integer, 0);
  names text[]; olds text[];
  -- 메아리(울리는 곳에만): 마지막 명령이 울리는 백분율, 적이 되풀이하는 공격의 백분율, 이번 차례에 마지막으로 쓴 명령, 새 차례에 두를 방패. e_did는 앞 차례에 한 공격(없으면 -1), again은 되풀이하는지
  c_echo integer := coalesce((r -> 'steps' -> step ->> 'echo')::integer, 0);
  c_again integer := coalesce((r -> 'cfg' ->> 'again')::integer, 100);
  f_last jsonb := s -> 'fight' -> 'last';
  h_ring integer[] := array[0, 0, 0];
  again boolean; did integer; struck integer;
  -- 수압(있는 곳에만): 차례마다 오르는 백분율, 끝, 이번 차례와 다음 차례의 값
  c_press integer := coalesce((r -> 'steps' -> step ->> 'press')::integer, 0);
  c_most integer := coalesce((r -> 'cfg' ->> 'most')::integer, 0);
  f_press integer := coalesce((s -> 'fight' ->> 'press')::integer, 0);
  f_deep integer := 0;
  -- 낙인(찍히는 곳에만): 이번 차례에 찍힌 사람과, 사람마다 이번 차례에 기술로 준 피해의 합(방패가 막은 몫까지)
  c_brand integer := coalesce((r -> 'steps' -> step ->> 'brand')::integer, 0);
  f_brand text := s -> 'fight' ->> 'brand';
  h_dealt integer[];
  -- 모래늪(있는 곳에만): 빠진 사람의 기술에 더 드는 기력, 사람마다 빠져 있는지와 이번 차례에 적이 파묻었는지
  c_sand integer := coalesce((r -> 'steps' -> step ->> 'sand')::integer, 0);
  h_sunk boolean[]; h_bury boolean[] := '{f,f,f}';
  -- 흡혈(있는 곳에만): 적의 공격에 실제로 닳은 체력에서 때린 적이 되찾는 백분율, 들이켜기의 백분율, 때리기 전 우리 체력의 합
  c_sip integer := coalesce((r -> 'steps' -> step ->> 'sip')::integer, 0);
  c_drink integer := coalesce((r -> 'cfg' ->> 'drink')::integer, c_sip);
  h_was integer;
  -- 역린(있는 곳에만): 벌어진 비늘에 더 드는 백분율, 성난 공격의 백분율, 벌어진 적과 마지막으로 벌어졌던 적(0부터), 적마다 성이 났는지, 이번에 누가 몸을 말았는지
  c_scale integer := coalesce((r -> 'steps' -> step ->> 'scale')::integer, 0);
  c_rage integer := coalesce((r -> 'cfg' ->> 'rage')::integer, 100);
  f_scale integer := (s -> 'fight' ->> 'scale')::integer;
  f_scaled integer := (s -> 'fight' ->> 'scaled')::integer;
  e_rage boolean[] := array(select coalesce((g.v ->> 'rage')::boolean, false) from jsonb_array_elements(case when jsonb_typeof(s -> 'fight') = 'object' then s -> 'fight' -> 'foes' else '[]' end) with ordinality as g (v, i) order by g.i);
  coiled boolean := false; k_more integer;
  -- 열기(있는 곳에만): 한 칸마다 양쪽의 피해가 커지는 백분율, 끝, 터질 때 우리와 적이 다치는 백분율, 지금 칸과 적이 돋운 뒤의 칸
  c_heat integer := coalesce((r -> 'steps' -> step ->> 'heat')::integer, 0);
  c_brim integer := coalesce((r -> 'cfg' ->> 'brim')::integer, 0);
  c_erupt integer := coalesce((r -> 'cfg' ->> 'erupt')::integer, 0);
  c_scorch integer := coalesce((r -> 'cfg' ->> 'scorch')::integer, 0);
  f_heat integer := coalesce((s -> 'fight' ->> 'heat')::integer, 0);
  f_hot integer := 0;
  perks jsonb;
  fx jsonb := s #> '{fight,fx}';
  meal jsonb;
  kit jsonb := r->'gear'; equip jsonb; item_fx jsonb; branch text; turns_used int;
  ready boolean; old_breaks int; killed boolean; spread boolean; idx int; amount int; other int;
  recalled integer;
  trait jsonb; hero jsonb; effect jsonb; gauge int;
  drained int; heal_now int; overflow_hp int; counters int[]; z int;
  pick text; w text[]; head text; a text; b text;
  k jsonb; m jsonb; me integer; early integer;
  k_dmg integer; k_hits integer; k_burn integer; k_brk integer; k_vs integer; k_weak integer; k_shield integer; k_heal integer; k_boost integer; k_to text;
  targets integer[]; live integer[]; marked integer[]; friends integer[]; pool text[];
  i integer; j integer; n integer; x integer; p integer; base integer; mark_pct integer; hits integer; block integer;
  starting text; begins boolean; moving boolean; taking text; want integer; fresh boolean := true;
begin
  select array_agg(x.v ->> 'id' order by x.n), array_agg((x.v ->> 'hp')::integer order by x.n), array_agg((x.v ->> 'max')::integer order by x.n),
      array_agg((x.v ->> 'shield')::integer order by x.n), array_agg((x.v ->> 'boost')::integer order by x.n),
      array_agg((x.v ->> 'acted')::boolean order by x.n), array_agg((x.v ->> 'bond')::integer order by x.n), array_agg(coalesce((x.v ->> 'poison')::integer, 0) order by x.n),
      array_agg(coalesce((x.v ->> 'bound')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'wet')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'dealt')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'sunk')::boolean, false) order by x.n)
    into h_id, h_hp, h_max, h_sh, h_bo, h_act, h_bond, h_po, h_bind, h_wet, h_dealt, h_sunk
    from jsonb_array_elements(s -> 'party') with ordinality as x (v, n);
  if f_kind is not null then
    select array_agg(x.v ->> 'kind' order by x.n), array_agg((x.v ->> 'hp')::integer order by x.n), array_agg((x.v ->> 'max')::integer order by x.n),
        array_agg((x.v ->> 'shield')::integer order by x.n), array_agg((x.v ->> 'burn')::integer order by x.n), array_agg((x.v ->> 'mark')::boolean order by x.n),
        array_agg((x.v ->> 'weak')::integer order by x.n), array_agg((x.v ->> 'up')::integer order by x.n), array_agg((x.v ->> 'turn')::integer order by x.n),
        array_agg((x.v ->> 'move')::integer order by x.n), array_agg((x.v ->> 'dmg')::integer order by x.n), array_agg(x.v ->> 'at' order by x.n),
        array_agg((x.v ->> 'brk')::integer order by x.n), array_agg((x.v ->> 'broken')::boolean order by x.n),
        array_agg(coalesce((x.v ->> 'under')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'droop')::integer, 0) order by x.n),
        array_agg(coalesce((x.v ->> 'thorn')::integer, 0) order by x.n),
        array_agg(coalesce((x.v ->> 'air')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'fell')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'crust')::integer, 0) order by x.n),
        array_agg(coalesce((x.v ->> 'veil')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'whole')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'born')::boolean, false) order by x.n),
        array_agg(case when x.v ? 'glow' then (x.v -> 'glow' ? h_id[1])::integer + 2 * (x.v -> 'glow' ? h_id[2])::integer + 4 * (x.v -> 'glow' ? h_id[3])::integer else 0 end order by x.n),
        array_agg(coalesce((x.v ->> 'wet')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'charge')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'open')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'was')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'did')::integer, -1) order by x.n)
      into e_kind, e_hp, e_max, e_sh, e_burn, e_mark, e_weak, e_up, e_turn, e_move, e_dmg, e_at, e_brk, e_broken, e_under, e_droop, e_thorn, e_air, e_fell, e_crust, e_veil, e_whole, e_born, e_glow, e_wet, e_charge, e_open, e_was, e_did
      from jsonb_array_elements(s -> 'fight' -> 'foes') with ordinality as x (v, n);
  end if;

  foreach pick in array picks loop
    w := string_to_array(pick, ':');
    if pick is null or cardinality(w) not between 1 and 3 then
      raise exception 'bad move';
    end if;
    head := w[1]; a := w[2]; b := w[3];
    starting := null; begins := false; moving := false; taking := null; want := 0;
    if fresh then
      -- 챙긴 것들이 모두에게 주는 힘의 합
      select coalesce(jsonb_object_agg(q.key, q.v), '{}') into perks from (
        select e.key, sum((e.value #>> '{}')::integer) as v from jsonb_array_elements(r -> 'gifts') g, jsonb_each(g -> 'patch') e
          where g ->> 'skill' is null and g ->> 'id' = any (gifts) group by e.key) q;
      fresh := false;
    end if;

    if head = 'w' and phase = 'road' and a is not null and b is null and (r -> 'steps' -> step) is not null and (s -> 'road' -> step) ? a then
      kinds := kinds || a;
      if a = 'event' then
        phase := 'event';
        seed := seed * 48271 % 2147483647;
        ev_id := r -> 'events' -> (seed % jsonb_array_length(r -> 'events'))::integer ->> 'id';
        seed := seed * 48271 % 2147483647;
        ev_who := h_id[2 + seed % 2];
      elsif a = 'rest' then
        phase := 'rest';
        for p in 1..3 loop
          h_hp[p] := least(h_max[p], h_hp[p] + (h_max[p] * (r -> 'cfg' ->> 'rest')::integer + 50) / 100);
        end loop;
      else
        if a = 'boss' then
          -- 군주 앞에서 말하는 사람을 고른다(화면만 쓴다)
          seed := seed * 48271 % 2147483647;
        end if;
        starting := a;
      end if;

    elsif head = 'a' and phase = 'fight' and a is not null then
      k := r -> 'skills' -> a;
      me := array_position(h_id, k ->> 'who');
      if k is null or me is null or h_hp[me] <= 0 or h_act[me] then
        raise exception 'bad move';
      end if;
      select k || coalesce(jsonb_object_agg(e.key, e.value order by array_position(gifts, g ->> 'id')), '{}') into k
        from jsonb_array_elements(r -> 'gifts') g, jsonb_each(g -> 'patch') e where g ->> 'skill' = a and g ->> 'id' = any (gifts);
      k_cost := (k ->> 'cost')::integer + case when h_bind[me] then 1 else 0 end + case when h_sunk[me] then c_sand else 0 end;
      hero := r -> 'heroes' -> h_id[me];
      trait := hero -> 'perks';
      effect := fx -> h_id[me];
      gauge := (hero ->> 'gauge')::int;
      if k ? 'special' then
        if coalesce((effect ->> 'gauge')::int,0) < gauge then raise exception 'not charged'; end if;
        k_cost := 0;
      end if;
      if k_cost > energy then
        raise exception 'bad move';
      end if;
      k_to := k ->> 'to';
      targets := '{}';
      if k_to = 'foe' then
        if b is null or b !~ '^[0-9]$' or coalesce(e_hp[b::integer + 1], 0) <= 0 or e_under[b::integer + 1] then
          raise exception 'bad move';
        end if;
        targets := array[b::integer + 1];
      elsif k_to = 'ally' then
        if b is null or coalesce(h_hp[array_position(h_id, b)], 0) <= 0 then
          raise exception 'bad move';
        end if;
      elsif b is not null or (k_to = 'random' and not exists (select 1 from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 and not e_under[g.i])) then
        raise exception 'bad move';
      end if;
      if k_to = 'foes' then
        targets := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 order by g.i);
      end if;
      k_dmg := (k ->> 'dmg')::integer; k_hits := (k ->> 'hits')::integer; k_burn := (k ->> 'burn')::integer; k_brk := (k ->> 'brk')::integer;
      k_vs := (k ->> 'vs_burn')::integer; k_weak := (k ->> 'weak')::integer; k_shield := (k ->> 'shield')::integer; k_heal := (k ->> 'heal')::integer; k_boost := (k ->> 'boost')::integer;
      if k_dmg > 0 then k_dmg := k_dmg + coalesce((perks ->> 'dmg')::integer, 0); end if;
      if k_burn > 0 then k_burn := k_burn + coalesce((perks ->> 'burn')::integer, 0); end if;
      drained := 0;
      equip:=kit->h_id[me]; killed:=false; spread:=false; old_breaks:=breaks;
      if kit is not null then
        branch:=r->'acts'->>a;
        effect:=effect||jsonb_build_object('branch',branch);
        if k_dmg>0 then
          for idx in 1..3 loop fx:=fx#-array[h_id[idx],'lastHit']; end loop;
          effect:=effect||'{"lastHit":1}'::jsonb;
        end if;
      end if;
      if trait is not null then
        if k_dmg > 0 then
          if h_hp[me]*2 <= h_max[me] then k_dmg:=k_dmg+coalesce((trait->>'lowDamage')::int,0); end if;
          if r->'acts'->>a='attack' then k_dmg:=k_dmg+coalesce((trait->>'attackDamage')::int,0); end if;
          k_vs:=k_vs+coalesce((trait->>'vsFire')::int,0);
          if trait ? 'lead' and not (h_act[1] or h_act[2] or h_act[3]) then k_brk:=k_brk+(trait->>'lead')::int; end if;
          if k_brk>0 then k_dmg:=k_dmg+coalesce((trait->>'breakDmg')::int,0); end if;
          if k ? 'delay' then k_dmg:=k_dmg+coalesce((trait->>'delayDamage')::int,0); end if;
          if k_to='foe' then k_dmg:=k_dmg+coalesce((trait->>'single')::int,0); end if;
          if r->'acts'->>a='skill' then k_dmg:=k_dmg+coalesce((trait->>'skillDmg')::int,0); end if;
          k_dmg:=k_dmg+least(2,f_turn-1)*coalesce((trait->>'tide')::int,0)
            +least(2,(f_turn-1)/2)*coalesce((trait->>'slowTide')::int,0);
        end if;
        if k_burn>0 then k_burn:=k_burn+coalesce((trait->>'extraBurn')::int,0); end if;
        if k_boost>0 then k_boost:=k_boost+coalesce((trait->>'extraBoost')::int,0); end if;
        if k ? 'drain' then k:=k||jsonb_build_object('drain',(k->>'drain')::int+coalesce((trait->>'extraDrain')::int,0)); end if;
        if k_shield>0 then k_shield:=k_shield+coalesce((trait->>'extraShield')::int,0); end if;
        if k_heal>0 then
          k_heal:=k_heal+coalesce((trait->>'extraHeal')::int,0);
          k_shield:=k_shield+coalesce((trait->>'healShield')::int,0);
        end if;
        if r->'acts'->>a='guard' then
          k_shield:=k_shield+coalesce((trait->>'guardShield')::int,0);
          if h_hp[me]*2<=h_max[me] then k_shield:=k_shield+coalesce((trait->>'lowShield')::int,0); end if;
        end if;
        if k ? 'convert' then
          k_dmg:=k_dmg+least(h_sh[me],h_max[me]*(k->>'convert')::int/100);
          h_sh[me]:=0;
        end if;
        if gauge>0 then effect:=effect||jsonb_build_object('gauge',case when k ? 'special' then 0 else least(gauge,coalesce((effect->>'gauge')::int,0)+1) end); end if;
        if k ? 'counter' then effect:=effect||jsonb_build_object('counter',(k->>'counter')::int+coalesce((trait->>'extraCounter')::int,0)); end if;
        if k ? 'taunt' then effect:=effect||'{"taunt":1}'::jsonb; end if;
        if k ? 'summon' then effect:=effect||jsonb_build_object('remaining',2,'summon',(k->>'summon')::int+coalesce((trait->>'extraSummon')::int,0)); end if;
        if equip is not null then
          if k ? 'special' and (equip#>>'{charge,wide}')::boolean and not effect ? 'charged'
             and not exists(select 1 from unnest(h_id) members(person_id) where fx->person_id ? 'recharged') then
            effect:=effect||'{"charged":1,"recharged":1,"gauge":1}'::jsonb;
          end if;
          if k_dmg>0 then
            if equip ? 'lead' and h_act[1]::int+h_act[2]::int+h_act[3]::int <= (equip#>>'{lead,wide}')::boolean::int then
              k_brk:=k_brk+1;
            end if;
            if equip ? 'tide' then
              turns_used:=least(2,(f_turn-1)/case when (equip#>>'{tide,wide}')::boolean then 1 else 2 end);
              k_dmg:=k_dmg+turns_used*(equip#>>'{tide,n}')::int;
            end if;
            if branch='attack' then k_dmg:=k_dmg+coalesce((equip#>>'{attackDamage,n}')::int,0); end if;
            if branch='skill' then k_dmg:=k_dmg+coalesce((equip#>>'{skillDmg,n}')::int,0); end if;
            if k_to='foe' then k_dmg:=k_dmg+coalesce((equip#>>'{single,n}')::int,0); end if;
            if k_brk>0 then k_dmg:=k_dmg+coalesce((equip#>>'{breakDmg,n}')::int,0); end if;
            if k ? 'delay' then k_dmg:=k_dmg+coalesce((equip#>>'{delay,n}')::int,0); end if;
            if h_hp[me]*2<=h_max[me] then k_dmg:=k_dmg+coalesce((equip#>>'{lowDamage,n}')::int,0); end if;
            k_vs:=k_vs+coalesce((equip#>>'{vsFire,n}')::int,0);
          end if;
          if k ? 'counter' then effect:=effect||jsonb_build_object('counter',(effect->>'counter')::int+coalesce((equip#>>'{counter,n}')::int,0)); end if;
          if k ? 'summon' then effect:=effect||jsonb_build_object('summon',(effect->>'summon')::int+coalesce((equip#>>'{summon,n}')::int,0)); end if;
          if k ? 'drain' then k:=k||jsonb_build_object('drain',(k->>'drain')::int+coalesce((equip#>>'{drain,n}')::int,0)); end if;
          if k_boost>0 then k_boost:=k_boost+coalesce((equip#>>'{extraBoost,n}')::int,0); end if;
          if k_burn>0 then k_burn:=k_burn+coalesce((equip#>>'{extraBurn,n}')::int,0); end if;
          if k_heal>0 then k_heal:=k_heal+coalesce((equip#>>'{heal,n}')::int,0); end if;
          if k_shield>0 then k_shield:=k_shield+coalesce((equip#>>'{shield,n}')::int,0); end if;
          if branch='guard' then
            k_shield:=k_shield+coalesce((equip#>>'{guardShield,n}')::int,0);
            if h_hp[me]*2<=h_max[me] then k_shield:=k_shield+coalesce((equip#>>'{lowShield,n}')::int,0); end if;
          end if;
        end if;
        fx:=jsonb_set(fx,array[h_id[me]],effect);
      end if;
      meal:=r->'lunch'->h_id[me];
      if meal is not null then
        k_dmg:=k_dmg+(k_dmg*(meal->>'dmg')::int+5000)/10000;
        k_shield:=k_shield+(k_shield*(meal->>'shield')::int+5000)/10000;
      end if;
      energy := energy + (k ->> 'energy')::integer - k_cost;
      h_act[me] := true;
      h_bind[me] := false;
      h_sunk[me] := false;
      base := 0; struck := 1;
      if k_dmg > 0 then
        base := greatest(1, k_dmg + h_bo[me]);
        h_bo[me] := 0;
        mark_pct := c_mark + coalesce((perks ->> 'mark_pct')::integer, 0);
        marked := '{}';
        hits := case when k_to = 'random' then k_hits else cardinality(targets) * k_hits end;
        for j in 0..hits - 1 loop
          if k_to = 'random' then
            live := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 and not e_under[g.i] order by g.i);
            exit when cardinality(live) = 0;
            seed := seed * 48271 % 2147483647;
            i := live[1 + seed % cardinality(live)];
          else
            i := targets[1 + j / k_hits];
          end if;
          struck := i;
          continue when e_hp[i] <= 0;
          thorn := case when k_to = 'foes' then 0 else e_thorn[i] end;
          n := base + case when e_burn[i] > 0 then k_vs else 0 end;
          if e_weak[i]>0 then n:=n+coalesce((trait->>'weakDamage')::int,0); end if;
          if e_weak[i]>0 then n:=n+coalesce((equip#>>'{weakDamage,n}')::int,0); end if;
          k_more := case when c_scale > 0 and f_scale = i - 1 then (n * c_scale + 50) / 100 else 0 end;
          if e_mark[i] then
            marked := marked || i;
            n := (n * mark_pct + 50) / 100;
          end if;
          -- 순풍, 수압, 날기나 떨어짐이나 끊김, 껍질의 차례로
          if f_wind = 'tail' then n := (n * (100 + c_wind) + 50) / 100; end if;
          if f_press > 0 then n := (n * (100 + f_press) + 50) / 100; end if;
          if f_heat > 0 then n := (n * (100 + f_heat * c_heat) + 50) / 100; end if;
          if e_air[i] > 0 then
            n := (n * c_fly + 50) / 100;
          elsif e_fell[i] then
            n := (n * c_fell + 50) / 100;
          elsif e_broken[i] then
            n := (n * c_mark + 50) / 100;
          end if;
          -- 벌어진 비늘의 몫은 곱하지 않고 더한다
          n := n + k_more;
          if e_veil[i] then n := greatest(1, (n * c_veil + 50) / 100); end if;
          if e_crust[i] > 0 then
            if n > e_crust[i] * c_crack then e_crust[i] := 0; else n := greatest(1, n - e_crust[i]); end if;
          end if;
          block := least(e_sh[i], n);
          e_sh[i] := e_sh[i] - block;
          if k ? 'drain' then drained:=drained+least(e_hp[i],n-block); end if;
          e_hp[i] := greatest(0, e_hp[i] - (n - block));
          if c_brand > 0 then h_dealt[me] := h_dealt[me] + n; end if;
          if n - block > best then
            best := n - block;
            best_by := h_id[me];
          end if;
          if e_hp[i] <= 0 then
            e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
            for p in 1..3 loop
              if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
            end loop;
            if r -> 'foes' -> e_kind[i] ? 'root' then
              -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
              for x in 1..cardinality(e_hp) loop
                if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
              end loop;
            end if;
          end if;
          if e_hp[i]<=0 then
            killed:=true;
            if equip ? 'spread' and not spread and (e_burn[i]>0 or (equip#>>'{spread,wide}')::boolean) then
              for idx in 1..cardinality(e_hp) loop
                continue when e_hp[idx]<=0 or e_wet[idx]>0;
                e_burn[idx]:=e_burn[idx]+greatest(1,least(e_burn[i],(equip#>>'{spread,n}')::int));
                spread:=true;
                exit;
              end loop;
            end if;
          end if;
          if c_scale > 0 and f_scale = i - 1 then e_rage[i] := e_hp[i] > 0; end if;
          if e_hp[i] > 0 and not e_broken[i] then
            e_charge[i] := least(e_charge[i] + 1, coalesce((r -> 'foes' -> e_kind[i] ->> 'charge')::integer, 0));
          end if;
          broke := false;
          if e_hp[i] > 0 and e_air[i] > 0 then
            e_air[i] := e_air[i] - 1;
            if e_air[i] = 0 then
              -- 떨어졌다. 힘을 모으던 중이면 끊은 것이다
              e_fell[i] := true; e_broken[i] := true; e_brk[i] := 0;
              broke := r -> 'foes' -> e_kind[i] -> 'moves' -> e_move[i] ->> 't' = 'big';
            end if;
          elsif e_hp[i] > 0 and e_brk[i] > 0 then
            e_brk[i] := greatest(0, e_brk[i] - 1 - k_brk - case when e_burn[i]>0 then coalesce((trait->>'burnBreak')::int,0) else 0 end);
            if e_brk[i] = 0 then
              e_broken[i] := true;
              broke := true;
            end if;
          end if;
          if broke then
            breaks := breaks + 1;
            if r -> 'foes' -> e_kind[i] -> 'droop' is not null then e_droop[i] := 2; end if;
            energy := energy + coalesce((perks ->> 'break_energy')::integer, 0);
            for p in 1..3 loop
              if h_hp[p] > 0 then h_sh[p] := h_sh[p] + coalesce((perks ->> 'break_shield')::integer, 0); end if;
            end loop;
          end if;
          -- 겹빛: 때린 사람의 빛이 남고, 서 있는 사람 모두의 빛이 모이면 흰빛이 터진다(혼자면 피해 없이 장막만 걷힌다)
          if c_glow > 0 and e_hp[i] > 0 and e_glow[i] & (1 << (me - 1)) = 0 then
            e_glow[i] := e_glow[i] | (1 << (me - 1));
            x := (h_hp[1] > 0)::integer + 2 * (h_hp[2] > 0)::integer + 4 * (h_hp[3] > 0)::integer;
            if e_glow[i] & x = x then
              alone := e_glow[i] in (1, 2, 4);
              if not alone then
                block := least(e_sh[i], c_glow);
                e_sh[i] := e_sh[i] - block;
                e_hp[i] := greatest(0, e_hp[i] - (c_glow - block));
              end if;
              if e_hp[i] <= 0 then
                e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
                for p in 1..3 loop
                  if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
                end loop;
                if r -> 'foes' -> e_kind[i] ? 'root' then
                  -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                  for x in 1..cardinality(e_hp) loop
                    if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
                  end loop;
                end if;
              elsif e_veil[i] or not alone then
                e_veil[i] := false;
                if not e_broken[i] and r -> 'foes' -> e_kind[i] -> 'moves' -> e_move[i] ->> 't' = 'big' then
                  e_broken[i] := true; e_brk[i] := 0;
                  breaks := breaks + 1;
                  if r -> 'foes' -> e_kind[i] -> 'droop' is not null then e_droop[i] := 2; end if;
                  energy := energy + coalesce((perks ->> 'break_energy')::integer, 0);
                  for p in 1..3 loop
                    if h_hp[p] > 0 then h_sh[p] := h_sh[p] + coalesce((perks ->> 'break_shield')::integer, 0); end if;
                  end loop;
                end if;
              end if;
            end if;
          end if;
          -- 가시에 되받는다. 이것으로는 쓰러지지 않는다
          if thorn > 0 then
            block := least(h_sh[me], thorn);
            h_sh[me] := h_sh[me] - block;
            h_hp[me] := h_hp[me] - least(h_hp[me] - 1, thorn - block);
          end if;
        end loop;
        foreach i in array marked loop
          e_mark[i] := false;
        end loop;
        foreach i in array targets loop
          continue when e_hp[i] <= 0;
          if e_wet[i] = 0 then e_burn[i] := e_burn[i] + k_burn; end if;
          e_mark[i] := e_mark[i] or (k ->> 'mark')::integer = 1;
          e_weak[i] := greatest(e_weak[i], k_weak);
          if equip ? 'hush' and e_weak[i]>0 and not e_broken[i] and not fx ? ((i-1)::text)
             and r->'foes'->e_kind[i]->'moves'->e_move[i]->>'t'='hit' then
            amount:=coalesce((fx->h_id[me]->>'muted')::int,0);
            if amount<= (equip#>>'{hush,wide}')::boolean::int then
              fx:=jsonb_set(fx,array[h_id[me],'muted'],to_jsonb(amount+1))||jsonb_build_object((i-1)::text,'{"delay":1}'::jsonb);
            end if;
          end if;
          if k ? 'delay' and not e_broken[i] and not coalesce(fx->((i-1)::text) ? 'waited',false)
             and r->'foes'->e_kind[i]->'moves'->e_move[i]->>'t'='hit' then
            fx:=fx||jsonb_build_object((i-1)::text,'{"delay":1}'::jsonb);
          end if;
        end loop;
      end if;
      -- 덧그린 몫은 끊기나 메아리에 더하지 않는다.
      if k ? 'trace' and effect ? 'sketch' and e_hp[targets[1]]>0 then
        i:=targets[1];
        n:=((effect->>'sketch')::int*(k->>'trace')::int+50)/100;
        block := least(e_sh[i], n);
        e_sh[i] := e_sh[i] - block;
        e_hp[i] := greatest(0, e_hp[i] - (n - block));
        if e_hp[i] <= 0 then
          e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
          for z in 1..3 loop
            if h_hp[z] > 0 then h_po[z] := h_po[z] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
          end loop;
          if r -> 'foes' -> e_kind[i] ? 'root' then
            -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
            for x in 1..cardinality(e_hp) loop
              if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
            end loop;
          end if;
        end if;
      end if;
      if fx is not null then
        for p in 1..3 loop
          if r->'heroes'->h_id[p]->'perks' ? 'sketch' then
            fx:=case when base>0 and p<>me then jsonb_set(fx,array[h_id[p],'sketch'],to_jsonb(base*k_hits))
              else fx#-array[h_id[p],'sketch'] end;
          end if;
        end loop;
      end if;
      recalled:=0;
      if k ? 'recall' and not effect ? 'recalled' then
        for p in 1..3 loop
          if h_hp[p]=0 then
            recalled:=p;
            h_act[p]:=true;
            fx:=jsonb_set(fx,array[h_id[me],'recalled'],'1');
            exit;
          end if;
        end loop;
      end if;
      friends := case k_to when 'ally' then array[array_position(h_id, b)] when 'allies' then array[1, 2, 3] else array[me] end;
      foreach p in array friends loop
        continue when h_hp[p]<=0 and p<>recalled;
        h_sh[p] := h_sh[p] + k_shield;
        if k_shield > 0 and h_id[p] = f_bolt then f_held := true; end if;
        heal_now:=case when k ? 'drain' then drained*(k->>'drain')::int/100
          when trait ? 'diagnose' and h_hp[p]*10<h_max[p]*3 then k_heal*(trait->>'diagnose')::int/100 else k_heal end;
        overflow_hp:=h_hp[p]+heal_now-h_max[p];
        if trait ? 'overflow' and overflow_hp>0 then
          h_sh[p]:=h_sh[p]+overflow_hp;
          if h_id[p]=f_bolt then f_held:=true; end if;
        end if;
        h_hp[p] := least(h_max[p], h_hp[p] + heal_now);
        if k_heal>0 then
          h_po[p]:=h_po[p]/2; h_bind[p]:=false;
          if trait ? 'clearSap' then h_bo[p]:=greatest(0,h_bo[p]); end if;
          if trait ? 'clearWet' then h_wet[p]:=0; end if;
          if trait ? 'clearSand' then h_sunk[p]:=false; end if;
        end if;
        h_bo[p] := h_bo[p] + k_boost;
      end loop;
      if (k ->> 'cover')::integer = 1 then
        cover := h_id[me];
        if f_bolt is not null then f_held := true; end if;
      end if;
      if equip ? 'harvest' and (killed or ((equip#>>'{harvest,wide}')::boolean and breaks>old_breaks))
         and not exists(select 1 from unnest(h_id) members(person_id) where fx->person_id ? 'harvested') then
        fx:=jsonb_set(fx,array[h_id[me],'harvested'],'1'::jsonb);
        energy:=energy+1;
      end if;
      if equip ? 'rod' and f_bolt is not null and (f_bolt=h_id[me] or (equip#>>'{rod,wide}')::boolean) then f_held:=true; end if;
      if equip ? 'purify' and branch='guard' then
        for p in 1..3 loop
          continue when h_hp[p]<=0 or (h_po[p]=0 and not h_bind[p]);
          h_po[p]:=h_po[p]/2; h_bind[p]:=false;
          exit when not (equip#>>'{purify,wide}')::boolean;
        end loop;
      end if;
      if (h_act[1] or h_hp[1] <= 0) and (h_act[2] or h_hp[2] <= 0) and (h_act[3] or h_hp[3] <= 0) then
        for p in 1..3 loop
          if h_hp[p] > 0 then h_sh[p] := h_sh[p] + coalesce((perks ->> 'all_shield')::integer, 0); end if;
        end loop;
      end if;
      -- 메아리: 이번 차례의 마지막 명령으로 적어 둔다
      if c_echo > 0 and exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
        f_last := jsonb_build_object('who', h_id[me], 'id', a, 'to', k_to, 'at', case when k_to = 'random' then (struck - 1)::text else b end, 'dmg', (base * k_hits * c_echo + 50) / 100,
          'shield', (k_shield * c_echo + 50) / 100, 'heal', (k_heal * c_echo + 50) / 100, 'boost', (k_boost * c_echo + 50) / 100);
      end if;
      -- 별자리: 다음 별과 같은 명령이면 켜진다. 다 켜지면 적마다 별빛이 들고, 떨어지던 별이 부른 적에게(쓰러졌으면 체력이 가장 많은 적에게) 간다
      if c_star > 0 and f_lit < cardinality(f_stars) and r -> 'acts' ->> a = f_stars[f_lit + 1] and exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
        f_lit := f_lit + 1;
        if f_lit = cardinality(f_stars) then
          for j in 1..cardinality(e_hp) + 1 loop
            if j <= cardinality(e_hp) then
              i := j;
              n := (c_star * case f_lit when 1 then c_one when 3 then c_three else 100 end + 50) / 100;
              continue when e_hp[i] <= 0;
            else
              exit when sky_in = 0;
              i := sky_by + 1;
              if e_hp[i] <= 0 then
                select g.i into i from unnest(e_hp) with ordinality as g (hp, i) where g.hp > 0 order by g.hp desc, g.i limit 1;
              end if;
              exit when i is null;
              n := (sky_n * c_swerve + 50) / 100;
              sky_in := 0;
            end if;
            block := least(e_sh[i], n);
            e_sh[i] := e_sh[i] - block;
            e_hp[i] := greatest(0, e_hp[i] - (n - block));
            if e_hp[i] <= 0 then
              e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
              for p in 1..3 loop
                if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
              end loop;
              if r -> 'foes' -> e_kind[i] ? 'root' then
                -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                for x in 1..cardinality(e_hp) loop
                  if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
                end loop;
              end if;
            end if;
          end loop;
        end if;
      end if;

      -- 열기: 때리는 기술이면 한 칸 오르고 아니면 한 칸 내린다
      if c_heat > 0 and exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
        f_heat := least(c_brim, greatest(0, f_heat + case when k_dmg > 0 then 1 else -1-coalesce((k->>'cool')::int,0) end));
      end if;

    elsif head = 'i' and phase = 'fight' and a is not null then
      select g.v into k from jsonb_array_elements(r -> 'items') as g (v) where g.v ->> 'id' = a;
      if k is null or f_used or coalesce((items ->> a)::integer, 0) <= 0 then
        raise exception 'bad move';
      end if;
      if (k ->> 'heal')::integer > 0 then
        p := array_position(h_id, b);
        if p is null or h_hp[p] <= 0 or (h_hp[p] >= h_max[p] and h_po[p] = 0 and not h_bind[p]) then
          raise exception 'bad move';
        end if;
        h_hp[p] := least(h_max[p], h_hp[p] + (h_max[p] * (k ->> 'heal')::integer + 50) / 100);
        h_po[p] := h_po[p] / 2;
        h_bind[p] := false;
      elsif b is not null then
        raise exception 'bad move';
      end if;
      energy := energy + (k ->> 'energy')::integer;
      items := items || jsonb_build_object(a, (items ->> a)::integer - 1);
      f_used := true;

    elsif pick = 't' and phase = 'fight' then
      early := (r -> 'steps' -> step ->> 'early')::integer;
      f_next := case when f_wind = 'tail' then 'head' when f_wind = 'head' then 'tail' end;
      f_deep := least(c_most, f_press + c_press);
      f_hot := f_heat;
      if kit is not null then
        select count(distinct fx->who->>'branch') into turns_used from unnest(h_id) who;
        for p in 1..3 loop
          continue when h_hp[p]<=0;
          equip:=kit->h_id[p]; effect:=fx->h_id[p];
          if equip ? 'trio' and effect ? 'branch' and turns_used>=3-(equip#>>'{trio,wide}')::boolean::int then
            h_bo[p]:=h_bo[p]+(equip#>>'{trio,n}')::int;
          end if;
          if equip ? 'echo' and effect ? 'lastHit' and ((equip#>>'{echo,wide}')::boolean or
             (h_act[1] or h_hp[1]<=0) and (h_act[2] or h_hp[2]<=0) and (h_act[3] or h_hp[3]<=0)) then
            select g.idx into i from generate_subscripts(e_hp,1) g(idx) where e_hp[g.idx]>0 and not e_under[g.idx] order by g.idx limit 1;
            continue when i is null;
            n:=(equip#>>'{echo,n}')::int;
            block := least(e_sh[i], n);
            e_sh[i] := e_sh[i] - block;
            e_hp[i] := greatest(0, e_hp[i] - (n - block));
            if e_hp[i] <= 0 then
              e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
              for z in 1..3 loop
                if h_hp[z] > 0 then h_po[z] := h_po[z] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
              end loop;
              if r -> 'foes' -> e_kind[i] ? 'root' then
                -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                for x in 1..cardinality(e_hp) loop
                  if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
                end loop;
              end if;
            end if;
          end if;
        end loop;
      end if;
      if fx is not null then
        for p in 1..3 loop
          effect:=fx->h_id[p];
          continue when not effect ? 'remaining';
          select g.idx into i from generate_subscripts(e_hp,1) g(idx) where e_hp[g.idx]>0 and not e_under[g.idx] order by g.idx limit 1;
          if h_hp[p]>0 and i is not null then
            n:=(effect->>'summon')::int;
          block := least(e_sh[i], n);
          e_sh[i] := e_sh[i] - block;
          e_hp[i] := greatest(0, e_hp[i] - (n - block));
          if e_hp[i] <= 0 then
            e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
            for z in 1..3 loop
              if h_hp[z] > 0 then h_po[z] := h_po[z] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
            end loop;
            if r -> 'foes' -> e_kind[i] ? 'root' then
              -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
              for x in 1..cardinality(e_hp) loop
                if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
              end loop;
            end if;
          end if;
          end if;
          fx:=jsonb_set(fx,array[h_id[p]],case when h_hp[p]=0 or effect->>'remaining'='1' then effect-'remaining'-'summon'
            else effect||'{"remaining":1}'::jsonb end);
        end loop;
      end if;
      e_glow := array_fill(0, array[cardinality(e_hp)]);
      -- 방전할 적은 적이 움직이기 전에 정해진다(북이 채운 칸은 다음 차례에)
      e_full := array(select g.hp > 0 and not e_broken[g.n] and e_charge[g.n] > 0 and e_charge[g.n] >= (r -> 'foes' -> e_kind[g.n] ->> 'charge')::integer from unnest(e_hp) with ordinality as g (hp, n) order by g.n);
      movers := array(select g.hp > 0 from unnest(e_hp) with ordinality as g (hp, n) order by g.n);
      for i in 1..cardinality(e_hp) loop
        continue when not movers[i] or e_born[i] or e_hp[i]<=0;
        m := r -> 'foes' -> e_kind[i] -> 'moves' -> e_move[i];
        e_under[i] := false;
        e_thorn[i] := 0;
        -- 다시 두를 껍질(이미 있거나 두르는 차례가 아니면 0). 날개가 있으면 껍질이 없을 때 떠오른다
        shell := case when m ->> 't' = 'harden' and e_crust[i] = 0 then coalesce((r -> 'foes' -> e_kind[i] ->> 'crust')::integer, 0) else 0 end;
        if not e_broken[i] and e_air[i] = 0 and e_crust[i] = 0 and r -> 'foes' -> e_kind[i] ? 'fly' then
          e_fell[i] := false;
          if shell = 0 then e_air[i] := (r -> 'foes' -> e_kind[i] ->> 'fly')::integer; end if;
        end if;
        -- 앞 차례에 한 공격과, 다음 차례에 되풀이될 수 있는 이번의 공격
        if fx->((i-1)::text) ? 'delay' then
          fx:=fx-((i-1)::text);
          if not e_broken[i] and not coalesce(e_full[i],false) then
            fx:=fx||jsonb_build_object((i-1)::text,'{"waited":1}'::jsonb);
            e_did[i]:=-1; e_turn[i]:=e_turn[i]-1; continue;
          end if;
        end if;
        did := e_did[i]; again := false;
        e_did[i] := case when c_echo > 0 and not e_broken[i] and m ->> 't' in ('hit', 'big', 'all') then e_move[i] else -1 end;
        if e_broken[i] or (m ->> 't' = 'echo' and did < 0) then
          null;
        elsif e_full[i] then
          n := coalesce((r -> 'foes' -> e_kind[i] ->> 'shock')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          n := n + e_up[i];
          if e_weak[i] > 0 then n := (n * c_weak + 50) / 100; end if;
          if f_wind = 'head' then n := (n * (100 + c_wind) + 50) / 100; end if;
          if f_press > 0 then n := (n * (100 + f_press) + 50) / 100; end if;
          if f_heat > 0 then n := (n * (100 + f_heat * c_heat) + 50) / 100; end if;
          n := greatest(1, n);
          for p in 1..3 loop
            continue when h_hp[p] <= 0;
            blow := case when h_wet[p] > 0 then (n * c_wet + 50) / 100 else n end;
            block := least(h_sh[p], blow);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (blow - block));
            if h_hp[p] <= 0 then h_po[p] := 0; h_bind[p] := false; h_wet[p] := 0; end if;
          end loop;
          e_charge[i] := 0;
          e_open[i] := true;
        elsif m ->> 't' = 'rain' then
          for p in 1..3 loop
            if h_hp[p] > 0 then h_wet[p] := c_soak + 1; end if;
          end loop;
          if (m ->> 'all')::boolean then
            for x in 1..cardinality(e_hp) loop
              if e_hp[x] > 0 then e_wet[x] := c_soak + 1; e_burn[x] := 0; end if;
            end loop;
          end if;
        elsif m ->> 't' = 'drum' then
          n := coalesce((m ->> 'n')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          live := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 and g.i <> i);
          if cardinality(live) = 0 then e_up[i] := e_up[i] + n; end if;
          foreach x in array live loop
            e_up[x] := e_up[x] + n;
            if not e_broken[x] and not e_open[x] then
              e_charge[x] := least(e_charge[x] + coalesce((m ->> 'fill')::integer, 0), coalesce((r -> 'foes' -> e_kind[x] ->> 'charge')::integer, 0));
            end if;
          end loop;
        elsif m ->> 't' = 'guard' then
          n := coalesce((m ->> 'shield')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          e_sh[i] := e_sh[i] + n;
        elsif m ->> 't' = 'up' then
          n := coalesce((m ->> 'n')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          e_up[i] := e_up[i] + n;
        elsif m ->> 't' = 'cheer' then
          n := coalesce((m ->> 'n')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          live := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 and g.i <> i);
          if cardinality(live) = 0 then live := array[i]; end if;
          foreach x in array live loop
            e_up[x] := e_up[x] + n;
          end loop;
        elsif m ->> 't' = 'mend' then
          n := coalesce((m ->> 'n')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          if (m ->> 'all')::boolean then
            for x in 1..cardinality(e_hp) loop
              if e_hp[x] > 0 then e_hp[x] := least(e_max[x], e_hp[x] + n); end if;
            end loop;
          else
            e_hp[i] := least(e_max[i], e_hp[i] + n);
          end if;
        elsif m ->> 't' = 'rewind' and (not coalesce((m ->> 'ally')::boolean, false) or exists (select 1 from unnest(e_hp) with ordinality as g (hp, i) where g.hp > 0 and g.i <> i)) then
          -- 되감기: 이번 차례가 시작될 때의 체력으로. ally면 자기 말고 가장 많이 닳은 제 편
          x := i;
          if (m ->> 'ally')::boolean then
            select g.i into x from unnest(e_hp, e_was) with ordinality as g (hp, was, i) where g.hp > 0 and g.i <> i order by greatest(0, g.was - g.hp) desc, g.i limit 1;
          end if;
          e_hp[x] := greatest(e_hp[x], e_was[x]);
        elsif m ->> 't' = 'rewind' or (m ->> 't' = 'comet' and sky_in > 0) then
          n := coalesce((m ->> 'up')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          e_up[i] := e_up[i] + n;
        elsif m ->> 't' = 'dive' then
          e_under[i] := true;
        elsif m ->> 't' = 'thorn' then
          n := coalesce((m ->> 'n')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          e_thorn[i] := n;
        elsif shell > 0 then
          if c_plain = 1 then shell := (shell * early + 50) / 100; end if;
          e_air[i] := 0;
          e_crust[i] := shell;
        elsif m ->> 't' = 'gale' and f_next = 'tail' then
          f_next := 'head';
        elsif m ->> 't' = 'deepen' and c_press > 0 and f_deep < c_most then
          f_deep := least(c_most, f_deep + c_press);
        elsif m ->> 't' = 'stoke' then
          -- 이번 공격들은 돋우기 전의 칸으로 센다
          if c_heat > 0 then f_hot := least(c_brim, f_hot + coalesce((m ->> 'n')::integer, 0)); end if;
        elsif m ->> 't' = 'coil' then
          coiled := true;
        elsif m ->> 't' = 'bury' then
          -- 파묻기: 노린 사람이 서 있으면 새 차례에 빠진다. 앞에 선 사람이 대신하지 못한다
          x := array_position(h_id, e_at[i]);
          if h_hp[x] > 0 then h_bury[x] := true; end if;
        elsif m ->> 't' in ('gale', 'harden', 'deepen') then
          n := coalesce((m ->> 'up')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          e_up[i] := e_up[i] + n;
        elsif m ->> 't' = 'veil' then
          live := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 and not e_veil[g.i] and (g.i = i or coalesce((m ->> 'all')::boolean, false)));
          if cardinality(live) = 0 then
            n := coalesce((m ->> 'up')::integer, 0);
            if c_plain = 1 then n := (n * early + 50) / 100; end if;
            e_up[i] := e_up[i] + n;
          end if;
          foreach x in array live loop
            e_veil[x] := true;
          end loop;
        elsif m ->> 't' = 'call' then
          live := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] <= 0 and r -> 'foes' -> e_kind[g.i] ? 'kin');
          if cardinality(live) = 0 then
            n := coalesce((m ->> 'up')::integer, 0);
            if c_plain = 1 then n := (n * early + 50) / 100; end if;
            e_up[i] := e_up[i] + n;
          end if;
          foreach x in array live loop
            e_hp[x] := greatest(1, (e_max[x] * coalesce((m ->> 'n')::integer, 0) + 50) / 100);
            e_sh[x] := 0; e_burn[x] := 0; e_mark[x] := false; e_weak[x] := 0; e_up[x] := 0; e_broken[x] := false;
          end loop;
        else
          if m ->> 't' = 'echo' then
            -- 되풀이: 앞의 공격과 같은 횟수로, 피해만
            again := true;
            m := r -> 'foes' -> e_kind[i] -> 'moves' -> did;
            m := jsonb_build_object('t', m -> 't', 'hits', coalesce(m -> 'hits', '1'));
          end if;
          swings := coalesce((m ->> 'hits')::integer, 1);
          n := e_dmg[i] + e_up[i];
          if again then n := (n * c_again + 50) / 100; end if;
          if e_weak[i] > 0 then n := (n * c_weak + 50) / 100; end if;
          if e_rage[i] then n := (n * c_rage + 50) / 100; end if;
          if e_droop[i] > 0 then
            if swings = 1 then n := (n * coalesce((r -> 'foes' -> e_kind[i] ->> 'droop')::integer, 100) + 50) / 100; else swings := swings - 1; end if;
          end if;
          if f_wind = 'head' then n := (n * (100 + c_wind) + 50) / 100; end if;
          if f_press > 0 then n := (n * (100 + f_press) + 50) / 100; end if;
          if f_heat > 0 then n := (n * (100 + f_heat * c_heat) + 50) / 100; end if;
          n := greatest(1, n);
          if m ->> 't' = 'comet' then
            -- 별을 부른다. 이번 차례의 끝에 하나 주므로 하나 더 적어 둔다
            sky_by := i - 1; sky_n := n; sky_in := c_far + 1;
            friends := '{}';
          elsif m ->> 't' = 'verdict' then
            -- 판결: 낙인 찍힌 사람만. 앞에 선 사람이 대신 맞지 못하고, 없거나 쓰러졌으면 헛친다
            x := array_position(h_id, e_at[i]);
            friends := case when h_hp[x] > 0 then array[x] else '{}'::integer[] end;
          elsif m ->> 't' = 'all' then
            friends := array(select g.i from generate_series(1, 3) as g (i) where h_hp[g.i] > 0 order by g.i);
          else
            x := array_position(h_id, cover);
            -- 대신 맞을 사람이 없으면 살아 있는 도발자 중 일행 앞사람부터 본다.
            if coalesce(h_hp[x],0)<=0 and fx is not null then
              for z in 1..3 loop
                if h_hp[z]>0 and fx->h_id[z] ? 'taunt' then x:=z; exit; end if;
              end loop;
            end if;
            if x is null or h_hp[x] <= 0 then x := array_position(h_id, e_at[i]); end if;
            friends := array_fill(x, array[swings]);
          end if;
          h_was := h_hp[1] + h_hp[2] + h_hp[3];
          counters:='{}';
          foreach p in array friends loop
            if h_hp[p] <= 0 then
              p := case when h_hp[1] > 0 then 1 when h_hp[2] > 0 then 2 when h_hp[3] > 0 then 3 end;
              exit when p is null;
            end if;
            equip:=kit->h_id[p];
            ready:=kit is not null and not again and m->>'t' in ('hit','all')
              and not exists(select 1 from unnest(h_id) members(person_id) where fx->person_id ? 'protected');
            if ready and equip ? 'dodge' and (m->>'t'='hit' or (equip#>>'{dodge,wide}')::boolean) then
              fx:=jsonb_set(fx,array[h_id[p],'protected'],'1'::jsonb);
              continue;
            end if;
            if fx->h_id[p] ? 'counter' and p<>all(counters) then counters:=counters||p; end if;
            blow := case when h_wet[p] > 0 and (m ->> 'volt')::boolean then (n * c_wet + 50) / 100 else n end;
            if ready and blow>=h_hp[p]+h_sh[p] then
              for idx in 1..3 loop
                item_fx:=kit->h_id[idx]->'rescue';
                continue when idx=p or h_hp[idx]<=0 or item_fx is null;
                continue when m->>'t'<>'hit' and not (item_fx->>'wide')::boolean;
                fx:=jsonb_set(fx,array[h_id[idx],'protected'],'1'::jsonb);
                blow:=h_hp[p]+h_sh[p]-1;
                exit;
              end loop;
            end if;
            block := least(h_sh[p], blow);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (blow - block));
            if h_hp[p] <= 0 then
              h_po[p] := 0;
              h_bind[p] := false;
              h_wet[p] := 0;
            elsif blow > block then
              if (m ->> 'bind')::boolean then h_bind[p] := true; end if;
              h_po[p] := h_po[p] + (coalesce((m ->> 'poison')::integer, 0) * c_venom + 50) / 100;
              x := coalesce((m ->> 'sap')::integer, 0);
              if c_plain = 1 then x := (x * early + 50) / 100; end if;
              if x > 0 then h_bo[p] := greatest(h_bo[p] - x, least(h_bo[p], -x)); end if;
            end if;
            if h_hp[p] > 0 and (m ->> 'wet')::boolean then h_wet[p] := c_soak + 1; end if;
            if h_hp[p]>0 and equip ? 'revenge' then
              amount:=coalesce((fx->h_id[p]->>'returned')::int,0);
              if amount<=(equip#>>'{revenge,wide}')::boolean::int then
                fx:=jsonb_set(fx,array[h_id[p],'returned'],to_jsonb(amount+1));
                h_bo[p]:=h_bo[p]+(equip#>>'{revenge,n}')::int;
              end if;
            end if;
          end loop;
          if m ->> 't' in ('hit', 'big', 'all', 'drink') then e_rage[i] := false; end if;
          if c_sip > 0 and not again and m ->> 't' in ('hit', 'big', 'all', 'drink') then
            amount:=least(e_max[i]-e_hp[i],((h_was-h_hp[1]-h_hp[2]-h_hp[3])
              * case when m->>'t'='drink' then c_drink else c_sip end+50)/100);
            if exists(select 1 from generate_series(1,3) j(slot) where h_hp[j.slot]>0
                and r->'heroes'->h_id[j.slot]->'perks' ? 'reclaim') then amount:=amount/2; end if;
            e_hp[i]:=e_hp[i]+amount;
          end if;
          foreach p in array counters loop
            n:=(fx->h_id[p]->>'counter')::int;
            fx:=fx#-array[h_id[p],'counter'];
            continue when h_hp[p]<=0 or e_hp[i]<=0;
          block := least(e_sh[i], n);
          e_sh[i] := e_sh[i] - block;
          e_hp[i] := greatest(0, e_hp[i] - (n - block));
          if e_hp[i] <= 0 then
            e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
            for z in 1..3 loop
              if h_hp[z] > 0 then h_po[z] := h_po[z] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
            end loop;
            if r -> 'foes' -> e_kind[i] ? 'root' then
              -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
              for x in 1..cardinality(e_hp) loop
                if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
              end loop;
            end if;
          end if;
          end loop;
        end if;
        if h_hp[1] <= 0 and h_hp[2] <= 0 and h_hp[3] <= 0 then
          phase := 'end';
          won := false;
          exit;
        end if;
      end loop;
      -- 낙뢰: 적이 모두 움직인 뒤에 떨어진다. 막아 두었으면 체력이 가장 많은 적에게 튕긴다. 그 사람이 쓰러졌으면 없다
      p := array_position(h_id, f_bolt);
      if phase = 'fight' and p is not null and h_hp[p] > 0 and (not f_held or 0 < any(e_hp)) then
        n := c_bolt;
        if c_plain = 1 then n := (n * early + 50) / 100; end if;
        if f_held then
          select g.i into i from unnest(e_hp) with ordinality as g (hp, i) where g.hp > 0 order by g.hp desc, g.i limit 1;
          n := (n * c_back + 50) / 100;
          if e_wet[i] > 0 then n := (n * c_wet + 50) / 100; end if;
          block := least(e_sh[i], n);
          e_sh[i] := e_sh[i] - block;
          e_hp[i] := greatest(0, e_hp[i] - (n - block));
          if e_hp[i] <= 0 then
            e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
            for p in 1..3 loop
              if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
            end loop;
            if r -> 'foes' -> e_kind[i] ? 'root' then
              -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
              for x in 1..cardinality(e_hp) loop
                if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
              end loop;
            end if;
          end if;
        else
          if h_wet[p] > 0 then n := (n * c_wet + 50) / 100; end if;
          block := least(h_sh[p], n);
          h_sh[p] := h_sh[p] - block;
          h_hp[p] := greatest(0, h_hp[p] - (n - block));
          if h_hp[p] <= 0 then h_po[p] := 0; h_bind[p] := false; h_wet[p] := 0; end if;
          if h_hp[1] <= 0 and h_hp[2] <= 0 and h_hp[3] <= 0 then
            phase := 'end'; won := false;
          end if;
        end if;
      end if;
      -- 떨어지는 별: 한 차례 가까워지고, 다 되면 서 있는 사람 모두에게 떨어진다
      if phase = 'fight' and sky_in > 0 then
        sky_in := sky_in - 1;
        if sky_in = 0 then
          for p in 1..3 loop
            continue when h_hp[p] <= 0;
            block := least(h_sh[p], sky_n);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (sky_n - block));
            if h_hp[p] <= 0 then h_po[p] := 0; h_bind[p] := false; h_wet[p] := 0; end if;
          end loop;
          if h_hp[1] <= 0 and h_hp[2] <= 0 and h_hp[3] <= 0 then
            phase := 'end'; won := false;
          end if;
        end if;
      end if;
      -- 열기: 적이 모두 움직인 뒤 끝까지 찼으면 터진다. 양쪽이 함께 다치고, 적이 모두 쓰러졌으면 이긴 것이다
      if phase = 'fight' and c_heat > 0 then
        f_heat := f_hot;
        if f_heat >= c_brim then
          f_heat := 0;
          for i in 1..cardinality(e_hp) loop
            continue when e_hp[i] <= 0;
            n := (e_max[i] * c_scorch + 50) / 100;
            block := least(e_sh[i], n);
            e_sh[i] := e_sh[i] - block;
            e_hp[i] := greatest(0, e_hp[i] - (n - block));
            if e_hp[i] <= 0 then
              e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
              for p in 1..3 loop
                if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
              end loop;
              if r -> 'foes' -> e_kind[i] ? 'root' then
                -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                for x in 1..cardinality(e_hp) loop
                  if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
                end loop;
              end if;
            end if;
          end loop;
          for p in 1..3 loop
            continue when h_hp[p] <= 0;
            n := (h_max[p] * c_erupt + 50) / 100;
            block := least(h_sh[p], n);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (n - block));
            if h_hp[p] <= 0 then h_po[p] := 0; h_bind[p] := false; h_wet[p] := 0; end if;
          end loop;
          if h_hp[1] <= 0 and h_hp[2] <= 0 and h_hp[3] <= 0 and exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
            phase := 'end'; won := false;
          end if;
        end if;
      end if;
      if phase = 'fight' then
        for i in 1..cardinality(e_hp) loop
          continue when e_hp[i] <= 0;
          e_weak[i] := greatest(0, e_weak[i] - 1);
          if not e_broken[i] then e_droop[i] := greatest(0, e_droop[i] - 1); end if;
          e_turn[i] := e_turn[i] + 1;
          if e_burn[i] > 0 then
            e_hp[i] := greatest(0, e_hp[i] - e_burn[i]);
            e_burn[i] := e_burn[i] - 1;
            if e_hp[i] <= 0 then
              e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
              for p in 1..3 loop
                if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
              end loop;
              if r -> 'foes' -> e_kind[i] ? 'root' then
                -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                for x in 1..cardinality(e_hp) loop
                  if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
                end loop;
              end if;
            end if;
          end if;
        end loop;
        begins := true;
        -- 독: 쌓인 만큼 닳고 하나 준다. 불에 적이 모두 쓰러졌으면 이긴 것이 먼저다
        if exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
          for p in 1..3 loop
            continue when h_hp[p] <= 0 or h_po[p] = 0;
            h_hp[p] := greatest(0, h_hp[p] - h_po[p]);
            h_po[p] := case when h_hp[p] > 0 then h_po[p] - 1 else 0 end;
            if h_hp[p] <= 0 then h_bind[p] := false; h_wet[p] := 0; end if;
          end loop;
          if h_hp[1] <= 0 and h_hp[2] <= 0 and h_hp[3] <= 0 then
            phase := 'end'; won := false; begins := false;
          end if;
        end if;
        -- 메아리: 이번 차례의 마지막 명령이 줄어든 힘으로 한 번 더 든다. 방패는 새 차례를 연 뒤에 두른다
        if begins and f_last is not null and exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
          n := (f_last ->> 'dmg')::integer;
          if n > 0 then
            if f_last ->> 'to' = 'foes' then
              targets := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 order by g.i);
            else
              x := (f_last ->> 'at')::integer + 1;
              if e_hp[x] <= 0 then select g.i into x from unnest(e_hp) with ordinality as g (hp, i) where g.hp > 0 order by g.hp desc, g.i limit 1; end if;
              targets := array[x];
            end if;
            foreach i in array targets loop
              continue when e_hp[i] <= 0;
              block := least(e_sh[i], n);
              e_sh[i] := e_sh[i] - block;
              e_hp[i] := greatest(0, e_hp[i] - (n - block));
              if e_hp[i] <= 0 then
                e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
                for p in 1..3 loop
                  if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
                end loop;
                if r -> 'foes' -> e_kind[i] ? 'root' then
                  -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                  for x in 1..cardinality(e_hp) loop
                    if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
                  end loop;
                end if;
              end if;
            end loop;
          end if;
          if exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
            for p in 1..3 loop
              continue when h_hp[p] <= 0 or (f_last ->> 'to' <> 'allies' and h_id[p] <> case when f_last ->> 'to' = 'ally' then f_last ->> 'at' else f_last ->> 'who' end);
              h_hp[p] := least(h_max[p], h_hp[p] + (f_last ->> 'heal')::integer);
              h_bo[p] := h_bo[p] + (f_last ->> 'boost')::integer;
              h_ring[p] := (f_last ->> 'shield')::integer;
            end loop;
          end if;
          f_last := null;
        end if;
        if begins then
          h_wet := array(select greatest(0, g.v - 1) from unnest(h_wet) with ordinality as g (v, n) order by g.n);
          e_wet := array(select greatest(0, g.v - 1) from unnest(e_wet) with ordinality as g (v, n) order by g.n);
        end if;
      end if;

    elsif head = 'g' and phase = 'gift' and a is not null and b is null and a = any (offer) then
      taking := a;
      lefts := lefts - 1;
      offer := '{}';
      if lefts > 0 then want := 3; else moving := true; end if;

    elsif head = 'e' and phase = 'event' and b is null and a in ('a', 'b') then
      select e into m from jsonb_array_elements(r -> 'events') e where e ->> 'id' = ev_id;
      if m is null then
        raise exception 'bad move';
      end if;
      if a = 'a' then
        seed := seed * 48271 % 2147483647;
        p := 1 + seed % 3;
        h_hp[p] := h_hp[p] - least((m ->> 'hurt')::integer, h_hp[p] - 1);
        want := 1;
      else
        for p in 1..3 loop
          h_hp[p] := least(h_max[p], h_hp[p] + (m ->> 'heal')::integer);
        end loop;
        moving := true;
      end if;

    elsif head = 'c' and phase = 'rest' and b in ('0', '1') and a = any (h_id[2:3]) then
      p := array_position(h_id, a);
      h_bond[p] := h_bond[p] + 1;
      if a <> all (told) then told := told || a; end if;
      moving := true;

    else
      raise exception 'bad move';
    end if;

    -- 갈라지기: 기술 하나가 끝난 뒤나 차례의 끝에 절반 아래로 남은 적. 새 적은 맨 뒤에 붙고 이번 차례에는 움직이지 않는다
    if phase = 'fight' and head in ('a', 't') and true = any (e_whole) then
      for i in 1..cardinality(e_hp) loop
        continue when not e_whole[i] or e_hp[i] < 2 or e_hp[i] * 2 >= e_max[i];
        n := e_hp[i] / 2;
        e_hp[i] := e_hp[i] - n;
        e_kind := e_kind || e_kind[i]; e_hp := e_hp || n; e_max := e_max || e_max[i]; e_sh := e_sh || 0; e_burn := e_burn || 0; e_mark := e_mark || false; e_weak := e_weak || 0; e_up := e_up || e_up[i];
        e_turn := e_turn || (e_turn[i] + 1); e_move := e_move || e_move[i]; e_dmg := e_dmg || 0; e_at := e_at || null::text; e_brk := e_brk || 0; e_broken := e_broken || false; e_under := e_under || false;
        e_droop := e_droop || 0; e_thorn := e_thorn || 0; e_air := e_air || 0; e_fell := e_fell || false; e_crust := e_crust || 0; e_veil := e_veil || e_veil[i]; e_born := e_born || true; e_glow := e_glow || 0;
        e_wet := e_wet || 0; e_charge := e_charge || 0; e_open := e_open || false; e_was := e_was || 0; e_did := e_did || -1;
        e_whole[i] := false; e_whole := e_whole || false;
        if cardinality(e_hp) >= 4 then e_whole := array_fill(false, array[cardinality(e_hp)]); end if;
      end loop;
    end if;

    -- 싸움에서 이겼다
    if phase = 'fight' and starting is null and not exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
      begins := false;
      for p in 1..3 loop
        if h_hp[p] <= 0 then h_hp[p] := (h_max[p] * (r -> 'cfg' ->> 'revive')::integer + 50) / 100; end if;
        h_hp[p] := least(h_max[p], h_hp[p] + coalesce((perks ->> 'after_heal')::integer, 0));
      end loop;
      fx:=null;
      h_sh := array[0, 0, 0]; h_bo := array[0, 0, 0]; h_act := array[false, false, false]; h_bind := h_act; h_wet := h_sh; h_dealt := h_sh; h_sunk := h_act;
      if f_kind = 'boss' or c_plain = 1 then
        phase := 'end';
        won := true;
      else
        lefts := case when f_kind = 'elite' then 2 else 1 end;
        want := 3;
      end if;
    end if;

    -- 챙기기와 셋 가운데 고르기(고른 것을 챙긴 뒤 다음 셋, 낯선 곳에서는 하나를 뽑아 바로 챙김)
    for j in 1..2 loop
      if taking is not null then
        gifts := gifts || taking;
        fresh := true;
        select coalesce((g -> 'patch' ->> 'max_hp')::integer, 0) into x from jsonb_array_elements(r -> 'gifts') g where g ->> 'id' = taking and g ->> 'skill' is null;
        for p in 1..3 loop
          h_max[p] := h_max[p] + coalesce(x, 0);
          h_hp[p] := h_hp[p] + coalesce(x, 0);
        end loop;
        taking := null;
      end if;
      if want > 0 then
        pool := array(select g.v ->> 'id' from jsonb_array_elements(r -> 'gifts') with ordinality as g (v, n)
          where g.v ->> 'id' <> all (gifts) and (g.v ->> 'who' is null or g.v ->> 'who' = any (h_id)) order by g.n);
        offer := '{}';
        while cardinality(offer) < want and cardinality(pool) > 0 loop
          seed := seed * 48271 % 2147483647;
          x := 1 + seed % cardinality(pool);
          offer := offer || pool[x];
          pool := pool[:x - 1] || pool[x + 1:];
        end loop;
        want := 0;
        if phase = 'event' then
          taking := offer[1];
          moving := true;
        elsif cardinality(offer) = 0 then
          moving := true;
        else
          phase := 'gift';
          f_kind := null;
        end if;
      end if;
    end loop;

    if starting is not null then
      early := (r -> 'steps' -> step ->> 'early')::integer;
      seed := seed * 48271 % 2147483647;
      e_kind := array(select jsonb_array_elements_text(r -> 'packs' -> starting -> (seed % jsonb_array_length(r -> 'packs' -> starting))::integer));
      phase := 'fight'; f_kind := starting; f_turn := 0; energy := 0; cover := null;
      n := cardinality(e_kind);
      e_hp := '{}'; e_turn := '{}';
      for i in 1..n loop
        e_hp[i] := ((r -> 'foes' -> e_kind[i] ->> 'hp')::integer * early + 50) / 100;
        seed := seed * 48271 % 2147483647;
        e_turn[i] := seed % (r -> 'foes' -> e_kind[i] ->> 'start')::integer;
      end loop;
      e_max := e_hp;
      e_sh := array_fill(0, array[n]); e_burn := e_sh; e_weak := e_sh; e_up := e_sh; e_dmg := e_sh; e_brk := e_sh;
      e_mark := array_fill(false, array[n]); e_broken := e_mark; e_under := e_mark; e_droop := e_sh; e_thorn := e_sh; e_air := e_sh; e_fell := e_mark; e_crust := e_sh; e_born := e_mark; e_glow := e_sh; e_wet := e_sh; e_charge := e_sh; e_open := e_mark; e_was := e_sh; e_did := array_fill(-1, array[n]); f_last := null;
      f_stars := null; f_lit := 0; sky_in := 0; e_rage := e_mark; f_scale := null; f_scaled := null; coiled := false; f_heat := 0;
      e_veil := array(select coalesce((r -> 'foes' -> g.k ->> 'veil')::boolean, false) from unnest(e_kind) with ordinality as g (k, i) order by g.i);
      e_whole := array(select n < 4 and coalesce((r -> 'foes' -> g.k ->> 'split')::boolean, false) from unnest(e_kind) with ordinality as g (k, i) order by g.i);
      for i in 1..n loop
        x := coalesce((r -> 'foes' -> e_kind[i] ->> 'crust')::integer, 0);
        if x > 0 then e_crust[i] := case when c_plain = 1 then (x * early + 50) / 100 else x end;
        else e_air[i] := coalesce((r -> 'foes' -> e_kind[i] ->> 'fly')::integer, 0); end if;
      end loop;
      f_wind := case when (r -> 'steps' -> step ->> 'wind')::integer > 0 then 'tail' end;
      e_move := array_fill(-1, array[n]); e_at := array_fill(null::text, array[n]);
      x := coalesce((perks ->> 'start_shield')::integer, 0);
      h_bo := array[0, 0, 0];
      h_sh := array[x + (h_bond[1] + h_bond[2] + h_bond[3]) * c_bond, x + h_bond[2] * c_bond, x + h_bond[3] * c_bond];
      begins := true;
    end if;

    if begins then
      early := (r -> 'steps' -> step ->> 'early')::integer;
      f_turn := f_turn + 1;
      if starting is null then f_wind := f_next; end if;
      f_press := case when starting is null and c_press > 0 then f_deep else 0 end;
      turns := turns + 1;
      energy := (r -> 'cfg' ->> 'energy')::integer + case when f_turn = 1 then coalesce((perks ->> 'first_energy')::integer, 0) else 0 end;
      cover := null;
      f_used := false;
      f_bolt := null; f_held := false;
      if r->'heroes'->'me' ? 'perks' then
        if f_turn=1 then fx:='{}'; end if;
        for p in 1..3 loop
          if f_turn=1 then
            trait:=r->'heroes'->h_id[p]->'perks';
            h_sh[p]:=h_sh[p]+coalesce((trait->>'firstShield')::int,0);
            h_bo[p]:=h_bo[p]+coalesce((trait->>'firstBoost')::int,0);
            energy:=energy+coalesce((trait->>'firstEnergy')::int,0);
            fx:=fx||jsonb_build_object(h_id[p],'{}'::jsonb);
            equip:=kit->h_id[p];
            if equip is not null then
              h_sh[p]:=h_sh[p]+coalesce((equip#>>'{firstShield,n}')::int,0);
              h_bo[p]:=h_bo[p]+coalesce((equip#>>'{firstBoost,n}')::int,0);
              if equip ? 'charge' and (r->'heroes'->h_id[p]->>'gauge')::int>0 then
                fx:=jsonb_set(fx,array[h_id[p],'gauge'],'1'::jsonb);
              end if;
            end if;
          else
            fx:=jsonb_set(fx,array[h_id[p]],(fx->h_id[p])-'counter'-'taunt'-'branch'-'lastHit'-'returned'-'harvested'-'recharged'-'sketch');
          end if;
        end loop;
      end if;
      -- 역린: 서 있는 적의 번호 차례로 하나. 하나뿐이면 두 차례에 한 번, 누가 몸을 말았으면 없다
      if c_scale > 0 then
        live := array(select g.i - 1 from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 order by g.i);
        if coiled or cardinality(live) = 0 or (cardinality(live) = 1 and f_scale is not distinct from live[1]) then
          f_scale := null;
        else
          select coalesce(min(g.i) filter (where g.i > coalesce(f_scaled, -1)), min(g.i)) into f_scale from unnest(live) as g (i);
          f_scaled := f_scale;
        end if;
        coiled := false;
      end if;
      -- 모래늪: 앞 차례에 기술을 쓰지 않았거나 적이 파묻은 서 있는 사람. 첫 차례에는 없다
      for p in 1..3 loop
        h_sunk[p] := c_sand > 0 and f_turn > 1 and h_hp[p] > 0 and (not h_act[p] or h_bury[p]);
      end loop;
      h_bury := '{f,f,f}';
      h_act := array[false, false, false];
      if f_turn > 1 then h_sh := h_ring; end if;
      h_ring := array[0, 0, 0];
      -- 낙인: 앞 차례에 가장 큰 피해를 준 서 있는 사람(같으면 앞사람)
      f_brand := null;
      if c_brand > 0 then
        select h_id[g.p] into f_brand from unnest(h_hp, h_dealt) with ordinality as g (hp, d, p) where g.hp > 0 and g.d > 0 order by g.d desc, g.p limit 1;
      end if;
      h_dealt := array[0, 0, 0];
      live := array(select g.i from generate_series(1, 3) as g (i) where h_hp[g.i] > 0 order by g.i);
      for i in 1..cardinality(e_hp) loop
        continue when e_hp[i] <= 0;
        m := r -> 'foes' -> e_kind[i] -> 'moves';
        if e_move[i] < 0 or m -> e_move[i] ->> 't' <> 'guard' or e_broken[i] or e_open[i] then e_sh[i] := 0; end if;
        e_move[i] := e_turn[i] % jsonb_array_length(m);
        -- 되풀이할 것이 있으면 그 공격의 값으로
        again := m -> e_move[i] ->> 't' = 'echo' and e_did[i] >= 0;
        m := m -> case when again then e_did[i] else e_move[i] end;
        e_dmg[i] := (coalesce((m ->> 'dmg')::integer, 0) * early + 50) / 100;
        e_brk[i] := case when not again and (m ->> 't' in ('big', 'rewind', 'drink', 'stoke') or (m ->> 't' = 'verdict' and f_brand is not null)) then coalesce((m ->> 'brk')::integer, 0) else 0 end;
        -- 방전한 다음 차례는 틈이다
        e_open[i] := e_open[i] and not e_broken[i];
        e_broken[i] := e_open[i];
        if e_open[i] then e_brk[i] := 0; end if;
        e_born[i] := false;
        -- 되풀이는 앞에서 노리던 사람을 다시 노린다
        if not again or m ->> 't' = 'all' or coalesce(h_hp[array_position(h_id, e_at[i])], 0) <= 0 then e_at[i] := null; end if;
        if m ->> 't' = 'verdict' or (m ->> 't' in ('hit', 'big') and e_at[i] is null and f_brand is not null) then
          e_at[i] := f_brand;
        elsif m ->> 't' in ('hit', 'big', 'bury', 'drink') and e_at[i] is null then
          seed := seed * 48271 % 2147483647;
          -- 젖은 사람을 노리는 공격
          targets := case when (m ->> 'seek')::boolean then array(select g.i from unnest(live) with ordinality as g (i, n) where h_wet[g.i] > 0 order by g.n) else '{}' end;
          if cardinality(targets) = 0 then targets := live; end if;
          e_at[i] := h_id[targets[1 + seed % cardinality(targets)]];
        end if;
      end loop;
      if c_bolt > 0 and f_turn > 1 and f_turn % c_every = 0 then
        seed := seed * 48271 % 2147483647;
        f_bolt := h_id[live[1 + seed % cardinality(live)]];
      end if;
      if c_star > 0 then
        e_was := e_hp;
        -- 이번 차례의 별자리: 서 있는 사람들이 받은 기력으로 순서대로 다 할 수 있는 것 가운데 하나. 바로 앞의 것과 같은 것은 그것뿐일 때만
        olds := f_stars; f_stars := null; f_lit := 0;
        n := least(2, cardinality(live));
        if cardinality(live) > 2 then
          seed := seed * 48271 % 2147483647;
          if seed % 100 < c_often then n := 3; end if;
        end if;
        while n > 0 loop
          names := public.trip_stars(r, gifts, array(select h_id[g.i] from unnest(live) as g (i)), array(select h_id[g.i] from unnest(live) as g (i) where h_bind[g.i]), energy, n);
          if olds is not null and exists (select 1 from unnest(names) as g (v) where g.v <> array_to_string(olds, ',')) then names := array_remove(names, array_to_string(olds, ',')); end if;
          if cardinality(names) > 0 then
            seed := seed * 48271 % 2147483647;
            f_stars := string_to_array(names[1 + seed % cardinality(names)], ',');
            exit;
          end if;
          n := n - 1;
        end loop;
      end if;
    end if;

    if moving then
      step := step + 1;
      phase := 'road'; f_kind := null; offer := '{}'; lefts := 0; ev_id := null; ev_who := null;
    end if;
  end loop;

  return s || jsonb_build_object('seed', seed, 'step', step, 'phase', phase, 'kinds', to_jsonb(kinds), 'gifts', to_jsonb(gifts), 'offer', to_jsonb(offer), 'left', lefts,
    'event', case when ev_id is null then null else jsonb_build_object('id', ev_id, 'who', ev_who) end, 'told', to_jsonb(told),
    'turns', turns, 'breaks', breaks, 'best', best, 'by', best_by, 'won', won,
    'party', (select jsonb_agg(jsonb_build_object('id', h_id[g.i], 'hp', h_hp[g.i], 'max', h_max[g.i], 'shield', h_sh[g.i], 'boost', h_bo[g.i], 'acted', h_act[g.i], 'bond', h_bond[g.i])
        || case when h_po[g.i] > 0 then jsonb_build_object('poison', h_po[g.i]) else '{}'::jsonb end || case when h_bind[g.i] then '{"bound": true}'::jsonb else '{}'::jsonb end || case when h_wet[g.i] > 0 then jsonb_build_object('wet', h_wet[g.i]) else '{}'::jsonb end
        || case when h_dealt[g.i] > 0 then jsonb_build_object('dealt', h_dealt[g.i]) else '{}'::jsonb end
        || case when h_sunk[g.i] then '{"sunk": true}'::jsonb else '{}'::jsonb end order by g.i)
      from generate_series(1, 3) as g (i)),
    'fight', case when f_kind is null then null else jsonb_build_object('kind', f_kind, 'turn', f_turn, 'energy', energy, 'cover', cover,
      'foes', (select jsonb_agg(jsonb_build_object('kind', e_kind[g.i], 'hp', e_hp[g.i], 'max', e_max[g.i], 'shield', e_sh[g.i], 'burn', e_burn[g.i], 'mark', e_mark[g.i],
          'weak', e_weak[g.i], 'up', e_up[g.i], 'turn', e_turn[g.i], 'move', e_move[g.i], 'dmg', e_dmg[g.i], 'at', e_at[g.i], 'brk', e_brk[g.i], 'broken', e_broken[g.i])
          || case when e_under[g.i] then '{"under": true}'::jsonb else '{}'::jsonb end || case when e_droop[g.i] > 0 then jsonb_build_object('droop', e_droop[g.i]) else '{}'::jsonb end
          || case when e_thorn[g.i] > 0 then jsonb_build_object('thorn', e_thorn[g.i]) else '{}'::jsonb end || case when e_air[g.i] > 0 then jsonb_build_object('air', e_air[g.i]) else '{}'::jsonb end
          || case when e_fell[g.i] then '{"fell": true}'::jsonb else '{}'::jsonb end || case when e_crust[g.i] > 0 then jsonb_build_object('crust', e_crust[g.i]) else '{}'::jsonb end
          || case when e_veil[g.i] then '{"veil": true}'::jsonb else '{}'::jsonb end || case when e_whole[g.i] then '{"whole": true}'::jsonb else '{}'::jsonb end || case when e_born[g.i] then '{"born": true}'::jsonb else '{}'::jsonb end
          || case when e_glow[g.i] > 0 then jsonb_build_object('glow', (select jsonb_agg(h_id[y.j] order by y.j) from generate_series(1, 3) as y (j) where e_glow[g.i] & (1 << (y.j - 1)) > 0)) else '{}'::jsonb end
          || case when e_wet[g.i] > 0 then jsonb_build_object('wet', e_wet[g.i]) else '{}'::jsonb end || case when e_charge[g.i] > 0 then jsonb_build_object('charge', e_charge[g.i]) else '{}'::jsonb end || case when e_open[g.i] then '{"open": true}'::jsonb else '{}'::jsonb end || case when e_was[g.i] > 0 then jsonb_build_object('was', e_was[g.i]) else '{}'::jsonb end || case when e_did[g.i] >= 0 and e_hp[g.i] > 0 then jsonb_build_object('did', e_did[g.i]) else '{}'::jsonb end || case when e_rage[g.i] and e_hp[g.i] > 0 then '{"rage": true}'::jsonb else '{}'::jsonb end order by g.i)
        from generate_subscripts(e_hp, 1) as g (i))) || case when f_used then '{"used": true}'::jsonb else '{}'::jsonb end
      || case when fx is not null then jsonb_build_object('fx',fx) else '{}'::jsonb end
      || case when f_wind is not null then jsonb_build_object('wind', f_wind) else '{}'::jsonb end || case when c_press > 0 then jsonb_build_object('press', f_press) else '{}'::jsonb end || case when f_brand is not null then jsonb_build_object('brand', f_brand) else '{}'::jsonb end
      || case when f_bolt is not null then jsonb_build_object('bolt', f_bolt) else '{}'::jsonb end || case when f_held then '{"held": true}'::jsonb else '{}'::jsonb end
      || case when f_stars is not null then jsonb_build_object('stars', to_jsonb(f_stars)) else '{}'::jsonb end || case when f_lit > 0 then jsonb_build_object('lit', f_lit) else '{}'::jsonb end
      || case when sky_in > 0 then jsonb_build_object('comet', jsonb_build_object('by', sky_by, 'n', sky_n, 'in', sky_in)) else '{}'::jsonb end || case when f_last is not null then jsonb_build_object('last', f_last) else '{}'::jsonb end
      || case when f_scale is not null then jsonb_build_object('scale', f_scale) else '{}'::jsonb end || case when f_scaled is not null then jsonb_build_object('scaled', f_scaled) else '{}'::jsonb end || case when c_heat > 0 then jsonb_build_object('heat', f_heat) else '{}'::jsonb end end)
    || case when items is null then '{}'::jsonb else jsonb_build_object('items', items) end;
end;
$function$;

revoke all on function public.people_sync(uuid),public.people_two(text[],jsonb),
  public.people_invites(uuid),public.hero_draw(uuid) from public,anon,authenticated,service_role;
grant execute on function public.hero_draw(uuid) to authenticated;

commit;
