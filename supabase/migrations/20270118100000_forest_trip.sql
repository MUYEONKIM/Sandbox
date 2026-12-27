-- 여정의 셋째 지역(2026-12-27, 사용자 "진행한다"): 전투의 새 규칙 셋과 값, 글을 넣는다. 지역은 꺼진 채 들어간다.
-- 하는 일
--   1. trip_play: 묶기(bind), 가시 세우기(thorn), 깨우기(call). 앞의 두 지역의 적에게는 그 값이 없어 전투가 전과 같다(src/game/tripRules.ts와 같은 셈, scripts/trip-parity.mjs)
--   2. plain_open: 맵에 보이는 몬스터(lead)는 무리에 root가 있으면 그 적이다. 없으면 전처럼 첫째다
--   3. content_plain_regions 한 줄, 적 열셋, 자리 49, 낯선 곳 셋, 이야기 열둘, 한마디 여섯. 표의 모양은 바꾸지 않는다
--
-- ⚠ 배포 순서: 20270115100000_marsh_trip.sql → 이 파일. 화면보다 먼저 넣어도 된다.
-- ⚠ 다시 실행해도 된다. 이미 있는 줄은 그대로 둔다. 전체가 한 트랜잭션이다. 플레이어의 기록은 건드리지 않는다.
-- ⚠ 켜기: update public.content_plain_regions set enabled = true where id = 'forest';  (끄기는 false. 하던 전투는 끝까지 할 수 있다)
-- ⚠ 되돌리기: open-sql/rollback/20270118100000_forest_trip_rollback.sql. 확인만: 20270118100000_forest_trip_check.sql.txt

begin;
set local lock_timeout = '5s';
-- 관리 화면에서 같은 내용을 고치는 것만 기다리게 한다. 여정을 하는 사람은 이 표들을 읽기만 하므로 서로 기다리지 않는다
lock table public.content_trip_foes, public.content_trip_events, public.content_plain_spots, public.content_trip_tales, public.content_trip_lines, public.content_plain_nooks in share row exclusive mode;

-- 1. 내용
insert into public.content_plain_regions (id, name, maps, rests, needs, sort, enabled) values
  ('forest', '얽힌 숲', '{rootgate,gladeway,thornway,oldgrove}', '{gladeway,thornway}', 'marsh', 3, false)
on conflict (id) do nothing;
comment on column public.content_trip_foes.moves is 't: hit 한 사람, big 큰 공격(brk 끊기 점수), all 모두, guard 방패(shield), up 힘(n), dive 잠기기, cheer 다른 적들의 힘(n), mend 자기 회복(n), thorn 가시(n 되받는 피해), call 쓰러진 kin을 최대 체력의 n%로 일으킴(없으면 자기 힘 up). dmg 피해, hits 번, poison 막지 못하면 쌓이는 독, sap 막지 못하면 다음 공격에서 빠지는 힘, bind 막지 못하면 묶임';
comment on column public.content_trip_foes.traits is 'water 물속에 산다(화면만 씀), burst 쓰러질 때 모두에게 쌓이는 독(kin에는 쓰지 않는다), heads 머리 수, droop 큰 공격을 끊긴 뒤 두 차례 동안 한 번 때리는 공격의 백분율(여러 번 때리는 것은 한 번 줄어듦), kin 깨울 수 있는 부하, root 쓰러지면 남은 kin도 쓰러진다, hunt 쫓는 무리(화면만 씀)';

insert into public.content_trip_foes (id, name, hp, starts, moves, traits, region) values
  ('spider', '숲 거미', 44, 2, '[{"t":"hit","dmg":12,"hits":1,"bind":true},{"t":"hit","dmg":8,"hits":2}]', '{"kin":true}', 'forest'),
  ('wolf', '그림자 늑대', 48, 2, '[{"t":"hit","dmg":9,"hits":2},{"t":"hit","dmg":11,"hits":2}]', '{"hunt":true}', 'forest'),
  ('bear', '가시 곰', 76, 2, '[{"t":"thorn","n":5},{"t":"hit","dmg":27,"hits":1},{"t":"hit","dmg":15,"hits":1}]', '{}', 'forest'),
  ('moth', '눈꼴 나방', 40, 2, '[{"t":"all","dmg":8,"sap":3},{"t":"all","dmg":10}]', '{}', 'forest'),
  ('snapper', '덫 덩굴', 52, 2, '[{"t":"hit","dmg":10,"hits":1,"bind":true},{"t":"hit","dmg":20,"hits":1}]', '{}', 'forest'),
  ('owl', '밤 올빼미', 46, 2, '[{"t":"hit","dmg":13,"hits":1},{"t":"big","dmg":34,"brk":3}]', '{"hunt":true}', 'forest'),
  ('puppet', '나무 꼭두각시', 50, 2, '[{"t":"hit","dmg":5,"hits":4},{"t":"hit","dmg":7,"hits":3}]', '{}', 'forest'),
  ('stag', '뼈뿔 사슴', 60, 1, '[{"t":"up","n":5},{"t":"hit","dmg":22,"hits":1},{"t":"hit","dmg":14,"hits":1}]', '{}', 'forest'),
  ('shaman', '가지뿔 주술사', 44, 1, '[{"t":"cheer","n":4},{"t":"hit","dmg":13,"hits":1},{"t":"mend","n":10}]', '{}', 'forest'),
  ('sprout', '뿌리 새싹', 26, 2, '[{"t":"hit","dmg":8,"hits":1},{"t":"hit","dmg":5,"hits":2}]', '{"kin":true}', 'forest'),
  ('broodmother', '거미 여왕', 122, 1, '[{"t":"all","dmg":12,"bind":true},{"t":"hit","dmg":21,"hits":1},{"t":"call","n":60,"up":4},{"t":"hit","dmg":11,"hits":2}]', '{}', 'forest'),
  ('warden', '가시 숲지기', 150, 2, '[{"t":"thorn","n":6},{"t":"hit","dmg":19,"hits":2},{"t":"guard","shield":16},{"t":"big","dmg":60,"brk":6}]', '{}', 'forest'),
  ('treant', '고목 군주', 240, 1, '[{"t":"all","dmg":16},{"t":"hit","dmg":26,"hits":1,"bind":true},{"t":"call","n":50,"up":4},{"t":"big","dmg":54,"brk":6},{"t":"all","dmg":13,"bind":true},{"t":"hit","dmg":15,"hits":2}]', '{"root":true}', 'forest')
on conflict (id) do nothing;

insert into public.content_plain_spots (id, kind, foes, power, back_s, sort) values
  ('rootgate:field:0', 'mid', '{spider}', 185, 300, 94),
  ('rootgate:field:1', 'mid', '{wolf}', 195, 300, 95),
  ('rootgate:field:2', 'mid', '{puppet}', 190, 300, 96),
  ('rootgate:field:3', 'hard', '{moth,spider}', 165, 300, 97),
  ('rootgate:field:4', 'mid', '{bear}', 180, 300, 98),
  ('rootgate:field:5', 'hard', '{snapper,moth}', 165, 300, 99),
  ('rootgate:field:6', 'mid', '{owl}', 195, 300, 100),
  ('rootgate:field:7', 'mid', '{stag}', 185, 300, 101),
  ('rootgate:field:8', 'hard', '{stag,spider}', 165, 300, 102),
  ('rootgate:field:9', 'hard', '{wolf,wolf}', 165, 300, 103),
  ('rootgate:field:10', 'hard', '{puppet,spider}', 165, 300, 104),
  ('gladeway:field:0', 'hard', '{spider,spider}', 175, 300, 105),
  ('gladeway:field:1', 'hard', '{wolf,wolf}', 175, 300, 106),
  ('gladeway:field:2', 'hard', '{moth,puppet}', 175, 300, 107),
  ('gladeway:field:3', 'hard', '{owl,wolf}', 175, 300, 108),
  ('gladeway:field:4', 'hard', '{shaman,spider}', 175, 300, 109),
  ('gladeway:field:5', 'hard', '{stag,moth}', 175, 300, 110),
  ('gladeway:field:6', 'hard', '{snapper,spider}', 175, 300, 111),
  ('gladeway:field:7', 'hard', '{spider,spider,moth}', 155, 300, 112),
  ('gladeway:field:8', 'hard', '{owl,owl}', 170, 300, 113),
  ('gladeway:field:9', 'hard', '{puppet,puppet}', 175, 300, 114),
  ('gladeway:field:10', 'hard', '{moth,moth}', 180, 300, 115),
  ('gladeway:field:11', 'hard', '{shaman,puppet}', 175, 300, 116),
  ('gladeway:pass:0', 'elite', '{broodmother,spider}', 175, 3600, 117),
  ('thornway:field:0', 'hard', '{bear,snapper}', 170, 300, 118),
  ('thornway:field:1', 'hard', '{wolf,owl}', 180, 300, 119),
  ('thornway:field:2', 'hard', '{shaman,bear}', 170, 300, 120),
  ('thornway:field:3', 'hard', '{wolf,wolf}', 180, 300, 121),
  ('thornway:field:4', 'hard', '{stag,puppet}', 175, 300, 122),
  ('thornway:field:5', 'hard', '{owl,owl}', 175, 300, 123),
  ('thornway:field:6', 'hard', '{snapper,snapper}', 175, 300, 124),
  ('thornway:field:7', 'hard', '{bear,moth}', 175, 300, 125),
  ('thornway:field:8', 'hard', '{shaman,stag}', 175, 300, 126),
  ('thornway:field:9', 'hard', '{snapper,moth,spider}', 160, 300, 127),
  ('thornway:field:10', 'hard', '{bear,puppet}', 175, 300, 128),
  ('thornway:field:11', 'hard', '{snapper,stag}', 175, 300, 129),
  ('thornway:pass:0', 'elite', '{warden}', 225, 3600, 130),
  ('oldgrove:field:0', 'hard', '{bear,stag}', 180, 300, 131),
  ('oldgrove:field:1', 'hard', '{wolf,wolf,wolf}', 160, 300, 132),
  ('oldgrove:field:2', 'hard', '{shaman,puppet,spider}', 170, 300, 133),
  ('oldgrove:field:3', 'hard', '{sprout,sprout,snapper}', 175, 300, 134),
  ('oldgrove:field:4', 'hard', '{stag,stag}', 185, 300, 135),
  ('oldgrove:field:5', 'hard', '{owl,wolf}', 190, 300, 136),
  ('oldgrove:field:6', 'hard', '{shaman,bear}', 185, 300, 137),
  ('oldgrove:field:7', 'hard', '{moth,snapper,puppet}', 165, 300, 138),
  ('oldgrove:field:8', 'hard', '{owl,owl,wolf}', 160, 300, 139),
  ('oldgrove:field:9', 'hard', '{bear,spider}', 190, 300, 140),
  ('oldgrove:field:10', 'hard', '{bear,moth,sprout}', 170, 300, 141),
  ('oldgrove:court:0', 'boss', '{sprout,treant,sprout}', 150, 10800, 142)
on conflict (id) do nothing;

-- 세기 갈래의 경계 가운데 이 지역만 다른 것(없으면 전의 경계를 쓴다, plain_grade)
insert into public.content_settings (key, value, min_value, max_value, enabled, note) values
  ('plain.calm_pass_forest', 130, 1, 10000, true, '얽힌 숲 길목의 강적: calm의 경계'),
  ('plain.hard_pass_forest', 100, 1, 10000, true, '얽힌 숲 길목의 강적: hard의 경계')
on conflict (key) do nothing;

insert into public.content_trip_events (id, say_yo, say_sida, a, b, got, passed, sort, region) values
  ('webpack', '거미줄에 짐이 하나 걸려 있어요. 꽤 높이 매달려 있네요.', '거미줄에 짐이 하나 걸려 있습니다. 꽤 높이 매달려 있군요.', '줄을 걷어 낸다', '지나간다', '끈적한 줄에 손등이 쓸렸지만 짐은 그대로였다.', '거미줄이 없는 쪽에 앉아 잠깐 쉬었다.', 10, 'forest'),
  ('rootspring', '뿌리 사이에 샘이 있어요. 바닥에 뭔가 가라앉아 있네요.', '뿌리 사이에 샘이 있습니다. 바닥에 뭔가 가라앉아 있군요.', '손을 넣는다', '지나간다', '물이 시려 손이 얼얼했지만 꾸러미를 건져 올렸다.', '샘물로 목을 축이고 일어섰다.', 11, 'forest'),
  ('vineshrine', '덩굴에 덮인 사당이 있어요. 문틈으로 상자가 보이네요.', '덩굴에 덮인 사당입니다. 문틈으로 상자가 보이는군요.', '덩굴을 뜯는다', '지나간다', '덩굴에 손가락을 베였지만 문은 열렸다. 상자 안은 깨끗했다.', '사당 앞 돌계단에 앉아 숨을 골랐다.', 12, 'forest')
on conflict (id) do nothing;
insert into public.content_plain_nooks (id, event) values
  ('gladeway:nook:0', 'webpack'),
  ('gladeway:nook:1', 'rootspring'),
  ('thornway:nook:0', 'vineshrine')
on conflict (id) do nothing;

insert into public.content_trip_lines (id, who, slot, text, region) values
  ('barista.boss.forest', 'barista', 'boss', '저 나무, 방금 움직였어요. 잎이 떨어지고 있어요.', 'forest'),
  ('smith.boss.forest', 'smith', 'boss', '뿌리가 움직입니다. 발밑을 살피십시오.', 'forest'),
  ('doctor.boss.forest', 'doctor', 'boss', '숨소리가 들리는군요. 나무 쪽입니다.', 'forest'),
  ('stargazer.boss.forest', 'stargazer', 'boss', '가지가 하늘을 다 가렸네요. 그래도 옆은 보이네요.', 'forest'),
  ('explorer.boss.forest', 'explorer', 'boss', '멀리서는 그냥 큰 나무였거든요. 가까이 오니까 다르죠.', 'forest'),
  ('chef.boss.forest', 'chef', 'boss', '뿌리가 솥보다 굵어요. 단단히 서 봐요.', 'forest')
on conflict (id) do nothing;

insert into public.content_trip_tales (id, who, seq, hearts, after_lord, say, replies, region) values
  ('barista.9', 'barista', 9, 0, false, '달빛 아래서 먹으면 같은 빵도 맛이 다르더라고요. 밤에 먹는 게 좋아요, 아침에 먹는 게 좋아요?', '[{"t":"밤이요.","mood":"fond","a":"그럼 지금이 딱 좋네요. 조금만 더 앉아 있어요."},{"t":"아침이요.","mood":"smile","a":"아침에는 어떤 얼굴일지 궁금하네요. 그것도 보고 싶어요."}]', 'forest'),
  ('barista.10', 'barista', 10, 0, true, '숲에서 나오자마자 제가 제일 먼저 뭘 했는지 알아요? 얼굴부터 봤거든요. 다친 데 없나 하고요.', '[{"t":"저도 봤어요.","mood":"fond","a":"알아요. 눈이 마주쳤거든요. 그래서 웃은 거예요."},{"t":"다친 데 없죠?","mood":"smile","a":"네. 그걸 보고 나니까 그제야 숨이 쉬어지더라고요."}]', 'forest'),
  ('smith.9', 'smith', 9, 0, false, '굵은 뿌리를 보면 발이 멈춥니다. 오래 버틴 것은 티가 나지요. 오래 곁에 두신 것이 있으십니까?', '[{"t":"아끼는 물건이 있어요.","mood":"smile","a":"그럴 것 같았습니다. 물건을 함부로 놓지 않으시더군요."},{"t":"물건보다 사람이요.","mood":"fond","a":"그렇습니까. 좋은 대답입니다. 기억해 두겠습니다."}]', 'forest'),
  ('smith.10', 'smith', 10, 0, true, '숲에서 돌아온 뒤로 대장간 문을 열어 두고 일합니다. 발소리가 들리면 고개를 들게 되더군요.', '[{"t":"누구를 기다려요?","mood":"fond","a":"묻지 않으셔도 아실 겁니다. 들어와 앉으십시오."},{"t":"바람이 시원하겠어요.","mood":"smile","a":"그렇습니다. 바람 때문이라고 해 두지요."}]', 'forest'),
  ('doctor.9', 'doctor', 9, 0, false, '어두운 곳에서는 목소리가 조금 낮아지시더군요. 듣기 편했습니다. 조용한 곳을 좋아하십니까?', '[{"t":"좋아해요.","mood":"smile","a":"저도 그렇습니다. 그럼 잠시 말을 아끼겠습니다."},{"t":"같이 있으면 어디든요.","mood":"fond","a":"그 말씀은 오래 기억할 것 같습니다. 저도 그렇습니다."}]', 'forest'),
  ('doctor.10', 'doctor', 10, 0, true, '돌아와서 보니 소매에 나뭇잎이 하나 붙어 있었습니다. 버리지 않고 책 사이에 넣어 두었지요.', '[{"t":"왜요?","mood":"fond","a":"함께 걸은 날의 것이니까요. 잊고 싶지 않았습니다."},{"t":"저도 하나 있어요.","mood":"smile","a":"그렇습니까. 나란히 놓아 보면 좋겠습니다."}]', 'forest'),
  ('stargazer.9', 'stargazer', 9, 0, false, '가지 사이로 보이는 하늘은 조각조각이네요. 하나만 고른다면 어느 조각이 좋아요?', '[{"t":"제일 밝은 쪽이요.","mood":"smile","a":"저기네요. 그림에서도 거기만 조금 더 밝게 칠할게요."},{"t":"같은 걸로 고를래요.","mood":"fond","a":"그럼 제가 먼저 말해야겠네요. 지금 머리 위, 여기요."}]', 'forest'),
  ('stargazer.10', 'stargazer', 10, 0, true, '숲에서 돌아온 밤에는 잠이 안 오더라고요. 하늘을 보면서, 지금 뭐 하고 있을까 그 생각만 했네요.', '[{"t":"저도 깨어 있었어요.","mood":"fond","a":"그랬군요. 그럼 같은 밤을 보고 있었네요."},{"t":"저는 푹 잤어요.","mood":"smile","a":"다행이네요. 그랬으면 좋겠다고 생각했더라고요."}]', 'forest'),
  ('explorer.9', 'explorer', 9, 0, false, '숲에서는 걷다가 자주 옆을 보거든요. 잘 있나 하고요. 혹시 길을 잘 잃는 편이에요?', '[{"t":"자주 잃어요.","mood":"smile","a":"그럼 제 옆에서 걸으면 되죠. 지도는 제가 볼게요."},{"t":"같이 있으면 안 잃어요.","mood":"fond","a":"그 말은 적어 둬야죠. 제일 앞장에요."}]', 'forest'),
  ('explorer.10', 'explorer', 10, 0, true, '지도 귀퉁이가 남아서 얼굴을 그려 봤거든요. 그런데 눈이 어렵더라고요. 잠깐 이쪽 봐 줄래요?', '[{"t":"이렇게요?","mood":"fond","a":"네, 그대로요. 그리는 것보다 보는 시간이 더 길어지네요."},{"t":"누구 얼굴인데요?","mood":"smile","a":"보면 알죠. 웃는 입은 벌써 닮았거든요."}]', 'forest'),
  ('chef.9', 'chef', 9, 0, false, '배가 고프면 말수가 줄고 솥만 보는 사람이 있어요. 누구 이야기인지 알겠어요?', '[{"t":"저요?","mood":"smile","a":"맞아요. 그래서 오늘은 조금 일찍 올렸어요. 자, 먹어 봐요."},{"t":"그렇게 티가 나요?","mood":"fond","a":"저한테는 보여요. 자주 보다 보면 알게 되는 법이에요."}]', 'forest'),
  ('chef.10', 'chef', 10, 0, true, '숲에서 돌아온 날은 간을 세 번이나 봤어요. 혀가 이상한가 했는데, 마음이 딴 데 가 있던 거예요.', '[{"t":"어디에 가 있었어요?","mood":"fond","a":"맞은편 자리요. 비어 있으니까 자꾸 보게 되던걸요."},{"t":"맛은 괜찮았어요?","mood":"smile","a":"세 번이나 봤으니 틀림없는 법이에요. 한 숟갈 먹어 봐요."}]', 'forest')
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
        array_agg(coalesce((x.v ->> 'thorn')::integer, 0) order by x.n)
      into e_kind, e_hp, e_max, e_sh, e_burn, e_mark, e_weak, e_up, e_turn, e_move, e_dmg, e_at, e_brk, e_broken, e_under, e_droop, e_thorn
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
          if e_broken[i] then
            n := (n * c_mark + 50) / 100;
          end if;
          block := least(e_sh[i], n);
          e_sh[i] := e_sh[i] - block;
          e_hp[i] := greatest(0, e_hp[i] - (n - block));
          if n - block > best then
            best := n - block;
            best_by := h_id[me];
          end if;
          if e_hp[i] <= 0 then
            e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0;
            for p in 1..3 loop
              if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
            end loop;
            if r -> 'foes' -> e_kind[i] ? 'root' then
              -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
              for x in 1..cardinality(e_hp) loop
                if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; end if;
              end loop;
            end if;
          end if;
          if e_hp[i] > 0 and e_brk[i] > 0 then
            e_brk[i] := greatest(0, e_brk[i] - 1 - k_brk);
            if e_brk[i] = 0 then
              e_broken[i] := true;
              breaks := breaks + 1;
              if r -> 'foes' -> e_kind[i] -> 'droop' is not null then e_droop[i] := 2; end if;
              energy := energy + coalesce((perks ->> 'break_energy')::integer, 0);
              for p in 1..3 loop
                if h_hp[p] > 0 then h_sh[p] := h_sh[p] + coalesce((perks ->> 'break_shield')::integer, 0); end if;
              end loop;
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
      movers := array(select g.hp > 0 from unnest(e_hp) with ordinality as g (hp, n) order by g.n);
      for i in 1..cardinality(e_hp) loop
        continue when not movers[i];
        m := r -> 'foes' -> e_kind[i] -> 'moves' -> e_move[i];
        e_under[i] := false;
        e_thorn[i] := 0;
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
              e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0;
              for p in 1..3 loop
                if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
              end loop;
              if r -> 'foes' -> e_kind[i] ? 'root' then
                -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                for x in 1..cardinality(e_hp) loop
                  if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; end if;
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
      e_mark := array_fill(false, array[n]); e_broken := e_mark; e_under := e_mark; e_droop := e_sh; e_thorn := e_sh;
      e_move := array_fill(-1, array[n]); e_at := array_fill(null::text, array[n]);
      x := coalesce((perks ->> 'start_shield')::integer, 0);
      h_bo := array[0, 0, 0];
      h_sh := array[x + (h_bond[1] + h_bond[2] + h_bond[3]) * c_bond, x + h_bond[2] * c_bond, x + h_bond[3] * c_bond];
      begins := true;
    end if;

    if begins then
      early := (r -> 'steps' -> step ->> 'early')::integer;
      f_turn := f_turn + 1;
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
          || case when e_thorn[g.i] > 0 then jsonb_build_object('thorn', e_thorn[g.i]) else '{}'::jsonb end order by g.i)
        from generate_subscripts(e_hp, 1) as g (i))) || case when f_used then '{"used": true}'::jsonb else '{}'::jsonb end end)
    || case when items is null then '{}'::jsonb else jsonb_build_object('items', items) end;
end;
$$;

create or replace function public.plain_open()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  p public.player_plains%rowtype;
  lands text[];
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if public.plain_setting('on', 0) < 1 then
    return null;
  end if;
  if not exists (select 1 from public.profiles x where x.id = me) then
    raise exception 'no profile';
  end if;
  select * into p from public.player_plains x where x.player = me;
  if not found then
    p.player := me; p.party := '{}'; p.hp := '{}'; p.pow := '{}'; p.bag := '{}'; p.offer := '{}'; p.nooks := '{}'; p.gone := '{}'; p.region := 'plain'; p.cleared := '{}'; p.beaten := '{}'; p.run_moves := '{}'; p.run_gains := '{}';
  end if;
  p.region := coalesce((select public.plain_region(x.map) from public.profiles x where x.id = me), p.region);
  lands := public.plain_lands(public.plain_stay(p));
  if p.region <> all (lands) then p.region := lands[1]; end if;
  p := public.plain_fit(p);
  return jsonb_build_object('rules', public.plain_rules(p.pow, public.plain_stay(p)),
    'words', public.trip_words() || jsonb_build_object('tales', (select jsonb_object_agg(t.who, t.list) from (select x.who, jsonb_agg(jsonb_build_object('say', x.say, 'replies', x.replies) order by x.seq) as list
      from public.content_trip_tales x where x.region = any (lands) group by x.who) t),
      'events', (select jsonb_object_agg(e.id, jsonb_build_object('yo', e.say_yo, 'sida', e.say_sida, 'a', e.a, 'b', e.b, 'got', e.got, 'passed', e.passed)) from public.content_trip_events e where e.region = any (lands)),
      -- 첫 지역 밖의 한마디는 'boss_<지역>'처럼 뒤에 지역이 붙는다
      'lines', (select jsonb_object_agg(l.who, l.slots) from (select y.who, jsonb_object_agg(y.slot, y.list) as slots
        from (select x.who, x.slot || case when x.region = 'plain' then '' else '_' || x.region end as slot, jsonb_agg(x.text order by x.id) as list
          from public.content_trip_lines x where x.enabled and x.region = any (lands) group by x.who, x.slot, x.region) y group by y.who) l)),
    'me', public.plain_view(p),
    'packs', (select jsonb_agg(jsonb_build_object('spot', s.id, 'lead', coalesce((select f.id from public.content_trip_foes f where f.id = any (s.foes) and f.traits ? 'root' limit 1), s.foes[1]), 'foes', to_jsonb(s.foes), 'power', s.power,
      'grade', public.plain_grade((p.pow ->> 'might')::integer, s.id, s.power),
      'weak', s.id like '%:field:%' and (p.pow ->> 'might')::integer * 100 >= s.power * public.plain_setting('weak', 210)) order by s.sort) from public.content_plain_spots s where s.enabled and public.plain_region(split_part(s.id, ':', 1)) = any (lands)),
    'nooks', coalesce((select jsonb_object_agg(n.id, n.event) from public.content_plain_nooks n where n.enabled and public.plain_region(split_part(n.id, ':', 1)) = any (lands)), '{}'),
    'now', public.plain_ms())
    || case when cardinality(lands) > 1 then jsonb_build_object('regions', (select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'maps', to_jsonb(g.maps), 'entry', g.maps[1], 'rests', to_jsonb(g.rests)) order by g.sort)
      from public.content_plain_regions g where g.id = any (lands))) else '{}'::jsonb end;
end;
$$;

revoke all on function public.trip_play(jsonb, jsonb, text[]), public.plain_open() from public, anon, authenticated;
grant execute on function public.plain_open() to authenticated;

notify pgrst, 'reload schema';
commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select array_agg(g.id order by g.sort) = array['plain', 'marsh', 'forest'] and bool_and(g.enabled) filter (where g.id = 'plain') and bool_and(g.needs = 'marsh') filter (where g.id = 'forest') from public.content_plain_regions g) as "지역_셋",
  (select count(*) = 49 and count(*) filter (where s.id like '%:field:%') = 46 and count(*) filter (where s.kind = 'elite' and s.id like '%:pass:%') = 2 and count(*) filter (where s.kind = 'boss' and s.id like '%:court:0') = 1 and min(s.sort) = 94 and max(s.sort) = 93 + 49
    from public.content_plain_spots s where public.plain_region(split_part(s.id, ':', 1)) = 'forest') as "셋째_자리",
  (select count(*) = 93 and max(s.sort) = 93 from public.content_plain_spots s where public.plain_region(split_part(s.id, ':', 1)) in ('plain', 'marsh')) as "앞의_자리_그대로",
  (select bool_and(f.region = public.plain_region(split_part(s.id, ':', 1))) from public.content_plain_spots s cross join lateral unnest(s.foes) as x (id) left join public.content_trip_foes f on f.id = x.id) as "무리의_적이_그_지역_것",
  (select count(*) = 0 from (select s.id from public.content_plain_spots s cross join lateral unnest(s.foes) as x (id) join public.content_trip_foes f on f.id = x.id
    where s.id like '%:field:%' group by s.id having count(distinct f.traits ? 'hunt') > 1) q) as "쫓는_무리는_따로",
  (select count(*) = 13 and bool_and(not (f.traits ? 'kin' and f.traits ? 'burst')) from public.content_trip_foes f where f.region = 'forest') as "적_열셋",
  not exists (select 1 from public.content_trip_foes f where f.region <> 'forest' and (f.traits ?| array['kin', 'root', 'hunt'] or f.moves @? '$[*] ? (@.t == "thorn" || @.t == "call" || exists (@.bind))')) as "앞의_적에는_새_규칙_없음",
  (select count(*) = 3 from public.content_plain_nooks n join public.content_trip_events e on e.id = n.event where e.region = 'forest' and public.plain_region(split_part(n.id, ':', 1)) = 'forest') as "낯선_곳_셋",
  (select count(*) = 12 and count(*) filter (where t.after_lord) = 6 and count(distinct t.who) = 6 from public.content_trip_tales t where t.region = 'forest') as "이야기_열둘",
  (select count(*) = 6 from public.content_trip_lines l where l.region = 'forest' and l.slot = 'boss') as "한마디_여섯",
  (select count(*) = 11 from jsonb_object_keys(public.trip_rules() -> 'foes')) and jsonb_array_length(public.trip_rules() -> 'events') = 6 as "전의_창에는_첫_지역만",
  (select bool_and(jsonb_array_length(e.value) = 4) and count(*) = 6 from jsonb_each(public.trip_words() -> 'tales') e) as "전의_창에는_이야기_넷씩",
  (select p.prosrc like '%h_bind%' and p.prosrc like '%e_thorn%' and p.prosrc like '%movers%' from pg_proc p where p.oid = 'public.trip_play(jsonb,jsonb,text[])'::regprocedure) as "전투_셈_바뀜",
  (select p.prosrc like '%? ''root''%' from pg_proc p where p.oid = 'public.plain_open()'::regprocedure) as "맵의_몬스터_바뀜",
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
