-- 여정의 넷째 지역(2026-12-27, 사용자 "맵부터 계속진행"): 전투의 새 규칙 셋과 값, 글을 넣는다. 지역은 꺼진 채 들어간다.
-- 하는 일
--   1. trip_play: 바람(steps의 wind, gale), 날기(fly), 껍질(crust, harden). 앞의 세 지역의 적과 자리에는 그 값이 없어 전투가 전과 같다(src/game/tripRules.ts와 같은 셈, scripts/trip-parity.mjs)
--   2. plain_rules, plain_fight: 설정 plain.wind_<지역>이 있는 지역의 자리에 wind를, 나는 적이나 껍질이 있는 지역이 열렸을 때 cfg에 fly, fell, crack을 붙인다. 아니면 답이 전과 같다
--   3. content_plain_regions 한 줄, 적 열셋, 자리 50, 낯선 곳 셋, 이야기 열둘, 한마디 여섯, 설정 8. 표의 모양은 바꾸지 않는다
--
-- ⚠ 배포 순서: 20270118100000_forest_trip.sql → 이 파일. 화면보다 먼저 넣어도 된다.
-- ⚠ 다시 실행해도 된다. 이미 있는 줄은 그대로 둔다. 전체가 한 트랜잭션이다. 플레이어의 기록은 건드리지 않는다.
-- ⚠ 켜기: update public.content_plain_regions set enabled = true where id = 'cliff';  (끄기는 false. 하던 전투는 끝까지 할 수 있다)
-- ⚠ 되돌리기: open-sql/rollback/20270120100000_cliff_trip_rollback.sql. 확인만: 20270120100000_cliff_trip_check.sql.txt

begin;
set local lock_timeout = '5s';
-- 관리 화면에서 같은 내용을 고치는 것만 기다리게 한다. 여정을 하는 사람은 이 표들을 읽기만 하므로 서로 기다리지 않는다
lock table public.content_trip_foes, public.content_trip_events, public.content_plain_spots, public.content_trip_tales, public.content_trip_lines, public.content_plain_nooks in share row exclusive mode;

-- 1. 내용
insert into public.content_plain_regions (id, name, maps, rests, needs, sort, enabled) values
  ('cliff', '벼랑길', '{cragfoot,ledgepath,windgap,cragtop}', '{ledgepath,windgap}', 'forest', 4, false)
on conflict (id) do nothing;
comment on column public.content_trip_foes.moves is 't: hit 한 사람, big 큰 공격(brk 끊기 점수), all 모두, guard 방패(shield), up 힘(n), dive 잠기기, cheer 다른 적들의 힘(n), mend 자기 회복(n), thorn 가시(n 되받는 피해), call 쓰러진 kin을 최대 체력의 n%로 일으킴(없으면 자기 힘 up), gale 다음 차례를 맞바람으로(이미 그렇다면 자기 힘 up), harden 껍질을 다시 두름(아직 있으면 자기 힘 up). dmg 피해, hits 번, poison 막지 못하면 쌓이는 독, sap 막지 못하면 다음 공격에서 빠지는 힘, bind 막지 못하면 묶임';
comment on column public.content_trip_foes.traits is 'water 물속에 산다(화면만 씀), burst 쓰러질 때 모두에게 쌓이는 독(kin에는 쓰지 않는다), heads 머리 수, droop 큰 공격을 끊긴 뒤 두 차례 동안 한 번 때리는 공격의 백분율(여러 번 때리는 것은 한 번 줄어듦), kin 깨울 수 있는 부하, root 쓰러지면 남은 kin도 쓰러진다, hunt 쫓는 무리(화면만 씀), fly 떠 있다가 이만큼 맞으면 떨어짐(big에 brk를 쓰지 않는다), crust 한 번 맞을 때마다 깎는 피해(무리의 힘을 곱함). fly와 crust가 모두 있으면 껍질이 없을 때만 난다';

insert into public.content_trip_foes (id, name, hp, starts, moves, traits, region) values
  ('vulture', '뼈 독수리', 42, 2, '[{"t":"hit","dmg":13,"hits":1},{"t":"big","dmg":32}]', '{"fly":2}', 'cliff'),
  ('harpy', '하피', 44, 2, '[{"t":"hit","dmg":9,"hits":2},{"t":"all","dmg":9,"sap":3}]', '{"fly":3}', 'cliff'),
  ('bats', '벼랑 박쥐 떼', 34, 2, '[{"t":"hit","dmg":5,"hits":4},{"t":"hit","dmg":4,"hits":5}]', '{"fly":1}', 'cliff'),
  ('ram', '바위뿔 산양', 58, 2, '[{"t":"up","n":5},{"t":"big","dmg":30,"brk":4},{"t":"hit","dmg":15,"hits":1}]', '{}', 'cliff'),
  ('golem', '돌 골렘', 56, 2, '[{"t":"hit","dmg":24,"hits":1},{"t":"hit","dmg":15,"hits":1},{"t":"harden","up":4}]', '{"crust":4}', 'cliff'),
  ('centipede', '바위 지네', 50, 2, '[{"t":"all","dmg":11},{"t":"hit","dmg":16,"hits":1},{"t":"harden","up":3}]', '{"crust":3}', 'cliff'),
  ('gargoyle', '가고일', 46, 2, '[{"t":"hit","dmg":16,"hits":1},{"t":"hit","dmg":9,"hits":2},{"t":"harden","up":3}]', '{"crust":3,"fly":2}', 'cliff'),
  ('raider', '갈고리 약탈자', 56, 2, '[{"t":"hit","dmg":6,"hits":4},{"t":"guard","shield":12},{"t":"hit","dmg":8,"hits":3}]', '{}', 'cliff'),
  ('gunner', '망루 쇠뇌병', 46, 2, '[{"t":"hit","dmg":13,"hits":1},{"t":"big","dmg":36,"brk":3}]', '{}', 'cliff'),
  ('windcaller', '바람 부르는 자', 44, 2, '[{"t":"gale","up":4},{"t":"cheer","n":4},{"t":"hit","dmg":14,"hits":1}]', '{}', 'cliff'),
  ('harpyqueen', '하피 여왕', 118, 2, '[{"t":"gale","up":5},{"t":"all","dmg":13,"sap":4},{"t":"hit","dmg":10,"hits":3},{"t":"big","dmg":46}]', '{"fly":4}', 'cliff'),
  ('sentinel', '돌 파수꾼', 190, 2, '[{"t":"hit","dmg":16,"hits":2},{"t":"harden","up":4},{"t":"guard","shield":14},{"t":"big","dmg":44,"brk":5}]', '{"crust":3}', 'cliff'),
  ('griffin', '그리핀 군주', 320, 1, '[{"t":"all","dmg":16},{"t":"gale","up":5},{"t":"hit","dmg":15,"hits":2},{"t":"big","dmg":44},{"t":"all","dmg":14,"sap":4}]', '{"fly":5}', 'cliff')
on conflict (id) do nothing;

insert into public.content_plain_spots (id, kind, foes, power, back_s, sort) values
  ('cragfoot:field:0', 'mid', '{ram}', 230, 300, 143),
  ('cragfoot:field:1', 'mid', '{vulture}', 235, 300, 144),
  ('cragfoot:field:2', 'mid', '{raider}', 230, 300, 145),
  ('cragfoot:field:3', 'hard', '{bats,bats}', 200, 300, 146),
  ('cragfoot:field:4', 'hard', '{gunner,ram}', 195, 300, 147),
  ('cragfoot:field:5', 'mid', '{golem}', 230, 300, 148),
  ('cragfoot:field:6', 'hard', '{raider,windcaller}', 195, 300, 149),
  ('cragfoot:field:7', 'mid', '{centipede}', 230, 300, 150),
  ('cragfoot:field:8', 'hard', '{gunner,gunner}', 195, 300, 151),
  ('cragfoot:field:9', 'hard', '{vulture,bats}', 200, 300, 152),
  ('cragfoot:field:10', 'mid', '{gargoyle}', 230, 300, 153),
  ('cragfoot:field:11', 'hard', '{centipede,ram}', 190, 300, 154),
  ('ledgepath:field:0', 'hard', '{harpy,bats}', 205, 300, 155),
  ('ledgepath:field:1', 'hard', '{golem,gunner}', 205, 300, 156),
  ('ledgepath:field:2', 'hard', '{centipede,raider}', 205, 300, 157),
  ('ledgepath:field:3', 'hard', '{gargoyle,ram}', 205, 300, 158),
  ('ledgepath:field:4', 'hard', '{vulture,vulture}', 205, 300, 159),
  ('ledgepath:field:5', 'hard', '{ram,ram}', 205, 300, 160),
  ('ledgepath:field:6', 'hard', '{golem,windcaller}', 205, 300, 161),
  ('ledgepath:field:7', 'hard', '{bats,bats,vulture}', 190, 300, 162),
  ('ledgepath:field:8', 'hard', '{raider,gunner}', 210, 300, 163),
  ('ledgepath:field:9', 'hard', '{gargoyle,centipede}', 200, 300, 164),
  ('ledgepath:field:10', 'hard', '{bats,harpy}', 205, 300, 165),
  ('ledgepath:field:11', 'hard', '{raider,raider}', 205, 300, 166),
  ('ledgepath:pass:0', 'elite', '{sentinel}', 245, 3600, 167),
  ('windgap:field:0', 'hard', '{windcaller,ram}', 215, 300, 168),
  ('windgap:field:1', 'hard', '{gunner,raider}', 215, 300, 169),
  ('windgap:field:2', 'hard', '{gargoyle,windcaller}', 215, 300, 170),
  ('windgap:field:3', 'hard', '{harpy,vulture}', 215, 300, 171),
  ('windgap:field:4', 'hard', '{bats,harpy}', 220, 300, 172),
  ('windgap:field:5', 'hard', '{golem,ram}', 210, 300, 173),
  ('windgap:field:6', 'hard', '{centipede,gunner}', 210, 300, 174),
  ('windgap:field:7', 'hard', '{harpy,harpy}', 215, 300, 175),
  ('windgap:field:8', 'hard', '{gargoyle,gargoyle}', 210, 300, 176),
  ('windgap:field:9', 'hard', '{raider,windcaller,gunner}', 190, 300, 177),
  ('windgap:field:10', 'hard', '{centipede,gargoyle}', 205, 300, 178),
  ('windgap:field:11', 'hard', '{vulture,bats,bats}', 200, 300, 179),
  ('windgap:pass:0', 'elite', '{harpyqueen,harpy}', 225, 3600, 180),
  ('cragtop:field:0', 'hard', '{harpy,vulture}', 225, 300, 181),
  ('cragtop:field:1', 'hard', '{golem,centipede}', 210, 300, 182),
  ('cragtop:field:2', 'hard', '{gargoyle,golem}', 210, 300, 183),
  ('cragtop:field:3', 'hard', '{harpy,bats,bats}', 190, 300, 184),
  ('cragtop:field:4', 'hard', '{ram,gunner,windcaller}', 185, 300, 185),
  ('cragtop:field:5', 'hard', '{raider,gargoyle}', 220, 300, 186),
  ('cragtop:field:6', 'hard', '{vulture,vulture,bats}', 190, 300, 187),
  ('cragtop:field:7', 'hard', '{centipede,raider,windcaller}', 180, 300, 188),
  ('cragtop:field:8', 'hard', '{ram,ram,gunner}', 180, 300, 189),
  ('cragtop:field:9', 'hard', '{harpy,harpy}', 215, 300, 190),
  ('cragtop:field:10', 'hard', '{gargoyle,ram}', 220, 300, 191),
  ('cragtop:court:0', 'boss', '{griffin}', 250, 10800, 192)
on conflict (id) do nothing;

-- 전투의 값, 세기 갈래의 경계 가운데 이 지역만 다른 것(없으면 전의 경계를 쓴다, plain_grade)
insert into public.content_settings (key, value, min_value, max_value, enabled, note) values
  ('plain.wind_cliff', 25, 0, 100, true, '벼랑길의 바람: 순풍이면 우리의 피해가, 맞바람이면 적의 공격이 느는 백분율. 0이면 바람이 없다'),
  ('plain.fly', 60, 1, 100, true, '떠 있는 적에게 들어가는 피해(백분율)'),
  ('plain.fell', 150, 100, 1000, true, '떨어진 적에게 들어가는 피해(백분율)'),
  ('plain.crack', 3, 1, 20, true, '한 번의 피해가 껍질 두께의 이 배를 넘으면 껍질이 깨진다'),
  ('plain.calm_pass_cliff', 130, 1, 10000, true, '벼랑길 길목의 강적: calm의 경계'),
  ('plain.hard_pass_cliff', 90, 1, 10000, true, '벼랑길 길목의 강적: hard의 경계'),
  ('plain.calm_court_cliff', 150, 1, 10000, true, '벼랑길 군주: calm의 경계'),
  ('plain.hard_court_cliff', 100, 1, 10000, true, '벼랑길 군주: hard의 경계')
on conflict (key) do nothing;

insert into public.content_trip_events (id, say_yo, say_sida, a, b, got, passed, sort, region) values
  ('winch', '줄이 끊긴 승강기가 멈춰 있어요. 안에 자루가 하나 남았네요.', '줄이 끊긴 승강기가 멈춰 있습니다. 안에 자루가 하나 남았군요.', '올라타서 꺼낸다', '지나간다', '바닥이 기울어 무릎을 찧었지만 자루는 놓치지 않았다.', '승강기 옆 벽에 기대어 땀을 식혔다.', 13, 'cliff'),
  ('oldnest', '빈 둥지가 있어요. 마른 가지 사이로 뭔가 보이네요.', '빈 둥지가 있습니다. 마른 가지 사이로 뭔가 보이는군요.', '가지를 들춘다', '지나간다', '가지 끝에 팔을 긁혔지만 묵은 꾸러미를 찾았다.', '둥지 곁 바람이 닿지 않는 자리에 잠깐 앉았다.', 14, 'cliff'),
  ('bellcairn', '돌탑에 작은 종이 걸려 있어요. 돌 틈에 주머니가 끼어 있네요.', '돌탑에 작은 종이 걸려 있습니다. 돌 틈에 주머니가 끼어 있군요.', '주머니를 빼낸다', '지나간다', '돌 하나가 발등에 떨어졌다. 주머니는 빠졌고 탑은 그대로 섰다.', '종소리를 들으며 바람이 잦아들기를 기다렸다.', 15, 'cliff')
on conflict (id) do nothing;
insert into public.content_plain_nooks (id, event) values
  ('ledgepath:nook:0', 'winch'),
  ('windgap:nook:0', 'oldnest'),
  ('windgap:nook:1', 'bellcairn')
on conflict (id) do nothing;

insert into public.content_trip_lines (id, who, slot, text, region) values
  ('barista.boss.cliff', 'barista', 'boss', '위에서 와요. 깃털 하나가 제 팔보다 길어요.', 'cliff'),
  ('smith.boss.cliff', 'smith', 'boss', '발톱이 쇠보다 단단해 보입니다. 위를 보십시오.', 'cliff'),
  ('doctor.boss.cliff', 'doctor', 'boss', '날갯소리가 멈췄습니다. 이쪽을 본 것 같습니다.', 'cliff'),
  ('stargazer.boss.cliff', 'stargazer', 'boss', '구름보다 높은 데서 내려오네요. 그림자가 먼저 왔어요.', 'cliff'),
  ('explorer.boss.cliff', 'explorer', 'boss', '둥지가 왜 이렇게 큰지 알겠죠. 저기 주인이 오거든요.', 'cliff'),
  ('chef.boss.cliff', 'chef', 'boss', '저 날개에 불이 다 꺼지겠어요. 옷깃부터 여며 봐요.', 'cliff')
on conflict (id) do nothing;

insert into public.content_trip_tales (id, who, seq, hearts, after_lord, say, replies, region) values
  ('barista.11', 'barista', 11, 0, false, '높은 데서는 코코아가 빨리 식더라고요. 그래서 컵을 하나만 꺼냈어요. 먼저 마실래요?', '[{"t":"먼저 마셔요.","mood":"smile","a":"그럼 한 모금만요. 따뜻한 쪽은 남겨 둘게요."},{"t":"같이 마셔요.","mood":"fond","a":"컵이 하나인데요? 아, 그런 뜻이었네요. 좋아요."}]', 'cliff'),
  ('barista.12', 'barista', 12, 0, true, '벼랑에서 내려온 날, 같이 먹으러 가고 싶은 곳을 적어 봤어요. 첫 번째 줄은 비워 뒀는데, 어디가 좋아요?', '[{"t":"제일 가까운 데요.","mood":"smile","a":"그럼 내일도 갈 수 있겠네요. 그 말 하려던 거죠?"},{"t":"어디든 같이면 좋아요.","mood":"fond","a":"그렇게 말하면 목록이 더 길어져요. 하나도 빼기 싫어졌거든요."}]', 'cliff'),
  ('smith.11', 'smith', 11, 0, false, '이 벽의 쇠사슬은 고리마다 모양이 고릅니다. 만든 사람이 급하지 않았다는 뜻이지요. 그쪽은 걸음이 급한 편이십니까?', '[{"t":"조금 급해요.","mood":"smile","a":"그렇습니까. 그럼 제가 걸음을 맞추겠습니다."},{"t":"천천히 걸어요.","mood":"fond","a":"그럴 것 같았습니다. 함께 걷기 편한 까닭이 있었군요."}]', 'cliff'),
  ('smith.12', 'smith', 12, 0, true, '난간을 지날 때 제가 소매를 잡고 있었습니다. 말씀드리지 않은 것이 마음에 걸렸지요.', '[{"t":"알고 있었어요.","mood":"fond","a":"그렇습니까. 모르시는 줄 알고 오래 잡고 있었습니다."},{"t":"덕분에 안 무서웠어요.","mood":"smile","a":"다행입니다. 저는 조금 무서웠습니다."}]', 'cliff'),
  ('doctor.11', 'doctor', 11, 0, false, '창밖을 보실 때 말이 잠깐 멈추시더군요. 무슨 생각을 하시는지 여쭤봐도 되겠습니까?', '[{"t":"돌아가서 할 일이요.","mood":"fond","a":"그렇군요. 그 가운데 하나쯤은 저와 함께여도 좋겠습니다."},{"t":"아무 생각도 안 했어요.","mood":"smile","a":"그것도 좋습니다. 그럼 저도 잠시 그렇게 있어 보지요."}]', 'cliff'),
  ('doctor.12', 'doctor', 12, 0, true, '벼랑 끝에서 저를 부르시는 소리를 들었습니다. 바람이 그렇게 센데도 그 소리만은 또렷하더군요.', '[{"t":"크게 불렀거든요.","mood":"fond","a":"그랬군요. 다음에는 작게 부르셔도 들을 것 같습니다."},{"t":"들려서 다행이에요.","mood":"smile","a":"예. 덕분에 바로 돌아볼 수 있었습니다."}]', 'cliff'),
  ('stargazer.11', 'stargazer', 11, 0, false, '구름이 발밑에 있으니까 하늘이 위아래로 둘이네요. 둘 가운데 하나에 산다면 어디가 좋아요?', '[{"t":"위쪽이요.","mood":"fond","a":"그럼 이웃이네요. 저도 위쪽에 살고 싶었거든요."},{"t":"저는 땅이 좋아요.","mood":"smile","a":"그것도 좋네요. 그럼 제가 자주 내려와야겠어요."}]', 'cliff'),
  ('stargazer.12', 'stargazer', 12, 0, true, '그날 구름 안쪽이 밝아질 때마다 옆모습이 보이더라고요. 하늘을 보러 간 건데, 하늘은 잘 기억이 안 나네요.', '[{"t":"그럼 뭐가 기억나요?","mood":"fond","a":"방금 말한 그거요. 두 번 말하려니까 부끄럽네요."},{"t":"저는 하늘이 예뻤어요.","mood":"smile","a":"그랬군요. 그럼 하늘 이야기는 대신 들려줘요."}]', 'cliff'),
  ('explorer.11', 'explorer', 11, 0, false, '밧줄은 꼭 두 번 당겨 보거든요. 한 번은 제 몫, 한 번은 같이 가는 사람 몫이죠. 높은 데는 괜찮아요?', '[{"t":"조금 무서워요.","mood":"fond","a":"그럼 제가 바깥쪽으로 걸을게요. 안쪽은 비워 뒀거든요."},{"t":"높은 데 좋아해요.","mood":"smile","a":"그럴 줄 알았죠. 아까 제일 먼저 내려다봤거든요."}]', 'cliff'),
  ('explorer.12', 'explorer', 12, 0, true, '벼랑 끝에 깃발을 꽂으려다가 그냥 왔어요. 거기는 우리만 아는 곳으로 두고 싶었거든요.', '[{"t":"비밀이에요?","mood":"fond","a":"네, 지도에도 안 적었죠. 저한테는 처음 있는 일이거든요."},{"t":"다음에 꽂으러 가요.","mood":"smile","a":"좋죠. 깃발은 챙겨 둘게요. 날짜는 같이 골라요."}]', 'cliff'),
  ('chef.11', 'chef', 11, 0, false, '바람이 센 날에는 냄비 뚜껑을 누가 눌러 줘야 하는 법이에요. 손 좀 빌려줄래요?', '[{"t":"이렇게요?","mood":"fond","a":"맞아요. 끓을 때까지 그대로 옆에 있어 봐요."},{"t":"뜨겁지 않아요?","mood":"smile","a":"행주 여기 있어요. 손부터 챙기는 법이에요."}]', 'cliff'),
  ('chef.12', 'chef', 12, 0, true, '벼랑에서 돌아온 뒤로는 남이 차려 준 밥이 궁금해졌어요. 할 줄 아는 요리 있어요?', '[{"t":"하나 있어요.","mood":"fond","a":"하나면 넉넉한 법이에요. 간은 안 볼게요. 그대로 먹고 싶어요."},{"t":"같이 만들어요.","mood":"smile","a":"좋아요. 칼은 제가 잡을 테니까 옆에서 이야기해 봐요."}]', 'cliff')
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
        array_agg(coalesce((x.v ->> 'air')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'fell')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'crust')::integer, 0) order by x.n)
      into e_kind, e_hp, e_max, e_sh, e_burn, e_mark, e_weak, e_up, e_turn, e_move, e_dmg, e_at, e_brk, e_broken, e_under, e_droop, e_thorn, e_air, e_fell, e_crust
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
            e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0;
            for p in 1..3 loop
              if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
            end loop;
            if r -> 'foes' -> e_kind[i] ? 'root' then
              -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
              for x in 1..cardinality(e_hp) loop
                if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; end if;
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
      movers := array(select g.hp > 0 from unnest(e_hp) with ordinality as g (hp, n) order by g.n);
      for i in 1..cardinality(e_hp) loop
        continue when not movers[i];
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
              e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0;
              for p in 1..3 loop
                if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
              end loop;
              if r -> 'foes' -> e_kind[i] ? 'root' then
                -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                for x in 1..cardinality(e_hp) loop
                  if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; end if;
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
      e_mark := array_fill(false, array[n]); e_broken := e_mark; e_under := e_mark; e_droop := e_sh; e_thorn := e_sh; e_air := e_sh; e_fell := e_mark; e_crust := e_sh;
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
          || case when e_fell[g.i] then '{"fell": true}'::jsonb else '{}'::jsonb end || case when e_crust[g.i] > 0 then jsonb_build_object('crust', e_crust[g.i]) else '{}'::jsonb end order by g.i)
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
        jsonb_build_object('fly', public.plain_setting('fly', 60), 'fell', public.plain_setting('fell', 150), 'crack', public.plain_setting('crack', 3)) else '{}'::jsonb end,
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'n', i.n, 'heal', i.heal, 'energy', i.energy) order by i.sort) from public.content_plain_items i where i.enabled), '[]'),
    -- 전투의 step은 이 차례(0부터)이고 early가 무리의 힘이다. 번호가 밀리지 않게 사이의 꺼진 지역도 넣는다
    'steps', (select jsonb_agg(jsonb_build_object('always', jsonb_build_array(s.kind), 'one_of', '[]'::jsonb, 'early', s.power) || coalesce(w.gust, '{}') order by s.sort) from public.content_plain_spots s
      -- 바람이 부는 지역(설정 plain.wind_<지역>)의 자리에만 wind가 붙는다
      left join (select g.maps, jsonb_build_object('wind', public.plain_setting('wind_' || g.id, 0)) as gust from public.content_plain_regions g
        where g.id = any (lands) and public.plain_setting('wind_' || g.id, 0) > 0) w on split_part(s.id, ':', 1) = any (w.maps)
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
      || coalesce((select jsonb_build_object('wind', x.v -> 'wind') from (select r -> 'steps' -> (select count(*) from public.content_plain_spots x where x.sort < c.sort)::integer as v) x where x.v ? 'wind'), '{}')),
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
  (select array_agg(g.id order by g.sort) = array['plain', 'marsh', 'forest', 'cliff'] and bool_and(g.enabled) filter (where g.id = 'plain') and bool_and(g.needs = 'forest') filter (where g.id = 'cliff') from public.content_plain_regions g) as "지역_넷",
  (select count(*) = 50 and count(*) filter (where s.id like '%:field:%') = 47 and count(*) filter (where s.kind = 'elite' and s.id like '%:pass:%') = 2 and count(*) filter (where s.kind = 'boss' and s.id like '%:court:0') = 1 and min(s.sort) = 143 and max(s.sort) = 142 + 50
    from public.content_plain_spots s where public.plain_region(split_part(s.id, ':', 1)) = 'cliff') as "넷째_자리",
  (select count(*) = 142 and max(s.sort) = 142 from public.content_plain_spots s where public.plain_region(split_part(s.id, ':', 1)) in ('plain', 'marsh', 'forest')) as "앞의_자리_그대로",
  (select bool_and(f.region = public.plain_region(split_part(s.id, ':', 1))) from public.content_plain_spots s cross join lateral unnest(s.foes) as x (id) left join public.content_trip_foes f on f.id = x.id) as "무리의_적이_그_지역_것",
  (select count(*) = 0 from (select s.id from public.content_plain_spots s cross join lateral unnest(s.foes) as x (id) join public.content_trip_foes f on f.id = x.id
    where s.id like '%:field:%' group by s.id having count(distinct f.traits ? 'fly' and not f.traits ? 'crust') > 1) q) as "나는_무리는_따로",
  (select count(*) = 13 and bool_and(not f.traits ? 'fly' or not f.moves @? '$[*].brk') from public.content_trip_foes f where f.region = 'cliff') as "적_열셋",
  not exists (select 1 from public.content_trip_foes f where f.region <> 'cliff' and (f.traits ?| array['fly', 'crust'] or f.moves @? '$[*] ? (@.t == "gale" || @.t == "harden")')) as "앞의_적에는_새_규칙_없음",
  (select count(*) = 4 and count(*) filter (where s.key like 'plain.wind\_%') = 1 from public.content_settings s where s.enabled and (s.key in ('plain.fly', 'plain.fell', 'plain.crack') or s.key like 'plain.wind\_%')) as "새_값_넷",
  (select not exists (select 1 from jsonb_array_elements(x.r -> 'steps') t where t ? 'wind') and not (x.r -> 'cfg') ?| array['fly', 'fell', 'crack'] and jsonb_array_length(x.r -> 'steps') = 142 from (select public.plain_rules((select jsonb_object_agg(h.id, '{"atk": 100, "hp": 100}'::jsonb) from public.content_trip_heroes h), 'forest') as r) x)
    or (select g.enabled from public.content_plain_regions g where g.id = 'cliff') as "꺼져_있으면_바람_없음",
  (select count(*) = 3 from public.content_plain_nooks n join public.content_trip_events e on e.id = n.event where e.region = 'cliff' and public.plain_region(split_part(n.id, ':', 1)) = 'cliff') as "낯선_곳_셋",
  (select count(*) = 12 and count(*) filter (where t.after_lord) = 6 and count(distinct t.who) = 6 from public.content_trip_tales t where t.region = 'cliff') as "이야기_열둘",
  (select count(*) = 6 from public.content_trip_lines l where l.region = 'cliff' and l.slot = 'boss') as "한마디_여섯",
  (select count(*) = 11 from jsonb_object_keys(public.trip_rules() -> 'foes')) and jsonb_array_length(public.trip_rules() -> 'events') = 6 as "전의_창에는_첫_지역만",
  (select bool_and(jsonb_array_length(e.value) = 4) and count(*) = 6 from jsonb_each(public.trip_words() -> 'tales') e) as "전의_창에는_이야기_넷씩",
  (select p.prosrc like '%f_wind%' and p.prosrc like '%e_crust%' and p.prosrc like '%e_fell%' from pg_proc p where p.oid = 'public.trip_play(jsonb,jsonb,text[])'::regprocedure) as "전투_셈_바뀜",
  (select bool_and(p.prosrc like '%''wind''%') from pg_proc p where p.oid in ('public.plain_rules(jsonb,text)'::regprocedure, 'public.plain_fight(jsonb,text,text[],bigint,jsonb,text[])'::regprocedure)) as "규칙_묶음_바뀜",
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
