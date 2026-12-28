-- 갈림길 한 판의 일곱째 지역(2026-12-28): 전투의 새 규칙 셋과 값, 글, 갈림길의 층과 무리와 맵을 넣는다. 지역은 꺼진 채 들어간다.
-- 하는 일
--   1. trip_play, trip_stars(새 함수): 별자리(steps의 star), 떨어지는 별(comet), 되감기(rewind). 앞의 지역의 적과 자리에는 그 값이 없어 전투가 전과 같다(src/game/tripRules.ts와 같은 셈)
--   2. run_rules: 설정 plain.star_<지역>이 있는 지역의 판에만 steps에 star를, cfg에 one, three, often, far, swerve를, 그리고 acts(기술마다의 명령)를 붙인다. 다른 지역의 답은 이 지역이 꺼져 있든 켜져 있든 전과 같다
--   3. 새 표 content_trip_acts(기술마다의 명령). content_plain_regions 한 줄, 적 열셋, 자리 하나(걷는 맵이 없다. 갈림길이 지역의 값을 찾는 데 쓴다), 이야기 셋과 열둘, 한마디 여섯, 설정 6
--   4. 갈림길: 층 여덟, 무리 스물, 맵 열하나, 장치 둘, 기준 힘
--
-- ⚠ 배포 순서: 20270127100000_cloud_trip.sql → 이 파일. 화면보다 먼저 넣어도 된다.
-- ⚠ 다시 실행해도 된다. 이미 있는 줄은 그대로 둔다. 전체가 한 트랜잭션이다. 플레이어의 기록은 건드리지 않는다.
-- ⚠ 켜기(화면을 배포한 뒤): update public.content_plain_regions set enabled = true, run = true where id = 'star';  (끄기는 둘 다 false. 하던 판은 끝까지 간다)
-- ⚠ 되돌리기: open-sql/rollback/20270128100000_star_trip_rollback.sql. 확인만: 20270128100000_star_trip_check.sql.txt

begin;
set local lock_timeout = '5s';
-- 관리 화면에서 같은 내용을 고치는 것만 기다리게 한다. 여정을 하는 사람은 이 표들을 읽기만 하므로 서로 기다리지 않는다
lock table public.content_trip_foes, public.content_trip_events, public.content_plain_spots, public.content_trip_tales, public.content_trip_lines in share row exclusive mode;

-- 1. 내용
create table if not exists public.content_trip_acts (
  id text primary key references public.content_trip_skills (id),
  act text not null check (act in ('attack', 'skill', 'guard')),
  updated_at timestamptz not null default now()
);
comment on table public.content_trip_acts is '기술마다의 명령(공격, 스킬, 방어). 별자리의 별을 켜는 데 쓴다. 화면의 src/play/trip/kit.ts SKILLS와 같은 짝이어야 한다';
alter table public.content_trip_acts enable row level security;
revoke all on public.content_trip_acts from public, anon, authenticated;
create or replace trigger content_touch before update on public.content_trip_acts for each row execute function public.content_touch('id');
insert into public.content_trip_acts (id, act) values ('cut', 'attack'), ('flurry', 'skill'), ('stand', 'guard'), ('pour', 'attack'), ('shot', 'skill'), ('cup', 'guard'), ('hammer', 'attack'), ('forge', 'skill'), ('anvil', 'guard'), ('point', 'attack'), ('dose', 'skill'), ('aid', 'guard'), ('ray', 'attack'), ('meteor', 'skill'), ('chart', 'guard'), ('pick', 'attack'), ('rope', 'skill'), ('gale', 'guard'), ('pan', 'attack'), ('flame', 'skill'), ('meal', 'guard')
on conflict (id) do nothing;

insert into public.content_plain_regions (id, name, maps, rests, needs, sort, enabled, run, run_might) values
  ('star', '별 하늘', '{stargate}', '{}', 'cloud', 7, false, false, 450)
on conflict (id) do nothing;
comment on column public.content_trip_foes.moves is 't: hit 한 사람, big 큰 공격(brk 끊기 점수), all 모두, guard 방패(shield), up 힘(n), dive 잠기기, cheer 다른 적들의 힘(n), mend 자기 회복(n, all이면 적 모두), thorn 가시(n 되받는 피해), call 쓰러진 kin을 최대 체력의 n%로 일으킴(없으면 자기 힘 up), gale 다음 차례를 맞바람으로(이미 그렇다면 자기 힘 up), harden 껍질을 다시 두름(아직 있으면 자기 힘 up), veil 장막을 다시 두름(all이면 다른 적 모두에게도, 두를 데가 없으면 자기 힘 up), rain 비(우리 모두가 젖음, all이면 적들도), drum 다른 적들의 힘(n)과 충전(fill칸, 혼자면 자기 힘만), comet 별 부르기(dmg, 하늘에 이미 있으면 up만큼 힘), rewind 되감기(brk 끊기 칸, ally면 제 편을, 혼자면 up만큼 힘). dmg 피해, hits 번, poison 막지 못하면 쌓이는 독, sap 막지 못하면 다음 공격에서 빠지는 힘, bind 막지 못하면 묶임, wet 맞으면 젖음, volt 번개(젖은 사람에게 더 듦), seek 젖은 사람을 노림';

insert into public.content_trip_foes (id, name, hp, starts, moves, traits, region) values
  ('gnawer', '별 갉는 벌레', 51, 2, '[{"t":"hit","dmg":8,"hits":2,"sap":3},{"t":"hit","dmg":6,"hits":3,"sap":3}]', '{}', 'star'),
  ('panther', '밤하늘 표범', 49, 2, '[{"t":"hit","dmg":9,"hits":2},{"t":"big","dmg":36,"brk":3}]', '{}', 'star'),
  ('domecrab', '돔 진 게', 58, 2, '[{"t":"guard","shield":13},{"t":"hit","dmg":22,"hits":1},{"t":"hit","dmg":8,"hits":2}]', '{}', 'star'),
  ('ringeye', '고리 눈', 53, 2, '[{"t":"all","dmg":10},{"t":"rewind","brk":7},{"t":"hit","dmg":17,"hits":1},{"t":"hit","dmg":8,"hits":2}]', '{}', 'star'),
  ('diver', '별바다 잠수부', 55, 2, '[{"t":"hit","dmg":20,"hits":1},{"t":"guard","shield":11},{"t":"hit","dmg":9,"hits":2}]', '{}', 'star'),
  ('hourkeeper', '모래시계지기', 52, 1, '[{"t":"rewind","brk":9,"ally":true,"up":4},{"t":"cheer","n":4},{"t":"hit","dmg":13,"hits":1},{"t":"hit","dmg":7,"hits":2}]', '{}', 'star'),
  ('starcaller', '별 부르는 자', 46, 1, '[{"t":"comet","dmg":14,"up":4},{"t":"hit","dmg":15,"hits":1}]', '{}', 'star'),
  ('moonhare', '달방아꾼', 57, 2, '[{"t":"hit","dmg":13,"hits":1},{"t":"big","dmg":38,"brk":3}]', '{}', 'star'),
  ('weigher', '저울 든 자', 46, 2, '[{"t":"all","dmg":8,"sap":3},{"t":"mend","n":8,"all":true},{"t":"hit","dmg":14,"hits":1}]', '{}', 'star'),
  ('cometbird', '꼬리별 새', 48, 2, '[{"t":"all","dmg":10},{"t":"comet","dmg":12,"up":3}]', '{}', 'star'),
  ('armillar', '천구의 파수꾼', 170, 1, '[{"t":"hit","dmg":16,"hits":2},{"t":"guard","shield":14},{"t":"rewind","brk":8},{"t":"big","dmg":44,"brk":4}]', '{}', 'star'),
  ('gemini', '쌍둥이 별', 164, 2, '[{"t":"hit","dmg":9,"hits":3},{"t":"comet","dmg":17,"up":4},{"t":"hit","dmg":15,"hits":2}]', '{}', 'star'),
  ('centaur', '켄타우로스 군주', 300, 1, '[{"t":"comet","dmg":19,"up":5},{"t":"hit","dmg":15,"hits":2},{"t":"rewind","brk":9},{"t":"big","dmg":46,"brk":5}]', '{}', 'star')
on conflict (id) do nothing;

insert into public.content_plain_spots (id, kind, foes, power, back_s, sort) values
  ('stargate:court:0', 'boss', '{centaur}', 410, 10800, 241)
on conflict (id) do nothing;

insert into public.content_settings (key, value, min_value, max_value, enabled, note) values
  ('plain.star_star', 6, 0, 1000, true, '별 하늘의 별빛 피해(별 둘을 이었을 때, 내 힘을 곱하기 전). 0이면 별자리가 없다'),
  ('plain.star_one', 60, 0, 300, true, '별 하나를 이은 별빛(둘을 이은 것의 백분율)'),
  ('plain.star_three', 170, 0, 500, true, '별 셋을 이은 별빛(둘을 이은 것의 백분율)'),
  ('plain.star_often', 25, 0, 100, true, '셋이 서 있을 때 별 셋짜리가 뜨는 백분율'),
  ('plain.star_far', 2, 1, 9, true, '부른 별이 떨어지기까지의 차례'),
  ('plain.star_swerve', 100, 0, 500, true, '튼 별이 적에게 주는 피해(우리가 받을 피해의 백분율)')
on conflict (key) do nothing;

insert into public.content_trip_events (id, say_yo, say_sida, a, b, got, passed, sort, region) values
  ('oldscope', '망원경이 혼자 남아 있어요. 받침 안쪽에 꾸러미가 끼어 있네요.', '망원경이 혼자 남아 있습니다. 받침 안쪽에 꾸러미가 끼어 있군요.', '받침을 들어 올린다', '지나간다', '받침이 내려앉으며 손가락이 눌렸다. 꾸러미는 빼냈다.', '받침에 기대어 렌즈에 비친 하늘을 보았다.', 22, 'star'),
  ('fallenstar', '별이 돌바닥에 박혀 있어요. 아직 식지 않았고, 옆에 가방이 하나 놓여 있네요.', '별이 돌바닥에 박혀 있습니다. 아직 식지 않았고, 옆에 가방이 하나 놓여 있군요.', '가방을 집는다', '지나간다', '열기에 손등을 데었다. 가방 안은 타지 않았다.', '조금 떨어져 앉아 언 손을 녹였다.', 23, 'star'),
  ('stardesk', '누가 별을 적던 책상이에요. 장부가 펼쳐져 있고 잉크도 마르지 않았네요. 서랍 하나는 닫혀 있어요.', '누가 별을 적던 책상입니다. 장부가 펼쳐져 있고 잉크도 마르지 않았군요. 서랍 하나는 닫혀 있습니다.', '서랍을 당긴다', '지나간다', '서랍이 한꺼번에 빠져 무릎에 부딪쳤다. 안에는 꾸러미가 있었다.', '의자에 앉아 적힌 이름을 몇 줄 읽었다.', 24, 'star')
on conflict (id) do nothing;

insert into public.content_trip_lines (id, who, slot, text, region) values
  ('barista.boss.star', 'barista', 'boss', '하늘이 갑자기 어두워졌어요. 손 놓지 말아요.', 'star'),
  ('smith.boss.star', 'smith', 'boss', '활로 쓰는 저 고리, 한 사람이 들 무게가 아닙니다. 조심하시지요.', 'star'),
  ('doctor.boss.star', 'doctor', 'boss', '해가 가려지니 숨소리가 크게 들리는군요. 제 뒤로 오십시오.', 'star'),
  ('stargazer.boss.star', 'stargazer', 'boss', '별자리는 늘 멀리 있는 줄 알았네요. 이쪽을 보고 있어요.', 'star'),
  ('explorer.boss.star', 'explorer', 'boss', '하늘 끝까지 왔거든요. 여기서 돌아갈 수는 없죠.', 'star'),
  ('chef.boss.star', 'chef', 'boss', '저 화살은 한 대도 맞으면 안 되는 법이에요. 가까이 있어 봐요.', 'star')
on conflict (id) do nothing;

insert into public.content_trip_tales (id, who, seq, hearts, after_lord, say, replies, region) values
  ('barista.17', 'barista', 17, 0, false, '담요가 두 장인데 한 장은 제 무릎에 있고, 한 장은 아직 접혀 있어요. 추위 많이 타요?', '[{"t":"조금요.","mood":"smile","a":"그럼 이거 덮어요. 끝자락은 제가 잡고 있을게요. 자꾸 흘러내리거든요."},{"t":"한 장이면 되지 않아요?","mood":"fond","a":"그 말을 제가 먼저 할까 말까 하고 있었어요. 이쪽으로 와요."}]', 'star'),
  ('barista.18', 'barista', 18, 0, true, '그날 돌아오는 길에 별로 말을 안 했잖아요. 저는 그게 좋았어요. 그때 무슨 생각 했어요?', '[{"t":"벌써 다 왔나 싶었어요.","mood":"fond","a":"저도요. 그래서 마지막 모퉁이에서 일부러 천천히 걸었어요."},{"t":"배고프다고 생각했어요.","mood":"smile","a":"솔직해서 좋네요. 오늘은 뭐 먹을지부터 정하고 걸어요."}]', 'star'),
  ('smith.17', 'smith', 17, 0, false, '이 돔을 받치던 못은 손으로 하나씩 두드려 만든 것입니다. 오래 남을 줄 알고 만들었겠지요. 오래 간직하시는 물건이 있으십니까?', '[{"t":"하나 있어요.","mood":"smile","a":"그렇습니까. 고장 나면 가져오십시오. 고치는 동안 그 이야기를 듣고 싶습니다."},{"t":"이제 만들고 싶어요.","mood":"fond","a":"그렇습니까. 그럼 제가 만들어도 되겠습니까? 오래가는 것으로 하겠습니다."}]', 'star'),
  ('smith.18', 'smith', 18, 0, true, '부서진 고리의 놋쇠를 조금 얻어 와서 단추를 깎았습니다. 외투의 둘째 단추가 헐거우시더군요.', '[{"t":"그걸 보셨어요?","mood":"fond","a":"예. 마주 서면 눈이 가는 자리입니다. 달아 드릴 테니 잠시 가만히 계십시오."},{"t":"제가 달 수 있어요.","mood":"smile","a":"그렇습니까. 그럼 실은 제가 골라 두겠습니다. 푸른색이 어울리실 겁니다."}]', 'star'),
  ('doctor.17', 'doctor', 17, 0, false, '책 더미에 환자 기록이 한 권 섞여 있더군요. 밤마다 잠을 못 이룬다고 적혀 있었습니다. 요즘 잠은 잘 주무십니까?', '[{"t":"잘 자요.","mood":"smile","a":"다행입니다. 제가 여쭤볼 핑계가 하나 줄었군요."},{"t":"생각이 많아서 늦게 자요.","mood":"fond","a":"그렇군요. 다음에는 그 생각을 저에게 나누어 주십시오. 늦은 시간도 괜찮습니다."}]', 'star'),
  ('doctor.18', 'doctor', 18, 0, true, '해가 가려졌을 때 맥을 짚어 드리려고 손목을 잡았는데, 제 맥이 더 빨랐습니다.', '[{"t":"무서우셨어요?","mood":"fond","a":"아닙니다. 무서워서 뛴 것이 아니라는 것쯤은 의사니까 압니다."},{"t":"지금은 괜찮으세요?","mood":"smile","a":"조금 전까지는 괜찮았습니다. 다시 재 보시겠습니까?"}]', 'star'),
  ('stargazer.17', 'stargazer', 17, 0, false, '여기 있던 사람들은 별이 꺼지면 장부에서 이름을 지우지 않고 옆에 날짜를 적었네요. 마지막까지 봐 줬다는 뜻 같더라고요. 저도 어릴 때부터 매일 보던 별이 하나 있었는데, 어느 날 안 보였어요.', '[{"t":"이름이 뭐였어요?","mood":"smile","a":"이름을 몰라서 그림에도 점만 찍어 뒀네요. 오늘 장부에서 찾았어요. 같이 읽어 줄래요? 혼자 부르기는 아까워서요."},{"t":"많이 슬펐겠어요.","mood":"fond","a":"그때는 말할 사람이 없었네요. 지금은 이렇게 말하고 있고요. 그래서 오늘은 별보다 옆을 더 오래 봤어요."}]', 'star'),
  ('stargazer.18', 'stargazer', 18, 0, true, '별지도에 빈자리가 하나 있었잖아요. 돌아와서 며칠 들여다보다가 알았네요. 별이 꺼진 자리가 아니라, 다음에 찾을 사람 몫으로 비워 둔 자리였어요. 이름을 하나 적었는데, 보여 줘도 돼요?', '[{"t":"제 이름이에요?","mood":"fond","a":"네. 별을 보면 이름부터 궁금했는데, 이번에는 이름이 먼저였네요. 이제 하늘이 흐린 날에도 볼 게 있어요."},{"t":"같이 찾으러 가요.","mood":"smile","a":"그 말이 듣고 싶었나 봐요. 그럼 이름은 연필로 적어 둘게요. 찾는 날 둘이서 잉크로 다시 써요."}]', 'star'),
  ('explorer.17', 'explorer', 17, 0, false, '돔 틈으로 별이 딱 한 줄만 보이거든요. 누우면 더 보일 것 같은데, 바닥이 좁아서 어깨가 닿겠죠. 괜찮아요?', '[{"t":"괜찮아요.","mood":"fond","a":"그럼 왼쪽은 비워 둘게요. 사실 별은 앉아서도 보였거든요."},{"t":"먼저 누워 봐요.","mood":"smile","a":"좋죠. 자리가 편한지 제가 먼저 볼게요. 돌은 치워 둘 테니 천천히 와요."}]', 'star'),
  ('explorer.18', 'explorer', 18, 0, true, '하늘 끝에 다녀왔더니 다음에 갈 곳이 안 떠오르거든요. 이런 적은 처음이죠. 가고 싶은 데 있어요?', '[{"t":"멀지 않은 곳이요.","mood":"smile","a":"그럼 걸어서 가죠. 짧은 길은 일부러 돌아가면 되거든요."},{"t":"어디든 데려가 줘요.","mood":"fond","a":"그 말 들으니까 열 군데는 떠올랐거든요. 하루에 하나씩만 말해 줄게요."}]', 'star'),
  ('chef.17', 'chef', 17, 0, false, '별을 적는 사람들도 밤참은 챙겨 먹었나 봐요. 화덕에 그을음이 두껍거든요. 밤에 배고프면 뭐가 제일 생각나요?', '[{"t":"따뜻한 죽이요.","mood":"smile","a":"속을 아는 사람이네요. 쌀은 늘 있으니까 늦은 밤에도 문 두드려 봐요."},{"t":"같이 먹을 사람이요.","mood":"fond","a":"그건 제가 제일 빨리 차릴 수 있는 법이에요. 지금도 앞에 있잖아요."}]', 'star'),
  ('chef.18', 'chef', 18, 0, true, '돌아온 날부터 그릇을 두 개씩 꺼내고 있어요. 하나를 도로 넣으려다가 그냥 뒀어요.', '[{"t":"제 그릇이에요?","mood":"fond","a":"맞아요. 주인이 있는 그릇은 비워 두는 게 아닌 법이에요. 앉아 봐요, 금방 돼요."},{"t":"손님이 많아요?","mood":"smile","a":"한 사람이요. 자주 안 와서 탈이지만요. 오늘은 왔으니까 됐어요."}]', 'star')
on conflict (id) do nothing;

-- 2. 갈림길
insert into public.content_run_tricks (id, energy, foe_hp) values ('tail', 1, 100), ('orrery', 0, 90)
on conflict (id) do nothing;

insert into public.content_run_floors (id, region, floor, fight, elite, rest, odd, power, elite_power) values
  ('star:1', 'star', 1, 1, 0, 0, 0, 327, 387),
  ('star:2', 'star', 2, 5, 0, 0, 4, 355, 387),
  ('star:3', 'star', 3, 5, 0, 2, 3, 387, 387),
  ('star:4', 'star', 4, 4, 3, 0, 2, 411, 387),
  ('star:5', 'star', 5, 4, 2, 3, 1, 438, 411),
  ('star:6', 'star', 6, 4, 3, 0, 2, 461, 438),
  ('star:7', 'star', 7, 4, 3, 0, 1, 481, 457),
  ('star:8', 'star', 8, 0, 0, 0, 0, 394, 457)
on conflict (id) do nothing;

insert into public.content_run_packs (id, region, kind, foes, low, high, sort) values
  ('star:a1', 'star', 'fight', '{gnawer}', 1, 2, 601),
  ('star:a2', 'star', 'fight', '{diver}', 1, 2, 602),
  ('star:a3', 'star', 'fight', '{panther}', 1, 2, 603),
  ('star:a4', 'star', 'fight', '{domecrab}', 1, 2, 604),
  ('star:a5', 'star', 'fight', '{ringeye}', 1, 2, 605),
  ('star:b1', 'star', 'fight', '{ringeye,starcaller}', 2, 5, 606),
  ('star:b2', 'star', 'fight', '{panther,ringeye}', 2, 5, 607),
  ('star:b3', 'star', 'fight', '{diver,cometbird}', 2, 5, 608),
  ('star:b4', 'star', 'fight', '{domecrab,ringeye}', 3, 6, 609),
  ('star:b5', 'star', 'fight', '{moonhare,hourkeeper}', 3, 6, 610),
  ('star:b6', 'star', 'fight', '{cometbird,hourkeeper}', 3, 7, 611),
  ('star:b7', 'star', 'fight', '{ringeye,diver}', 3, 7, 612),
  ('star:c1', 'star', 'fight', '{gnawer,ringeye}', 5, 7, 613),
  ('star:c2', 'star', 'fight', '{panther,hourkeeper}', 5, 7, 614),
  ('star:c3', 'star', 'fight', '{moonhare,cometbird}', 5, 7, 615),
  ('star:c4', 'star', 'fight', '{weigher,ringeye}', 5, 7, 616),
  ('star:c5', 'star', 'fight', '{gnawer,diver,hourkeeper}', 5, 7, 617),
  ('star:e1', 'star', 'elite', '{armillar,hourkeeper}', 4, 7, 618),
  ('star:e2', 'star', 'elite', '{gemini}', 4, 7, 619),
  ('star:l1', 'star', 'boss', '{centaur,hourkeeper}', 8, 8, 620)
on conflict (id) do nothing;

-- 무리마다의 힘(재 보고 맞춤). 관리 화면에서 고친 줄은 그대로 둔다
update public.content_run_packs p set power = v.n from (values ('star:c5', 70), ('star:e1', 89), ('star:l1', 94)) as v (id, n) where p.id = v.id and p.power = 100;

insert into public.content_run_maps (id, region, kind, trick, chests, events, sort) values
  ('starrun_steps', 'star', 'fight', 'tail', '{}', '{}', 601),
  ('starrun_mere', 'star', 'fight', 'tail', '{}', '{}', 602),
  ('starrun_ring', 'star', 'fight', 'tail', '{}', '{}', 603),
  ('starrun_orrery', 'star', 'elite', 'orrery', '{}', '{}', 604),
  ('starrun_camp', 'star', 'rest', null, '{}', '{}', 605),
  ('starrun_leap', 'star', 'chest', null, '{plain,lucky}', '{}', 606),
  ('starrun_chart', 'star', 'chest', null, '{plain,lucky}', '{}', 607),
  ('starrun_scope', 'star', 'odd', null, '{}', '{oldscope}', 608),
  ('starrun_fallen', 'star', 'odd', null, '{}', '{fallenstar}', 609),
  ('starrun_desk', 'star', 'odd', null, '{}', '{stardesk}', 610),
  ('starrun_zenith', 'star', 'boss', null, '{}', '{}', 611)
on conflict (id) do nothing;

-- 3. 함수(전의 본문에서 더한 곳만 다르다)
-- 이번 차례에 뜰 수 있는 별자리(명령의 이름을 쉼표로 이은 것)를 차례대로. 서 있는 사람(ups)이 저마다 한 번씩 움직여 이 기력으로 순서대로 다 할 수 있는 것이고, 한 가지 명령으로만 된 것은 뺀다(tripRules.ts의 constellation과 같은 셈)
create or replace function public.trip_stars(r jsonb, gifts text[], ups text[], bound text[], energy integer, n integer)
returns text[] language sql immutable set search_path = ''
as $$
  with t as materialized (
    select h.id as w, array_position(array['attack', 'skill', 'guard'], r -> 'acts' ->> k.id) - 1 as a, (r -> 'skills' -> k.id ->> 'energy')::integer as g,
      coalesce((select (x.v -> 'patch' ->> 'cost')::integer from jsonb_array_elements(r -> 'gifts') as x (v) where x.v ->> 'skill' = k.id and x.v -> 'patch' ? 'cost' and x.v ->> 'id' = any (gifts)
        order by array_position(gifts, x.v ->> 'id') desc limit 1), (r -> 'skills' -> k.id ->> 'cost')::integer) + case when h.id = any (bound) then 1 else 0 end as c
    from unnest(ups) as h (id), jsonb_array_elements_text(r -> 'heroes' -> h.id -> 'skills') as k (id)
  ), can as (
    select x.a as code from t x where n = 1 and x.c <= energy
    union select x.a * 3 + y.a from t x join t y on y.w <> x.w where n = 2 and x.a <> y.a and x.c <= energy and y.c <= energy - x.c + x.g
    union select x.a * 9 + y.a * 3 + z.a from t x join t y on y.w <> x.w join t z on z.w <> x.w and z.w <> y.w
      where n = 3 and not (x.a = y.a and y.a = z.a) and x.c <= energy and y.c <= energy - x.c + x.g and z.c <= energy - x.c + x.g - y.c + y.g
  )
  select coalesce(array_agg((select string_agg((array['attack', 'skill', 'guard'])[1 + q.code / (3 ^ (n - d))::integer % 3], ',' order by d) from generate_series(1, n) as d) order by q.code), '{}') from can q;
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
  e_wet integer[]; e_charge integer[]; e_open boolean[]; e_was integer[];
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
        array_agg(coalesce((x.v ->> 'wet')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'charge')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'open')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'was')::integer, 0) order by x.n)
      into e_kind, e_hp, e_max, e_sh, e_burn, e_mark, e_weak, e_up, e_turn, e_move, e_dmg, e_at, e_brk, e_broken, e_under, e_droop, e_thorn, e_air, e_fell, e_crust, e_veil, e_whole, e_born, e_glow, e_wet, e_charge, e_open, e_was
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
          if m ->> 't' = 'comet' then
            -- 별을 부른다. 이번 차례의 끝에 하나 주므로 하나 더 적어 둔다
            sky_by := i - 1; sky_n := n; sky_in := c_far + 1;
            friends := '{}';
          elsif m ->> 't' = 'all' then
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
        e_wet := e_wet || 0; e_charge := e_charge || 0; e_open := e_open || false; e_was := e_was || 0;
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
      e_mark := array_fill(false, array[n]); e_broken := e_mark; e_under := e_mark; e_droop := e_sh; e_thorn := e_sh; e_air := e_sh; e_fell := e_mark; e_crust := e_sh; e_born := e_mark; e_glow := e_sh; e_wet := e_sh; e_charge := e_sh; e_open := e_mark; e_was := e_sh;
      f_stars := null; f_lit := 0; sky_in := 0;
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
        e_brk[i] := case when m ->> 't' in ('big', 'rewind') then coalesce((m ->> 'brk')::integer, 0) else 0 end;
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
          || case when e_wet[g.i] > 0 then jsonb_build_object('wet', e_wet[g.i]) else '{}'::jsonb end || case when e_charge[g.i] > 0 then jsonb_build_object('charge', e_charge[g.i]) else '{}'::jsonb end || case when e_open[g.i] then '{"open": true}'::jsonb else '{}'::jsonb end || case when e_was[g.i] > 0 then jsonb_build_object('was', e_was[g.i]) else '{}'::jsonb end order by g.i)
        from generate_subscripts(e_hp, 1) as g (i))) || case when f_used then '{"used": true}'::jsonb else '{}'::jsonb end
      || case when f_wind is not null then jsonb_build_object('wind', f_wind) else '{}'::jsonb end
      || case when f_bolt is not null then jsonb_build_object('bolt', f_bolt) else '{}'::jsonb end || case when f_held then '{"held": true}'::jsonb else '{}'::jsonb end
      || case when f_stars is not null then jsonb_build_object('stars', to_jsonb(f_stars)) else '{}'::jsonb end || case when f_lit > 0 then jsonb_build_object('lit', f_lit) else '{}'::jsonb end
      || case when sky_in > 0 then jsonb_build_object('comet', jsonb_build_object('by', sky_by, 'n', sky_n, 'in', sky_in)) else '{}'::jsonb end end)
    || case when items is null then '{}'::jsonb else jsonb_build_object('items', items) end;
end;
$$;

create or replace function public.run_rules(pow jsonb, land text, node jsonb)
returns jsonb language plpgsql stable set search_path = ''
as $$
#variable_conflict use_variable
declare
  r jsonb := public.plain_rules(pow, land);
  gifts jsonb := '[]';
  e public.content_run_gifts%rowtype;
  f record;
  was jsonb; one jsonb; said text;
  a integer; h integer; b integer;
  power integer; base integer;
  -- 별자리가 뜨는 지역(설정 plain.star_<지역>)인지: 별 둘을 이은 별빛의 피해(내 힘을 곱하기 전)
  star integer := public.plain_setting('star_' || land, 0);
begin
  for e in select * from public.content_run_gifts x where x.enabled order by x.sort loop
    was := r -> 'skills' -> e.skill;
    a := (pow -> coalesce(was ->> 'who', 'me') ->> 'atk')::integer; h := (pow -> coalesce(was ->> 'who', 'me') ->> 'hp')::integer;
    one := e.patch; said := e.text;
    for f in select k.key, k.value from jsonb_each_text(e.patch) k loop
      -- plain_rules가 물건에 힘을 곱하는 것과 같다
      b := case when f.key = 'burn' then (100 + a) / 2 when f.key in ('dmg', 'vs_burn', 'boost') then a
        when f.key in ('heal', 'shield', 'after_heal', 'start_shield', 'break_shield', 'all_shield', 'max_hp') then h end;
      if b is not null then one := one || jsonb_build_object(f.key, (f.value::integer * b + 50) / 100); end if;
      said := replace(replace(said, '{' || f.key || '}', one ->> f.key), '{was.' || f.key || '}', coalesce(was ->> f.key, ''));
    end loop;
    gifts := gifts || jsonb_build_array(jsonb_build_object('id', e.id, 'who', e.who, 'name', e.name, 'text', said, 'skill', e.skill, 'patch', one, 'fine', true));
  end loop;
  if node ? 'foes' then
    select case when node ->> 'kind' = 'elite' then x.elite_power else x.power end into strict power from public.content_run_floors x where x.region = land and x.floor = (node ->> 'floor')::integer;
    -- 무리마다의 힘(content_run_packs의 power, 백분율)
    power := (power * coalesce((select p.power from public.content_run_packs p where p.region = land and p.kind = node ->> 'kind' and to_jsonb(p.foes) = node -> 'foes' order by p.sort limit 1), 100) + 50) / 100;
    -- 지역의 기준 힘(run_might)보다 는 비율만큼 따라 오른다. 기준이 100인 첫 지역은 전과 같은 셈이다
    select g.run_might into strict base from public.content_plain_regions g where g.id = land;
    power := (power * (100 + greatest(0, coalesce((pow ->> 'might')::integer, 100) - base) * public.run_setting('follow', 0) / base) + 50) / 100;
  end if;
  return r || jsonb_build_object('gifts', (r -> 'gifts') || gifts, 'packs', '{}'::jsonb, 'events', '[]'::jsonb,
    'foes', (select jsonb_object_agg(x.key, x.value) from jsonb_each(r -> 'foes') x join public.content_trip_foes t on t.id = x.key where t.region = land),
    'steps', case when power is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('always', jsonb_build_array(node -> 'kind'), 'one_of', '[]'::jsonb, 'early', power)
      -- 그 지역의 자리에 붙는 값(바람 같은 것)
      || coalesce((select x.v - 'always' - 'one_of' - 'early' from (select r -> 'steps' -> (select count(*) from public.content_plain_spots s
        where s.sort < (select min(q.sort) from public.content_plain_spots q where public.plain_region(split_part(q.id, ':', 1)) = land))::integer as v) x), '{}')
      || case when star > 0 then jsonb_build_object('star', (star * (pow -> 'me' ->> 'atk')::integer + 50) / 100) else '{}'::jsonb end) end)
    -- 별자리의 값과 기술마다의 명령은 그 지역의 판에만 보낸다
    || case when star > 0 then jsonb_build_object('acts', (select jsonb_object_agg(t.id, t.act) from public.content_trip_acts t),
      'cfg', (r -> 'cfg') || jsonb_build_object('one', public.plain_setting('star_one', 60), 'three', public.plain_setting('star_three', 170), 'often', public.plain_setting('star_often', 25),
        'far', public.plain_setting('star_far', 2), 'swerve', public.plain_setting('star_swerve', 100))) else '{}'::jsonb end;
end;
$$;

revoke all on function public.trip_play(jsonb, jsonb, text[]), public.run_rules(jsonb, text, jsonb), public.trip_stars(jsonb, text[], text[], text[], integer, integer) from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
with w as (select jsonb_build_object('might', 450) || (select jsonb_object_agg(h.id, '{"atk":450,"hp":450}'::jsonb) from public.content_trip_heroes h) as pow),
  z as (select g.id, public.run_rules(w.pow, g.id, '{"kind":"boss","floor":8,"foes":[]}') as v from w, public.content_plain_regions g)
select
  (select array_agg(g.id order by g.sort) = array['plain', 'marsh', 'forest', 'cliff', 'prism', 'cloud', 'star'] and bool_and(g.needs = 'cloud' and g.run_might = 450) filter (where g.id = 'star') from public.content_plain_regions g) as "지역_일곱",
  (select count(*) = 1 and bool_and(s.sort = 241 and s.foes = '{centaur}') from public.content_plain_spots s where public.plain_region(split_part(s.id, ':', 1)) = 'star') as "자리_하나",
  (select count(*) = 240 and max(s.sort) = 240 from public.content_plain_spots s where public.plain_region(split_part(s.id, ':', 1)) <> 'star') as "앞의_자리_그대로",
  (select count(*) = 13 and count(*) filter (where f.moves @? '$[*] ? (@.t == "comet")') = 4 and count(*) filter (where f.moves @? '$[*] ? (@.t == "rewind")') = 4 from public.content_trip_foes f where f.region = 'star') as "적_열셋",
  not exists (select 1 from public.content_trip_foes f where f.region <> 'star' and f.moves @? '$[*] ? (@.t == "comet" || @.t == "rewind")') as "앞의_적에는_새_규칙_없음",
  not exists (select 1 from public.content_trip_foes f where f.region = 'star' and (f.traits <> '{}' or f.moves @? '$[*] ? (@.t == "dive" || @.t == "thorn" || @.t == "call" || @.t == "gale" || @.t == "harden" || @.t == "veil" || @.t == "rain" || @.t == "drum" || exists (@.poison) || exists (@.bind) || exists (@.wet) || exists (@.volt) || exists (@.seek))')) as "앞의_규칙은_쓰지_않음",
  (select count(*) = 6 from public.content_settings s where s.enabled and s.key in ('plain.star_star', 'plain.star_one', 'plain.star_three', 'plain.star_often', 'plain.star_far', 'plain.star_swerve')) as "새_값_모두",
  (select count(*) = 21 and bool_and(k.id is not null) and count(distinct (k.who, t.act)) = 21 from public.content_trip_acts t left join public.content_trip_skills k on k.id = t.id) as "사람마다_명령_셋",
  (select (z.v #>> '{steps,0,star}')::integer > 0 and z.v -> 'cfg' ?& array['one', 'three', 'often', 'far', 'swerve'] and (select count(*) = 21 from jsonb_object_keys(z.v -> 'acts')) and not (z.v #> '{steps,0}') ?| array['wind', 'glow', 'bolt'] from z where z.id = 'star') as "별자리가_붙음",
  (select bool_and(not z.v ? 'acts' and not (z.v #> '{steps,0}') ? 'star' and not (z.v -> 'cfg') ?| array['one', 'three', 'often', 'far', 'swerve']) from z where z.id <> 'star') as "앞의_지역에는_별자리_없음",
  (select not public.plain_rules(w.pow, 'cloud') ? 'acts' and not public.plain_rules(w.pow, 'cloud') -> 'cfg' ? 'often' from w) as "여정의_답에는_없음",
  (select count(*) = 12 and count(*) filter (where t.after_lord) = 6 and count(distinct t.who) = 6 from public.content_trip_tales t where t.region = 'star') as "이야기_열둘",
  (select count(*) = 6 from public.content_trip_lines l where l.region = 'star' and l.slot = 'boss') as "한마디_여섯",
  (select count(*) = 11 from jsonb_object_keys(public.trip_rules() -> 'foes')) and jsonb_array_length(public.trip_rules() -> 'events') = 6 as "전의_창에는_첫_지역만",
  (select p.prosrc like '%c_star%' and p.prosrc like '%sky_in%' and p.prosrc like '%e_was%' and p.prosrc like '%c_bolt%' from pg_proc p where p.oid = 'public.trip_play(jsonb,jsonb,text[])'::regprocedure) as "전투_셈_바뀜",
  (select count(*) = 8 and bool_and(r.floor = 8 or r.fight > 0) from public.content_run_floors r where r.region in ('star')) as "층_여덟씩",
  (select bool_and(z.maps = 11 and z.kinds = 6 and z.fights = 3 and z.named) and count(*) = 1 from (select m.region, count(*) maps, count(distinct m.kind) kinds, count(*) filter (where m.kind = 'fight') fights, bool_and(m.id like m.region || 'run\_%') named from public.content_run_maps m where m.region in ('star') group by m.region) z) as "맵_열하나씩",
  (select bool_and(e.id is not null and e.region = m.region and e.enabled) and count(*) = 3 and count(distinct e.id) = 3 from public.content_run_maps m cross join lateral unnest(m.events) as x (id) left join public.content_trip_events e on e.id = x.id where m.region in ('star')) as "이야기_셋씩",
  (select bool_and(c.id is not null) and count(*) = 4 from public.content_run_maps m cross join lateral unnest(m.chests) as x (id) left join public.content_run_chests c on c.id = x.id where m.region in ('star')) as "상자가_모두_있음",
  (select bool_and(t.id is not null and (m.kind = 'fight') = (t.energy = 1 and t.foe_hp = 100) and (m.kind = 'elite') = (t.energy = 0 and t.foe_hp = 90)) and count(*) = 4 from public.content_run_maps m left join public.content_run_tricks t on t.id = m.trick where m.region in ('star') and m.kind in ('fight', 'elite')) as "장치가_모두_있음",
  (select bool_and(f.id is not null and f.region = p.region) from public.content_run_packs p cross join lateral unnest(p.foes) as x (id) left join public.content_trip_foes f on f.id = x.id) as "무리의_적이_그_지역_것",
  (select bool_and(z.f and z.e = 2 and z.b = 1) and count(*) = 1 from (select p.region, count(*) filter (where p.kind = 'elite') e, count(*) filter (where p.kind = 'boss') b, (select bool_and((select count(*) from public.content_run_packs y where y.region = p.region and y.kind = 'fight' and y.enabled and n between y.low and y.high) >= 3) from generate_series(1, 7) n) f from public.content_run_packs p where p.region in ('star') group by p.region) z) as "층마다_무리_셋_이상",
  (select bool_and(jsonb_array_length(public.run_road(l, g)) between 15 and 22) from unnest(array['star']) l, generate_series(1, 20) g) as "지도가_만들어짐",
  (select bool_and((select count(*) from public.content_trip_tales t where t.region = g.id) >= 12) from public.content_plain_regions g where g.id in ('star')) as "쉼터의_이야기_있음",
  (select c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE') from pg_class c where c.oid = 'public.content_trip_acts'::regclass) as "명령_표_닫힘",
  (select not bool_or(has_function_privilege(r, f, 'execute')) from unnest(array['anon', 'authenticated']) r, unnest(array['public.trip_stars(jsonb,text[],text[],text[],integer,integer)', 'public.trip_play(jsonb,jsonb,text[])']) f) as "전투_셈_닫힘",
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
