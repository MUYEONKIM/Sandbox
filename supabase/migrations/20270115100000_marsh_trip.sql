-- 여정의 지역(2026-12-27, 사용자 "추천대로한다"의 다음 단계): 맵, 입구, 쉼터, 길목, 군주를 지역 표로 옮기고 둘째 지역의 규칙, 값, 글을 넣는다. 둘째 지역은 꺼진 채 들어간다.
-- 하는 일
--   1. 새 표 content_plain_regions(지역마다 맵, 쉼터, 먼저 이겨야 하는 지역). content_trip_foes, _events, _tales, _lines에 region 칸, content_trip_foes에 traits 칸
--   2. player_plains에 region(지금 지역), cleared(길목을 이긴 지역과 그때), beaten(군주를 이긴 지역과 그때). 전의 passed와 opened_at에서 옮기고 전의 칸은 남겨 둔다(되돌리기용, 새 함수는 보지 않는다)
--   3. trip_play: 독, 잠기기, 처지기와 새 움직임 셋(dive, cheer, mend). 첫 지역의 적에게는 그 값이 없어 전투가 전과 같다(src/game/tripRules.ts와 같은 셈, scripts/trip-parity.mjs)
--   4. plain_* 함수가 지역 표를 본다. 새 함수 plain_set_out(동료, 지역). 켠 지역이 하나면 답이 전과 같고, 둘부터 plain_open에 regions, me에 region, open, cleared, beaten이 더해진다
--   5. 둘째 지역의 적 열둘, 자리 마흔아홉, 낯선 곳 셋, 이야기 열둘, 한마디 여섯
-- 셋째 지역은 줄만 더하면 된다: content_plain_regions, content_trip_foes, content_plain_spots(sort는 뒤에 이어서), content_plain_nooks, content_trip_events, _tales, _lines
--
-- ⚠ 배포 순서: 20270111100000_plain_trip.sql → 이 파일. 화면보다 먼저 넣어도 된다.
-- ⚠ 다시 실행해도 된다. 이미 있는 줄은 그대로 둔다. 전체가 한 트랜잭션이다.
-- ⚠ 켜기: update public.content_plain_regions set enabled = true where id = 'marsh';  (끄기는 false. 끄는 순간 하던 전투는 끝까지 할 수 있다)
-- ⚠ 되돌리기: open-sql/rollback/20270115100000_marsh_trip_rollback.sql. 확인만: 20270115100000_marsh_trip_check.sql.txt

begin;
set local lock_timeout = '5s';
-- 누가 여정을 하고 있어도 서로 기다리다 멈추지 않게, plain_open과 trip_open이 읽는 차례대로 먼저 잠근다
lock table public.player_plains, public.content_trip_foes, public.content_trip_events, public.content_plain_spots, public.content_trip_tales, public.content_trip_lines, public.content_plain_nooks in access exclusive mode;

-- 1. 표
create table if not exists public.content_plain_regions (
  id text primary key check (id ~ '^[a-z]{2,20}$'),
  name text not null check (char_length(name) between 1 and 20),
  maps text[] not null check (cardinality(maps) between 1 and 12),
  rests text[] not null default '{}' check (rests <@ maps),
  needs text references public.content_plain_regions (id),
  sort integer not null unique,
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
comment on table public.content_plain_regions is '여정의 지역. maps의 첫째가 떠나면 서는 입구, rests 쉼터가 있는 맵, needs 그 지역의 군주를 이겨야 열린다';
insert into public.content_plain_regions (id, name, maps, rests, needs, sort, enabled) values
  ('plain', '평원', '{duskfield,goldpath,bramble,beasthill}', '{goldpath,bramble}', null, 1, true),
  ('marsh', '유령 늪', '{marshgate,isleway,blackpool,wraithfen}', '{isleway,blackpool}', 'plain', 2, false)
on conflict (id) do nothing;

alter table public.content_trip_foes add column if not exists region text not null default 'plain' references public.content_plain_regions (id);
alter table public.content_trip_foes add column if not exists traits jsonb not null default '{}' check (jsonb_typeof(traits) = 'object');
alter table public.content_trip_events add column if not exists region text not null default 'plain' references public.content_plain_regions (id);
alter table public.content_trip_tales add column if not exists region text not null default 'plain' references public.content_plain_regions (id);
alter table public.content_trip_lines add column if not exists region text not null default 'plain' references public.content_plain_regions (id);
comment on column public.content_trip_foes.moves is 't: hit 한 사람, big 큰 공격(brk 끊기 점수), all 모두, guard 방패(shield), up 힘(n), dive 잠기기, cheer 다른 적들의 힘(n), mend 자기 회복(n). dmg 피해, hits 번, poison 막지 못하면 쌓이는 독, sap 막지 못하면 다음 공격에서 빠지는 힘';
comment on column public.content_trip_foes.traits is 'water 물속에 산다(화면만 씀), burst 쓰러질 때 모두에게 쌓이는 독, heads 머리 수, droop 큰 공격을 끊긴 뒤 두 차례 동안 한 번 때리는 공격의 백분율(여러 번 때리는 것은 한 번 줄어듦)';
comment on column public.content_trip_tales.after_lord is 'true면 region의 군주를 이긴 뒤에 들을 수 있다(여정). 전의 원정 창에는 나오지 않는다';

alter table public.content_plain_spots drop constraint if exists content_plain_spots_id_check;
alter table public.content_plain_spots add constraint content_plain_spots_id_check check (id ~ '^[a-z]{2,20}:(field|pass|court):[0-9]{1,2}$');
alter table public.content_plain_nooks drop constraint if exists content_plain_nooks_id_check;
alter table public.content_plain_nooks add constraint content_plain_nooks_id_check check (id ~ '^[a-z]{2,20}:nook:[0-9]{1,2}$');

alter table public.player_plains drop constraint if exists player_plains_rest_check;
alter table public.player_plains add column if not exists region text not null default 'plain' references public.content_plain_regions (id);
alter table public.player_plains add column if not exists cleared jsonb not null default '{}';
alter table public.player_plains add column if not exists beaten jsonb not null default '{}';
comment on column public.player_plains.cleared is '길목을 이긴 지역과 처음 이긴 때. 2026-12-27 전의 passed를 옮긴 것이고 passed는 더 쓰지 않는다';
comment on column public.player_plains.beaten is '군주를 이긴 지역과 처음 이긴 때. 전의 opened_at을 옮긴 것이고 opened_at은 더 쓰지 않는다';
update public.player_plains set cleared = cleared || jsonb_build_object('plain', coalesce(opened_at, updated_at)) where passed and not cleared ? 'plain';
update public.player_plains set beaten = beaten || jsonb_build_object('plain', opened_at) where opened_at is not null and not beaten ? 'plain';

alter table public.content_plain_regions enable row level security;
revoke all on table public.content_plain_regions from public, anon, authenticated;
create or replace trigger content_touch before update on public.content_plain_regions for each row execute function public.content_touch('id');

-- 2. 내용
insert into public.content_trip_foes (id, name, hp, starts, moves, traits, region) values
  ('leech', '늪 거머리', 44, 2, '[{"t":"hit","dmg":12,"hits":1,"poison":2},{"t":"hit","dmg":7,"hits":2,"poison":1}]', '{"water":true}', 'marsh'),
  ('swarm', '피모기 떼', 36, 2, '[{"t":"hit","dmg":5,"hits":4},{"t":"hit","dmg":7,"hits":3}]', '{}', 'marsh'),
  ('toad', '바위 두꺼비', 56, 2, '[{"t":"guard","shield":14},{"t":"all","dmg":8,"poison":1},{"t":"hit","dmg":16,"hits":1}]', '{}', 'marsh'),
  ('snake', '검은 물뱀', 46, 2, '[{"t":"hit","dmg":13,"hits":1},{"t":"dive"},{"t":"hit","dmg":27,"hits":1,"poison":2}]', '{"water":true}', 'marsh'),
  ('mossman', '이끼 덮인 자', 72, 2, '[{"t":"hit","dmg":14,"hits":1},{"t":"guard","shield":12},{"t":"hit","dmg":19,"hits":1}]', '{}', 'marsh'),
  ('lizard', '도마뱀 창잡이', 48, 2, '[{"t":"hit","dmg":13,"hits":1},{"t":"big","dmg":33,"brk":3}]', '{}', 'marsh'),
  ('drowned', '물에 잠긴 혼', 45, 2, '[{"t":"hit","dmg":12,"hits":1,"sap":4},{"t":"all","dmg":9,"sap":2}]', '{"water":true}', 'marsh'),
  ('fungus', '버섯 짐승', 42, 2, '[{"t":"all","dmg":8},{"t":"hit","dmg":14,"hits":1,"poison":1}]', '{"burst":2}', 'marsh'),
  ('hag', '늪 할멈', 40, 1, '[{"t":"cheer","n":4},{"t":"hit","dmg":12,"hits":1,"poison":2}]', '{}', 'marsh'),
  ('troll', '늪 트롤', 134, 2, '[{"t":"hit","dmg":22,"hits":1},{"t":"big","dmg":42,"brk":5},{"t":"mend","n":16},{"t":"all","dmg":15}]', '{}', 'marsh'),
  ('banshee', '밴시', 112, 2, '[{"t":"all","dmg":14},{"t":"hit","dmg":20,"hits":1,"sap":4},{"t":"dive"},{"t":"all","dmg":23}]', '{"water":true}', 'marsh'),
  ('hydra', '히드라 군주', 262, 1, '[{"t":"hit","dmg":13,"hits":3,"poison":1},{"t":"all","dmg":17,"poison":2},{"t":"big","dmg":56,"brk":6},{"t":"hit","dmg":13,"hits":3,"poison":1},{"t":"up","n":4},{"t":"all","dmg":22}]', '{"water":true,"heads":3,"droop":67}', 'marsh')
on conflict (id) do nothing;

insert into public.content_plain_spots (id, kind, foes, power, back_s, sort) values
  ('marshgate:field:0', 'mid', '{swarm}', 145, 300, 45),
  ('marshgate:field:1', 'mid', '{mossman}', 145, 300, 46),
  ('marshgate:field:2', 'mid', '{fungus,swarm}', 140, 300, 47),
  ('marshgate:field:3', 'hard', '{lizard,swarm}', 140, 300, 48),
  ('marshgate:field:4', 'hard', '{toad,swarm}', 145, 300, 49),
  ('marshgate:field:5', 'hard', '{mossman,swarm}', 145, 300, 50),
  ('marshgate:field:6', 'mid', '{leech}', 150, 300, 51),
  ('marshgate:field:7', 'mid', '{snake}', 150, 300, 52),
  ('marshgate:field:8', 'hard', '{leech,leech}', 135, 300, 53),
  ('marshgate:field:9', 'hard', '{drowned}', 155, 300, 54),
  ('marshgate:field:10', 'hard', '{snake,leech}', 140, 300, 55),
  ('isleway:field:0', 'hard', '{lizard,fungus}', 150, 300, 56),
  ('isleway:field:1', 'hard', '{toad,swarm}', 155, 300, 57),
  ('isleway:field:2', 'hard', '{hag,mossman}', 150, 300, 58),
  ('isleway:field:3', 'hard', '{mossman,swarm}', 155, 300, 59),
  ('isleway:field:4', 'hard', '{fungus,fungus}', 155, 300, 60),
  ('isleway:field:5', 'hard', '{snake,leech}', 155, 300, 61),
  ('isleway:field:6', 'hard', '{leech,drowned}', 155, 300, 62),
  ('isleway:field:7', 'hard', '{snake,snake}', 150, 300, 63),
  ('isleway:field:8', 'mid', '{drowned}', 165, 300, 64),
  ('isleway:field:9', 'hard', '{leech,leech}', 155, 300, 65),
  ('isleway:field:10', 'hard', '{drowned,snake}', 150, 300, 66),
  ('isleway:field:11', 'hard', '{leech,leech,leech}', 140, 300, 67),
  ('isleway:pass:0', 'elite', '{troll}', 210, 3600, 68),
  ('blackpool:field:0', 'hard', '{hag,lizard}', 150, 300, 69),
  ('blackpool:field:1', 'hard', '{fungus,toad}', 150, 300, 70),
  ('blackpool:field:2', 'hard', '{mossman,swarm}', 155, 300, 71),
  ('blackpool:field:3', 'hard', '{lizard,lizard}', 150, 300, 72),
  ('blackpool:field:4', 'hard', '{hag,fungus,swarm}', 140, 300, 73),
  ('blackpool:field:5', 'hard', '{toad,lizard}', 150, 300, 74),
  ('blackpool:field:6', 'hard', '{drowned,leech}', 155, 300, 75),
  ('blackpool:field:7', 'hard', '{snake,drowned}', 155, 300, 76),
  ('blackpool:field:8', 'hard', '{leech,leech,leech}', 140, 300, 77),
  ('blackpool:field:9', 'hard', '{snake,leech}', 155, 300, 78),
  ('blackpool:field:10', 'hard', '{drowned,drowned}', 150, 300, 79),
  ('blackpool:pass:0', 'elite', '{banshee,drowned}', 152, 3600, 80),
  ('wraithfen:field:0', 'hard', '{lizard,mossman}', 165, 300, 81),
  ('wraithfen:field:1', 'hard', '{hag,toad}', 165, 300, 82),
  ('wraithfen:field:2', 'hard', '{fungus,lizard}', 165, 300, 83),
  ('wraithfen:field:3', 'hard', '{hag,mossman,swarm}', 155, 300, 84),
  ('wraithfen:field:4', 'hard', '{mossman,toad}', 165, 300, 85),
  ('wraithfen:field:5', 'hard', '{lizard,lizard,swarm}', 150, 300, 86),
  ('wraithfen:field:6', 'hard', '{fungus,fungus,hag}', 150, 300, 87),
  ('wraithfen:field:7', 'hard', '{snake,drowned}', 165, 300, 88),
  ('wraithfen:field:8', 'hard', '{leech,snake}', 170, 300, 89),
  ('wraithfen:field:9', 'hard', '{drowned,leech,leech}', 155, 300, 90),
  ('wraithfen:field:10', 'hard', '{snake,snake}', 165, 300, 91),
  ('wraithfen:field:11', 'hard', '{drowned,snake,leech}', 155, 300, 92),
  ('wraithfen:court:0', 'boss', '{hydra}', 157, 10800, 93)
on conflict (id) do nothing;

-- 길목의 세기 갈래만 이 지역의 경계를 따로 둔다(없으면 전의 경계를 쓴다, plain_grade)
insert into public.content_settings (key, value, min_value, max_value, enabled, note) values
  ('plain.calm_pass_marsh', 130, 1, 10000, true, '유령 늪 길목의 강적: calm의 경계'),
  ('plain.hard_pass_marsh', 105, 1, 10000, true, '유령 늪 길목의 강적: hard의 경계')
on conflict (key) do nothing;

insert into public.content_trip_events (id, say_yo, say_sida, a, b, got, passed, sort, region) values
  ('sunkboat', '가라앉은 나룻배가 있어요. 뱃머리에 자루가 하나 묶여 있네요.', '가라앉은 나룻배입니다. 뱃머리에 자루가 하나 묶여 있군요.', '자루를 푼다', '지나간다', '젖은 밧줄에 손이 쓸렸지만 자루 안은 말라 있었다.', '뱃전에 걸터앉아 잠깐 쉬었다.', 7, 'marsh'),
  ('lampstone', '등불을 든 석상이 있어요. 등불 안에 뭔가 들어 있네요.', '등불을 든 석상입니다. 등불 안에 뭔가 들어 있군요.', '등불을 연다', '지나간다', '쇠가 뜨거워 손끝을 데었다. 안에는 작은 꾸러미가 있었다.', '석상 옆에서 불빛을 쬐었다.', 8, 'marsh'),
  ('sunkbell', '물에 종이 잠겨 있어요. 종 안쪽에 상자가 걸려 있네요.', '물에 종이 잠겨 있습니다. 종 안쪽에 상자가 걸려 있군요.', '물에 들어간다', '지나간다', '물은 차가웠지만 상자 안은 젖지 않았다.', '종이 보이는 자리에서 숨을 골랐다.', 9, 'marsh')
on conflict (id) do nothing;
insert into public.content_plain_nooks (id, event) values
  ('isleway:nook:0', 'sunkboat'),
  ('isleway:nook:1', 'lampstone'),
  ('blackpool:nook:0', 'sunkbell')
on conflict (id) do nothing;

insert into public.content_trip_lines (id, who, slot, text, region) values
  ('barista.boss.marsh', 'barista', 'boss', '머리가 셋이에요. 다 이쪽을 보고 있어요.', 'marsh'),
  ('smith.boss.marsh', 'smith', 'boss', '머리가 셋입니다. 눈을 떼지 마십시오.', 'marsh'),
  ('doctor.boss.marsh', 'doctor', 'boss', '물이 먼저 움직이는군요. 곁에 있겠습니다.', 'marsh'),
  ('stargazer.boss.marsh', 'stargazer', 'boss', '안개 속에 그림자가 셋이네요. 전부 이어져 있어요.', 'marsh'),
  ('explorer.boss.marsh', 'explorer', 'boss', '저기예요. 물결이 세 갈래로 와요.', 'marsh'),
  ('chef.boss.marsh', 'chef', 'boss', '머리가 셋이나 돼요. 정신 바짝 차려 봐요.', 'marsh')
on conflict (id) do nothing;

insert into public.content_trip_tales (id, who, seq, hearts, after_lord, say, replies, region) values
  ('barista.7', 'barista', 7, 0, false, '안개가 끼니까 냄새가 더 잘 나더라고요. 저는 젖은 나무 냄새가 좋은데, 좋아하는 냄새 있어요?', '[{"t":"갓 구운 빵이요.","mood":"smile","a":"그럼 빵 굽는 날에 부를게요. 꼭 와야 해요."},{"t":"저도 이 냄새요.","mood":"fond","a":"정말요? 이런 데서 취향이 맞을 줄은 몰랐어요."}]', 'marsh'),
  ('barista.8', 'barista', 8, 0, true, '늪에서 나오고 나니까 손이 차더라고요. 옆에서 걷는 동안에는 몰랐거든요.', '[{"t":"손 줘 봐요.","mood":"fond","a":"따뜻하네요. 조금만 이러고 있을게요."},{"t":"이제 괜찮아요?","mood":"smile","a":"네. 배가 고픈 걸 보니까 정말 괜찮은 것 같아요."}]', 'marsh'),
  ('smith.7', 'smith', 7, 0, false, '물가에서는 쇠가 빨리 상합니다. 그래서 쉴 때마다 손이 먼저 가지요. 그쪽은 쉴 때 주로 무엇을 하십니까?', '[{"t":"그냥 가만히 있어요.","mood":"smile","a":"그것도 좋습니다. 그럼 오늘은 저도 잠깐 손을 놓아 보겠습니다."},{"t":"사람을 구경해요.","mood":"fond","a":"그렇습니까. 그럼 아까부터 저를 보고 계셨겠군요."}]', 'marsh'),
  ('smith.8', 'smith', 8, 0, true, '그 큰 것이 머리를 들었을 때, 저도 모르게 앞으로 나가 있었습니다. 망치보다 발이 먼저였지요.', '[{"t":"저를 막아 준 거예요?","mood":"fond","a":"그렇게 되었습니다. 다치지 않으셨으면 됐습니다."},{"t":"저도 봤어요.","mood":"smile","a":"보셨습니까. 모른 척해 주셔도 됩니다."}]', 'marsh'),
  ('doctor.7', 'doctor', 7, 0, false, '안개 속에서는 발소리로 사람을 알게 되더군요. 그쪽 걸음은 금방 구별됩니다.', '[{"t":"제 걸음이 어떤데요?","mood":"smile","a":"조금 앞서다가 꼭 한 번 멈추시지요. 뒤를 보시는 것 같습니다."},{"t":"저도 발소리로 알아요.","mood":"fond","a":"그렇군요. 그럼 안개가 짙어도 괜찮겠습니다."}]', 'marsh'),
  ('doctor.8', 'doctor', 8, 0, true, '늪을 나와서 돌아보니 물이 잔잔했습니다. 아까 그곳이 맞나 싶었지요.', '[{"t":"꿈 같았어요.","mood":"smile","a":"저도 그랬습니다. 소매가 젖어 있는 것을 보고 꿈이 아니구나 했습니다."},{"t":"조금 앉았다 가요.","mood":"fond","a":"좋습니다. 저도 그 말씀을 드리려던 참이었습니다."}]', 'marsh'),
  ('stargazer.7', 'stargazer', 7, 0, false, '안개 때문에 하늘이 안 보이네요. 그런데 물에 등불이 비치니까, 아래쪽에 별이 뜬 것 같더라고요.', '[{"t":"정말 그러네요.","mood":"smile","a":"그렇죠. 오늘은 고개를 숙이고 보는 밤이네요."},{"t":"별이 그리워요?","mood":"fond","a":"조금요. 그래도 같이 볼 게 있어서 괜찮네요."}]', 'marsh'),
  ('stargazer.8', 'stargazer', 8, 0, true, '안개가 걷히고 나서 별이 하나 보이더라고요. 말해 주려고 했는데, 벌써 같은 쪽을 보고 있었네요. 무슨 생각 했어요?', '[{"t":"예쁘다고 생각했어요.","mood":"smile","a":"그렇죠. 그림에 오늘 날짜도 적어 둘게요."},{"t":"같이 봐서 좋다고요.","mood":"fond","a":"저도 같은 생각이었네요. 그래서 조금 더 그대로 있고 싶었어요."}]', 'marsh'),
  ('explorer.7', 'explorer', 7, 0, false, '늪은 지도에 그리기 어려워요. 그래도 여기는 꼭 적어 두고 싶거든요. 이름을 붙인다면 뭐가 좋을까요?', '[{"t":"등불 쉼터요.","mood":"smile","a":"좋은데요. 적어 둘게요. 지은 사람 이름도 같이요."},{"t":"우리가 같이 쉰 곳이요.","mood":"fond","a":"길어도 그대로 적을게요. 나중에 보면 바로 떠오르겠죠."}]', 'marsh'),
  ('explorer.8', 'explorer', 8, 0, true, '늪 끝까지 다녀온 길을 지도에 옮겼어요. 종이가 젖어서 번졌는데, 새로 그리기는 싫더라고요.', '[{"t":"왜요?","mood":"fond","a":"같이 젖은 종이니까요. 새 종이에는 그게 없죠."},{"t":"번진 것도 멋있어요.","mood":"smile","a":"그렇죠? 안개처럼 보이거든요."}]', 'marsh'),
  ('chef.7', 'chef', 7, 0, false, '젖은 나무는 불이 늦게 붙는 법이에요. 기다리는 동안 하나만 물어볼게요. 힘든 날에는 뭐가 먹고 싶어요?', '[{"t":"따끈한 국물이요.","mood":"smile","a":"그럴 줄 알았어요. 다음에 힘든 날에는 말해 봐요. 솥부터 올릴게요."},{"t":"누가 해 준 밥이요.","mood":"fond","a":"그건 제가 제일 잘하는 거예요. 언제든 와 봐요."}]', 'marsh'),
  ('chef.8', 'chef', 8, 0, true, '늪에서 돌아오자마자 솥부터 올렸어요. 정신을 차려 보니 둘이 먹을 만큼이더라고요.', '[{"t":"하나는 제 거예요?","mood":"fond","a":"그럼요. 식기 전에 앉아 봐요."},{"t":"맛있었겠어요.","mood":"smile","a":"빈 그릇을 보니까 그제야 끝났구나 싶었어요."}]', 'marsh')
on conflict (id) do nothing;

-- 3. 원정과 함께 쓰는 함수: 전의 원정 창에는 첫 지역의 것만 나온다
create or replace function public.trip_rules()
returns jsonb language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'heroes', (select jsonb_object_agg(h.id, jsonb_build_object('name', h.name, 'hp', h.hp,
        'skills', (select jsonb_agg(k.id order by k.sort) from public.content_trip_skills k where k.who = h.id))) from public.content_trip_heroes h),
    'crew', (select jsonb_agg(h.id order by h.sort) from public.content_trip_heroes h where h.enabled and h.id <> 'me'),
    'skills', (select jsonb_object_agg(k.id, to_jsonb(k) - 'target' - 'sort' - 'updated_at' || jsonb_build_object('to', k.target)) from public.content_trip_skills k),
    'foes', (select jsonb_object_agg(f.id, jsonb_build_object('name', f.name, 'hp', f.hp, 'start', f.starts, 'moves', f.moves) || f.traits) from public.content_trip_foes f where f.region = 'plain'),
    'packs', (select jsonb_object_agg(p.kind, p.list) from (select x.kind, jsonb_agg(to_jsonb(x.foes) order by x.sort) as list from public.content_trip_packs x where x.enabled group by x.kind) p),
    'gifts', (select jsonb_agg(jsonb_build_object('id', g.id, 'who', g.who, 'name', g.name, 'text', g.text, 'skill', g.skill, 'patch', g.patch) order by g.sort) from public.content_trip_gifts g where g.enabled),
    'steps', (select jsonb_agg(jsonb_build_object('always', to_jsonb(t.always), 'one_of', to_jsonb(t.one_of), 'early', t.early) order by t.step) from public.content_trip_steps t),
    'events', (select jsonb_agg(jsonb_build_object('id', e.id, 'hurt', e.hurt, 'heal', e.heal) order by e.sort) from public.content_trip_events e where e.enabled and e.region = 'plain'),
    'cfg', jsonb_build_object('energy', public.trip_setting('energy', 4), 'mark', public.trip_setting('mark', 150), 'weak', public.trip_setting('weak', 65),
      'rest', public.trip_setting('rest', 40), 'revive', public.trip_setting('revive', 25), 'bond', public.trip_setting('bond', 4)));
$$;

create or replace function public.trip_words()
returns jsonb language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'tones', (select jsonb_object_agg(h.id, h.tone) from public.content_trip_heroes h),
    'events', (select jsonb_object_agg(e.id, jsonb_build_object('yo', e.say_yo, 'sida', e.say_sida, 'a', e.a, 'b', e.b, 'got', e.got, 'passed', e.passed)) from public.content_trip_events e where e.region = 'plain'),
    'tales', (select jsonb_object_agg(t.who, t.list) from (select x.who, jsonb_agg(jsonb_build_object('say', x.say, 'replies', x.replies) order by x.seq) as list from public.content_trip_tales x where x.hearts = 0 and not x.after_lord and x.region = 'plain' group by x.who) t),
    'lines', (select jsonb_object_agg(l.who, l.slots) from (select y.who, jsonb_object_agg(y.slot, y.list) as slots
        from (select x.who, x.slot, jsonb_agg(x.text order by x.id) as list from public.content_trip_lines x where x.enabled and x.region = 'plain' group by x.who, x.slot) y group by y.who) l));
$$;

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
  h_id text[]; h_hp integer[]; h_max integer[]; h_sh integer[]; h_bo integer[]; h_act boolean[]; h_bond integer[]; h_po integer[];
  -- 싸움
  f_kind text := s -> 'fight' ->> 'kind';
  f_turn integer := (s -> 'fight' ->> 'turn')::integer;
  energy integer := (s -> 'fight' ->> 'energy')::integer;
  cover text := s -> 'fight' ->> 'cover';
  e_kind text[]; e_hp integer[]; e_max integer[]; e_sh integer[]; e_burn integer[]; e_mark boolean[]; e_weak integer[]; e_up integer[];
  e_turn integer[]; e_move integer[]; e_dmg integer[]; e_at text[]; e_brk integer[]; e_broken boolean[]; e_under boolean[]; e_droop integer[];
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
      array_agg((x.v ->> 'acted')::boolean order by x.n), array_agg((x.v ->> 'bond')::integer order by x.n), array_agg(coalesce((x.v ->> 'poison')::integer, 0) order by x.n)
    into h_id, h_hp, h_max, h_sh, h_bo, h_act, h_bond, h_po
    from jsonb_array_elements(s -> 'party') with ordinality as x (v, n);
  if f_kind is not null then
    select array_agg(x.v ->> 'kind' order by x.n), array_agg((x.v ->> 'hp')::integer order by x.n), array_agg((x.v ->> 'max')::integer order by x.n),
        array_agg((x.v ->> 'shield')::integer order by x.n), array_agg((x.v ->> 'burn')::integer order by x.n), array_agg((x.v ->> 'mark')::boolean order by x.n),
        array_agg((x.v ->> 'weak')::integer order by x.n), array_agg((x.v ->> 'up')::integer order by x.n), array_agg((x.v ->> 'turn')::integer order by x.n),
        array_agg((x.v ->> 'move')::integer order by x.n), array_agg((x.v ->> 'dmg')::integer order by x.n), array_agg(x.v ->> 'at' order by x.n),
        array_agg((x.v ->> 'brk')::integer order by x.n), array_agg((x.v ->> 'broken')::boolean order by x.n),
        array_agg(coalesce((x.v ->> 'under')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'droop')::integer, 0) order by x.n)
      into e_kind, e_hp, e_max, e_sh, e_burn, e_mark, e_weak, e_up, e_turn, e_move, e_dmg, e_at, e_brk, e_broken, e_under, e_droop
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
      if (k ->> 'cost')::integer > energy then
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
      energy := energy + (k ->> 'energy')::integer - (k ->> 'cost')::integer;
      h_act[me] := true;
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
            e_under[i] := false; e_droop[i] := 0;
            for p in 1..3 loop
              if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
            end loop;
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
        if k_heal > 0 then h_po[p] := h_po[p] / 2; end if;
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
        if p is null or h_hp[p] <= 0 or (h_hp[p] >= h_max[p] and h_po[p] = 0) then
          raise exception 'bad move';
        end if;
        h_hp[p] := least(h_max[p], h_hp[p] + (h_max[p] * (k ->> 'heal')::integer + 50) / 100);
        h_po[p] := h_po[p] / 2;
      elsif b is not null then
        raise exception 'bad move';
      end if;
      energy := energy + (k ->> 'energy')::integer;
      items := items || jsonb_build_object(a, (items ->> a)::integer - 1);
      f_used := true;

    elsif pick = 't' and phase = 'fight' then
      early := (r -> 'steps' -> step ->> 'early')::integer;
      for i in 1..cardinality(e_hp) loop
        continue when e_hp[i] <= 0;
        m := r -> 'foes' -> e_kind[i] -> 'moves' -> e_move[i];
        e_under[i] := false;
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
            elsif n > block then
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
              e_under[i] := false; e_droop[i] := 0;
              for p in 1..3 loop
                if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
              end loop;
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
      h_sh := array[0, 0, 0]; h_bo := array[0, 0, 0]; h_act := array[false, false, false];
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
      e_mark := array_fill(false, array[n]); e_broken := e_mark; e_under := e_mark; e_droop := e_sh;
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
        || case when h_po[g.i] > 0 then jsonb_build_object('poison', h_po[g.i]) else '{}'::jsonb end order by g.i)
      from generate_series(1, 3) as g (i)),
    'fight', case when f_kind is null then null else jsonb_build_object('kind', f_kind, 'turn', f_turn, 'energy', energy, 'cover', cover,
      'foes', (select jsonb_agg(jsonb_build_object('kind', e_kind[g.i], 'hp', e_hp[g.i], 'max', e_max[g.i], 'shield', e_sh[g.i], 'burn', e_burn[g.i], 'mark', e_mark[g.i],
          'weak', e_weak[g.i], 'up', e_up[g.i], 'turn', e_turn[g.i], 'move', e_move[g.i], 'dmg', e_dmg[g.i], 'at', e_at[g.i], 'brk', e_brk[g.i], 'broken', e_broken[g.i])
          || case when e_under[g.i] then '{"under": true}'::jsonb else '{}'::jsonb end || case when e_droop[g.i] > 0 then jsonb_build_object('droop', e_droop[g.i]) else '{}'::jsonb end order by g.i)
        from generate_subscripts(e_hp, 1) as g (i))) || case when f_used then '{"used": true}'::jsonb else '{}'::jsonb end end)
    || case when items is null then '{}'::jsonb else jsonb_build_object('items', items) end;
end;
$$;


-- 4. 지역을 묻는 함수
create or replace function public.plain_region(map text)
returns text language sql stable set search_path = ''
as $$ select g.id from public.content_plain_regions g where plain_region.map = any (g.maps) order by g.sort limit 1; $$;
-- 켠 지역들(차례대로). stay는 꺼져 있어도 넣을 지역
create or replace function public.plain_lands(stay text)
returns text[] language sql stable set search_path = ''
as $$ select array(select g.id from public.content_plain_regions g where g.enabled or g.id = stay order by g.sort); $$;
-- 하던 전투가 있는 지역. 그 사이에 지역을 꺼도 전투는 끝까지 간다
create or replace function public.plain_stay(p public.player_plains)
returns text language sql stable set search_path = ''
as $$ select case when p.run_status = 'on' then public.plain_region(split_part(p.run_spot, ':', 1)) end; $$;
create or replace function public.plain_is_open(p public.player_plains, land text)
returns boolean language sql stable set search_path = ''
as $$ select coalesce((select g.needs is null or p.beaten ? g.needs from public.content_plain_regions g where g.id = land), false); $$;
create or replace function public.plain_entries()
returns text[] language sql stable set search_path = ''
as $$ select array(select g.maps[1] from public.content_plain_regions g where g.enabled order by g.sort); $$;
create or replace function public.plain_rests()
returns text[] language sql stable set search_path = ''
as $$ select array(select r.map from public.content_plain_regions g cross join lateral unnest(g.rests) as r (map) where g.enabled order by g.sort); $$;

-- 5. 여정 함수(전의 본문에서 지역을 보는 곳만 다르다). stay는 plain_lands와 같다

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
    'cfg', (r -> 'cfg') || jsonb_build_object('plain', 1, 'bond', ((r -> 'cfg' ->> 'bond')::integer * (pow -> 'me' ->> 'hp')::integer + 50) / 100),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'n', i.n, 'heal', i.heal, 'energy', i.energy) order by i.sort) from public.content_plain_items i where i.enabled), '[]'),
    -- 전투의 step은 이 차례(0부터)이고 early가 무리의 힘이다. 번호가 밀리지 않게 사이의 꺼진 지역도 넣는다
    'steps', (select jsonb_agg(jsonb_build_object('always', jsonb_build_array(s.kind), 'one_of', '[]'::jsonb, 'early', s.power) order by s.sort) from public.content_plain_spots s
      where s.sort <= (select max(x.sort) from public.content_plain_spots x where public.plain_region(split_part(x.id, ':', 1)) = any (lands))));
end;
$$;

-- 켠 지역의 값만(늘 이것이면 되고, 하던 전투가 있을 때만 위의 것을 쓴다)
create or replace function public.plain_rules(pow jsonb)
returns jsonb language sql stable set search_path = ''
as $$ select public.plain_rules(pow, null); $$;

create or replace function public.plain_grade(might integer, spot text, power integer)
returns text language sql stable set search_path = ''
as $$
  select case
      when q.at = 'field' and might * 100 >= power * public.plain_setting('weak', 210) then 'weak'
      when might * 100 >= power * public.plain_setting('calm_' || q.at || '_' || q.land, public.plain_setting('calm_' || q.at, 110)) then 'calm'
      when might * 100 >= power * public.plain_setting('hard_' || q.at || '_' || q.land, public.plain_setting('hard_' || q.at, 90)) then 'hard'
      else 'danger' end
    from (select split_part(spot, ':', 2) as at, coalesce(public.plain_region(split_part(spot, ':', 1)), 'plain') as land) q;
$$;

create or replace function public.plain_fit(p public.player_plains)
returns public.player_plains language plpgsql stable set search_path = ''
as $$
declare
  r jsonb;
  id text;
  top integer;
  was jsonb;
  more integer;
  fit jsonb := '{}';
begin
  if p.run_status = 'on' then
    return p;
  end if;
  p.pow := public.plain_pow(p.player);
  if cardinality(p.party) = 0 then
    p.hp := '{}';
    return p;
  end if;
  r := public.plain_rules(p.pow);
  select coalesce(sum((g -> 'patch' ->> 'max_hp')::integer), 0) into more from jsonb_array_elements(r -> 'gifts') g where g ->> 'skill' is null and g ->> 'id' = any (p.bag);
  foreach id in array array['me'] || p.party loop
    top := (r -> 'heroes' -> id ->> 'hp')::integer + more;
    was := p.hp -> id;
    fit := fit || jsonb_build_object(id, jsonb_build_object('max', top, 'hp',
      case when was is null then top else least(top, greatest(1, (was ->> 'hp')::integer + top - (was ->> 'max')::integer)) end)
      || case when (was ->> 'poison')::integer > 0 then jsonb_build_object('poison', was -> 'poison') else '{}'::jsonb end);
  end loop;
  p.hp := fit;
  return p;
end;
$$;

-- 다음에 할 이야기: 조건에 맞는 것 가운데 덜 들은 것. 뒤 지역의 이야기는 그 지역에 있을 때(군주를 이긴 뒤의 것은 어디서나) 나오고, 지금 있는 지역의 것이 먼저다
drop function if exists public.plain_tale(uuid, text, boolean);
create or replace function public.plain_tale(p public.player_plains, who text)
returns text language sql stable set search_path = ''
as $$
  select t.id from public.content_trip_tales t
    join public.content_plain_regions g on g.id = t.region
    left join public.player_plain_tales h on h.player = p.player and h.tale = t.id
    where t.who = plain_tale.who and t.region = any (public.plain_lands(public.plain_stay(p)))
      and case when t.after_lord then p.beaten ? t.region else g.needs is null or t.region = p.region end
      and t.hearts <= coalesce((select public.npc_stage(a.points) from public.npc_affinity a join public.content_trip_heroes c on c.npc = a.npc where c.id = plain_tale.who and a.player = p.player), 0)
    order by coalesce(h.times, 0) + case when t.hearts = 0 and not t.after_lord and g.needs is null
        and t.seq <= coalesce((select l.heard from public.player_trip_tales l where l.player = p.player and l.who = plain_tale.who), 0) then 1 else 0 end,
      (t.region = p.region) desc, h.day nulls first, t.seq
    limit 1;
$$;

create or replace function public.plain_view(p public.player_plains)
returns jsonb language plpgsql stable set search_path = ''
as $$
declare
  ms bigint := public.plain_ms();
  lands text[] := public.plain_lands(public.plain_stay(p));
  talked text[] := array(select distinct t.who from public.player_plain_tales t where t.player = p.player and t.day = public.plain_day());
begin
  return jsonb_build_object('party', to_jsonb(p.party), 'hp', p.hp, 'bag', to_jsonb(p.bag), 'rest', p.rest, 'offer', to_jsonb(p.offer), 'talked', to_jsonb(talked),
    'tale', coalesce((select jsonb_object_agg(q.id, case when q.id = any (talked) then null else
        (select count(*) from public.content_trip_tales t where t.who = q.id and t.region = any (lands) and t.seq < (select n.seq from public.content_trip_tales n where n.id = public.plain_tale(p, q.id))) end)
      from unnest(p.party) as q (id)), '{}'),
    'passed', p.cleared ? p.region, 'opened', p.beaten ? p.region,
    'gone', coalesce((select jsonb_object_agg(g.key, g.value) from jsonb_each(p.gone) g where (g.value #>> '{}')::bigint > ms), '{}')
      || coalesce((select jsonb_object_agg(n.id, 8640000000000000) from unnest(p.nooks) as n (id)), '{}'),
    'fight', case when p.run_status = 'on' then jsonb_build_object('spot', p.run_spot, 'run', public.plain_run_view(p)) end)
    -- 켠 지역이 하나뿐이면 전과 같은 모습이다
    || case when cardinality(lands) > 1 then jsonb_build_object('region', p.region,
      'open', (select jsonb_agg(g.id order by g.sort) from public.content_plain_regions g where g.enabled and public.plain_is_open(p, g.id)),
      'cleared', (select coalesce(jsonb_agg(k.id), '[]') from jsonb_object_keys(p.cleared) as k (id)), 'beaten', (select coalesce(jsonb_agg(k.id), '[]') from jsonb_object_keys(p.beaten) as k (id)))
      else '{}'::jsonb end;
end;
$$;

create or replace function public.plain_enter(at text[], free boolean)
returns public.player_plains language plpgsql volatile set search_path = ''
as $$
declare
  me uuid := auth.uid();
  here text;
  land text;
  p public.player_plains%rowtype;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if public.plain_setting('on', 0) < 1 then
    raise exception 'off';
  end if;
  select x.map into here from public.profiles x where x.id = me;
  if not found then
    raise exception 'no profile';
  end if;
  if (here = any (at)) is not true then
    raise exception 'not here';
  end if;
  insert into public.player_plains (player) values (me) on conflict on constraint player_plains_pkey do nothing;
  select * into strict p from public.player_plains x where x.player = me for update;
  if free and p.run_status = 'on' then
    raise exception 'in fight';
  end if;
  -- 지금 선 맵의 지역. 마을에서는 마지막에 있던 지역이다
  land := public.plain_region(here);
  if land is not null and not public.plain_is_open(p, land) then
    raise exception 'not open';
  end if;
  p.region := coalesce(land, p.region);
  if p.region <> all (public.plain_lands(land)) then p.region := (public.plain_lands(null))[1]; end if;
  return public.plain_fit(p);
end;
$$;

create or replace function public.plain_save(p public.player_plains)
returns jsonb language plpgsql volatile set search_path = ''
as $$
begin
  p := public.plain_fit(p);
  -- 지난 자리는 적어 둘 까닭이 없다
  p.gone := coalesce((select jsonb_object_agg(g.key, g.value) from jsonb_each(p.gone) g where (g.value #>> '{}')::bigint > public.plain_ms()), '{}');
  update public.player_plains x set party = p.party, hp = p.hp, pow = p.pow, bag = p.bag, items = p.items, rest = p.rest, fresh = p.fresh, offer = p.offer, nooks = p.nooks, gone = p.gone,
    region = p.region, cleared = p.cleared, beaten = p.beaten, wins = p.wins, losses = p.losses, lords = p.lords,
    run = p.run, run_spot = p.run_spot, run_status = p.run_status, run_state = p.run_state, run_moves = p.run_moves, run_gains = p.run_gains, updated_at = now()
    where x.player = p.player;
  return public.plain_view(p);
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
    'packs', (select jsonb_agg(jsonb_build_object('spot', s.id, 'lead', s.foes[1], 'foes', to_jsonb(s.foes), 'power', s.power,
      'grade', public.plain_grade((p.pow ->> 'might')::integer, s.id, s.power),
      'weak', s.id like '%:field:%' and (p.pow ->> 'might')::integer * 100 >= s.power * public.plain_setting('weak', 210)) order by s.sort) from public.content_plain_spots s where s.enabled and public.plain_region(split_part(s.id, ':', 1)) = any (lands)),
    'nooks', coalesce((select jsonb_object_agg(n.id, n.event) from public.content_plain_nooks n where n.enabled and public.plain_region(split_part(n.id, ':', 1)) = any (lands)), '{}'),
    'now', public.plain_ms())
    || case when cardinality(lands) > 1 then jsonb_build_object('regions', (select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'maps', to_jsonb(g.maps), 'entry', g.maps[1], 'rests', to_jsonb(g.rests)) order by g.sort)
      from public.content_plain_regions g where g.id = any (lands))) else '{}'::jsonb end;
end;
$$;

-- land: 갈 지역. null이면 지금 선 지역(마을이면 첫 지역). 입구에 서 있을 때는 그 지역만 된다
create or replace function public.plain_set_out(companions text[], land text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p public.player_plains := public.plain_enter(array['plains'] || public.plain_entries(), true);
  here text := public.plain_region((select x.map from public.profiles x where x.id = p.player));
  goal text := coalesce(land, here, (public.plain_lands(null))[1]);
begin
  if goal is distinct from coalesce(here, goal) or goal <> all (public.plain_lands(null)) or not public.plain_is_open(p, goal) then
    raise exception 'not open';
  end if;
  p.party := public.plain_two(companions);
  p.region := goal;
  p.items := public.plain_items();
  p.hp := '{}'; p.bag := '{}'; p.offer := '{}'; p.nooks := '{}'; p.rest := null; p.fresh := false;
  return public.plain_save(p);
end;
$$;

create or replace function public.plain_leave(companions text[])
returns jsonb language sql security definer set search_path = ''
as $$ select public.plain_set_out(companions, null); $$;

create or replace function public.plain_home()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p public.player_plains := public.plain_enter(array['plains'] || public.plain_entries(), true);
begin
  p.party := '{}'; p.hp := '{}'; p.items := '{}'; p.bag := '{}'; p.offer := '{}'; p.nooks := '{}'; p.rest := null; p.fresh := false;
  return public.plain_save(p);
end;
$$;

create or replace function public.plain_meet(spot text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p public.player_plains := public.plain_enter(array[split_part(plain_meet.spot, ':', 1)], false);
  c public.content_plain_spots%rowtype;
  r jsonb;
  talked text[];
  land text := public.plain_region(split_part(plain_meet.spot, ':', 1));
begin
  if p.run_status = 'on' then
    -- 같은 자리를 다시 부르면(응답을 못 받았을 때) 하던 전투를 돌려준다
    if p.run_spot is distinct from plain_meet.spot then
      raise exception 'in fight';
    end if;
    return jsonb_build_object('won', false, 'run', public.plain_run_view(p), 'rules', public.plain_rules(p.pow, land));
  end if;
  if cardinality(p.party) = 0 then
    raise exception 'not out';
  end if;
  if exists (select 1 from public.profiles x where x.id = p.player and x.hp <= 0) then
    raise exception 'player is down';
  end if;
  select * into c from public.content_plain_spots x where x.id = plain_meet.spot and x.enabled and land = any (public.plain_lands(null));
  if not found then
    raise exception 'no spot';
  end if;
  if coalesce((p.gone ->> c.id)::bigint, 0) > public.plain_ms() then
    raise exception 'gone';
  end if;
  if c.kind = 'boss' and not p.cleared ? land then
    raise exception 'no pass';
  end if;
  p.fresh := false;
  p.offer := '{}';
  if c.id like '%:field:%' and (p.pow ->> 'might')::integer * 100 >= c.power * public.plain_setting('weak', 210) then
    p.gone := p.gone || jsonb_build_object(c.id, public.plain_ms() + c.back_s * 1000::bigint);
    p.wins := p.wins + 1;
    return jsonb_build_object('won', true, 'me', public.plain_save(p));
  end if;
  r := public.plain_rules(p.pow, land);
  talked := array(select t.who from public.player_plain_tales t where t.player = p.player and t.day = public.plain_day());
  p.run := gen_random_uuid(); p.run_spot := c.id; p.run_status := 'on'; p.run_moves := '{}'; p.run_gains := '{}';
  -- 오늘 이야기한 사람은 원정의 쉼터에서처럼 방패를 얻고 시작한다
  p.run_state := public.plain_fight(r, c.id, p.party, 1 + floor(random() * 2147483645)::bigint,
    (select jsonb_object_agg(h.key, h.value || jsonb_build_object('bond', case when h.key = any (talked) then 1 else 0 end)) from jsonb_each(p.hp) h), p.bag) || jsonb_build_object('items', p.items);
  perform public.plain_save(p);
  return jsonb_build_object('won', false, 'run', public.plain_run_view(p), 'rules', r);
end;
$$;

create or replace function public.plain_moves(run uuid, after integer, picks text[])
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  who uuid := auth.uid();
  p public.player_plains%rowtype;
  c public.content_plain_spots%rowtype;
  had integer;
  known text[];
  more text[];
  s jsonb;
  npc text;
  land text;
begin
  if who is null then
    raise exception 'not signed in';
  end if;
  select * into p from public.player_plains x where x.player = who and x.run = plain_moves.run for update;
  if not found then
    raise exception 'no run';
  end if;
  if after is null or after < 0 or picks is null or array_ndims(picks) is distinct from 1 or cardinality(picks) > 80
    or exists (select 1 from unnest(picks) as q (v) where q.v is null or char_length(q.v) > 48) then
    raise exception 'bad move';
  end if;
  picks := array(select q.v from unnest(picks) with ordinality as q (v, n) order by q.n);
  had := cardinality(p.run_moves);
  known := p.run_moves[after + 1:after + cardinality(picks)];
  if after > had or picks[1:cardinality(known)] is distinct from known then
    raise exception 'out of step';
  end if;
  more := picks[cardinality(known) + 1:];
  if cardinality(more) = 0 then
    return jsonb_build_object('row', public.plain_run_view(p), 'me', case when p.run_status <> 'on' then public.plain_view(public.plain_fit(p)) end);
  end if;
  if p.run_status <> 'on' then
    raise exception 'run over';
  end if;
  if had + cardinality(more) > 2000 then
    raise exception 'too long';
  end if;
  s := public.trip_play(public.plain_rules(p.pow, public.plain_stay(p)), p.run_state, more);
  p.run_moves := p.run_moves || more;
  p.run_state := s;
  if s ->> 'phase' <> 'end' then
    update public.player_plains x set run_moves = p.run_moves, run_state = p.run_state, updated_at = now() where x.player = who;
    return jsonb_build_object('row', public.plain_run_view(p), 'me', null);
  end if;
  if (s ->> 'won')::boolean then
    select * into strict c from public.content_plain_spots x where x.id = p.run_spot;
    p.run_status := 'won';
    p.wins := p.wins + 1;
    p.gone := p.gone || jsonb_build_object(c.id, public.plain_ms() + c.back_s * 1000::bigint);
    p.items := coalesce(s -> 'items', p.items);
    land := public.plain_region(split_part(c.id, ':', 1));
    -- 처음 이긴 때를 적는다
    if c.id like '%:pass:%' then p.cleared := jsonb_build_object(land, now()) || p.cleared; end if;
    p.hp := (select jsonb_object_agg(h ->> 'id', jsonb_build_object('hp', h -> 'hp', 'max', h -> 'max') || case when h ? 'poison' then jsonb_build_object('poison', h -> 'poison') else '{}'::jsonb end) from jsonb_array_elements(s -> 'party') h);
    if c.kind = 'boss' then
      p.beaten := jsonb_build_object(land, now()) || p.beaten;
      p.lords := p.lords + 1;
      foreach npc in array p.party loop
        p.run_gains := p.run_gains || jsonb_build_object(npc, public.plain_gain(who, npc));
      end loop;
    end if;
  else
    -- 마지막에 쉰 곳에서 체력과 아이템이 찬 채 일어난다. 챙긴 것은 그대로다
    p.items := public.plain_items();
    p.run_status := 'lost';
    p.losses := p.losses + 1;
    p.hp := '{}';
  end if;
  s := public.plain_save(p);
  return jsonb_build_object('row', public.plain_run_view(p), 'me', s);
end;
$$;

create or replace function public.plain_rest(map text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p public.player_plains := public.plain_enter(array[plain_rest.map], true);
begin
  if plain_rest.map <> all (public.plain_rests()) then
    raise exception 'not here';
  end if;
  if cardinality(p.party) = 0 then
    raise exception 'not out';
  end if;
  -- 쉬고 나서 아무 일도 없었으면 그대로다(물건을 골라 둔 뒤 다시 불러도 잃지 않고, 셋을 다시 뽑지도 못한다)
  if p.rest is distinct from plain_rest.map or not p.fresh then
    p.rest := plain_rest.map; p.fresh := true; p.hp := '{}'; p.items := public.plain_items(); p.bag := '{}'; p.nooks := '{}';
    p.offer := public.plain_offer(p, '{}', 3);
  end if;
  return public.plain_save(p);
end;
$$;

create or replace function public.plain_take(gift text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p public.player_plains := public.plain_enter(public.plain_rests(), true);
begin
  if exists (select 1 from public.profiles x where x.id = p.player and x.map is distinct from p.rest) then
    raise exception 'not here';
  end if;
  if gift = any (p.offer) then
    p.bag := p.bag || gift;
    p.offer := '{}';
  elsif gift is null or gift <> all (p.bag) then
    raise exception 'no gift';
  end if;
  return public.plain_save(p);
end;
$$;

create or replace function public.plain_talk(who text, reply integer)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p public.player_plains := public.plain_enter(public.plain_rests(), true);
  heard text;
  gain integer := 0;
begin
  if exists (select 1 from public.profiles x where x.id = p.player and x.map is distinct from p.rest) then
    raise exception 'not here';
  end if;
  if who is null or who <> all (p.party) then
    raise exception 'bad party';
  end if;
  if reply is null or reply not in (0, 1) then
    raise exception 'bad reply';
  end if;
  if not exists (select 1 from public.player_plain_tales t where t.player = p.player and t.who = plain_talk.who and t.day = public.plain_day()) then
    heard := public.plain_tale(p, plain_talk.who);
    if heard is not null then
      insert into public.player_plain_tales as t (player, tale, who, reply, day) values (p.player, heard, plain_talk.who, plain_talk.reply, public.plain_day())
        on conflict on constraint player_plain_tales_pkey do update set times = t.times + 1, reply = excluded.reply, day = excluded.day;
      gain := public.plain_gain(p.player, plain_talk.who);
    end if;
  end if;
  return jsonb_build_object('me', public.plain_save(p), 'gain', gain);
end;
$$;

create or replace function public.plain_swap(companions text[])
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p public.player_plains := public.plain_enter(public.plain_rests(), true);
begin
  if exists (select 1 from public.profiles x where x.id = p.player and x.map is distinct from p.rest) then
    raise exception 'not here';
  end if;
  if cardinality(p.party) = 0 then
    raise exception 'not out';
  end if;
  p.party := public.plain_two(companions);
  if cardinality(p.offer) > 0 then
    p.offer := public.plain_offer(p, p.offer, 3);
  end if;
  return public.plain_save(p);
end;
$$;

create or replace function public.plain_nook(spot text, pick text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p public.player_plains := public.plain_enter(array[split_part(plain_nook.spot, ':', 1)], true);
  e public.content_trip_events%rowtype;
  hurt text;
  got text;
  n integer;
begin
  if cardinality(p.party) = 0 then
    raise exception 'not out';
  end if;
  if pick is null or pick not in ('a', 'b') then
    raise exception 'bad move';
  end if;
  select v.* into e from public.content_plain_nooks k join public.content_trip_events v on v.id = k.event where k.id = plain_nook.spot and k.enabled
    and public.plain_region(split_part(k.id, ':', 1)) = any (public.plain_lands(null));
  if not found then
    raise exception 'no spot';
  end if;
  if plain_nook.spot = any (p.nooks) then
    raise exception 'gone';
  end if;
  p.nooks := p.nooks || plain_nook.spot;
  p.fresh := false;
  p.offer := '{}';
  if pick = 'a' then
    hurt := (array['me'] || p.party)[1 + floor(random() * 3)::integer];
    n := least((e.hurt * (p.pow -> hurt ->> 'hp')::integer + 50) / 100, (p.hp -> hurt ->> 'hp')::integer - 1);
    p.hp := jsonb_set(p.hp, array[hurt, 'hp'], to_jsonb((p.hp -> hurt ->> 'hp')::integer - n));
    got := (public.plain_offer(p, '{}', 1))[1];
    if got is not null then
      p.bag := p.bag || got;
    end if;
    n := -n;
  else
    n := (e.heal * (p.pow -> 'me' ->> 'hp')::integer + 50) / 100;
    p.hp := (select jsonb_object_agg(h.key, h.value || jsonb_build_object('hp', least((h.value ->> 'max')::integer, (h.value ->> 'hp')::integer + n))) from jsonb_each(p.hp) h);
  end if;
  return jsonb_build_object('me', public.plain_save(p), 'who', hurt, 'n', n, 'gift', got);
end;
$$;

do $do$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'plain\_%' or p.proname in ('trip_play', 'trip_words', 'trip_rules')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end;
$do$;
grant execute on function public.plain_open(), public.plain_leave(text[]), public.plain_set_out(text[], text), public.plain_meet(text), public.plain_moves(uuid, integer, text[]), public.plain_rest(text),
  public.plain_take(text), public.plain_talk(text, integer), public.plain_swap(text[]), public.plain_nook(text, text), public.plain_home() to authenticated;

notify pgrst, 'reload schema';
commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select array_agg(g.id order by g.sort) = array['plain', 'marsh'] and bool_and(g.enabled) filter (where g.id = 'plain') from public.content_plain_regions g) as "지역_둘",
  (select count(*) = 49 and count(*) filter (where s.id like '%:field:%') = 46 and count(*) filter (where s.kind = 'elite' and s.id like '%:pass:%') = 2 and count(*) filter (where s.kind = 'boss' and s.id like '%:court:0') = 1 and min(s.sort) > 44
    from public.content_plain_spots s where public.plain_region(split_part(s.id, ':', 1)) = 'marsh') as "둘째_자리_마흔아홉",
  (select count(*) = 44 and max(s.sort) = 44 from public.content_plain_spots s where public.plain_region(split_part(s.id, ':', 1)) = 'plain') as "첫째_자리_그대로",
  (select bool_and(f.region = public.plain_region(split_part(s.id, ':', 1))) from public.content_plain_spots s cross join lateral unnest(s.foes) as x (id) left join public.content_trip_foes f on f.id = x.id) as "무리의_적이_그_지역_것",
  (select count(*) = 0 from (select s.id from public.content_plain_spots s cross join lateral unnest(s.foes) as x (id) join public.content_trip_foes f on f.id = x.id
    where s.id like '%:field:%' group by s.id having count(distinct f.traits ? 'water') > 1) q) as "들의_무리는_물이나_땅_한쪽",
  (select count(*) = 12 from public.content_trip_foes f where f.region = 'marsh') as "적_열둘",
  (select count(*) = 3 from public.content_plain_nooks n join public.content_trip_events e on e.id = n.event where e.region = 'marsh' and public.plain_region(split_part(n.id, ':', 1)) = 'marsh') as "낯선_곳_셋",
  (select count(*) = 12 and count(*) filter (where t.after_lord) = 6 and count(distinct t.who) = 6 from public.content_trip_tales t where t.region = 'marsh') as "이야기_열둘",
  (select count(*) = 6 from public.content_trip_lines l where l.region = 'marsh' and l.slot = 'boss') as "한마디_여섯",
  (select count(*) = 11 from jsonb_object_keys(public.trip_rules() -> 'foes')) and jsonb_array_length(public.trip_rules() -> 'events') = 6 as "전의_창에는_첫_지역만",
  (select bool_and(jsonb_array_length(e.value) = 4) and count(*) = 6 from jsonb_each(public.trip_words() -> 'tales') e) as "전의_창에는_이야기_넷씩",
  not exists (select 1 from public.player_plains p where (p.passed and not p.cleared ? 'plain') or (p.opened_at is not null and not p.beaten ? 'plain')) as "전의_기록_옮김",
  (select p.prosrc like '%h_po%' and p.prosrc like '%e_under%' and p.prosrc like '%e_droop%' from pg_proc p where p.oid = 'public.trip_play(jsonb,jsonb,text[])'::regprocedure) as "전투_셈_바뀜",
  to_regprocedure('public.plain_tale(uuid,text,boolean)') is null as "옛_함수_없음",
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
