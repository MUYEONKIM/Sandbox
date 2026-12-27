-- 갈림길 한 판의 여섯째 지역(2026-12-28, 사용자 "다되면 맵이어서 진행"): 전투의 새 규칙 셋과 값, 글, 갈림길의 층과 무리와 맵을 넣는다. 지역은 꺼진 채 들어간다.
-- 하는 일
--   1. trip_play: 낙뢰(steps의 bolt), 젖음(wet), 충전(charge), 모두를 고치는 mend(all). 앞의 지역의 적과 자리에는 그 값이 없어 전투가 전과 같다(src/game/tripRules.ts와 같은 셈, scripts/trip-parity.mjs)
--   2. plain_rules: 설정 plain.storm_<지역>이 있는 지역의 자리에 bolt를, 그 지역이 열렸을 때 cfg에 every, back, wet, soak을 붙인다. 아니면 답이 전과 같다
--   3. content_plain_regions 한 줄, 적 열셋, 자리 하나(걷는 맵이 없다. 갈림길이 지역의 값을 찾는 데 쓴다), 이야기 셋과 열둘, 한마디 여섯, 설정 5
--   4. 갈림길: 층 여덟, 무리 스물, 맵 열하나, 장치 둘, 기준 힘. 표의 모양은 바꾸지 않는다
--
-- ⚠ 배포 순서: 20270122100000_prism_trip.sql, 20270125100000_run_lands.sql, 20270125110000_run_prism.sql → 이 파일. 화면보다 먼저 넣어도 된다.
-- ⚠ 다시 실행해도 된다. 이미 있는 줄은 그대로 둔다. 전체가 한 트랜잭션이다. 플레이어의 기록은 건드리지 않는다.
-- ⚠ 켜기(화면을 배포한 뒤): update public.content_plain_regions set enabled = true, run = true where id = 'cloud';  (끄기는 둘 다 false. 하던 판은 끝까지 간다)
-- ⚠ 되돌리기: open-sql/rollback/20270127100000_cloud_trip_rollback.sql. 확인만: 20270127100000_cloud_trip_check.sql.txt

begin;
set local lock_timeout = '5s';
-- 관리 화면에서 같은 내용을 고치는 것만 기다리게 한다. 여정을 하는 사람은 이 표들을 읽기만 하므로 서로 기다리지 않는다
lock table public.content_trip_foes, public.content_trip_events, public.content_plain_spots, public.content_trip_tales, public.content_trip_lines in share row exclusive mode;

-- 1. 내용
insert into public.content_plain_regions (id, name, maps, rests, needs, sort, enabled, run, run_might) values
  ('cloud', '구름 정원', '{cloudgate}', '{}', 'prism', 6, false, false, 340)
on conflict (id) do nothing;
comment on column public.content_trip_foes.moves is 't: hit 한 사람, big 큰 공격(brk 끊기 점수), all 모두, guard 방패(shield), up 힘(n), dive 잠기기, cheer 다른 적들의 힘(n), mend 자기 회복(n, all이면 적 모두), thorn 가시(n 되받는 피해), call 쓰러진 kin을 최대 체력의 n%로 일으킴(없으면 자기 힘 up), gale 다음 차례를 맞바람으로(이미 그렇다면 자기 힘 up), harden 껍질을 다시 두름(아직 있으면 자기 힘 up), veil 장막을 다시 두름(all이면 다른 적 모두에게도, 두를 데가 없으면 자기 힘 up), rain 비(우리 모두가 젖음, all이면 적들도), drum 다른 적들의 힘(n)과 충전(fill칸, 혼자면 자기 힘만). dmg 피해, hits 번, poison 막지 못하면 쌓이는 독, sap 막지 못하면 다음 공격에서 빠지는 힘, bind 막지 못하면 묶임, wet 맞으면 젖음, volt 번개(젖은 사람에게 더 듦), seek 젖은 사람을 노림';
comment on column public.content_trip_foes.traits is 'water 물속에 산다(화면만 씀), burst 쓰러질 때 모두에게 쌓이는 독(kin에는 쓰지 않는다), heads 머리 수, droop 큰 공격을 끊긴 뒤 두 차례 동안 한 번 때리는 공격의 백분율(여러 번 때리는 것은 한 번 줄어듦), kin 깨울 수 있는 부하, root 쓰러지면 남은 kin도 쓰러진다, hunt 쫓는 무리(화면만 씀), fly 떠 있다가 이만큼 맞으면 떨어짐(big에 brk를 쓰지 않는다), crust 한 번 맞을 때마다 깎는 피해(무리의 힘을 곱함). fly와 crust가 모두 있으면 껍질이 없을 때만 난다, veil 장막을 두르고 시작(big에 brk를 쓰지 않는다), split 절반 아래가 되면 갈라짐, charge 맞을 때마다 차는 칸 수, shock 다 찼을 때 모두에게 주는 방전의 피해(무리의 힘을 곱함)';

insert into public.content_trip_foes (id, name, hp, starts, moves, traits, region) values
  ('stormmass', '먹구름 덩이', 58, 2, '[{"t":"all","dmg":8,"wet":true},{"t":"hit","dmg":15,"hits":1,"volt":true}]', '{"charge":5,"shock":15}', 'cloud'),
  ('skyray', '하늘가오리', 52, 2, '[{"t":"all","dmg":10,"wet":true},{"t":"hit","dmg":16,"hits":1}]', '{}', 'cloud'),
  ('boltjelly', '번개 해파리', 46, 2, '[{"t":"hit","dmg":13,"hits":1,"volt":true,"sap":4},{"t":"all","dmg":8,"volt":true,"sap":3}]', '{"charge":4,"shock":15}', 'cloud'),
  ('cloudeel', '구름 뱀장어', 52, 2, '[{"t":"hit","dmg":9,"hits":2},{"t":"hit","dmg":7,"hits":3}]', '{}', 'cloud'),
  ('topiary', '산울타리 사자', 58, 2, '[{"t":"hit","dmg":12,"hits":1},{"t":"big","dmg":38,"brk":3}]', '{}', 'cloud'),
  ('gardener', '녹슨 정원사', 58, 2, '[{"t":"hit","dmg":22,"hits":1},{"t":"guard","shield":12}]', '{}', 'cloud'),
  ('weeper', '우는 석상', 48, 2, '[{"t":"mend","n":8,"all":true},{"t":"all","dmg":8,"wet":true},{"t":"guard","shield":12}]', '{}', 'cloud'),
  ('rainpriest', '비구름 사제', 46, 2, '[{"t":"rain","all":true},{"t":"cheer","n":4},{"t":"hit","dmg":14,"hits":1}]', '{}', 'cloud'),
  ('lancer', '벼락 창기사', 54, 2, '[{"t":"hit","dmg":17,"hits":1,"volt":true,"seek":true},{"t":"hit","dmg":8,"hits":2}]', '{}', 'cloud'),
  ('drummer', '천둥북 치는 자', 46, 2, '[{"t":"drum","n":3,"fill":2},{"t":"hit","dmg":14,"hits":1}]', '{}', 'cloud'),
  ('stormgiant', '폭풍 거인', 185, 2, '[{"t":"hit","dmg":16,"hits":2},{"t":"guard","shield":14},{"t":"big","dmg":44,"brk":4}]', '{"charge":7,"shock":22}', 'cloud'),
  ('chimera', '키메라', 170, 2, '[{"t":"hit","dmg":9,"hits":3},{"t":"all","dmg":10,"wet":true},{"t":"all","dmg":13,"volt":true}]', '{}', 'cloud'),
  ('leviathan', '레비아탄 군주', 320, 1, '[{"t":"all","dmg":12,"wet":true},{"t":"hit","dmg":15,"hits":2},{"t":"rain"},{"t":"big","dmg":46,"brk":5,"volt":true}]', '{"charge":9,"shock":24}', 'cloud')
on conflict (id) do nothing;

insert into public.content_plain_spots (id, kind, foes, power, back_s, sort) values
  ('cloudgate:court:0', 'boss', '{leviathan}', 230, 10800, 240)
on conflict (id) do nothing;

insert into public.content_settings (key, value, min_value, max_value, enabled, note) values
  ('plain.storm_cloud', 8, 0, 1000, true, '구름 정원의 낙뢰 피해(무리의 힘을 곱하기 전). 0이면 낙뢰가 없다'),
  ('plain.storm_every', 2, 1, 10, true, '낙뢰가 모이는 사이(차례). 둘째 차례부터 센다'),
  ('plain.storm_back', 100, 0, 300, true, '막아서 튕긴 번개의 피해(낙뢰의 백분율)'),
  ('plain.wet', 150, 100, 300, true, '젖은 쪽이 받는 번개의 피해(백분율)'),
  ('plain.soak', 3, 1, 9, true, '젖어 있는 차례(젖은 차례의 끝을 빼고 센다)')
on conflict (key) do nothing;

insert into public.content_trip_events (id, say_yo, say_sida, a, b, got, passed, sort, region) values
  ('cloudwell', '우물에 물 대신 구름이 고여 있어요. 두레박줄이 아래로 팽팽하네요.', '우물에 물 대신 구름이 고여 있습니다. 두레박줄이 아래로 팽팽하군요.', '두레박을 올린다', '지나간다', '젖은 줄에 손바닥이 쓸렸다. 두레박 안에는 꾸러미가 있었다.', '우물가에 기대어 구름이 도는 것을 보았다.', 19, 'cloud'),
  ('emptyswing', '나무에 빈 그네가 매여 있어요. 앉는 판 밑에 주머니가 묶여 있네요.', '나무에 빈 그네가 매여 있습니다. 앉는 판 밑에 주머니가 묶여 있군요.', '그네를 붙잡는다', '지나간다', '흔들리던 판에 정강이를 부딪쳤다. 주머니는 풀어냈다.', '나무 밑에 앉아 비를 피했다.', 20, 'cloud'),
  ('opencage', '사람 키만 한 새장이 있어요. 문은 열려 있고, 안쪽에 가방이 놓여 있네요.', '사람 키만 한 새장이 있습니다. 문은 열려 있고, 안쪽에 가방이 놓여 있군요.', '안으로 들어간다', '지나간다', '나오다가 문살에 이마를 부딪쳤다. 가방은 가볍지 않았다.', '새장 옆 돌난간에 앉아 다리를 쉬었다.', 21, 'cloud')
on conflict (id) do nothing;

insert into public.content_trip_lines (id, who, slot, text, region) values
  ('barista.boss.cloud', 'barista', 'boss', '구름 속에 뭐가 지나갔어요. 지나가는 데 한참 걸렸어요.', 'cloud'),
  ('smith.boss.cloud', 'smith', 'boss', '비늘이 갑옷 같습니다. 이음매를 찾아보겠습니다.', 'cloud'),
  ('doctor.boss.cloud', 'doctor', 'boss', '번쩍일 때마다 가까워지는군요. 제 옆에 계십시오.', 'cloud'),
  ('stargazer.boss.cloud', 'stargazer', 'boss', '구름이 헤엄치는 줄 알았네요. 눈이 있어요.', 'cloud'),
  ('explorer.boss.cloud', 'explorer', 'boss', '저기부터 저기까지가 전부 몸이거든요. 지도에는 다 못 그리죠.', 'cloud'),
  ('chef.boss.cloud', 'chef', 'boss', '비 냄새가 확 짙어졌어요. 소매부터 걷어 봐요.', 'cloud')
on conflict (id) do nothing;

insert into public.content_trip_tales (id, who, seq, hearts, after_lord, say, replies, region) values
  ('barista.15', 'barista', 15, 0, false, '지붕에 비가 떨어지니까 말소리가 작아지네요. 조금 가까이 앉아도 돼요? 비 오는 날에는 보통 뭐 해요?', '[{"t":"집에 있어요.","mood":"smile","a":"그럼 다음 비 오는 날에는 제가 따뜻한 거 들고 갈게요. 문만 열어 줘요."},{"t":"이렇게 앉아 있고 싶어요.","mood":"fond","a":"저도요. 비가 조금 늦게 그쳤으면 좋겠다고 생각하던 중이었거든요."}]', 'cloud'),
  ('barista.16', 'barista', 16, 0, true, '그날 젖은 외투를 말리다가 주머니에서 흰 꽃잎이 나왔어요. 언제 넣었어요?', '[{"t":"제가 넣은 거 아니에요.","mood":"smile","a":"그럼 따라온 거네요. 그래도 저는 넣어 준 걸로 할래요."},{"t":"들켰네요.","mood":"fond","a":"컵 받침 옆에 두었어요. 볼 때마다 웃게 돼서 일을 못 하겠더라고요."}]', 'cloud'),
  ('smith.15', 'smith', 15, 0, false, '천둥이 치면 대장간에서는 망치를 멈춥니다. 소리가 섞이면 쇠의 소리를 못 듣지요. 천둥은 괜찮으십니까?', '[{"t":"조금 무서워요.","mood":"fond","a":"그렇습니까. 그럼 그칠 때까지 여기 있겠습니다. 팔은 잡으셔도 됩니다."},{"t":"저는 좋아해요.","mood":"smile","a":"그렇습니까. 다음에는 대장간 처마에서 같이 들으시지요. 거기가 잘 들립니다."}]', 'cloud'),
  ('smith.16', 'smith', 16, 0, true, '돌아와서 작은 등을 하나 만들었습니다. 정자에 걸려 있던 것과 비슷하게요. 어디에 거는 것이 좋겠습니까?', '[{"t":"대장간 문 앞이요.","mood":"smile","a":"알겠습니다. 저녁에 불이 켜져 있으면 제가 안에 있다는 뜻입니다."},{"t":"제 방 창가요.","mood":"fond","a":"그렇게 말씀해 주시기를 바랐습니다. 고리는 이미 창틀에 맞춰 두었지요."}]', 'cloud'),
  ('doctor.15', 'doctor', 15, 0, false, '비를 맞으며 꽤 걸으셨지요. 손이 시리지 않으십니까? 잠깐 잡아 보아도 되겠습니까?', '[{"t":"네, 여기요.","mood":"fond","a":"차갑군요. 따뜻해질 때까지 놓지 않겠습니다."},{"t":"저는 괜찮아요.","mood":"smile","a":"그러시군요. 그럼 담요는 무릎에 두겠습니다. 추워지면 말씀하십시오."}]', 'cloud'),
  ('doctor.16', 'doctor', 16, 0, true, '번개가 치고 나면 소리가 올 때까지 속으로 수를 세는 버릇이 있습니다. 그날은 세다가 잊었지요.', '[{"t":"왜요?","mood":"fond","a":"제 이름을 부르셨습니다. 그다음 숫자가 생각나지 않더군요."},{"t":"저도 세어 봤어요.","mood":"smile","a":"그러셨군요. 몇까지 세셨는지 다음에 맞춰 보시지요."}]', 'cloud'),
  ('stargazer.15', 'stargazer', 15, 0, false, '오늘은 별이 하나도 없네요. 그런데 번개가 치면 구름 속이 잠깐 다 보이더라고요. 이런 하늘은 어때요?', '[{"t":"무섭지만 예뻐요.","mood":"smile","a":"저도 그래요. 혼자였으면 무서운 쪽이 더 컸을 것 같네요."},{"t":"하늘 말고 다른 데 보고 있었어요.","mood":"fond","a":"저도 봤어요. 눈이 마주쳐서 하늘을 보는 척했네요."}]', 'cloud'),
  ('stargazer.16', 'stargazer', 16, 0, true, '구름 위에서 그린 그림에 등불을 하나 그려 넣었어요. 원래 없던 자리인데, 있었으면 해서요.', '[{"t":"누가 켠 등이에요?","mood":"fond","a":"먼저 도착한 사람이요. 그림 속에서는 제가 기다리고 있네요."},{"t":"그 그림 어디에 걸어요?","mood":"smile","a":"침대 옆이요. 아침에 일어나는 게 조금 쉬워지더라고요."}]', 'cloud'),
  ('explorer.15', 'explorer', 15, 0, false, '비가 그칠 때까지 기다리는 것도 길의 한 부분이거든요. 기다릴 때 말이 많은 편이에요, 조용한 편이에요?', '[{"t":"조용한 편이에요.","mood":"smile","a":"그럼 같이 조용히 있죠. 옆이 비어 있지만 않으면 되거든요."},{"t":"누구랑 있는지에 따라 달라요.","mood":"fond","a":"지금은 어느 쪽인지 물어보려다 말았거든요. 말해 줄 때까지 기다리죠."}]', 'cloud'),
  ('explorer.16', 'explorer', 16, 0, true, '흰 장미를 한 송이 말려서 수첩에 끼웠거든요. 그 옆에 뭐라고 적을지 사흘째 고민 중이에요.', '[{"t":"날짜를 적어요.","mood":"smile","a":"날짜는 제일 먼저 적었거든요. 잊을 리가 없는데도 적게 되죠."},{"t":"제 이름은 어때요?","mood":"fond","a":"사실 그걸 적어 놓고 지울까 고민했거든요. 이제 안 지워도 되죠."}]', 'cloud'),
  ('chef.15', 'chef', 15, 0, false, '비 오는 날에는 국물이 제일인 법이에요. 다 젖었네요. 이쪽이 더 따뜻하니까 바꿔 앉아 봐요.', '[{"t":"그럼 그쪽이 춥잖아요.","mood":"fond","a":"저는 불 앞에 오래 있어서 괜찮아요. 그래도 걱정해 주니까 더 따뜻한걸요."},{"t":"무슨 국이에요?","mood":"smile","a":"버섯이랑 감자예요. 큰 감자는 그쪽 그릇에 담았어요."}]', 'cloud'),
  ('chef.16', 'chef', 16, 0, true, '구름을 내려다보고 온 뒤로 달걀흰자를 저을 때마다 그날이 생각나요. 너무 저어서 오늘도 하나 망쳤어요.', '[{"t":"제가 먹을게요.","mood":"smile","a":"망친 걸 어떻게 줘요. 새로 할 테니까 앉아서 기다려 봐요."},{"t":"무슨 생각 했는데요?","mood":"fond","a":"옆에서 구름 보던 얼굴이요. 그런 생각을 하면 손이 안 멈추는 법이에요."}]', 'cloud')
on conflict (id) do nothing;

-- 2. 갈림길
insert into public.content_run_tricks (id, energy, foe_hp) values ('flash', 1, 100), ('rod', 0, 90)
on conflict (id) do nothing;

insert into public.content_run_floors (id, region, floor, fight, elite, rest, odd, power, elite_power) values
  ('cloud:1', 'cloud', 1, 1, 0, 0, 0, 196, 232),
  ('cloud:2', 'cloud', 2, 5, 0, 0, 4, 213, 232),
  ('cloud:3', 'cloud', 3, 5, 0, 2, 3, 232, 232),
  ('cloud:4', 'cloud', 4, 4, 3, 0, 2, 246, 232),
  ('cloud:5', 'cloud', 5, 4, 2, 3, 1, 262, 246),
  ('cloud:6', 'cloud', 6, 4, 3, 0, 2, 276, 261),
  ('cloud:7', 'cloud', 7, 4, 3, 0, 1, 288, 271),
  ('cloud:8', 'cloud', 8, 0, 0, 0, 0, 230, 271)
on conflict (id) do nothing;

insert into public.content_run_packs (id, region, kind, foes, low, high, sort) values
  ('cloud:a1', 'cloud', 'fight', '{stormmass}', 1, 2, 501),
  ('cloud:a2', 'cloud', 'fight', '{skyray}', 1, 2, 502),
  ('cloud:a3', 'cloud', 'fight', '{cloudeel}', 1, 2, 503),
  ('cloud:a4', 'cloud', 'fight', '{gardener}', 1, 2, 504),
  ('cloud:a5', 'cloud', 'fight', '{boltjelly}', 1, 2, 505),
  ('cloud:b1', 'cloud', 'fight', '{skyray,lancer}', 2, 5, 506),
  ('cloud:b2', 'cloud', 'fight', '{stormmass,cloudeel}', 2, 5, 507),
  ('cloud:b3', 'cloud', 'fight', '{boltjelly,gardener}', 2, 5, 508),
  ('cloud:b4', 'cloud', 'fight', '{cloudeel,weeper}', 3, 6, 509),
  ('cloud:b5', 'cloud', 'fight', '{topiary,rainpriest}', 3, 6, 510),
  ('cloud:b6', 'cloud', 'fight', '{stormmass,drummer}', 3, 7, 511),
  ('cloud:b7', 'cloud', 'fight', '{skyray,topiary}', 3, 7, 512),
  ('cloud:c1', 'cloud', 'fight', '{lancer,rainpriest}', 5, 7, 513),
  ('cloud:c2', 'cloud', 'fight', '{boltjelly,drummer}', 5, 7, 514),
  ('cloud:c3', 'cloud', 'fight', '{stormmass,boltjelly}', 5, 7, 515),
  ('cloud:c4', 'cloud', 'fight', '{gardener,weeper}', 5, 7, 516),
  ('cloud:c5', 'cloud', 'fight', '{cloudeel,lancer,rainpriest}', 5, 7, 517),
  ('cloud:e1', 'cloud', 'elite', '{stormgiant}', 4, 7, 518),
  ('cloud:e2', 'cloud', 'elite', '{chimera}', 4, 7, 519),
  ('cloud:l1', 'cloud', 'boss', '{leviathan}', 8, 8, 520)
on conflict (id) do nothing;

-- 무리마다의 힘(재 보고 맞춤). 관리 화면에서 고친 줄은 그대로 둔다
update public.content_run_packs p set power = v.n from (values ('cloud:b5', 108), ('cloud:c1', 108), ('cloud:c3', 88), ('cloud:c5', 84), ('cloud:e1', 114)) as v (id, n) where p.id = v.id and p.power = 100;

insert into public.content_run_maps (id, region, kind, trick, chests, events, sort) values
  ('cloudrun_arch', 'cloud', 'fight', 'flash', '{}', '{}', 501),
  ('cloudrun_stair', 'cloud', 'fight', 'flash', '{}', '{}', 502),
  ('cloudrun_lily', 'cloud', 'fight', 'flash', '{}', '{}', 503),
  ('cloudrun_rod', 'cloud', 'elite', 'rod', '{}', '{}', 504),
  ('cloudrun_camp', 'cloud', 'rest', null, '{}', '{}', 505),
  ('cloudrun_drift', 'cloud', 'chest', null, '{plain,lucky}', '{}', 506),
  ('cloudrun_bloom', 'cloud', 'chest', null, '{plain,lucky}', '{}', 507),
  ('cloudrun_well', 'cloud', 'odd', null, '{}', '{cloudwell}', 508),
  ('cloudrun_swing', 'cloud', 'odd', null, '{}', '{emptyswing}', 509),
  ('cloudrun_cage', 'cloud', 'odd', null, '{}', '{opencage}', 510),
  ('cloudrun_crown', 'cloud', 'boss', null, '{}', '{}', 511)
on conflict (id) do nothing;

-- 3. 함수(전의 본문에서 더한 곳만 다르다)
create or replace function public.trip_play(r jsonb, s jsonb, picks text[])
returns jsonb language plpgsql immutable set search_path = ''
as $$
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
  e_wet integer[]; e_charge integer[]; e_open boolean[];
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
  perks jsonb;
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
      array_agg(coalesce((x.v ->> 'bound')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'wet')::integer, 0) order by x.n)
    into h_id, h_hp, h_max, h_sh, h_bo, h_act, h_bond, h_po, h_bind, h_wet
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
        array_agg(coalesce((x.v ->> 'wet')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'charge')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'open')::boolean, false) order by x.n)
      into e_kind, e_hp, e_max, e_sh, e_burn, e_mark, e_weak, e_up, e_turn, e_move, e_dmg, e_at, e_brk, e_broken, e_under, e_droop, e_thorn, e_air, e_fell, e_crust, e_veil, e_whole, e_born, e_glow, e_wet, e_charge, e_open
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
      k_cost := (k ->> 'cost')::integer + case when h_bind[me] then 1 else 0 end;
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
      energy := energy + (k ->> 'energy')::integer - k_cost;
      h_act[me] := true;
      h_bind[me] := false;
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
          continue when e_hp[i] <= 0;
          thorn := case when k_to = 'foes' then 0 else e_thorn[i] end;
          n := base + case when e_burn[i] > 0 then k_vs else 0 end;
          if e_mark[i] then
            marked := marked || i;
            n := (n * mark_pct + 50) / 100;
          end if;
          -- 순풍, 날기나 떨어짐이나 끊김, 껍질의 차례로
          if f_wind = 'tail' then n := (n * (100 + c_wind) + 50) / 100; end if;
          if e_air[i] > 0 then
            n := (n * c_fly + 50) / 100;
          elsif e_fell[i] then
            n := (n * c_fell + 50) / 100;
          elsif e_broken[i] then
            n := (n * c_mark + 50) / 100;
          end if;
          if e_veil[i] then n := greatest(1, (n * c_veil + 50) / 100); end if;
          if e_crust[i] > 0 then
            if n > e_crust[i] * c_crack then e_crust[i] := 0; else n := greatest(1, n - e_crust[i]); end if;
          end if;
          block := least(e_sh[i], n);
          e_sh[i] := e_sh[i] - block;
          e_hp[i] := greatest(0, e_hp[i] - (n - block));
          if n - block > best then
            best := n - block;
            best_by := h_id[me];
          end if;
          if e_hp[i] <= 0 then
            e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false;
            for p in 1..3 loop
              if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
            end loop;
            if r -> 'foes' -> e_kind[i] ? 'root' then
              -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
              for x in 1..cardinality(e_hp) loop
                if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; end if;
              end loop;
            end if;
          end if;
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
            e_brk[i] := greatest(0, e_brk[i] - 1 - k_brk);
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
                e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false;
                for p in 1..3 loop
                  if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
                end loop;
                if r -> 'foes' -> e_kind[i] ? 'root' then
                  -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                  for x in 1..cardinality(e_hp) loop
                    if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; end if;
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
        end loop;
      end if;
      friends := case k_to when 'ally' then array[array_position(h_id, b)] when 'allies' then array[1, 2, 3] else array[me] end;
      foreach p in array friends loop
        continue when h_hp[p] <= 0;
        h_sh[p] := h_sh[p] + k_shield;
        if k_shield > 0 and h_id[p] = f_bolt then f_held := true; end if;
        h_hp[p] := least(h_max[p], h_hp[p] + k_heal);
        if k_heal > 0 then h_po[p] := h_po[p] / 2; h_bind[p] := false; end if;
        h_bo[p] := h_bo[p] + k_boost;
      end loop;
      if (k ->> 'cover')::integer = 1 then
        cover := h_id[me];
        if f_bolt is not null then f_held := true; end if;
      end if;
      if (h_act[1] or h_hp[1] <= 0) and (h_act[2] or h_hp[2] <= 0) and (h_act[3] or h_hp[3] <= 0) then
        for p in 1..3 loop
          if h_hp[p] > 0 then h_sh[p] := h_sh[p] + coalesce((perks ->> 'all_shield')::integer, 0); end if;
        end loop;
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
      e_glow := array_fill(0, array[cardinality(e_hp)]);
      -- 방전할 적은 적이 움직이기 전에 정해진다(북이 채운 칸은 다음 차례에)
      e_full := array(select g.hp > 0 and not e_broken[g.n] and e_charge[g.n] > 0 and e_charge[g.n] >= (r -> 'foes' -> e_kind[g.n] ->> 'charge')::integer from unnest(e_hp) with ordinality as g (hp, n) order by g.n);
      movers := array(select g.hp > 0 from unnest(e_hp) with ordinality as g (hp, n) order by g.n);
      for i in 1..cardinality(e_hp) loop
        continue when not movers[i] or e_born[i];
        m := r -> 'foes' -> e_kind[i] -> 'moves' -> e_move[i];
        e_under[i] := false;
        e_thorn[i] := 0;
        -- 다시 두를 껍질(이미 있거나 두르는 차례가 아니면 0). 날개가 있으면 껍질이 없을 때 떠오른다
        shell := case when m ->> 't' = 'harden' and e_crust[i] = 0 then coalesce((r -> 'foes' -> e_kind[i] ->> 'crust')::integer, 0) else 0 end;
        if not e_broken[i] and e_air[i] = 0 and e_crust[i] = 0 and r -> 'foes' -> e_kind[i] ? 'fly' then
          e_fell[i] := false;
          if shell = 0 then e_air[i] := (r -> 'foes' -> e_kind[i] ->> 'fly')::integer; end if;
        end if;
        if e_broken[i] then
          null;
        elsif e_full[i] then
          n := coalesce((r -> 'foes' -> e_kind[i] ->> 'shock')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          n := n + e_up[i];
          if e_weak[i] > 0 then n := (n * c_weak + 50) / 100; end if;
          if f_wind = 'head' then n := (n * (100 + c_wind) + 50) / 100; end if;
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
        elsif m ->> 't' in ('gale', 'harden') then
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
          swings := coalesce((m ->> 'hits')::integer, 1);
          n := e_dmg[i] + e_up[i];
          if e_weak[i] > 0 then n := (n * c_weak + 50) / 100; end if;
          if e_droop[i] > 0 then
            if swings = 1 then n := (n * coalesce((r -> 'foes' -> e_kind[i] ->> 'droop')::integer, 100) + 50) / 100; else swings := swings - 1; end if;
          end if;
          if f_wind = 'head' then n := (n * (100 + c_wind) + 50) / 100; end if;
          n := greatest(1, n);
          if m ->> 't' = 'all' then
            friends := array(select g.i from generate_series(1, 3) as g (i) where h_hp[g.i] > 0 order by g.i);
          else
            x := array_position(h_id, cover);
            if x is null or h_hp[x] <= 0 then x := array_position(h_id, e_at[i]); end if;
            friends := array_fill(x, array[swings]);
          end if;
          foreach p in array friends loop
            if h_hp[p] <= 0 then
              p := case when h_hp[1] > 0 then 1 when h_hp[2] > 0 then 2 when h_hp[3] > 0 then 3 end;
              exit when p is null;
            end if;
            blow := case when h_wet[p] > 0 and (m ->> 'volt')::boolean then (n * c_wet + 50) / 100 else n end;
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
      if phase = 'fight' and p is not null and h_hp[p] > 0 then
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
            e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false;
            for p in 1..3 loop
              if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
            end loop;
            if r -> 'foes' -> e_kind[i] ? 'root' then
              -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
              for x in 1..cardinality(e_hp) loop
                if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; end if;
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
              e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false;
              for p in 1..3 loop
                if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
              end loop;
              if r -> 'foes' -> e_kind[i] ? 'root' then
                -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                for x in 1..cardinality(e_hp) loop
                  if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; end if;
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
        e_wet := e_wet || 0; e_charge := e_charge || 0; e_open := e_open || false;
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
      h_sh := array[0, 0, 0]; h_bo := array[0, 0, 0]; h_act := array[false, false, false]; h_bind := h_act; h_wet := h_sh;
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
      e_mark := array_fill(false, array[n]); e_broken := e_mark; e_under := e_mark; e_droop := e_sh; e_thorn := e_sh; e_air := e_sh; e_fell := e_mark; e_crust := e_sh; e_born := e_mark; e_glow := e_sh; e_wet := e_sh; e_charge := e_sh; e_open := e_mark;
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
      turns := turns + 1;
      energy := (r -> 'cfg' ->> 'energy')::integer + case when f_turn = 1 then coalesce((perks ->> 'first_energy')::integer, 0) else 0 end;
      cover := null;
      f_used := false;
      f_bolt := null; f_held := false;
      h_act := array[false, false, false];
      if f_turn > 1 then h_sh := array[0, 0, 0]; end if;
      live := array(select g.i from generate_series(1, 3) as g (i) where h_hp[g.i] > 0 order by g.i);
      for i in 1..cardinality(e_hp) loop
        continue when e_hp[i] <= 0;
        m := r -> 'foes' -> e_kind[i] -> 'moves';
        if e_move[i] < 0 or m -> e_move[i] ->> 't' <> 'guard' or e_broken[i] or e_open[i] then e_sh[i] := 0; end if;
        e_move[i] := e_turn[i] % jsonb_array_length(m);
        m := m -> e_move[i];
        e_dmg[i] := (coalesce((m ->> 'dmg')::integer, 0) * early + 50) / 100;
        e_brk[i] := case when m ->> 't' = 'big' then coalesce((m ->> 'brk')::integer, 0) else 0 end;
        -- 방전한 다음 차례는 틈이다
        e_open[i] := e_open[i] and not e_broken[i];
        e_broken[i] := e_open[i];
        if e_open[i] then e_brk[i] := 0; end if;
        e_born[i] := false;
        e_at[i] := null;
        if m ->> 't' in ('hit', 'big') then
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
        || case when h_po[g.i] > 0 then jsonb_build_object('poison', h_po[g.i]) else '{}'::jsonb end || case when h_bind[g.i] then '{"bound": true}'::jsonb else '{}'::jsonb end || case when h_wet[g.i] > 0 then jsonb_build_object('wet', h_wet[g.i]) else '{}'::jsonb end order by g.i)
      from generate_series(1, 3) as g (i)),
    'fight', case when f_kind is null then null else jsonb_build_object('kind', f_kind, 'turn', f_turn, 'energy', energy, 'cover', cover,
      'foes', (select jsonb_agg(jsonb_build_object('kind', e_kind[g.i], 'hp', e_hp[g.i], 'max', e_max[g.i], 'shield', e_sh[g.i], 'burn', e_burn[g.i], 'mark', e_mark[g.i],
          'weak', e_weak[g.i], 'up', e_up[g.i], 'turn', e_turn[g.i], 'move', e_move[g.i], 'dmg', e_dmg[g.i], 'at', e_at[g.i], 'brk', e_brk[g.i], 'broken', e_broken[g.i])
          || case when e_under[g.i] then '{"under": true}'::jsonb else '{}'::jsonb end || case when e_droop[g.i] > 0 then jsonb_build_object('droop', e_droop[g.i]) else '{}'::jsonb end
          || case when e_thorn[g.i] > 0 then jsonb_build_object('thorn', e_thorn[g.i]) else '{}'::jsonb end || case when e_air[g.i] > 0 then jsonb_build_object('air', e_air[g.i]) else '{}'::jsonb end
          || case when e_fell[g.i] then '{"fell": true}'::jsonb else '{}'::jsonb end || case when e_crust[g.i] > 0 then jsonb_build_object('crust', e_crust[g.i]) else '{}'::jsonb end
          || case when e_veil[g.i] then '{"veil": true}'::jsonb else '{}'::jsonb end || case when e_whole[g.i] then '{"whole": true}'::jsonb else '{}'::jsonb end || case when e_born[g.i] then '{"born": true}'::jsonb else '{}'::jsonb end
          || case when e_glow[g.i] > 0 then jsonb_build_object('glow', (select jsonb_agg(h_id[y.j] order by y.j) from generate_series(1, 3) as y (j) where e_glow[g.i] & (1 << (y.j - 1)) > 0)) else '{}'::jsonb end
          || case when e_wet[g.i] > 0 then jsonb_build_object('wet', e_wet[g.i]) else '{}'::jsonb end || case when e_charge[g.i] > 0 then jsonb_build_object('charge', e_charge[g.i]) else '{}'::jsonb end || case when e_open[g.i] then '{"open": true}'::jsonb else '{}'::jsonb end order by g.i)
        from generate_subscripts(e_hp, 1) as g (i))) || case when f_used then '{"used": true}'::jsonb else '{}'::jsonb end
      || case when f_wind is not null then jsonb_build_object('wind', f_wind) else '{}'::jsonb end
      || case when f_bolt is not null then jsonb_build_object('bolt', f_bolt) else '{}'::jsonb end || case when f_held then '{"held": true}'::jsonb else '{}'::jsonb end end)
    || case when items is null then '{}'::jsonb else jsonb_build_object('items', items) end;
end;
$$;

create or replace function public.plain_rules(pow jsonb, stay text)
returns jsonb language plpgsql stable set search_path = ''
as $$
#variable_conflict use_variable
declare
  r jsonb := public.trip_rules();
  skills jsonb := '{}';
  gifts jsonb := '[]';
  e record;
  f record;
  a integer; h integer; b integer;
  one jsonb; was jsonb; said text;
  lands text[] := public.plain_lands(stay);
begin
  for e in select x.key, x.value as v from jsonb_each(r -> 'skills') x loop
    a := (pow -> (e.v ->> 'who') ->> 'atk')::integer; h := (pow -> (e.v ->> 'who') ->> 'hp')::integer;
    one := e.v;
    for f in select k.key, k.value from jsonb_each_text(e.v) k where k.key in ('dmg', 'vs_burn', 'boost', 'burn', 'heal', 'shield') loop
      b := case when f.key = 'burn' then (100 + a) / 2 when f.key in ('heal', 'shield') then h else a end;
      one := one || jsonb_build_object(f.key, (f.value::integer * b + 50) / 100);
    end loop;
    skills := skills || jsonb_build_object(e.key, one);
  end loop;
  for e in select x.v, g.grow_text from jsonb_array_elements(r -> 'gifts') with ordinality as x (v, n)
      join public.content_trip_gifts g on g.id = x.v ->> 'id' order by x.n loop
    was := skills -> (e.v ->> 'skill');
    a := (pow -> coalesce(was ->> 'who', 'me') ->> 'atk')::integer; h := (pow -> coalesce(was ->> 'who', 'me') ->> 'hp')::integer;
    one := e.v -> 'patch';
    for f in select k.key, k.value from jsonb_each_text(e.v -> 'patch') k
        where k.key in ('dmg', 'vs_burn', 'boost', 'burn', 'heal', 'shield', 'after_heal', 'start_shield', 'break_shield', 'all_shield', 'max_hp') loop
      b := case when f.key = 'burn' then (100 + a) / 2 when f.key in ('dmg', 'vs_burn', 'boost') then a else h end;
      one := one || jsonb_build_object(f.key, (f.value::integer * b + 50) / 100);
    end loop;
    said := e.grow_text;
    if said is not null then
      for f in select k.key, k.value from jsonb_each_text(one) k loop
        said := replace(replace(said, '{' || f.key || '}', f.value), '{was.' || f.key || '}', coalesce(was ->> f.key, ''));
      end loop;
    end if;
    gifts := gifts || jsonb_build_array(e.v || jsonb_build_object('patch', one, 'text', coalesce(said, e.v ->> 'text')));
  end loop;
  return r || jsonb_build_object('skills', skills, 'gifts', gifts,
    'foes', (select jsonb_object_agg(x.id, jsonb_build_object('name', x.name, 'hp', x.hp, 'start', x.starts, 'moves', x.moves) || x.traits) from public.content_trip_foes x where x.region = any (lands)),
    'events', (select jsonb_agg(jsonb_build_object('id', x.id, 'hurt', x.hurt, 'heal', x.heal) order by x.sort) from public.content_trip_events x where x.enabled and x.region = any (lands)),
    'heroes', (select jsonb_object_agg(x.key, x.value || jsonb_build_object('hp', ((x.value ->> 'hp')::integer * (pow -> x.key ->> 'hp')::integer + 50) / 100)) from jsonb_each(r -> 'heroes') x),
    'cfg', (r -> 'cfg') || jsonb_build_object('plain', 1, 'bond', ((r -> 'cfg' ->> 'bond')::integer * (pow -> 'me' ->> 'hp')::integer + 50) / 100)
      -- 나는 적과 껍질이 있는 적의 셈에 쓰는 값. 그런 적이 있는 지역이 열렸을 때만 보낸다
      || case when exists (select 1 from public.content_trip_foes x where x.region = any (lands) and x.traits ?| array['fly', 'crust']) then
        jsonb_build_object('fly', public.plain_setting('fly', 60), 'fell', public.plain_setting('fell', 150), 'crack', public.plain_setting('crack', 3)) else '{}'::jsonb end
      || case when exists (select 1 from public.content_trip_foes x where x.region = any (lands) and x.traits ? 'veil') then jsonb_build_object('veil', public.plain_setting('veil', 50)) else '{}'::jsonb end
      -- 낙뢰가 치는 지역(설정 plain.storm_<지역>)이 열렸을 때만
      || case when exists (select 1 from unnest(lands) as g (id) where public.plain_setting('storm_' || g.id, 0) > 0) then
        jsonb_build_object('every', public.plain_setting('storm_every', 2), 'back', public.plain_setting('storm_back', 100), 'wet', public.plain_setting('wet', 150), 'soak', public.plain_setting('soak', 3)) else '{}'::jsonb end,
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'n', i.n, 'heal', i.heal, 'energy', i.energy) order by i.sort) from public.content_plain_items i where i.enabled), '[]'),
    -- 전투의 step은 이 차례(0부터)이고 early가 무리의 힘이다. 번호가 밀리지 않게 사이의 꺼진 지역도 넣는다
    'steps', (select jsonb_agg(jsonb_build_object('always', jsonb_build_array(s.kind), 'one_of', '[]'::jsonb, 'early', s.power) || coalesce(w.gust, '{}') order by s.sort) from public.content_plain_spots s
      -- 바람이 부는 지역(설정 plain.wind_<지역>)의 자리에만 wind가, 겹빛이 있는 지역(plain.glow_<지역>)의 자리에만 glow(흰빛의 피해, 내 힘을 곱함)가, 낙뢰가 치는 지역의 자리에만 bolt(무리의 힘을 곱하기 전)가 붙는다
      left join (select g.maps, jsonb_strip_nulls(jsonb_build_object('wind', nullif(public.plain_setting('wind_' || g.id, 0), 0), 'glow', nullif((public.plain_setting('glow_' || g.id, 0) * (pow -> 'me' ->> 'atk')::integer + 50) / 100, 0), 'bolt', nullif(public.plain_setting('storm_' || g.id, 0), 0))) as gust from public.content_plain_regions g
        where g.id = any (lands)) w on split_part(s.id, ':', 1) = any (w.maps)
      where s.sort <= (select max(x.sort) from public.content_plain_spots x where public.plain_region(split_part(x.id, ':', 1)) = any (lands))));
end;
$$;

revoke all on function public.trip_play(jsonb, jsonb, text[]), public.plain_rules(jsonb, text) from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
with w as (select jsonb_build_object('might', 340) || (select jsonb_object_agg(h.id, '{"atk":340,"hp":340}'::jsonb) from public.content_trip_heroes h) as pow)
select
  (select array_agg(g.id order by g.sort) = array['plain', 'marsh', 'forest', 'cliff', 'prism', 'cloud'] and bool_and(g.needs = 'prism' and g.run_might = 340) filter (where g.id = 'cloud') from public.content_plain_regions g) as "지역_여섯",
  (select count(*) = 1 and bool_and(s.sort = 240 and s.foes = '{leviathan}') from public.content_plain_spots s where public.plain_region(split_part(s.id, ':', 1)) = 'cloud') as "자리_하나",
  (select count(*) = 239 and max(s.sort) = 239 from public.content_plain_spots s where public.plain_region(split_part(s.id, ':', 1)) <> 'cloud') as "앞의_자리_그대로",
  (select count(*) = 13 and count(*) filter (where f.traits ? 'charge' and f.traits ? 'shock') = 4 from public.content_trip_foes f where f.region = 'cloud') as "적_열셋",
  not exists (select 1 from public.content_trip_foes f where f.region <> 'cloud' and (f.traits ?| array['charge', 'shock'] or f.moves @? '$[*] ? (@.t == "rain" || @.t == "drum" || exists (@.wet) || exists (@.volt) || exists (@.seek))' or f.moves @? '$[*] ? (@.t == "mend" && exists (@.all))')) as "앞의_적에는_새_규칙_없음",
  not exists (select 1 from public.content_trip_foes f where f.region = 'cloud' and (f.traits ?| array['water', 'burst', 'heads', 'droop', 'kin', 'root', 'hunt', 'fly', 'crust', 'veil', 'split'] or f.moves @? '$[*] ? (@.t == "dive" || @.t == "thorn" || @.t == "call" || @.t == "gale" || @.t == "harden" || @.t == "veil" || exists (@.poison) || exists (@.bind))')) as "앞의_규칙은_쓰지_않음",
  (select count(*) = 5 from public.content_settings s where s.enabled and s.key in ('plain.storm_cloud', 'plain.storm_every', 'plain.storm_back', 'plain.wet', 'plain.soak')) as "새_값_다섯",
  (select (x.v #>> '{steps,0,bolt}')::integer > 0 and x.v -> 'cfg' ?& array['every', 'back', 'wet', 'soak'] and not (x.v #> '{steps,0}') ?| array['wind', 'glow'] from (select public.run_rules(w.pow, 'cloud', '{"kind":"boss","floor":8,"foes":["leviathan"]}') as v from w) x) as "낙뢰가_붙음",
  (select bool_and(not (public.run_rules(w.pow, g.id, '{"kind":"boss","floor":8,"foes":[]}') #> '{steps,0}') ? 'bolt') from w, public.content_plain_regions g where g.id <> 'cloud') as "앞의_지역에는_낙뢰_없음",
  (select not (public.plain_rules(w.pow, 'prism') -> 'cfg') ? 'every' from w) or (select g.enabled from public.content_plain_regions g where g.id = 'cloud') as "꺼져_있으면_답이_그대로",
  (select count(*) = 12 and count(*) filter (where t.after_lord) = 6 and count(distinct t.who) = 6 from public.content_trip_tales t where t.region = 'cloud') as "이야기_열둘",
  (select count(*) = 6 from public.content_trip_lines l where l.region = 'cloud' and l.slot = 'boss') as "한마디_여섯",
  (select count(*) = 11 from jsonb_object_keys(public.trip_rules() -> 'foes')) and jsonb_array_length(public.trip_rules() -> 'events') = 6 as "전의_창에는_첫_지역만",
  (select bool_and(jsonb_array_length(e.value) = 4) and count(*) = 6 from jsonb_each(public.trip_words() -> 'tales') e) as "전의_창에는_이야기_넷씩",
  (select p.prosrc like '%c_bolt%' and p.prosrc like '%e_charge%' and p.prosrc like '%h_wet%' and p.prosrc like '%c_glow%' from pg_proc p where p.oid = 'public.trip_play(jsonb,jsonb,text[])'::regprocedure) as "전투_셈_바뀜",
  (select count(*) = 8 and bool_and(r.floor = 8 or r.fight > 0) from public.content_run_floors r where r.region in ('cloud')) as "층_여덟씩",
  (select bool_and(z.maps = 11 and z.kinds = 6 and z.fights = 3 and z.named) and count(*) = 1 from (select m.region, count(*) maps, count(distinct m.kind) kinds, count(*) filter (where m.kind = 'fight') fights, bool_and(m.id like m.region || 'run\_%') named from public.content_run_maps m where m.region in ('cloud') group by m.region) z) as "맵_열하나씩",
  (select bool_and(e.id is not null and e.region = m.region and e.enabled) and count(*) = 3 and count(distinct e.id) = 3 from public.content_run_maps m cross join lateral unnest(m.events) as x (id) left join public.content_trip_events e on e.id = x.id where m.region in ('cloud')) as "이야기_셋씩",
  (select bool_and(c.id is not null) and count(*) = 4 from public.content_run_maps m cross join lateral unnest(m.chests) as x (id) left join public.content_run_chests c on c.id = x.id where m.region in ('cloud')) as "상자가_모두_있음",
  (select bool_and(t.id is not null and (m.kind = 'fight') = (t.energy = 1 and t.foe_hp = 100) and (m.kind = 'elite') = (t.energy = 0 and t.foe_hp = 90)) and count(*) = 4 from public.content_run_maps m left join public.content_run_tricks t on t.id = m.trick where m.region in ('cloud') and m.kind in ('fight', 'elite')) as "장치가_모두_있음",
  (select bool_and(f.id is not null and f.region = p.region) from public.content_run_packs p cross join lateral unnest(p.foes) as x (id) left join public.content_trip_foes f on f.id = x.id) as "무리의_적이_그_지역_것",
  (select bool_and(z.f and z.e = 2 and z.b = 1) and count(*) = 1 from (select p.region, count(*) filter (where p.kind = 'elite') e, count(*) filter (where p.kind = 'boss') b, (select bool_and((select count(*) from public.content_run_packs y where y.region = p.region and y.kind = 'fight' and y.enabled and n between y.low and y.high) >= 3) from generate_series(1, 7) n) f from public.content_run_packs p where p.region in ('cloud') group by p.region) z) as "층마다_무리_셋_이상",
  (select bool_and(jsonb_array_length(public.run_road(l, g)) between 15 and 22) from unnest(array['cloud']) l, generate_series(1, 20) g) as "지도가_만들어짐",
  (select bool_and((select count(*) from public.content_trip_tales t where t.region = g.id) >= 12) from public.content_plain_regions g where g.id in ('cloud')) as "쉼터의_이야기_있음",
  (select not bool_or(has_function_privilege(r, 'public.run_rules(jsonb, text, jsonb)', 'execute')) from unnest(array['anon', 'authenticated']) r) as "속_함수_닫힘",
  (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE')) from pg_class c where c.relnamespace = 'public'::regnamespace and (c.relname like 'content\_run\_%' or c.relname in ('player_runs', 'player_plains')) and c.relkind = 'r') as "표_닫힘",
  (select c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE') from pg_class c where c.oid = 'public.content_plain_regions'::regclass) as "새_표_닫힘",
  (select count(*) = 11 from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'plain\_%' or p.proname in ('trip_play', 'trip_words', 'trip_rules')) and has_function_privilege('authenticated', p.oid, 'execute')) as "부르는_함수_열하나",
  (select bool_and(has_function_privilege('authenticated', f, 'execute')) from unnest(array['public.plain_open()', 'public.plain_leave(text[])', 'public.plain_set_out(text[],text)', 'public.plain_meet(text)', 'public.plain_moves(uuid,integer,text[])', 'public.plain_rest(text)',
    'public.plain_take(text)', 'public.plain_talk(text,integer)', 'public.plain_swap(text[])', 'public.plain_nook(text,text)', 'public.plain_home()', 'public.trip_open()', 'public.trip_start(text[])', 'public.trip_moves(uuid,integer,text[])', 'public.trip_quit(uuid)']) f) as "로그인하면_부름",
  (select not bool_or(has_function_privilege('anon', p.oid, 'execute')) from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'plain\_%' or p.proname like 'trip\_%')) as "로그인_없이는_못_부름",
  -- 권한 다섯 칸(docs/agent/workflow.md 3절)
  (select string_agg(attname, ',' order by attname) from pg_attribute where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped
    and has_column_privilege('authenticated', attrelid, attnum, 'UPDATE')) = 'inventory,map,x,y' as "프로필_고칠_칸_넷",
  (select string_agg(p, ',') from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
    where has_table_privilege('authenticated', 'public.profiles', p)) = 'SELECT' as "프로필_읽기만",
  not has_table_privilege('anon', 'public.profiles', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as "프로필_밖에서_못_봄",
  not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
    and (c.relkind not in ('r', 'p') or not c.relrowsecurity)
    and (has_table_privilege('anon', c.oid, 'INSERT,UPDATE,DELETE') or has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE')
      or exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
        and (has_column_privilege('anon', c.oid, a.attnum, 'INSERT,UPDATE') or has_column_privilege('authenticated', c.oid, a.attnum, 'INSERT,UPDATE'))))) as "열린_쓰기_없음",
  (select string_agg(distinct tablename || ':' || cmd, ',' order by tablename || ':' || cmd) from pg_policies
    where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL'))
    = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE,town_decor_removed:INSERT,town_floor_removed:INSERT' as "쓰기_정책_그대로"
  ) a, jsonb_each(to_jsonb(a)) e) v;
