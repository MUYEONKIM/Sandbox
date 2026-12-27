-- 여정의 다섯째 지역(2026-12-27, 사용자 "다음맵도 진행"): 전투의 새 규칙 셋과 값, 글을 넣는다. 지역은 꺼진 채 들어간다.
-- 하는 일
--   1. trip_play: 겹빛(steps의 glow), 장막(veil), 갈라지기(split). 앞의 네 지역의 적과 자리에는 그 값이 없어 전투가 전과 같다(src/game/tripRules.ts와 같은 셈, scripts/trip-parity.mjs)
--   2. plain_rules, plain_fight: 설정 plain.glow_<지역>이 있는 지역의 자리에 glow를, 장막이 있는 지역이 열렸을 때 cfg에 veil을 붙인다. 아니면 답이 전과 같다
--   3. content_plain_regions 한 줄, 적 열셋, 자리 47, 낯선 곳 셋, 이야기 열둘, 한마디 여섯, 설정 6. 표의 모양은 바꾸지 않는다
--
-- ⚠ 배포 순서: 20270120100000_cliff_trip.sql → 이 파일. 화면보다 먼저 넣어도 된다.
-- ⚠ 다시 실행해도 된다. 이미 있는 줄은 그대로 둔다. 전체가 한 트랜잭션이다. 플레이어의 기록은 건드리지 않는다.
-- ⚠ 켜기: update public.content_plain_regions set enabled = true where id = 'prism';  (끄기는 false. 하던 전투는 끝까지 할 수 있다)
-- ⚠ 되돌리기: open-sql/rollback/20270122100000_prism_trip_rollback.sql. 확인만: 20270122100000_prism_trip_check.sql.txt

begin;
set local lock_timeout = '5s';
-- 관리 화면에서 같은 내용을 고치는 것만 기다리게 한다. 여정을 하는 사람은 이 표들을 읽기만 하므로 서로 기다리지 않는다
lock table public.content_trip_foes, public.content_trip_events, public.content_plain_spots, public.content_trip_tales, public.content_trip_lines, public.content_plain_nooks in share row exclusive mode;

-- 1. 내용
insert into public.content_plain_regions (id, name, maps, rests, needs, sort, enabled) values
  ('prism', '일곱 빛 들판', '{prismgate,raypath,halomere,sevenaltar}', '{raypath,halomere}', 'cliff', 5, false)
on conflict (id) do nothing;
comment on column public.content_trip_foes.moves is 't: hit 한 사람, big 큰 공격(brk 끊기 점수), all 모두, guard 방패(shield), up 힘(n), dive 잠기기, cheer 다른 적들의 힘(n), mend 자기 회복(n), thorn 가시(n 되받는 피해), call 쓰러진 kin을 최대 체력의 n%로 일으킴(없으면 자기 힘 up), gale 다음 차례를 맞바람으로(이미 그렇다면 자기 힘 up), harden 껍질을 다시 두름(아직 있으면 자기 힘 up), veil 장막을 다시 두름(all이면 다른 적 모두에게도, 두를 데가 없으면 자기 힘 up). dmg 피해, hits 번, poison 막지 못하면 쌓이는 독, sap 막지 못하면 다음 공격에서 빠지는 힘, bind 막지 못하면 묶임';
comment on column public.content_trip_foes.traits is 'water 물속에 산다(화면만 씀), burst 쓰러질 때 모두에게 쌓이는 독(kin에는 쓰지 않는다), heads 머리 수, droop 큰 공격을 끊긴 뒤 두 차례 동안 한 번 때리는 공격의 백분율(여러 번 때리는 것은 한 번 줄어듦), kin 깨울 수 있는 부하, root 쓰러지면 남은 kin도 쓰러진다, hunt 쫓는 무리(화면만 씀), fly 떠 있다가 이만큼 맞으면 떨어짐(big에 brk를 쓰지 않는다), crust 한 번 맞을 때마다 깎는 피해(무리의 힘을 곱함). fly와 crust가 모두 있으면 껍질이 없을 때만 난다, veil 장막을 두르고 시작(big에 brk를 쓰지 않는다), split 절반 아래가 되면 갈라짐';

insert into public.content_trip_foes (id, name, hp, starts, moves, traits, region) values
  ('prismslime', '무지개 슬라임', 54, 2, '[{"t":"all","dmg":9,"sap":3},{"t":"hit","dmg":15,"hits":1}]', '{"split":true}', 'prism'),
  ('scorpion', '수정 전갈', 42, 2, '[{"t":"hit","dmg":24,"hits":1,"sap":4},{"t":"hit","dmg":14,"hits":1},{"t":"veil","up":4}]', '{"veil":true}', 'prism'),
  ('mantis', '유리 사마귀', 52, 2, '[{"t":"hit","dmg":9,"hits":2},{"t":"hit","dmg":7,"hits":3}]', '{}', 'prism'),
  ('mirrorwraith', '거울 망령', 38, 2, '[{"t":"all","dmg":11},{"t":"hit","dmg":14,"hits":1},{"t":"veil","up":3}]', '{"veil":true}', 'prism'),
  ('duelist', '유리 검객', 56, 2, '[{"t":"hit","dmg":5,"hits":5},{"t":"guard","shield":12},{"t":"hit","dmg":8,"hits":3}]', '{}', 'prism'),
  ('lightserpent', '빛비늘 뱀', 56, 2, '[{"t":"up","n":5},{"t":"all","dmg":12},{"t":"hit","dmg":16,"hits":1}]', '{}', 'prism'),
  ('lampbearer', '등불지기', 48, 2, '[{"t":"cheer","n":4},{"t":"mend","n":10},{"t":"hit","dmg":14,"hits":1}]', '{}', 'prism'),
  ('prismist', '빛 가르는 자', 44, 2, '[{"t":"veil","all":true,"up":4},{"t":"hit","dmg":14,"hits":1},{"t":"all","dmg":9}]', '{}', 'prism'),
  ('gazer', '외눈 수정', 46, 2, '[{"t":"hit","dmg":13,"hits":1},{"t":"big","dmg":36,"brk":3}]', '{}', 'prism'),
  ('porcupine', '수정 호저', 50, 2, '[{"t":"hit","dmg":4,"hits":5},{"t":"hit","dmg":6,"hits":3}]', '{"split":true}', 'prism'),
  ('colossus', '색유리 거인', 180, 2, '[{"t":"hit","dmg":16,"hits":2},{"t":"veil","up":5},{"t":"big","dmg":46},{"t":"guard","shield":14}]', '{"veil":true}', 'prism'),
  ('mirrorwitch', '거울 마녀', 165, 2, '[{"t":"all","dmg":11,"sap":3},{"t":"hit","dmg":8,"hits":3},{"t":"big","dmg":40,"brk":4}]', '{"split":true}', 'prism'),
  ('qilin', '기린 군주', 320, 1, '[{"t":"all","dmg":16},{"t":"hit","dmg":15,"hits":2},{"t":"veil","up":5},{"t":"big","dmg":46},{"t":"all","dmg":14,"sap":4}]', '{"veil":true}', 'prism')
on conflict (id) do nothing;

insert into public.content_plain_spots (id, kind, foes, power, back_s, sort) values
  ('prismgate:field:0', 'mid', '{prismslime}', 255, 300, 193),
  ('prismgate:field:1', 'mid', '{mantis}', 260, 300, 194),
  ('prismgate:field:2', 'hard', '{gazer,mantis}', 215, 300, 195),
  ('prismgate:field:3', 'mid', '{scorpion}', 255, 300, 196),
  ('prismgate:field:4', 'hard', '{duelist,lampbearer}', 215, 300, 197),
  ('prismgate:field:5', 'mid', '{lightserpent}', 260, 300, 198),
  ('prismgate:field:6', 'hard', '{porcupine,gazer}', 210, 300, 199),
  ('prismgate:field:7', 'mid', '{mirrorwraith}', 255, 300, 200),
  ('prismgate:field:8', 'hard', '{mantis,mantis}', 215, 300, 201),
  ('prismgate:field:9', 'mid', '{porcupine}', 260, 300, 202),
  ('prismgate:field:10', 'hard', '{scorpion,mantis}', 210, 300, 203),
  ('raypath:field:0', 'hard', '{lightserpent,gazer}', 225, 300, 204),
  ('raypath:field:1', 'hard', '{scorpion,duelist}', 220, 300, 205),
  ('raypath:field:2', 'hard', '{prismslime,lampbearer}', 220, 300, 206),
  ('raypath:field:3', 'hard', '{prismist,mantis}', 225, 300, 207),
  ('raypath:field:4', 'hard', '{mirrorwraith,lightserpent}', 220, 300, 208),
  ('raypath:field:5', 'hard', '{porcupine,scorpion}', 220, 300, 209),
  ('raypath:field:6', 'hard', '{gazer,gazer}', 230, 300, 210),
  ('raypath:field:7', 'hard', '{duelist,mantis}', 225, 300, 211),
  ('raypath:field:8', 'hard', '{prismist,porcupine}', 220, 300, 212),
  ('raypath:field:9', 'hard', '{mirrorwraith,gazer}', 225, 300, 213),
  ('raypath:field:10', 'hard', '{lampbearer,scorpion}', 225, 300, 214),
  ('raypath:pass:0', 'elite', '{colossus}', 270, 3600, 215),
  ('halomere:field:0', 'hard', '{prismslime,mirrorwraith}', 230, 300, 216),
  ('halomere:field:1', 'hard', '{duelist,gazer}', 235, 300, 217),
  ('halomere:field:2', 'hard', '{prismist,lightserpent}', 235, 300, 218),
  ('halomere:field:3', 'hard', '{scorpion,scorpion}', 230, 300, 219),
  ('halomere:field:4', 'hard', '{porcupine,porcupine}', 225, 300, 220),
  ('halomere:field:5', 'hard', '{lampbearer,mantis,gazer}', 205, 300, 221),
  ('halomere:field:6', 'hard', '{mirrorwraith,mirrorwraith}', 235, 300, 222),
  ('halomere:field:7', 'hard', '{prismslime,prismist}', 230, 300, 223),
  ('halomere:field:8', 'hard', '{lightserpent,duelist}', 235, 300, 224),
  ('halomere:field:9', 'hard', '{porcupine,mirrorwraith}', 230, 300, 225),
  ('halomere:field:10', 'hard', '{scorpion,lampbearer,mantis}', 200, 300, 226),
  ('halomere:pass:0', 'elite', '{mirrorwitch}', 270, 3600, 227),
  ('sevenaltar:field:0', 'hard', '{scorpion,mirrorwraith}', 245, 300, 228),
  ('sevenaltar:field:1', 'hard', '{prismist,duelist,gazer}', 205, 300, 229),
  ('sevenaltar:field:2', 'hard', '{prismslime,scorpion}', 240, 300, 230),
  ('sevenaltar:field:3', 'hard', '{lightserpent,lightserpent}', 240, 300, 231),
  ('sevenaltar:field:4', 'hard', '{mantis,mantis,lampbearer}', 205, 300, 232),
  ('sevenaltar:field:5', 'hard', '{porcupine,prismist}', 245, 300, 233),
  ('sevenaltar:field:6', 'hard', '{duelist,scorpion}', 245, 300, 234),
  ('sevenaltar:field:7', 'hard', '{mirrorwraith,gazer,mantis}', 205, 300, 235),
  ('sevenaltar:field:8', 'hard', '{prismslime,porcupine}', 235, 300, 236),
  ('sevenaltar:field:9', 'hard', '{prismist,scorpion,lampbearer}', 205, 300, 237),
  ('sevenaltar:field:10', 'hard', '{lightserpent,mirrorwraith}', 245, 300, 238),
  ('sevenaltar:court:0', 'boss', '{qilin}', 250, 10800, 239)
on conflict (id) do nothing;

-- 전투의 값, 세기 갈래의 경계 가운데 이 지역만 다른 것(없으면 전의 경계를 쓴다, plain_grade)
insert into public.content_settings (key, value, min_value, max_value, enabled, note) values
  ('plain.glow_prism', 10, 0, 1000, true, '일곱 빛 들판의 흰빛 피해(내 힘을 곱하기 전). 0이면 겹빛이 없다'),
  ('plain.veil', 50, 1, 100, true, '장막을 두른 적에게 들어가는 피해(백분율)'),
  ('plain.calm_pass_prism', 130, 1, 10000, true, '일곱 빛 들판 길목의 강적: calm의 경계'),
  ('plain.hard_pass_prism', 90, 1, 10000, true, '일곱 빛 들판 길목의 강적: hard의 경계'),
  ('plain.calm_court_prism', 150, 1, 10000, true, '일곱 빛 들판 군주: calm의 경계'),
  ('plain.hard_court_prism', 100, 1, 10000, true, '일곱 빛 들판 군주: hard의 경계')
on conflict (key) do nothing;

insert into public.content_trip_events (id, say_yo, say_sida, a, b, got, passed, sort, region) values
  ('sundial', '해도 없는데 해시계에 그림자가 있어요. 받침 밑에 상자가 하나 있네요.', '해도 없는데 해시계에 그림자가 있습니다. 받침 밑에 상자가 하나 있군요.', '받침을 민다', '지나간다', '받침에 손이 끼었다가 빠졌다. 상자는 무사히 나왔다.', '그림자 곁에 앉아 잠깐 눈을 감았다.', 16, 'prism'),
  ('glasstree', '나무에 유리 열매가 열려 있어요. 높은 가지에 꾸러미가 걸려 있네요.', '나무에 유리 열매가 열려 있습니다. 높은 가지에 꾸러미가 걸려 있군요.', '가지를 당긴다', '지나간다', '열매 하나가 깨져 손등을 베었다. 꾸러미는 온전했다.', '열매가 부딪치는 소리를 들으며 숨을 돌렸다.', 17, 'prism'),
  ('lostmirror', '거울이 혼자 서 있어요. 뒤쪽에 가방이 하나 기대어 있네요.', '거울이 혼자 서 있습니다. 뒤쪽에 가방이 하나 기대어 있군요.', '뒤로 돌아간다', '지나간다', '거울 모서리에 어깨를 부딪쳤다. 가방끈은 놓지 않았다.', '거울 앞에서 옷을 털고 매무새를 고쳤다.', 18, 'prism')
on conflict (id) do nothing;
insert into public.content_plain_nooks (id, event) values
  ('raypath:nook:0', 'sundial'),
  ('halomere:nook:0', 'glasstree'),
  ('halomere:nook:1', 'lostmirror')
on conflict (id) do nothing;

insert into public.content_trip_lines (id, who, slot, text, region) values
  ('barista.boss.prism', 'barista', 'boss', '걸음마다 빛이 번져요. 눈이 부신데 눈을 못 떼겠어요.', 'prism'),
  ('smith.boss.prism', 'smith', 'boss', '발굽 소리가 맑습니다. 단단한 놈입니다.', 'prism'),
  ('doctor.boss.prism', 'doctor', 'boss', '고요하군요. 저쪽도 우리를 보고 있습니다.', 'prism'),
  ('stargazer.boss.prism', 'stargazer', 'boss', '별이 땅으로 내려온 것 같네요. 이쪽으로 걸어와요.', 'prism'),
  ('explorer.boss.prism', 'explorer', 'boss', '저 빛, 나무인 줄 알았거든요. 뿔이었죠.', 'prism'),
  ('chef.boss.prism', 'chef', 'boss', '저렇게 환한 건 처음 봐요. 숨부터 크게 쉬어 봐요.', 'prism')
on conflict (id) do nothing;

insert into public.content_trip_tales (id, who, seq, hearts, after_lord, say, replies, region) values
  ('barista.13', 'barista', 13, 0, false, '꽃마다 빛깔이 다르니까 향도 다를 줄 알았는데, 맡아 보니까 다 같더라고요. 좋아하는 색은 뭐예요?', '[{"t":"따뜻한 색이요.","mood":"fond","a":"그럼 다음 찻잔은 그 색으로 고를게요. 자리도 정해 둘까요?"},{"t":"아직 못 정했어요.","mood":"smile","a":"천천히 정해요. 저는 맞혀 보는 쪽도 재미있거든요."}]', 'prism'),
  ('barista.14', 'barista', 14, 0, true, '돌아와서 쿠키에 색을 입혀 봤어요. 일곱 개를 다 칠하려다가 하나를 남겨 뒀는데, 같이 칠할래요?', '[{"t":"좋아요, 언제요?","mood":"fond","a":"지금이요. 그 말 기다리느라 하루 종일 문만 봤거든요."},{"t":"저 그림 못 그려요.","mood":"smile","a":"그게 더 좋아요. 누가 칠했는지 바로 알 수 있잖아요."}]', 'prism'),
  ('smith.13', 'smith', 13, 0, false, '유리는 식히는 때를 잘 맞춰야 합니다. 서두르면 금이 가지요. 기다리는 일은 잘하시는 편입니까?', '[{"t":"잘 못 기다려요.","mood":"smile","a":"그렇습니까. 그럼 약속한 날에는 제가 먼저 가 있겠습니다."},{"t":"기다릴 사람이 있으면요.","mood":"fond","a":"그렇습니까. 그 말씀은 제 이야기로 듣겠습니다."}]', 'prism'),
  ('smith.14', 'smith', 14, 0, true, '그 들판에서 주운 유리 조각을 갈아 두었습니다. 모서리를 둥글렸으니 손은 다치지 않으실 겁니다. 받으시겠습니까?', '[{"t":"저 주시는 거예요?","mood":"fond","a":"그렇습니다. 깎는 동안 다른 사람은 떠올리지 않았습니다."},{"t":"예쁘네요.","mood":"smile","a":"쇠만 보던 손이라 서툽니다. 그래도 사흘은 깎았습니다."}]', 'prism'),
  ('doctor.13', 'doctor', 13, 0, false, '거울 앞에서는 누구나 표정을 고치지요. 그런데 아까는 그대로 두시더군요. 거울을 자주 보시는 편입니까?', '[{"t":"별로 안 봐요.","mood":"fond","a":"그러셨군요. 그럼 웃으실 때 어떤 얼굴인지 모르시겠습니다. 저는 압니다."},{"t":"머리 고칠 때만요.","mood":"smile","a":"그렇군요. 지금은 고칠 곳이 없는 것 같습니다."}]', 'prism'),
  ('doctor.14', 'doctor', 14, 0, true, '밝은 것을 오래 보면 눈을 감아도 모양이 남지요. 그날은 빛이 아니라 사람이 남았습니다.', '[{"t":"누구요?","mood":"fond","a":"지금 물어보신 분입니다. 아직 그대로 남아 있지요."},{"t":"저도 눈이 부셨어요.","mood":"smile","a":"그러셨군요. 오늘은 조금 어두운 자리에 앉으시지요."}]', 'prism'),
  ('stargazer.13', 'stargazer', 13, 0, false, '별은 파란 쪽이 더 뜨겁더라고요. 보기에는 차가운데요. 저는 어떤 빛깔로 보여요?', '[{"t":"파란색이요.","mood":"fond","a":"그럼 들킨 거네요. 지금 그렇게 차분하지는 않거든요."},{"t":"조용한 색이요.","mood":"smile","a":"마음에 드네요. 그런 색은 밤에 제일 오래 남더라고요."}]', 'prism'),
  ('stargazer.14', 'stargazer', 14, 0, true, '그 들판을 그리려고 물감을 일곱 가지 꺼냈는데, 하나만 썼네요. 그날 입고 있던 옷 색이요.', '[{"t":"제 옷이요?","mood":"fond","a":"네. 다른 색은 없어도 그날인 걸 알겠더라고요."},{"t":"보고 싶어요.","mood":"smile","a":"아직 덜 말랐네요. 마르면 제일 먼저 부를게요."}]', 'prism'),
  ('explorer.13', 'explorer', 13, 0, false, '빛이 많은 데서는 하나만 정해 두고 걸어야 하거든요. 걸을 때 주로 어디를 봐요?', '[{"t":"발밑이요.","mood":"smile","a":"그럼 앞은 제가 볼게요. 둘이 걸으니까 딱 맞죠."},{"t":"앞사람 등이요.","mood":"fond","a":"앞사람이면 저죠. 이제 등까지 신경 쓰이거든요."}]', 'prism'),
  ('explorer.14', 'explorer', 14, 0, true, '지도를 색칠하다가 알았거든요. 제가 좋아하는 길에는 전부 같은 색을 썼더라고요. 어떤 길인지 맞혀 볼래요?', '[{"t":"꽃이 많은 길이요?","mood":"smile","a":"아깝네요. 꽃이 하나도 없는 길도 있거든요. 한 번 더 맞혀 봐요."},{"t":"같이 걸은 길이요.","mood":"fond","a":"한 번에 맞히면 제가 할 말이 없죠. 맞아요, 전부요."}]', 'prism'),
  ('chef.13', 'chef', 13, 0, false, '밥은 눈으로 먼저 먹는 법이에요. 그래서 접시 색을 꽤 오래 골라요. 상 앞에 앉으면 뭐부터 봐요?', '[{"t":"국물 색이요.","mood":"smile","a":"제대로 보네요. 다음 국물은 더 신경 써야겠어요. 기대해 봐요."},{"t":"마주 앉은 사람이요.","mood":"fond","a":"그럼 저부터 보겠네요. 앞치마라도 새로 묶고 올게요."}]', 'prism'),
  ('chef.14', 'chef', 14, 0, true, '돌아와서 유리 뚜껑을 하나 샀어요. 끓는 걸 보고 있으면 그 들판이 떠올라요. 이리 와서 같이 봐요.', '[{"t":"뭐가 보여요?","mood":"fond","a":"뚜껑에 얼굴이 둘 비치네요. 나란히 있으니까 보기 좋은걸요."},{"t":"좋은 냄새가 나요.","mood":"smile","a":"냄새는 뚜껑으로 못 막는 법이에요. 숟가락부터 챙겨 봐요."}]', 'prism')
on conflict (id) do nothing;

-- 2. 함수(전의 본문에서 더한 곳만 다르다)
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
  h_id text[]; h_hp integer[]; h_max integer[]; h_sh integer[]; h_bo integer[]; h_act boolean[]; h_bond integer[]; h_po integer[]; h_bind boolean[];
  -- 싸움
  f_kind text := s -> 'fight' ->> 'kind';
  f_turn integer := (s -> 'fight' ->> 'turn')::integer;
  energy integer := (s -> 'fight' ->> 'energy')::integer;
  cover text := s -> 'fight' ->> 'cover';
  e_kind text[]; e_hp integer[]; e_max integer[]; e_sh integer[]; e_burn integer[]; e_mark boolean[]; e_weak integer[]; e_up integer[];
  e_turn integer[]; e_move integer[]; e_dmg integer[]; e_at text[]; e_brk integer[]; e_broken boolean[]; e_under boolean[]; e_droop integer[]; e_thorn integer[];
  e_air integer[]; e_fell boolean[]; e_crust integer[];
  e_veil boolean[]; e_whole boolean[]; e_born boolean[]; e_glow integer[];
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
      array_agg(coalesce((x.v ->> 'bound')::boolean, false) order by x.n)
    into h_id, h_hp, h_max, h_sh, h_bo, h_act, h_bond, h_po, h_bind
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
        array_agg(case when x.v ? 'glow' then (x.v -> 'glow' ? h_id[1])::integer + 2 * (x.v -> 'glow' ? h_id[2])::integer + 4 * (x.v -> 'glow' ? h_id[3])::integer else 0 end order by x.n)
      into e_kind, e_hp, e_max, e_sh, e_burn, e_mark, e_weak, e_up, e_turn, e_move, e_dmg, e_at, e_brk, e_broken, e_under, e_droop, e_thorn, e_air, e_fell, e_crust, e_veil, e_whole, e_born, e_glow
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
            e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0;
            for p in 1..3 loop
              if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
            end loop;
            if r -> 'foes' -> e_kind[i] ? 'root' then
              -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
              for x in 1..cardinality(e_hp) loop
                if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; end if;
              end loop;
            end if;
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
                e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0;
                for p in 1..3 loop
                  if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
                end loop;
                if r -> 'foes' -> e_kind[i] ? 'root' then
                  -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                  for x in 1..cardinality(e_hp) loop
                    if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; end if;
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
          e_burn[i] := e_burn[i] + k_burn;
          e_mark[i] := e_mark[i] or (k ->> 'mark')::integer = 1;
          e_weak[i] := greatest(e_weak[i], k_weak);
        end loop;
      end if;
      friends := case k_to when 'ally' then array[array_position(h_id, b)] when 'allies' then array[1, 2, 3] else array[me] end;
      foreach p in array friends loop
        continue when h_hp[p] <= 0;
        h_sh[p] := h_sh[p] + k_shield;
        h_hp[p] := least(h_max[p], h_hp[p] + k_heal);
        if k_heal > 0 then h_po[p] := h_po[p] / 2; h_bind[p] := false; end if;
        h_bo[p] := h_bo[p] + k_boost;
      end loop;
      if (k ->> 'cover')::integer = 1 then
        cover := h_id[me];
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
          e_hp[i] := least(e_max[i], e_hp[i] + n);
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
            block := least(h_sh[p], n);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (n - block));
            if h_hp[p] <= 0 then
              h_po[p] := 0;
              h_bind[p] := false;
            elsif n > block then
              if (m ->> 'bind')::boolean then h_bind[p] := true; end if;
              h_po[p] := h_po[p] + (coalesce((m ->> 'poison')::integer, 0) * c_venom + 50) / 100;
              x := coalesce((m ->> 'sap')::integer, 0);
              if c_plain = 1 then x := (x * early + 50) / 100; end if;
              if x > 0 then h_bo[p] := greatest(h_bo[p] - x, least(h_bo[p], -x)); end if;
            end if;
          end loop;
        end if;
        if h_hp[1] <= 0 and h_hp[2] <= 0 and h_hp[3] <= 0 then
          phase := 'end';
          won := false;
          exit;
        end if;
      end loop;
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
              e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0;
              for p in 1..3 loop
                if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
              end loop;
              if r -> 'foes' -> e_kind[i] ? 'root' then
                -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                for x in 1..cardinality(e_hp) loop
                  if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; end if;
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
            if h_hp[p] <= 0 then h_bind[p] := false; end if;
          end loop;
          if h_hp[1] <= 0 and h_hp[2] <= 0 and h_hp[3] <= 0 then
            phase := 'end'; won := false; begins := false;
          end if;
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
      h_sh := array[0, 0, 0]; h_bo := array[0, 0, 0]; h_act := array[false, false, false]; h_bind := h_act;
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
      e_mark := array_fill(false, array[n]); e_broken := e_mark; e_under := e_mark; e_droop := e_sh; e_thorn := e_sh; e_air := e_sh; e_fell := e_mark; e_crust := e_sh; e_born := e_mark; e_glow := e_sh;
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
      h_act := array[false, false, false];
      if f_turn > 1 then h_sh := array[0, 0, 0]; end if;
      live := array(select g.i from generate_series(1, 3) as g (i) where h_hp[g.i] > 0 order by g.i);
      for i in 1..cardinality(e_hp) loop
        continue when e_hp[i] <= 0;
        m := r -> 'foes' -> e_kind[i] -> 'moves';
        if e_move[i] < 0 or m -> e_move[i] ->> 't' <> 'guard' or e_broken[i] then e_sh[i] := 0; end if;
        e_move[i] := e_turn[i] % jsonb_array_length(m);
        m := m -> e_move[i];
        e_dmg[i] := (coalesce((m ->> 'dmg')::integer, 0) * early + 50) / 100;
        e_brk[i] := case when m ->> 't' = 'big' then coalesce((m ->> 'brk')::integer, 0) else 0 end;
        e_broken[i] := false;
        e_born[i] := false;
        e_at[i] := null;
        if m ->> 't' in ('hit', 'big') then
          seed := seed * 48271 % 2147483647;
          e_at[i] := h_id[live[1 + seed % cardinality(live)]];
        end if;
      end loop;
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
        || case when h_po[g.i] > 0 then jsonb_build_object('poison', h_po[g.i]) else '{}'::jsonb end || case when h_bind[g.i] then '{"bound": true}'::jsonb else '{}'::jsonb end order by g.i)
      from generate_series(1, 3) as g (i)),
    'fight', case when f_kind is null then null else jsonb_build_object('kind', f_kind, 'turn', f_turn, 'energy', energy, 'cover', cover,
      'foes', (select jsonb_agg(jsonb_build_object('kind', e_kind[g.i], 'hp', e_hp[g.i], 'max', e_max[g.i], 'shield', e_sh[g.i], 'burn', e_burn[g.i], 'mark', e_mark[g.i],
          'weak', e_weak[g.i], 'up', e_up[g.i], 'turn', e_turn[g.i], 'move', e_move[g.i], 'dmg', e_dmg[g.i], 'at', e_at[g.i], 'brk', e_brk[g.i], 'broken', e_broken[g.i])
          || case when e_under[g.i] then '{"under": true}'::jsonb else '{}'::jsonb end || case when e_droop[g.i] > 0 then jsonb_build_object('droop', e_droop[g.i]) else '{}'::jsonb end
          || case when e_thorn[g.i] > 0 then jsonb_build_object('thorn', e_thorn[g.i]) else '{}'::jsonb end || case when e_air[g.i] > 0 then jsonb_build_object('air', e_air[g.i]) else '{}'::jsonb end
          || case when e_fell[g.i] then '{"fell": true}'::jsonb else '{}'::jsonb end || case when e_crust[g.i] > 0 then jsonb_build_object('crust', e_crust[g.i]) else '{}'::jsonb end
          || case when e_veil[g.i] then '{"veil": true}'::jsonb else '{}'::jsonb end || case when e_whole[g.i] then '{"whole": true}'::jsonb else '{}'::jsonb end || case when e_born[g.i] then '{"born": true}'::jsonb else '{}'::jsonb end
          || case when e_glow[g.i] > 0 then jsonb_build_object('glow', (select jsonb_agg(h_id[y.j] order by y.j) from generate_series(1, 3) as y (j) where e_glow[g.i] & (1 << (y.j - 1)) > 0)) else '{}'::jsonb end order by g.i)
        from generate_subscripts(e_hp, 1) as g (i))) || case when f_used then '{"used": true}'::jsonb else '{}'::jsonb end
      || case when f_wind is not null then jsonb_build_object('wind', f_wind) else '{}'::jsonb end end)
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
      || case when exists (select 1 from public.content_trip_foes x where x.region = any (lands) and x.traits ? 'veil') then jsonb_build_object('veil', public.plain_setting('veil', 50)) else '{}'::jsonb end,
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'n', i.n, 'heal', i.heal, 'energy', i.energy) order by i.sort) from public.content_plain_items i where i.enabled), '[]'),
    -- 전투의 step은 이 차례(0부터)이고 early가 무리의 힘이다. 번호가 밀리지 않게 사이의 꺼진 지역도 넣는다
    'steps', (select jsonb_agg(jsonb_build_object('always', jsonb_build_array(s.kind), 'one_of', '[]'::jsonb, 'early', s.power) || coalesce(w.gust, '{}') order by s.sort) from public.content_plain_spots s
      -- 바람이 부는 지역(설정 plain.wind_<지역>)의 자리에만 wind가, 겹빛이 있는 지역(plain.glow_<지역>)의 자리에만 glow(흰빛의 피해, 내 힘을 곱함)가 붙는다
      left join (select g.maps, jsonb_strip_nulls(jsonb_build_object('wind', nullif(public.plain_setting('wind_' || g.id, 0), 0), 'glow', nullif((public.plain_setting('glow_' || g.id, 0) * (pow -> 'me' ->> 'atk')::integer + 50) / 100, 0))) as gust from public.content_plain_regions g
        where g.id = any (lands)) w on split_part(s.id, ':', 1) = any (w.maps)
      where s.sort <= (select max(x.sort) from public.content_plain_spots x where public.plain_region(split_part(x.id, ':', 1)) = any (lands))));
end;
$$;

create or replace function public.plain_fight(r jsonb, spot text, party text[], seed bigint, heroes jsonb, bag text[])
returns jsonb language plpgsql stable set search_path = ''
as $$
declare
  c public.content_plain_spots%rowtype;
  one jsonb;
  s jsonb;
begin
  select * into strict c from public.content_plain_spots x where x.id = plain_fight.spot;
  -- 갈 곳이 그 무리 하나뿐인 길을 만들어 원정의 셈으로 시작한다
  one := r || jsonb_build_object('steps', jsonb_build_array(jsonb_build_object('always', jsonb_build_array(c.kind), 'one_of', '[]'::jsonb, 'early', c.power)
      || coalesce((select x.v - 'always' - 'one_of' - 'early' from (select r -> 'steps' -> (select count(*) from public.content_plain_spots x where x.sort < c.sort)::integer as v) x), '{}')),
    'packs', jsonb_build_object(c.kind, jsonb_build_array(to_jsonb(c.foes))));
  s := public.trip_new(one, party, seed, '{}'::jsonb);
  s := s || jsonb_build_object('gifts', to_jsonb(bag),
    'party', (select jsonb_agg(x.v || (heroes -> (x.v ->> 'id')) order by x.n) from jsonb_array_elements(s -> 'party') with ordinality as x (v, n)));
  return public.trip_play(one, s, array['w:' || c.kind])
    || jsonb_build_object('road', '[]'::jsonb, 'step', (select count(*) from public.content_plain_spots x where x.sort < c.sort));
end;
$$;

revoke all on function public.trip_play(jsonb, jsonb, text[]), public.plain_rules(jsonb, text), public.plain_fight(jsonb, text, text[], bigint, jsonb, text[]) from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select array_agg(g.id order by g.sort) = array['plain', 'marsh', 'forest', 'cliff', 'prism'] and bool_and(g.enabled) filter (where g.id = 'plain') and bool_and(g.needs = 'cliff') filter (where g.id = 'prism') from public.content_plain_regions g) as "지역_다섯",
  (select count(*) = 47 and count(*) filter (where s.id like '%:field:%') = 44 and count(*) filter (where s.kind = 'elite' and s.id like '%:pass:%') = 2 and count(*) filter (where s.kind = 'boss' and s.id like '%:court:0') = 1 and min(s.sort) = 193 and max(s.sort) = 192 + 47
    from public.content_plain_spots s where public.plain_region(split_part(s.id, ':', 1)) = 'prism') as "다섯째_자리",
  (select count(*) = 192 and max(s.sort) = 192 from public.content_plain_spots s where public.plain_region(split_part(s.id, ':', 1)) in ('plain', 'marsh', 'forest', 'cliff')) as "앞의_자리_그대로",
  (select bool_and(f.region = public.plain_region(split_part(s.id, ':', 1))) from public.content_plain_spots s cross join lateral unnest(s.foes) as x (id) left join public.content_trip_foes f on f.id = x.id) as "무리의_적이_그_지역_것",
  (select bool_and(cardinality(s.foes) <= 3) from public.content_plain_spots s) as "처음_무리는_셋까지",
  (select count(*) = 13 and bool_and(not f.traits ? 'veil' or not f.moves @? '$[*].brk') and count(*) filter (where f.traits ? 'veil') = 4 and count(*) filter (where f.traits ? 'split') = 3 from public.content_trip_foes f where f.region = 'prism') as "적_열셋",
  not exists (select 1 from public.content_trip_foes f where f.region <> 'prism' and (f.traits ?| array['veil', 'split'] or f.moves @? '$[*] ? (@.t == "veil")')) as "앞의_적에는_새_규칙_없음",
  not exists (select 1 from public.content_trip_foes f where f.region = 'prism' and (f.traits ?| array['water', 'burst', 'heads', 'droop', 'kin', 'root', 'fly', 'crust'] or f.moves @? '$[*] ? (@.t == "dive" || @.t == "thorn" || @.t == "call" || @.t == "gale" || @.t == "harden" || exists (@.poison) || exists (@.bind))')) as "앞의_규칙은_쓰지_않음",
  (select count(*) = 2 and count(*) filter (where s.key like 'plain.glow\_%') = 1 from public.content_settings s where s.enabled and (s.key = 'plain.veil' or s.key like 'plain.glow\_%')) as "새_값_둘",
  (select not exists (select 1 from jsonb_array_elements(x.r -> 'steps') t where t ? 'glow') and not (x.r -> 'cfg') ? 'veil' and jsonb_array_length(x.r -> 'steps') = 192 from (select public.plain_rules((select jsonb_object_agg(h.id, '{"atk": 100, "hp": 100}'::jsonb) from public.content_trip_heroes h), 'cliff') as r) x)
    or (select g.enabled from public.content_plain_regions g where g.id = 'prism') as "꺼져_있으면_겹빛_없음",
  (select count(*) = 3 from public.content_plain_nooks n join public.content_trip_events e on e.id = n.event where e.region = 'prism' and public.plain_region(split_part(n.id, ':', 1)) = 'prism') as "낯선_곳_셋",
  (select count(*) = 12 and count(*) filter (where t.after_lord) = 6 and count(distinct t.who) = 6 from public.content_trip_tales t where t.region = 'prism') as "이야기_열둘",
  (select count(*) = 6 from public.content_trip_lines l where l.region = 'prism' and l.slot = 'boss') as "한마디_여섯",
  (select count(*) = 11 from jsonb_object_keys(public.trip_rules() -> 'foes')) and jsonb_array_length(public.trip_rules() -> 'events') = 6 as "전의_창에는_첫_지역만",
  (select bool_and(jsonb_array_length(e.value) = 4) and count(*) = 6 from jsonb_each(public.trip_words() -> 'tales') e) as "전의_창에는_이야기_넷씩",
  (select p.prosrc like '%c_glow%' and p.prosrc like '%e_veil%' and p.prosrc like '%e_whole%' and p.prosrc like '%f_wind%' from pg_proc p where p.oid = 'public.trip_play(jsonb,jsonb,text[])'::regprocedure) as "전투_셈_바뀜",
  (select bool_and(p.prosrc like '%''early''%') and bool_or(p.prosrc like '%''glow_''%') and bool_or(p.prosrc like '%x.v - ''always''%') from pg_proc p where p.oid in ('public.plain_rules(jsonb,text)'::regprocedure, 'public.plain_fight(jsonb,text,text[],bigint,jsonb,text[])'::regprocedure)) as "규칙_묶음_바뀜",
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
