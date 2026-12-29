# 현재 상태

배포했거나, 기획이 바뀌었거나, 배포하지 않은 변경을 남긴 채 일을 멈출 때 이 문서를 고친다. 마지막 수정: 2026-12-29.

배포마다 맨 위에 한 덩이를 더하고, 여덟 덩이가 넘으면 오래된 것을 [history/status-to-1229.md](history/status-to-1229.md)로 옮긴다. 이 문서는 지금 상태만 담는다.

**이어받는 세션에게(2026-12-29 백쉰아홉째 배포, 작은 고침 열한 개와 문서 나누기, 총괄 세션, 가지 `MUYEONKIM/small-release`, 백쉰여덟째 배포 `79bc7cca` 위)**: 새 SQL은 없다.
- **고친 것**: 방패로 다 막은 공격의 붉은 번쩍임, 바닥에 따른 발소리(`GameScene`의 `HARD_GROUND`), 야영지 탁자를 가리던 돌문과 입구의 F, 내가 남을 따라다니는 모습을 내 화면에도 그리기(`syncMate`), 낮은 가로 화면의 펫 창, 크기가 바뀔 때 설명 창의 자리, 접은 막대의 긴 체력 숫자(`hud.ts`의 `writeHp`), 좁은 화면의 문 셋(`DOOR_ZOOMS`)과 숲 사당의 문 자리, 군주 이름표가 위 단추에 가리던 것(`runTrip.ts`의 `frameLord`), 나는 적의 이름 겹침, 첫 입장의 파란 바탕(`waiting-field`), 메아리 순서의 설명.
- **재현되지 않아 그대로 둔 것**: 농장을 돌릴 때의 빈 바닥, 칭호 요청의 409·500, 타워 로비의 빠진 그림.
- **문서**: `status.md`(54만 자)와 `game.md`(36만 자)가 너무 커서 세션마다 읽는 비용이 컸다. 규칙은 주제별로 `docs/agent/game/`에, 지난 상태는 `docs/agent/history/`에 나눴다. 글은 한 줄도 지우지 않았다.
- **못 본 것**: 실제 휴대폰.
- **다음**: 원정의 새 흐름(전투 칸마다 두세 무리, 문 하나를 열면 지도, 길게 내려가는 지도, 빈 칸에서 고르는 선택창, 평원의 새 배경). 목장과 도시 스물한 곳은 배포판이 준비되어 사용자의 확정을 기다린다.

**이어받는 세션에게(2026-12-29 백쉰여덟째 배포, 원정의 아홉째 지역 그늘 동굴, 총괄 세션, 가지 `MUYEONKIM/cave-open`, 백쉰일곱째 배포 `cfa5517b` 위)**: 맵 열한 장, 몬스터, 전투 화면, 장치, 음악은 사용자가 12-28에 확정했다. 그림과 코드는 전부터 들어 있었고 이번에 켰다.
- **SQL**: `20270303100000_cave_open.sql` 하나다. 동굴을 켜고(`enabled`, `run`), 아홉째부터의 앞 지역(`needs`)을 다시 잇고, 층별 힘과 동료 양치기의 기술 셋을 고친다. 함수는 건드리지 않는다. 다음 지역도 지역 SQL(`20270129100000`~`20270204100000`)을 다시 돌리지 말고 이 파일의 꼴로 새 번호를 만들어 연다(옛 지역 SQL은 `trip_play`와 `run_rules`를 옛 판으로 덮는다).
- **난이도**: 기준 힘 370. 네 기술 판의 층 표(`content_hero_floors`)가 600에 맞춰져 있어 기준 힘으로 300판에 한 번도 이기지 못하던 것을 60%로 내렸다. 모의 300판에서 기준 힘 91%, 지금 플레이어의 가운데 힘(공격 296, 체력 300) 41%다.
- **양치기의 기술**: 지팡이 끝 피해 8→9와 방패 3→5, 긴 휘파람 소환 7→9, 뿔 받기 피해 15→17. 가운데 힘으로 별 하늘 32→38%, 뼈 사막 34→40%.
- **끄기**: `content_plain_regions`에서 동굴의 `enabled`, `run`을 `false`로. 이긴 기록과 만난 동료는 지우지 않는다.
- **그 밖에**: 브라우저가 스스로 찾는 탭 아이콘이 404로 남던 것을 `index.html`의 빈 아이콘으로 없앴다.
- **못 본 것**: 실제 휴대폰, 소리를 직접 듣는 것(묶음과 연결만 보았다).
- **다음**: 심연 골짜기.

**이어받는 세션에게(2026-12-29 백쉰일곱째 배포, 일을 마친 뒤의 대화, 총괄 세션, 가지 `MUYEONKIM/moments`, 백쉰여섯째 배포 `7ce97294` 위)**: 사용자 "그냥 갑자기 길 걸어가다가 말을 거는 이벤트가 아니라, 특정 이벤트, 예를 들면 모험을 끝나고 돌아왔을때 모험관련 대화를 하면서 대화가 진행되는 이벤트라던지, 농작물을 다 팔고 창을 닫았을때 간혹식 뜨는 농작물 관련 대화 이벤트라던지 이럴때 대화 이벤트가 시작되도록 하란것이다."
- **순간 열넷**: 원정에서 이기고 돌아옴(`run_win`), 도중에 돌아옴(`run_back`), 농협에서 팔고 창을 닫음(`crop_sold`), 상점에서 팔고 닫음(`loot_sold`), 밭을 다 거둠(`harvest`), 낚시를 그만둠(`fish`), 광산에서 나옴(`mine`), 일터에서 나옴(`work`), 요리를 꺼내고 닫음(`cook`), 강화하고 닫음(`forge`), 도박장 창을 닫음(`bet`), 거래소 창을 닫음(`trade`), 레벨이 오름(`level`), 예전 모험에서 돌아옴(`adventure`).
- **얼마나**: 순간마다 처음 한 번은 꼭, 그 뒤로는 30%. 같은 순간은 하루 한 번, 모두 하루 네 번. 설정은 `content_settings`의 `moment.on`, `moment.rate`, `moment.day`. 그 순간에 시작할 퀘스트가 있으면 퀘스트가 먼저고, 귀환 때 원정의 큰 이야기가 있으면 그것만 나온다. 누구와 다니는 중, 다른 창이 열린 때, 움직이는 중에는 묻지 않고 밀린 것을 나중에 띄우지 않는다.
- **글**: `content_moment_scenes` 74편. `{물건}`, `{수}`, `{지역}`, `{군주}`, `{층}`, `{레벨}`과 조사(`{물건:을}`)를 서버가 바꿔 준다. 글을 더하거나 고칠 때는 새 번호의 SQL로 줄을 더한다. 방금 원정에 데려간 동료가 마중 나오는 장면은 서버가 건너뛴다. 끝까지 보면 나온 사람마다 친밀도가 말 걸기와 같은 하루 한도로 오른다. 골드와 물건 보상은 없다.
- **코드**: `src/game/moments.ts`가 모으고 기다렸다가 `moment_open`을 한 번 부른다. `GameScene.playQuest`가 퀘스트와 함께 띄운다. 새 순간을 더하려면 `moments.after('이름', …)`과 서버 `moment_words`의 `need`를 함께 고친다.
- **퀘스트**: 접속하자마자 시작하던 여섯 편(cue `hello`)을 어울리는 순간으로 옮겼다. 접속 때는 `npc_hello()`의 인사만 가끔 나온다. `quest_book()`의 `returns`와 `hello`는 새로고침하기 전의 예전 화면이 읽는 칸이라 빈 값으로 남겼다.
- **SQL**: `20270302100000_moments.sql` → `20270302100001_moment_scenes.sql` → 켜기 `update public.content_settings set value = 1 where key = 'moment.on';`
- **시간**: 창을 닫고 0.7~1.1초 뒤에 뜬다. 원정 맵에서 새로 접속해 그 접속에서 처음 마을을 그릴 때는 1.9초까지 걸렸다.
- **못 본 것**: 실제 휴대폰, 74편을 모두 게임 화면에서 넘겨 보는 것(대본 검사는 모두 통과, 화면으로는 열네 순간을 하나 이상씩).

**이어받는 세션에게(2026-12-29 백쉰여섯째 배포, 퀘스트, 총괄 세션, 가지 `MUYEONKIM/quests`, 백쉰다섯째 배포 `995b8571` 위)**: 사용자 "다양한 퀘스트가 있으면 좋겠다. 채집해오기, 전해주기, 사냥해오기, 요리 가져오기 등등 … 퀘스트 형식으로 스토리가 있게 여러 npc가 대화하면서 자연스럽게 부탁해오는 방식. 그래서 내 퀘스트 항목이 뭐가 있는지도 뜨게."
- **한 편**: 장면 → 할 일 → 다음 장면. 이야기 열두 편과 작은 것 열여덟 편(`content_quests`, `content_quest_steps`, `content_quest_rewards`). 할 일은 가져오기, 전하기, 말 듣기, 사냥, 원정의 층, 일터, 가 보기다. 골드 보상은 없다.
- **시작**: 접속했을 때(하루 한 번), 원정에서 돌아와 이야기 장면이 없을 때, 머리 위 표시가 있는 사람에게 말을 걸 때. 하루에 새 것 둘, 한꺼번에 셋이고 마감은 없다. 새 부탁의 표시는 한 번에 넷까지만 보인다. 거절하거나 그만두면 사흘 뒤에 다시 나온다. 지역 사람은 만난 뒤에만 나온다.
- **세기**: `player_runs`, `fish_book`, `farm_plots`, `mine_runs`, `profiles.map`의 트리거 `quest_progress`가 센다. 여기서 오류가 나도 본래 동작은 끝난다(서버 기록에 경고만 남는다).
- **화면**: `ui/quests.ts`(작은 지도 아래 줄과 창), `ui/questDetail.ts`, `net/quests.ts`. 접속은 `GameScene.helloFirst()`가 퀘스트를 먼저 묻고 없으면 `npc_hello()`로 간다. 그래서 한 접속에 둘 다 나오지 않는다.
- **SQL**: `20270301100000_quests.sql` → `20270301100001_quest_stories.sql` → 켜기 `update public.content_settings set value = 1 where key = 'quest.on';`. 켜져 있는 동안 하루 부탁(`favor_today`)은 새로 나오지 않는다. 이야기만 고칠 때는 새 번호의 SQL로 `content_quest_steps`의 줄을 고친다.
- **못 본 것**: 실제 휴대폰, 낚시와 수확과 광산을 직접 해서 세어지는 것(원정 싸움은 실제로 세어지는 것을 보았다), 서른 편을 처음부터 끝까지 모두 해 보는 것(장면은 모두 넘겨 보았고, 끝까지는 세 편).

**이어받는 세션에게(2026-12-29 백쉰여섯째 배포에 함께, 농장과 뒷산과 도시 두 곳의 새 땅과 나무, 총괄 세션, 가지 `MUYEONKIM/field-release`, 퀘스트와 합침)**: 시작마을에 맞춰 농장, 뒷산, 주택가, 도시 사거리의 땅과 나무, 절벽, 물을 다시 칠했다. 새 SQL은 없고, 걷는 칸과 심는 칸과 놓은 블록은 그대로다.
- **땅**: `src/art/fieldPattern.ts`가 무늬를 만들고 `isField(id)`인 맵이 쓴다. 도로는 `fieldStreet.ts`, 농장은 `farmSoil.ts`와 `farmLook.ts`. 무늬는 접속할 때 작업 스레드에서 미리 만든다(`fieldReady.ts`).
- **농장 길은 흙이다**: 사용자가 농장 바닥에 돌을 쓰지 말라고 했다. 돌길을 다시 넣지 않는다.
- **나무와 덤불**: `public/sprites/field/`에 겨울과 가을 두 벌로 미리 구워 두었다(`src/art/fieldLeaves.ts`). 눈이 이미 그려져 있어 `snowyTexture`와 숲의 눈 얹기는 `field/` 그림을 건너뛴다.
- **절벽과 물**: 뒷산은 `terrainArt.ts`의 `RIDGE`, 도시는 `hillLook.ts`의 `street`.
- **밤**: 네 맵은 밤 덮개 색만 다르다(`daylight.ts` `FIELD_NIGHT`). 시작마을처럼 밤 그림을 한 벌 더 두지 않는다.
- **비용(812×794, 헤드리스)**: 그리기 0.4~0.6ms, CPU 1/6에서 3.3~5.0ms, 60장. 맵에 들어가는 시간은 전과 비슷하다.
- **못 본 것**: 실제 휴대폰.
- **다음**: 도시의 나머지 맵 21곳을 같은 방법으로 칠한다(`MUYEONKIM/field-city`).

**이어받는 세션에게(2026-12-29 백쉰다섯째 배포, 먼저 말을 거는 사람, 총괄 세션, 가지 `MUYEONKIM/first-word`, 백쉰넷째 배포 `86356d27` 위)**: 사용자 "가끔식 접속하면 npc가 먼저 말 건 화면이 나오도록한다."
- **언제**: 접속한 뒤 새 소식 창 같은 것이 모두 닫히고 1.5초쯤 가만히 있을 때 서버에 한 번 묻는다(`GameScene.helloFirst`, `net/npcHello.ts`). 원정과 모험 중, 누구와 다니는 중, 아무와도 이야기해 보지 않은 계정에는 뜨지 않는다.
- **누가, 얼마나**: 서버 `npc_hello()`가 정한다. 만난 적 있는 사람 가운데 그 맵에 있을 수 있는 사람이고, 친할수록 자주 고른다. 내 방(빌라, 타워)과 농장에는 안면이 트인 주민이 들른다. 처음 한 번은 늘 뜨고, 그 뒤로는 6시간이 지나 접속할 때 35%다. 설정은 `content_settings`의 `hello.on`, `hello.rate`, `hello.gap_hours`, `hello.stay_min`.
- **말**: `content_hello_lines`(말투 넷, 때와 계절, 오랜만, 들르기, 친한 사이). 새 말은 이 표에 줄을 더한다. 묻는 말은 넣지 않는다.
- **들른 사람과 이야기하기**: `mate_with()`가 방금 들른 사람도 곁에 있는 것으로 친다(그 맵에서 20분). 이 함수를 옛 판으로 덮으면 방에서 선물과 친밀도가 막힌다.
- **SQL**: `20270225100000_npc_hello.sql`. 끄기는 `update public.content_settings set value = 0 where key = 'hello.on';`
- **글씨와 창 크기(같은 배포, 가지 `MUYEONKIM/font-size`)**: 사용자 "전체적인 폰트가 너무 크고 글자끼리 너무 붙어있어서 가독성이 좀 떨어진다", "폰트 줄인것 맞나? 아직 엄청 큰데?". 창 본문은 도트 글꼴 12px, 제목과 큰 탭 16px이고 간격은 `wood.css`의 변수로 띄운다. 마우스 화면(`pointer: fine`)에서는 창 폭(농협 420, 상점 460), 창 머리(36px), 단추(30px), 입력 줄(26px)도 줄였고, 손가락 화면은 누르는 칸 40px을 지킨다. 원정의 도현체는 크기의 5.5%를 띄우고 대사는 18~23px이다. 마을 대사는 18px(휴대폰 16px).
- **못 본 것**: 실제 휴대폰.

**이어받는 세션에게(2026-12-29 백쉰넷째 배포, 대화 그림의 표정, 총괄 세션, 가지 `MUYEONKIM/first-word`, 백쉰셋째 배포 `a6bb0752` 위)**: 사용자가 김영수의 시무룩한 눈이 이상하다고 짚었다. 새 SQL과 코드 변경은 없다.
- **까닭**: 표정 조각(`public/sprites/npc-talk/mood/`)이 얼굴 가운데 타원만 덮고 가장자리가 반투명해, 눈꼬리와 눈꺼풀에 밑의 눈이 비쳤다. 대화 그림이 있는 105명을 모두 보았고, 원본이 같은 방식인 아흔한 명의 조각을 원본 그림에서 다시 잘랐다(새 동료 열넷과 원정용 조각 스물은 괜찮았다).
- **새로 자르는 법**: 기본 그림과 다른 곳은 모두 덮고, 가장자리는 두 그림이 같은 살갗에 둔다. 도구는 노트 폴더의 `look\mood\rebake.py`(자르기)와 `sheet.py`(화면과 같게 합쳐 한 장에 모아 보기). 새 인물을 넣을 때도 `sheet.py`로 네 표정을 본다.

**이어받는 세션에게(2026-12-29 백쉰셋째 배포, 원정의 단추와 귀환, 총괄 세션, 가지 `MUYEONKIM/choice-fix`, 백쉰두째 배포 `9d86e0a6` 위)**: 사용자가 짚은 셋을 고쳤다. 새 SQL은 없다.
- **고르기 판**: 낯선 곳, 짐, 전투 물건의 단추(`src/ui/runPanel.css`)가 마우스와 손가락을 받지 않고 숫자 키로만 눌렸다. `#hud`는 `pointer-events: none`이라 그 안에 새로 두는 단추는 `auto`를 꼭 준다. 시험할 때 `element.click()`은 이것을 잡지 못하니 진짜 마우스와 터치로 누른다.
- **귀환하기**: 갈림길의 작은 맵에서 [귀환하기]를 누르면 묻고 그 판을 끝낸다(`runTrip.ts` `quit`). 창을 닫거나 접속이 끊긴 판은 전처럼 남는다.
- **이야기 장면의 인물**: 마을 사람 그림(720×1300)이 동료 틀(2:3)에 맞춰져 옆으로 늘어났다. 그림의 비율대로 세운다(`vnScreen.ts` `--ar`, `story.css`).

**이어받는 세션에게(2026-12-29 백쉰두째 배포, 새 동료 묶음, 총괄 세션, 가지 `MUYEONKIM/companions-release`, 백쉰한째 배포 위)**: 원정에 동료마다 기술 넷과 필살기, 등급과 조각, 장비, 도시락, 지역 동료 열넷과 초대장, 이야기와 사이 맵, 새 작물과 음식, 야영지의 물건을 한꺼번에 넣었다. 넣은 SQL과 백업은 이 항목 끝의 'SQL'에 적는다.
- **켜고 끄기**: `content_settings`의 `run.people`(지역 동료, 초대장, 야영지 물건), `story.on`(이야기, 사이 맵, 편지), `crops.on`(씨앗과 음식). 1이 켜짐이다. 꺼도 얻은 것은 남고, 하던 판은 떠날 때의 명단으로 끝낸다. 기본 동료 여섯의 네 기술과 장비, 도시락은 설정이 없고 SQL이 들어가면 켜진다.
- **규칙의 자리**: 서버는 `hero_*`(편성, 등급, 기술, 초대장), `gear_*`(장비), `lunch_*`(도시락), `story_*`(이야기). 화면의 전투 셈은 `src/play/trip/tripRules.ts`이고 서버의 `trip_play`와 같아야 한다. 한쪽만 고치지 않는다.
- **화면**: `src/play/trip/`의 `heroes`(동료 고르기, 짐), `letters`(초대장), `story`(이야기), `src/game/campThings.ts`(야영지 물건).
- **지역을 새로 열 때**: 그 지역의 동료, 만남, 장비는 이미 표에 있다. 지역 SQL을 켜고 `20270206000000_land_order`를 다시 실행하면 함께 나온다.
- **사람 이름**: 새 동료 열넷은 만난 뒤에 이름이 나온다. 만나기 전에는 하는 일만 보인다. 이름과 대사는 DB 표에 있다.
- **SQL**: 2026-12-29 08:03에 백업(`20261229-080251`) 뒤 총괄이 운영에 넣었다. 차례는 heroes → 아직 열지 않은 지역 셋(`20270202100000`~`20270204100000`, 꺼진 채) → heroes 다시 → `20270206000000_land_order` 다시 → `20270210100000`부터 `20270218100004`까지(npc_talk_maps와 town_cells는 전에 넣음). 확인 102항목이 모두 true, 플레이어 기록은 그대로다. 장비와 층의 표가 열네 지역을 모두 가리켜서, 꺼 둔 지역도 운영에 있어야 한다. 새 묶음의 SQL은 운영 백업을 임시 DB에 복원해 먼저 돌려 본다.
- **난이도**: 네 기술 판의 층별 힘은 `content_hero_floors`에 따로 있다. 최근 플레이어의 힘 분포로 재서 `20270218100004_hero_floors.sql`로 맞췄다. 지역을 새로 열 때 이 표도 지금 플레이어의 힘으로 다시 잰다.
- **못 본 것**: 실제 휴대폰.

## 실제 DB에 들어간 SQL

**NPC 대화의 기억 메모와 게임 소식 SQL은 2026-12-22에 운영에 들어갔다**(사용자가 실행, code37이 읽기만으로 확인: 확인 쿼리 `스위치_둘` 0과 나머지 14칸 true, `ai_` 함수와 칸·제약이 로컬과 같음): `20261222700000_ai_talk_memory.sql`. 로컬 DB에도 들어갔다.

**작업장 몬스터 없애기 SQL은 2026-12-22까지 운영에 들어갔다**(사용자가 실행, PM과 code37이 읽기만으로 확인: `workplace_monsters` 0줄, 네 작업장 모두 null, 던전 몬스터와 함수 셋 그대로): `20261221300000_workplace_monsters_off.sql`. 로컬 DB에도 들어갔다.

**NPC 대화 속 이름 SQL은 2026-12-21에 운영에 들어갔다**(사용자가 실행, code37이 읽기만으로 확인: `이름_비율` 25와 나머지 9칸 true, `ai_`로 시작하는 함수 43개가 로컬과 같음): `20261221200000_ai_talk_name.sql`.

**하루 오를 점수를 다 채운 뒤에도 NPC 대화를 이어 가는 SQL은 2026-12-21에 운영에 들어갔다**(사용자가 실행, code37이 읽기만으로 확인: 확인 쿼리 7칸 모두 기대값, 함수 셋이 로컬과 같음, `ai.gain_cap_refuse` 0): `20261221100000_ai_talk_past_cap.sql`. 로컬 DB에도 들어갔다.

**직접 쓴 말의 친밀도와 한 번에 한 마디에 필요한 SQL은 2026-12-21에 운영에 들어갔다**(사용자가 실행, PM이 읽기만으로 확인: 확인 쿼리 14칸 true, rules·flow·format 글의 md5가 SQL 안의 글과 같음, judge 글 켜짐, `ai_say_finish`는 5인자 하나, `ai_talk_thread` 7인자, `ai_talk_score` 있음, 설정값 +1·-2·하루 5/5·계정 20·talk_on 1·say_on 1 그대로): `20261220950000_ai_talk_one_line.sql`. 같은 이름 줄의 빈 파일 `20261220700000_ai_say_score_draft.sql`·`20261220800000_ai_say_score_draft.sql`·`20261220900000_ai_talk_one_line_draft.sql`은 로컬 기록 맞춤용이라 운영에서 실행하지 않는다. 점수만 끄기: `update public.content_ai_texts set enabled = false where key = 'judge';`.

**새 맵 다섯 곳에 필요한 SQL 두 파일은 2026-12-20에 운영에 들어갔다**(사용자가 한 번에 실행, PM과 code38이 저마다 읽기만으로 확인, 두 파일 모두 확인 쿼리 7칸 true). 둘 다 표 `map_closed_rows`에 새 맵의 줄만 넣었고 표·함수·정책·예전 네 맵의 줄은 그대로다.
- `20261220500000_beach_temple_closed.sql`: 난파선 해변 51줄(놓을 수 있는 칸 1763, 바닥 타일만 48), 옛 신전 터 62줄(2079, 75).
- `20261220600000_canyon_spring_sky_closed.sql`: 붉은 협곡 45줄(2181, 74), 온천 계곡 76줄(2053, 79), 하늘 섬 79줄(1755, 63). 이 세 맵의 화면은 아흔아홉째 배포에서 올라갔다.

**뒷산·호숫가·단풍 숲의 새 모양에 필요한 SQL은 2026-12-20에 운영에 들어갔다**(code38이 읽기만으로 확인, 확인 쿼리 7칸과 권한 다섯 칸 모두 true): `20261220300000_hills_reshape_closed.sql`(표 `map_closed_rows`에서 세 맵 줄만 지우고 다시 넣음: 뒷산 74줄·호숫가 53줄·단풍 숲 60줄. 눈 고원 53줄, 표, 함수, 정책은 그대로). 로컬 DB에는 들어갔다.

**눈 고원 배포에 필요한 SQL은 2026-12-20에 운영에 들어갔다**(code38이 읽기만으로 확인, 확인 쿼리 7칸 모두 true): `20261220000000_snowfield_closed.sql`(표 `map_closed_rows`에 `snowfield` 53줄: 놓을 수 있는 칸 1831·없는 칸 1238(맵 밖 871칸 포함)·바닥 타일만 111. 그 밖은 바꾸지 않음). 로컬 DB에는 들어갔다.

**단풍 숲 배포에 필요한 SQL은 2026-12-20에 운영에 들어갔다**(code38이 읽기만으로 확인, 확인 쿼리 7칸 모두 true): `20261219300000_maplewood_closed.sql`(표 `map_closed_rows`에 `maplewood` 46줄: 놓을 수 있는 칸 1376·없는 칸 634·바닥 타일만 106. 그 밖은 바꾸지 않음). 로컬 DB에는 들어갔다.

**호숫가 배포에 필요한 SQL은 2026-12-19에 운영에 들어갔다**(code38이 읽기만으로 확인, 확인 쿼리 7칸 모두 true): `20261219200000_lakeside_closed.sql`(표 `map_closed_rows`에 `lakeside` 46줄: 놓을 수 있는 칸 1011·없는 칸 1009·바닥 타일만 96. 그 밖은 바꾸지 않음). 로컬 DB에는 들어갔다.

**뒷산 배포에 필요한 SQL 둘은 2026-12-19에 운영에 들어갔다**(code38이 읽기만으로 확인, 확인 쿼리 13칸씩 모두 true. 화면은 아흔째 배포로 올렸다): ① `20261219000000_hill_reserved.sql`(새 표 `map_closed_rows` RLS 켬·정책과 권한 없음, 새 함수 `map_block_open`(security definer, 로그인한 사람만 실행), 뒷산 46줄(놓을 수 있는 칸 1263·없는 칸 729·바닥 타일만 124), 정책 "players place blocks" 본문 끝에 `and public.map_block_open(map, x, y, z, block)`. 다른 조건은 실행할 때의 본문을 그대로 쓰고, 바꾼 뒤 본문이 예전 것 + 조건 하나가 아니면 모두 취소된다) ② `20261219100000_plains_hill_portal.sql`(함수 `plains_reserved`(금지 1472 → 1507칸)·`plains_decor_code`(포탈 (50, 0) '#')만 다시 씀). 로컬 DB에는 들어갔다.

`20261218100000_ai_talk.sql`(NPC AI 대화, 선택지와 직접 말하기: 새 표 11개(`content_ai_*`·`content_npc_cards`·`content_npc_topics`·`player_ai_*`·`ai_talk_server_daily`·`ai_fixed_lines`, 모두 RLS 켜고 정책 없음), `content_settings` ai.* 48줄, `content_lines` 96줄, 함수 `ai_*` 30개. 친밀도를 바꾸는 것은 `ai_talk_pick` 하나)은 2026-12-18에 사용자가 운영 SQL Editor에서 실행했다(PM 전달). 같은 날 PM과 code37이 운영 DB를 읽기 전용으로 보아 머리 확인 쿼리 19칸 모두 true. 화면은 여든아홉째 배포로 올렸다.

`20261218600000_plains_mailbox.sql`(시작마을 우체통 (19,25) → (15,22): 함수 `plains_reserved`(금지 1470 → 1472칸, 새로 16·풀림 14, 블록 놓을 수 있는 칸 2624)·`plains_decor_code`((15,22) '#', (19,25) '0', 벤치 (14,25) 'a' → 'A')·`plains_floor_code`((15,23) 'g' → 'T', 지울 수 있는 바닥 2138 → 2139)만 다시 씀, 표 줄·정책은 안 건드림)은 2026-12-18에 사용자가 운영 관리 화면 SQL Editor에서 실행했다(PM 전달). PM과 code36이 읽기만으로 머리 확인 쿼리 17칸 모두 true를 봤다. 되돌리기는 화면을 되돌린 뒤 `20261218500000_plains_exchange_houses.sql` 다시 실행(그 사이 놓인 블록과 지운 기록은 남음).

`20261218000000_npc_gift.sql`(NPC 선물: 표 `content_affinity_actions`·`content_gift_bundles`·`content_gift_prefs`·`content_lines`·`player_affinity_daily`, `content_settings` 두 줄, 함수 `npc_gift_menu`·`npc_gift`·`npc_add_points`·`npc_maps`)은 2026-12-18에 사용자가 운영 SQL Editor에서 실행했다(PM 전달). 같은 날 code37과 PM이 운영 DB를 읽기 전용으로 보아 머리 확인 쿼리 14칸 모두 true. 화면은 여든여덟째 배포로 올렸다.

`20261218500000_plains_exchange_houses.sql`(시작마을 증권거래소 옮기기와 단독주택 10채: 함수 `plains_reserved`(금지 1275 → 1470칸, 새로 233·풀림 38, 블록 놓을 수 있는 칸 2626)·`plains_decor_code`('#' 378 → 459, 지울 수 있는 조각 451 → 422)·`plains_floor_code`(바뀐 칸 39, 지울 수 있는 바닥 2157 → 2138)와 `hit_player`의 집 안(`home…`) 공격 금지 한 줄, 표 줄은 안 건드림)은 2026-12-18에 사용자가 운영 관리 화면 SQL Editor에서 실행했다(PM 전달). PM과 code36이 읽기만으로 머리 확인 쿼리 16칸 모두 true, 시작마을 블록 76개 가운데 건물 칸 위 0개를 봤다. 되돌리기는 화면을 되돌린 뒤 `20261213000000_plains_reserved_portals.sql`의 `plains_reserved`와 `20261213100000_town_decor_removed.sql`의 `plains_decor_code`·`plains_floor_code` 정의를 다시 실행한다(`hit_player`의 집 안 조건은 남아도 해가 없음).

`20261213100000_town_decor_removed.sql`(시작마을 장식·깔린 바닥 지우기와 바닥 타일 놓기: 새 표 `town_decor_removed`·`town_floor_removed`(로그인한 사람은 읽기와 자기 이름으로 map·x·y 넣기만, anon 없음, Realtime 발행), 함수 `plains_decor_code`·`plains_floor_code`(immutable)·`plains_decor_freed`·`plains_cell_open`(stable), 블록 넣기 정책 "players place blocks"의 시작마을 조건(지운 장식 자리, 바닥 타일 `rd_tile_`은 z 0이고 `plains_cell_open`인 칸)) 은 2026-12-13에 사용자가 백업한 뒤 운영 관리 화면 SQL Editor에서 실행했다(PM 전달). PM과 code36이 읽기만으로 머리 확인 쿼리 17칸 모두 true를 본 뒤 여든다섯째 배포로 화면을 푸시했다. 되돌리기는 화면을 되돌린 뒤 파일 머리 '되돌리기 어려운 것' 줄대로(블록 정책을 `20261128100000_village_campfire.sql` 것으로 다시 만들고, Realtime에서 두 표를 빼고, 두 표·함수 넷을 지움, 그 사이 놓인 블록은 남음). **되살리기(운영 SQL Editor)**: 지운 기록 줄을 지우면 그 장식이 돌아온다(이미 접속한 사람은 새로 고치면 보임). 최근 지운 것 `select x, y, removed_by, removed_at from public.town_decor_removed where map = 'plains' order by removed_at desc limit 50;` · 장식 하나 `delete from public.town_decor_removed where map = 'plains' and x = 31 and y = 16;` · 한 사람이 지운 것 `delete from public.town_decor_removed where map = 'plains' and removed_by = '<사람 id>';` · 어느 때 뒤 모두 `delete from public.town_decor_removed where map = 'plains' and removed_at >= '2026-12-14 00:00+09';` · 모두 `delete from public.town_decor_removed where map = 'plains';` · 되살린 장식 자리에 그 사이 놓인 블록(장식과 겹쳐 보임, 필요하면 지움) `select b.x, b.y, b.z, b.block, b.placed_by from public.blocks b where b.map = 'plains' and public.plains_decor_code(b.x, b.y) not in ('0', '#') and not public.plains_cell_open(b.x, b.y);`. **바닥 되살리기**(같은 식, 표만 `town_floor_removed`, x·y는 그 칸): 최근 지운 것 `select x, y, removed_by, removed_at from public.town_floor_removed where map = 'plains' order by removed_at desc limit 50;` · 한 칸 `delete from public.town_floor_removed where map = 'plains' and x = 30 and y = 27;` · 한 사람이 지운 것 `delete from public.town_floor_removed where map = 'plains' and removed_by = '<사람 id>';` · 어느 때 뒤 모두 `delete from public.town_floor_removed where map = 'plains' and removed_at >= '2026-12-14 00:00+09';` · 모두 `delete from public.town_floor_removed where map = 'plains';`(되살린 바닥 위에 그 사이 놓인 블록은 그대로 둬도 바닥 위에 놓인 것으로 보인다). x·y는 장식 왼쪽 위 칸이고, 칸이 무엇인지는 `townPlan.ts` `TOWN_PROPS`·`TOWN_BENCHES`·`TOWN_FURNITURE`·`TOWN_RAILS`에서 찾는다.

`20261213000000_plains_reserved_portals.sql`(시작마을 포탈 세 곳을 길 끝으로: `plains_reserved` 함수만 바꿈, 장식 칸 864·쓰임 칸 352(문 앞 통로, 새 포탈·도착 칸, 일어나는 칸 둘레, 자리에 다가가는 칸)·가림 59 = 금지 1275칸, 자유 2821칸(새로 금지 52, 새로 자유 63), 0~63 밖은 false, 함수 성질(sql·immutable·`search_path=''`)과 실행 권한(authenticated·service_role만, anon 없음) 그대로, 표 줄은 안 건드림)은 2026-12-13에 사용자가 운영 관리 화면 SQL Editor에서 실행했다(PM 전달). PM이 운영 DB를 읽기만으로 확인해 머리 확인 쿼리 13칸 모두 true(시작마을 블록 36개를 보는 `plains_blocks_36` 포함)를 봤다. 되돌리기는 화면을 되돌린 뒤 `20261212300000_plains_reserved_open.sql` 다시 실행(그 사이 놓인 블록은 남음).

`20261212300000_plains_reserved_open.sql`(시작마을 블록 놓기 허용: `plains_reserved` 함수만 바꿈, 장식 칸 861·쓰임 칸 371(문 앞 통로, 포탈·도착 칸, 일어나는 칸 둘레, 자리에 다가가는 칸)·가림 54 = 금지 1286칸, 자유 2810칸, 0~63 밖은 false, 함수 성질(sql·immutable·`search_path=''`)과 실행 권한(authenticated·service_role만, anon 없음) 그대로, 표 줄은 안 건드림)은 2026-12-13에 사용자가 운영 관리 화면 SQL Editor에서 실행했다(PM 전달). PM이 운영 DB를 읽기만으로 확인해 머리 확인 쿼리 13칸 모두 true, 시작마을 블록 32개를 봤다. 되돌리기는 `20261212200000_plains_reserved_all.sql` 다시 실행(그 사이 놓인 블록은 남음).

`20261212200000_plains_reserved_all.sql`(시작마을 fix2·TZ2: `plains_reserved` 함수만 바꿈, 64×64 전부 금지 = 금지 3793 → 4096칸·자유 0칸, 0~63 밖은 false, 함수 성질·권한(authenticated·service_role) 그대로, 표 줄은 안 건드림)은 2026-12-12에 사용자가 운영 관리 화면 SQL Editor에서 실행했다(PM 전달). PM이 운영 DB를 읽기만으로 확인해 머리 주석 확인 쿼리 12칸이 모두 true였고 시작마을 블록 32개가 그대로였다. 이제 시작마을에는 새 블록을 놓을 수 없고, 이미 놓인 32개는 남고 지울 수 있다. 되돌리려면 `20261212100000_plains_reserved_b2.sql`을 다시 실행한다.

`20261212100000_plains_reserved_b2.sql`(시작마을 B2: `plains_reserved` 함수만 바꿈, 예전 땅 2116칸 전부와 새 땅의 길·소품·포탈 칸 = 금지 3793칸, 자유 303칸(빈터 여덟), 권한 authenticated·service_role, 표 줄은 안 건드림)은 2026-12-12에 사용자가 운영 관리 화면 SQL Editor에서 실행했다(PM 전달). PM이 운영 DB를 읽기만으로 확인해 머리 주석 확인 14칸이 모두 true였고 시작마을 블록 39개가 그대로였다. 되돌리려면 `20261211100000_plains_reserved_town.sql`을 다시 실행한다.

`20261212000000_affinity_discount.sql`(직업 NPC 친밀도 할인: 표 `content_settings`(스위치 `perk.discounts_on` 처음 0)·`content_affinity_stages`·`content_discount_caps`·`content_price_rules`·`player_discount_usage`, 내부 함수 `npc_stage`·`npc_discount_bp`·`npc_discount_left`·`npc_discount_take`·`floor_sum`, 화면용 `discount_quote()`, 사기 함수 9개(buy_tool·buy_potion·buy_pet_treats·buy_rename_ticket·buy_gear·forge_gear·buy_seeds·buy_plots·buy_stat)를 운영 정의에 할인 줄만 더해 다시 만듦, 실행 권한 authenticated만)은 2026-12-12에 사용자가 운영 관리 화면 SQL Editor에서 실행했다(PM 전달). PM이 운영 DB를 읽기만으로 머리 주석 확인 쿼리를 돌려 15칸 모두 true를 봤다. 그 뒤 "배포해 줘"(PM 전달)로 화면 코드를 푸시(여든째 배포). 스위치가 0이면 모든 값이 원래 값이다. 배포 직후 사용자가 `update public.content_settings set value = 1 where key = 'perk.discounts_on';`로 켠다(사용자 "바로 켜기").

`20261211100000_plains_reserved_town.sql`(시작마을 64칸 넓히기 5B: `plains_reserved` 함수만 바꿈, 예전 244칸 + 새 땅 969칸 = 1213칸, 권한 authenticated만, 표 줄은 안 건드림)은 2026-12-11에 사용자가 백업 안내 뒤 운영 관리 화면 SQL Editor에서 실행했다(사용자 "실행했어", PM 전달). PM이 운영 DB를 읽기만으로 확인해 머리 주석 확인 쿼리 10칸 모두 true, 시작마을 블록 130개 중 금지 칸 위 0개. 그 뒤 "배포해 줘"(PM 전달)로 화면 코드(64칸 마을)를 푸시(일흔여덟째 배포). 되돌리기: `20261204600000_plains_reserved_mailbox.sql` 다시 실행.

`20261211000000_npc_affinity.sql`(NPC 친밀도: 표 `npc_affinity`(RLS, 자기 줄만 읽기, 쓰기 권한 없음, npc 24개 id만), 함수 `npc_talk`(로그인·아는 id·지금 맵 확인, 처음 3점, 한국 날짜 하루 +3, 100까지)·`npc_affinity_view`(자기 줄과 서버 시각), 실행 권한 authenticated만)은 2026-12-11에 사용자가 백업 뒤 운영 관리 화면 SQL Editor에서 실행했다(사용자 "실행했어", PM 전달). PM이 운영 DB를 읽기만으로 머리말 확인 쿼리를 돌려 11칸 모두 true, `npc_affinity` 줄 0을 봤다. 그 뒤 "배포해줘"(PM 전달)로 푸시(일흔일곱째 배포).

`20261206100000_clinic.sql`(성형외과: `hit_player`를 titles_ranking 본문 그대로 다시 만들고 공격 금지 맵에 `clinic` 한 칸만 더함, 권한 authenticated만)은 2026-12-06에 사용자가 운영 관리 화면 SQL Editor에서 실행했다. PM이 운영 DB를 읽기만으로 확인 쿼리(공유 노트 `code-clinic-1206.md` 5절, 8칸)를 돌려 모두 true를 봤다. 그때 운영 `hit_player`·`save_look` 본문 주석 글자가 깨져 있던 것을 다시 실행해 고쳤고 두 함수의 md5가 로컬과 같다(PM 확인). 다시 실행해도 된다(create or replace). 되돌리려면 `20261128200000_titles_ranking.sql`의 hit_player 절과 끝 권한 두 줄.

`20261206000000_avatar_looks.sql`(캐릭터 꾸미기 3단계: 표 `avatar_looks`(RLS·칸 권한), 함수 `save_look`(형식 다시 검사·60초에 한 번), `away_friends`·`letter_people`에 look_ver)은 2026-12-06에 사용자가 백업 뒤 운영 관리 화면 SQL Editor에서 실행했다. PM이 운영 DB를 읽기만으로 확인 쿼리(공유 노트 `code-avatar-look-1206.md` 5절)를 돌려 11칸 모두 true, `avatar_looks` 행 0개를 봤다. 그 뒤 "배포해 줘"(PM 전달)로 푸시.

`20261203000000_adventure_swap_hell_marsh.sql`(지옥 adv_2 ↔ 유령 늪 adv_10 자리 맞바꾸기: 지역 값·몬스터 레벨·중간 보스·무기 지역·드랍·보스·중간 보스 기록·이어짐·판 중인 판, 기록 표 `adventure_swap_1203`)은 2026-12-03에 사용자가 백업 뒤 운영 관리 화면 SQL Editor에서 실행했다(PM 확인 뒤 사용자가 "푸시해"). 코드 세션 11이 푸시 전에 운영 DB를 읽기만으로 지역 값과 기록 표를 봤다. **다시 실행해도 아무것도 하지 않는다**(이미 맞바뀌었으면 notice만).

away 모험 다섯 `20261202100000_adventure_town_gems.sql`·`20261202200000_adventure_trinkets.sql`·`20261202300000_adventure_drops.sql`·`20261202400000_adventure_six_slots.sql`·`20261202500000_adventure_maps_v11.sql`(마을 % 몫·보석 값·foe_x 0.85, 장신구 셋·판 중 바꾸기, 드랍 표·상점 밖·배움 1~4·거두고 돌려줌, 칸 6·균형 ×2.5, 맵 v11 몬스터 자리·새 중간 보스·판 초기화)은 2026-12-02에 사용자가 백업 뒤 운영 관리 화면 SQL Editor에서 차례로 실행했다(PM 확인 뒤 사용자가 "푸시해"). 코드 세션 11이 푸시 직후 운영 DB를 읽기만으로 다시 봄: 배포 절 마흔아홉째 '배포 뒤 확인'. **5번은 다시 실행하지 않는다**(판 초기화가 그 사이 새 판도 지움).

`20261128600000_farm_tend_split.sql`(tend_plots에 act 인자: 거두기·심기·칭찬 따로, 없으면 셋 다)은 2026-11-28에 사용자가 운영 관리 화면 SQL Editor에서 실행했다(PM 전달, 확인 쿼리 10칸 모두 true, 코드 세션 10이 운영 DB를 읽기만으로 다시 봐 10칸 true).

`20261128500000_pet_names.sql`(pet_care.name·rename_pet·pet_clean_name, 고르기·입양이 이름을 받음, 갈색 강아지 dog_brown: profiles_pet_kind check·set_pet·adopt_pet 목록·pet_food_value)은 2026-11-28에 사용자가 운영 관리 화면 SQL Editor에서 실행했다(PM 전달, 확인 쿼리 12칸 모두 true, 코드 세션 10이 운영 DB를 읽기만으로 다시 봐 12칸 true).

`20261128410000_profiles_grants.sql`(profiles 권한을 처음 설계대로: anon 권한 없음, authenticated는 읽기와 x·y·inventory·map 고치기만)은 2026-11-28에 사용자가 운영 관리 화면 SQL Editor에서 실행했다(PM 전달). 자체 운영으로 옮긴 뒤 profiles에 표 전체 권한이 다시 붙어 로그인한 사람이 REST로 자기 줄 모든 칸을 고칠 수 있던 것을 펫 확인 쿼리가 찾았다. PM이 운영 DB를 읽기만으로 확인: 권한 5칸 모두 true, profiles 표 UPDATE f·gold UPDATE f·x UPDATE t.

`20261128400000_pets.sql`(profiles.pet, 표 pet_rules·pet_care·player_items, 펫 함수, 고친 함수 adventure_settle·throw_log)은 2026-11-28에 사용자가 백업 뒤 운영 관리 화면 SQL Editor에서 실행했다(PM 전달, 확인 쿼리 12칸은 권한 SQL 실행 뒤 모두 true, PM이 운영 DB를 읽기만으로 확인).

`20261128200000_titles_ranking.sql`(강화 최고 기록·칭호·랭킹: profiles 칸 넷, 표 다섯, 함수 여섯, 고친 함수 여덟, 지난 값 채우기, 시험용 계정 rank_excluded)은 2026-11-28에 사용자가 백업 뒤 운영 관리 화면 SQL Editor에서 실행했다(PM 전달, 확인 쿼리 23칸 모두 true, rank_excluded 1, 코드 세션 9가 운영 DB를 읽기만으로 다시 봄).

`20261128100000_village_campfire.sql`(시작마을 새 건물·광장·산길 칸 블록 지움(가로등 하나)과 새로 막히는 칸에 선 사람 옮김, `plains_reserved`와 블록 놓기 정책(광장 원·캠프파이어 맵 금지), `hit_player` 공격 금지에 campfire, `campfire_tuning`·`campfire_stats`·`throw_log()`)은 2026-11-28에 사용자가 백업 뒤 운영 관리 화면 SQL Editor에서 실행했다(PM 전달, 사용자 "모두 true, 배포해 줘", 확인 쿼리 8칸 모두 true, 코드 세션 9가 운영 DB를 읽기만으로 다시 봐 8칸 true).

`20261128000000_farm_tend.sql`(농장 구획 돌보기 함수 `tend_plots(px, py, seed)` 하나, 표·행 바꿈 없음)은 2026-11-28에 사용자가 백업 뒤 운영 관리 화면 SQL Editor에서 실행했다(PM 전달, 사용자 "모두 true, 배포해 줘", 확인 쿼리 5칸 모두 true, 코드 세션 9가 운영 DB를 읽기만으로 다시 봐 5칸 true).

`20261127200000_villa_rooms.sql`(빌라 방 주인 표 `villa_rooms`, `claim_villa_room`·`villa_room_list`, `hit_player` 공격 금지에 villa로 시작하는 맵)은 2026-11-27에 사용자가 운영 관리 화면 SQL Editor에서 실행했다(PM 전달, 사용자 "모두 true, 배포해 줘", 확인 쿼리 6칸 모두 true, 코드 세션 8이 운영 DB에서 읽기만으로 다시 봐도 6칸 true).

`20261127100000_hideout_room.sql`은 2026-11-27에 사용자가 운영 관리 화면 SQL Editor에서 실행했다(PM 전달, 사용자 "모두 true 나왔다. 배포해라.", 확인 쿼리 6칸 모두 true, 코드 세션이 운영 DB에서 읽기만으로 다시 봐도 6칸 true, 블록 8·떨어진 것 2가 새 맵에 있음). 스물셋째 배포로 화면과 함께 올라감.

`20261127000000_room_use.sql`(방 꾸미기 새 거리: 블록 상태 바꾸기 toggle_block, 상자 box_items와 함수 셋·삭제 트리거, 천장 자리 z 9)은 2026-11-27에 사용자가 운영 관리 화면 SQL Editor에서 실행했다(PM 전달, 사용자 "모두 true, 배포해 줘", 확인 쿼리 8칸 모두 true, 코드 세션이 운영 DB에서 읽기만으로 다시 봐도 8칸 true). 스물두째 배포로 화면과 함께 올라감.

`20261126100000_adventure_maps_v10.sql`(모험 맵 v10 몬스터 자리)은 2026-11-26에 사용자가 운영 관리 화면 SQL Editor에서 실행했다(PM 전달, 사용자 "모두 true, 배포해 줘", 확인 쿼리 7칸 모두 true, 코드 세션이 운영 DB에서 읽기만으로 다시 봐도 7칸 true). 스물한째 배포로 화면(맵 자료 v10)과 함께 올라감.

`20261126000000_adventure_maps_v9.sql`(모험 맵 v9 몬스터 자리)은 2026-11-26에 사용자가 운영 관리 화면 SQL Editor에서 실행했다(PM 전달, 사용자 "모두 true, 배포해 줘", 확인 쿼리 7칸 모두 true, 코드 세션이 운영 DB에서 읽기만으로 다시 봐도 7칸 true). 스무째 배포로 화면(맵 자료 v9)과 함께 올라감.

**서버 옮김(2026-11-25, 코드 세션 4, 공유 노트 `self-host-plan.md`)**: 실제 서버가 Supabase 클라우드(`aodoapomrddwfamvwwzb`, 일시 중지, 한 달 보관)에서 이 PC의 자체 운영 Supabase(`https://its-sandbox.tailc69c42.ts.net`, 관리 화면 `http://127.0.0.1:8100`)로 바뀌었다. 클라우드 DB를 통째 백업해 넣었고(표 지문 같음, 사용자가 직접 바꾼 값도 같음), GitHub Actions 변수 `VITE_SUPABASE_URL`·`VITE_SUPABASE_KEY`를 사용자가 바꿨다. 아래 SQL 기록은 클라우드에서 실행한 것이고 새 서버에도 그대로 들어 있다.

`20261125100000_adventure_maps_v8.sql`(모험 맵 v8 몬스터 자리, 새 수문장, 수문장 이어짐 한 줄)은 2026-11-25에 사용자가 **새 서버** 관리 화면 SQL Editor에서 실행했다(PM 전달, 사용자 "전부다 true 나왔다. 배포해줘", 확인 쿼리 7칸 모두 true, 코드 세션이 운영 DB에서 읽기만으로 다시 봐도 7칸 true). 열아홉째 배포로 화면(맵 자료 v8)과 함께 올라감.

`20261125000000_adventure_rainbow_no_exp3.sql`(일곱 빛 노랑 다섯 자리 bonus를 null로)은 2026-11-25에 사용자가 실행했다(PM 전달, 사용자 "모두 true, 배포해 줘", 확인 쿼리 6칸 모두 true). 열여덟째 배포로 화면 변경(맵 자료·구역 글)과 함께 올라감.

`20261124000000_adventure_boss_bp.sql`(보스 BP 3, 설정 표 bp_boss·bp_mini 두 줄, adventure_battle이 표에서 읽음)은 2026-11-24에 사용자가 실행했다(PM 전달, 사용자 "모두 true, 배포해 줘", 확인 쿼리 6칸 모두 true). 열다섯째 배포로 화면 변경과 함께 올라감.

`supabase/migrations`의 모든 파일(마지막 `20261127100000_hideout_room.sql`)을 사용자가 SQL Editor에서 실행했다고 알렸다. `20261123100000_adventure_tuning.sql`(설정 표 adventure_tuning 14줄, adventure_battle이 표에서 읽음, 확인 쿼리 8칸 모두 true)은 2026-11-24에 실행했다(PM 전달, 사용자 "모두 true가 나왔다."). 이 파일과 화면 변경은 2026-11-24 열넷째 배포로 올라갔다(PM 전달, 사용자 "모두 true, 배포해 줘"). 실행부터 푸시까지는 예전 화면이 이 SQL과 함께 돌았다(문제없음, 코드 노트 `code-tuning-table-1123.md` 8절). `20261123000000_adventure_drop8_weaker.sql`(보통 몬스터 무기 드랍 0.08, 몬스터 체력·공격 × 0.8, 확인 쿼리 7칸 모두 true)은 2026-11-23 열셋째 배포 전에 실행했다(PM 전달, 사용자 "모두 true, 배포해 줘"). `20261121300000_adventure_maps_v7.sql`(맵 v7 몬스터·레벨, 보스·중간 보스 판마다 한 번, 보스 무기 드랍 0.15, 확인 쿼리 23칸 모두 true)은 2026-11-21 열한째 배포 전에 실행했다(PM 전달, 사용자 "모두 true, 배포해 줘"). `20261121200000_adventure_maps_v6.sql`(몬스터 자리 v6, 확인 쿼리 7칸 모두 true)은 2026-11-21 열째 배포 전에 실행했다(PM 전달). `20261121100000_adventure_maps_v5.sql`(맵 v5, 확인 쿼리 11칸 모두 true)은 2026-11-21 아홉째 배포 전에 실행했다(PM 전달). `20261121000000_adventure_boss_drop.sql`(보스·중간 보스 무기 드랍을 일반 몬스터와 같은 식으로, 확인 쿼리 6칸 모두 true)은 2026-11-21 여덟째 배포 전에 실행했다(PM 전달). `20261120000000_adventure_harder.sql`(경험치 10, 몬스터 체력 × 2·공격 × 1.5, 확인 쿼리 6칸 모두 true)도 2026-11-20에 실행했다(파일은 아직 커밋 전, 디자인 바닥·꾸밈과 함께 배포). `20261119210000_adventure_gate.sql`(수문장·경험치, 확인 쿼리 7칸 모두 true)도 넷째 배포 전에 실행했다. 2026-11-19에 `20261119200000_adventure_expansion.sql`(새 지역 여섯, 확인 쿼리 14칸 모두 true)도 셋째 배포 전에 실행했다. 2026-11-19에 `20261119000000_adventure_numbers.sql`(배포 2cb55ad 전)과 `20261119100000_adventure_strengths.sql`(파일은 아직 커밋 전, 다음 배포 때)을 실행했다(둘 다 확인 쿼리 모두 true, PM 전달). 2026-11-18 둘째 배포 전에 `20261118200000_adventure_rework.sql`을 실행했다(사용자 "SQL 실행했다", PM 전달). 2026-11-18 첫 배포 전에 `20261117000000_adventure.sql`과 `20261118100000_read_memo.sql`을 실행했다. 2026-11-16 넷째 배포 전에 `20261116040000_farm_gate.sql`을 실행했다(확인 select의 count 200, PM 전달). 2026-11-16 셋째 배포 전에 `20261116020000_forge_luk.sql`과 `20261116030000_work_prop_cells.sql`을 실행했다(PM 전달 "실행했다 배포해줘", 공개 키 확인은 권한 검사에 막혀 못 함). `work_prop_cells`는 새 번들이 뜬 뒤 한 번 더 실행한다. forge_luk를 되돌리는 SQL은 공유 노트 `sql-drafts/forge_luk_rollback.sql`(보상은 되돌리지 않음, 실행 전 PM에 알림). 그 앞 `20261116010000_interior_rooms.sql`은 2026-11-16 실행 success를 PM이 전했다(그 앞 다섯 파일은 공개 키로 들어간 것을 확인, `interior_rooms`는 `hit_player` 본문만 바꿔 공개 키로는 확인 못 함). 대장간 SQL을 되돌리는 SQL은 공유 노트 폴더 `sql-drafts/forge_rollback.sql`(실행한 적 없음). 2026-11-08 이후 파일의 확인 결과는 위 배포 항목에 적었다. `20261107050000_tower_size.sql`까지 공개 키로 확인한 것과 못 한 것:

- 확인함: `rooms` 표와 `give_room` 함수가 없어짐(`20261107040000_tower.sql`), `top_players`, `tools` 있음.
- 확인 못 함: 블록 insert 정책(`20261107050000`), `hit_player` 본문(1층 공격 금지), 스텟 0.1% 공식(`20261107020000`). 사용자의 블록과 전투 테스트로 확인한다.

`20261110010000` 이후의 변경은 아직 없다. `20261113000000_ground_items.sql`은 사용자가 실행했다고 알렸고 공개 키로 표와 함수가 있는 것을 확인했다. `20261113010000_rename.sql`(닉네임 변경권)도 사용자가 실행했다고 알렸고 공개 키로 칸과 함수가 있는 것을 확인했다.

## 사용자가 실제 DB에서 직접 바꾼 값 (저장소 SQL에 없음)

사용자가 직접 해 보면서 밸런스를 맞추려고 SQL Editor나 Table Editor로 실제 DB 값을 바꾸고 PM에게 알린 것이다(2026-11-23 사용자 "내가 임의로 바꿀때마다 말해주겠다."). 위가 최근이다.

- **2026-12-20(사용자가 운영에서 실행, PM이 읽기로 확인, 대화로 바뀌는 친밀도 `content_settings`)**: 사용자 "추천대로 늘려". `ai.dislike_points` -1 → **-2**, `ai.npc_gain_cap` 1 → **5**, `ai.npc_loss_cap` 2 → **5**, `ai.account_gain_cap` 6 → **20**(12-20 03:18). 저장소 SQL의 처음 값은 예전 값이라, 나중 SQL이 되돌리지 않게 한다.
- **2026-12-18~19(사용자가 운영에서 실행, PM이 읽기로 확인, NPC AI 대화 설정 `content_settings`)**: `ai.talk_on` 0 → **1**(12-18 22:42, 선택지 대화 켬), `ai.say_on` 0 → **1**(12-18 23:32, 직접 말하기 켬), `ai.choice2_weight` 40 → **0**(12-19 19:50, 사용자 "늘 3개로": 새 턴은 늘 선택지 3개). 저장소 SQL `20261218100000_ai_talk.sql`의 처음 값은 0·0·40이다(on conflict do nothing이라 다시 실행해도 덮지 않음).
- **2026-12-12 규칙(사용자 "모든 수치는 운영 DB가 최종이다. 기록된 수치가 다른게 있어도 운영 DB가 맞는것이다.")**: 모든 숫자는 운영 DB 값이 정답이다. 저장소 SQL·로컬 DB·기획 문서(docs/balance/)·game.md와 다르면 운영 DB를 따른다. 기획 계산과 새 SQL은 운영 DB를 읽기만으로 확인한 값에서 출발하고, 함수를 다시 만드는(create or replace) SQL은 운영의 지금 함수 정의를 먼저 읽어 그 안의 숫자를 되돌리지 않는다.
  - 이때 찾은 차이(npc-review가 운영 읽기로 찾음): 바리스타 스텟 값이 운영은 20+50n, 저장소 SQL·current.md는 20+10n이다. 언제 바뀌었는지 기록 없음. 운영 값이 맞다. 농장 문서 farm.md(땅값 1.03배, 작물 7배)도 운영과 다르다. 운영 기준 농장 수입은 하루 약 21만~28만G.
- **2026-12-04(사용자가 운영에서 실행, PM이 읽기로 확인)**: 사용자 "fe, test2 계정은 제외해라." 시험 계정 fe·test2를 `profiles.rank_excluded = true`로 바꿈(운영 SQL Editor). 부재 중 친구·편지 받는 사람·순위가 rank_excluded로 거르므로 코드는 그대로. 바꾸기 전 운영 읽기: fe false, test2 false, test true.
- **2026-12-03(지옥·유령 늪 자리 맞바꾸기 SQL `20261203000000_adventure_swap_hell_marsh.sql`을 운영에서 실행함, 운영 읽기로 adv_2 세기 18.444375 확인)**: 이 SQL은 지역 값(세기·보스 레벨·보스 세기)을 자리를 따라 맞바꾼다. 그래서 아래 2026-11-28~30의 유령 늪(adv_10) 직접 바꾼 세기 18.444375·보스 세기 27.658125·중간 보스 28.839375·27.961875는 지옥(adv_2) 줄로 옮겨진다(지옥 중간 보스 넷: 1·2는 28.839375, 3·4는 27.961875). 지옥이던 값(세기 3.9 등)은 유령 늪 줄로 간다. 바꾸기 전 값은 표 `adventure_swap_1203`.
- **2026-12-02(away 모험 3번 SQL `20261202300000_adventure_drops.sql`을 운영에서 실행함)**: 아래 2026-11-28 흡혈 목걸이 값 가운데 `leech_3` 0.10을 3번 SQL이 **0.15**로 덮었다(away 작업에서 사용자가 정한 값, 운영 읽기로 0.15 확인). `leech_4` 0.20은 그대로다.
- **2026-11-30 기준 정함(사용자 "지금 기준이 Original이다")**: 2026-11-30 운영 DB의 모험 값(지역·보스·중간 보스 세기, 설정 표, 장신구·보석, 무기, 몬스터 자리, 마을 `stats` 값 포함)이 Original(기준값)이다. 밸런스를 바꿀 때는 이 값에서 출발하고, 아래 예전 배수 이력이나 저장소 마이그레이션 숫자로 되돌려 계산하지 않는다. 다른 계정에 보내는 프롬프트는 공유 노트 `adventure-balance-prompt-1130.md`(사본 `C:\Users\its\Documents\adventure-balance-prompt-1130.md`).
- 2026-11-28~30 사이(PM이 2026-11-30 운영 DB를 읽어 찾음, 사용자에게 알림): 별 하늘(`adv_7`, sort 7)부터 유령 늪(`adv_10`, sort 10)까지도 보통·보스·중간 보스 세기가 아래 × 1.35 값의 **× 1.25**로 들어가 있다. 그래서 지금은 sort 7~14 모두 처음 값의 × 1.6875다. PM이 드렸던 `sort between 7 and 10` × 1.25 SQL을 사용자가 실행한 것으로 보인다(아래 '둘째' 줄의 "sort 7~10은 × 1.35 그대로"는 이제 맞지 않음).
  - 지금 값(2026-11-30 읽음, sort 7 → 10): 지역 세기 12.4875, 13.753125, 15.406875, 18.444375 / 보스 세기 18.208125, 22.055625, 26.02125, 27.658125 / 중간 보스 adv_9 25.498125·26.29125, adv_10 28.839375·27.961875. 저장소의 마이그레이션 파일과 로컬 DB에는 바뀌기 전 값이 그대로 있다. 기획 계산기(`docs/balance/dungeon-run.js`)는 2026-11-24부터 기본값이 '나'(D_RAMP 1.15)라서, 지금 실제 DB 값(1.12)으로 셈하려면 `D_RAMP=1.12`를 붙인다. 평원 보스 5.76은 `BOSS_D=5.76`을 붙여야 쓴다.

- 2026-11-28(둘째): 뼈 사막(`adv_11`, sort 11)부터 화산 폭풍(`adv_14`, sort 14)까지 보통·보스·중간 보스 세기 **× 1.25** 더(아래 × 1.35 위에 곱함, 합쳐 × 1.6875). 사용자가 sort ≥ 11, × 1.25 SQL을 실행하고 PM에게 붙여 보냄. PM이 실제 DB를 읽기만으로 한 번 곱해진 값임을 확인함(예: 뼈 사막 16.794 → 20.9925).
  - 실행한 SQL: `update public.adventure_zones set strength = strength * 1.25, boss_strength = boss_strength * 1.25 where sort >= 11;` `update public.adventure_minis as m set strength = m.strength * 1.25 from public.adventure_zones as z where z.id = m.zone and z.sort >= 11;`(begin … commit 안, 확인 select 포함)
  - 새 값(sort 11 → 14). 지역 세기 20.9925, 24.249375, 28.4175, 32.754375 / 보스 세기 32.63625, 36.18, 46.3725, 49.595625 / 중간 보스 adv_11 31.303125·30.9825, adv_12 36.18·35.80875, adv_13 46.3725·47.21625, adv_14 51.013125·50.068125.
  - sort 7~10은 아래 × 1.35 값 그대로다.
- 2026-11-28: 별 하늘(`adv_7`, sort 7)부터 화산 폭풍(`adv_14`, sort 14)까지 보통·보스·중간 보스 세기 **× 1.35**. PM이 sort ≥ 9 × 1.5 SQL을 드렸고, 사용자가 sort ≥ 7, × 1.35로 바꿔 실행한 뒤 "이렇게 해놨다. 기억해둬라". PM이 실제 DB를 읽기만으로 한 번 곱해진 값임을 확인함(예: 별 하늘 7.40 → 9.99). 아래 2026-11-25 값을 대신한다(sort 7~14만).
  - 실행한 SQL: `update public.adventure_zones set strength = strength * 1.35, boss_strength = boss_strength * 1.35 where sort >= 7;` `update public.adventure_minis as m set strength = m.strength * 1.35 from public.adventure_zones as z where z.id = m.zone and z.sort >= 7;`(begin … commit 안에서, 확인 select 포함)
  - 새 값(sort 7 → 14 차례). 지역 세기 9.99, 11.0025, 12.3255, 14.7555, 16.794, 19.3995, 22.734, 26.2035 / 보스 세기 14.5665, 17.6445, 20.817, 22.1265, 26.109, 28.944, 37.098, 39.6765 / 중간 보스 adv_9 20.3985·21.033, adv_10 23.0715·22.3695, adv_11 25.0425·24.786, adv_12 28.944·28.647, adv_13 37.098·37.773, adv_14 40.8105·40.0545(adv_7·adv_8은 중간 보스 없음).
  - 앞 값은 아래 2026-11-25 줄(지역 7.40, 8.15, 9.13, 10.93, 12.44, 14.37, 16.84, 19.41 / 보스 10.79, 13.07, 15.42, 16.39, 19.34, 21.44, 27.48, 29.39 / 중간 보스 adv_9 15.11·15.58 … adv_14 30.23·29.67).
  - 구름 정원(sort 6)까지와 평원 보스 5.76은 그대로다. 평원 수문장은 `adventure_spots` 줄의 지역이 `adv_4`(벼랑길)라 바뀌지 않는다.
  - 곱하는 SQL이라 다시 실행하면 또 곱해진다. 계산기로 셈하려면 sort 7~14에 × 1.35를 더 붙인다.
- 2026-11-28: 장신구 흡혈 목걸이 효과를 열 배로. 3단계 `leech_3` 0.01 → **0.10**, 4단계 `leech_4` 0.02 → **0.20**(값·이름·값어치 다른 칸은 그대로). 사용자 "장신구에서 흡혈 목걸이의 효과를 늘린다. 1% -> 10% , 2% -> 20% 로 늘린다." → PM이 SQL을 드림 → 사용자가 `backup-prod.ps1`로 백업한 뒤 실행("실행했어"). PM이 실제 DB를 읽기만으로 0.10·0.20을 확인함.
  - 실행한 SQL: `update public.adventure_items set value = 0.10 where id = 'leech_3' and kind = 'leech';` `update public.adventure_items set value = 0.20 where id = 'leech_4' and kind = 'leech';`
  - 앞 값은 `20261119200000_adventure_expansion.sql`이 넣은 것(그 뒤 SQL은 이 값을 바꾸지 않음). 서버 전투(`adventure_power`의 장신구 흡혈 = 낀 것 가운데 가장 큰 값)가 바로 읽고, 화면 설명("때린 피해의 10% 회복", "흡혈 10%")은 새로 고치면 바뀐다. 코드는 바꾸지 않았다.
- 2026-11-25: 구름 정원부터 화산 폭풍까지 배율을 × 1.15에서 **× 1.12**로 낮춤. 값 = round(앞 값(로컬 DB, × 1.15 전) × 1.12^(sort − 5), 2)(구름 정원 × 1.12 … 화산 폭풍 × 2.77). 사용자 "조금만 배율을 낮출수 있나?" → PM 질문에 "1.12 (추천)", 실행 뒤 "모두 true"(PM 전달). 아래 2026-11-24 값을 대신한다.
  - 실행한 SQL: 공유 노트 `sql-drafts/late_zones_strength_112.sql`(PM이 만듦, 값을 직접 넣는 꼴이라 몇 번 실행해도 같음, PM이 로컬에서 두 번 실행해 확인 5칸 true를 보고 되돌림, 맨 아래 확인 5칸 실제 DB에서 모두 true).
  - 새 값. 지역 세기 6.38, 7.40, 8.15, 9.13, 10.93, 12.44, 14.37, 16.84, 19.41 / 보스 세기 10.19, 10.79, 13.07, 15.42, 16.39, 19.34, 21.44, 27.48, 29.39(sort 6 → 14 차례) / 중간 보스 adv_6 (1~4) 10.08, 9.74, 9.97, 10.30, adv_9 15.11, 15.58, adv_10 17.09, 16.57, adv_11 18.55, 18.36, adv_12 21.44, 21.22, adv_13 27.48, 27.98, adv_14 30.23, 29.67.
  - 평원~일곱 빛 들판(sort 1~5)과 평원 보스 5.76은 그대로다. 평원 수문장은 화산 폭풍 세기를 써서 × 2.77이 됐다.
- 2026-11-24: 구름 정원(`adv_6`, sort 6)부터 화산 폭풍(`adv_14`, sort 14)까지 지역 세기·보스 세기·중간 보스 세기 × 1.15^(sort − 5)(구름 정원 × 1.15 … 화산 폭풍 × 3.52). 기획 안 '나'(dungeon-rework.md 17장 '후반이 쉬워지는 까닭과 고치는 안', 후반 지역 세기가 거의 같아 구름 정원을 뚫으면 뒤가 프리패스였음). 사용자 "나 안 (1.15)", 실행 뒤 "모두 true, 배포해 줘"(PM 전달).
  - 실행한 SQL: 공유 노트 `sql-drafts/late_zones_strength_115.sql`(PM이 만듦, 값을 직접 넣는 꼴이라 몇 번 실행해도 같음, 맨 아래 확인 5칸 모두 true).
  - 새 값. 지역 세기 6.56, 7.80, 8.82, 10.14, 12.47, 14.57, 17.29, 20.80, 24.63 / 보스 세기 10.47, 11.37, 14.14, 17.14, 18.71, 22.67, 25.80, 33.96, 37.29(sort 6 → 14 차례) / 중간 보스 adv_6 (1~4) 10.35, 10.01, 10.24, 10.58, adv_9 16.79, 17.32, adv_10 19.51, 18.91, adv_11 21.74, 21.51, adv_12 25.80, 25.54, adv_13 33.96, 34.57, adv_14 38.34, 37.64.
  - 앞 값은 로컬 DB(저장소 SQL과 같음): 지역 5.7, 5.9, 5.8, 5.8, 6.2, 6.3, 6.5, 6.8, 7 / 보스 9.1, 8.6, 9.3, 9.8, 9.3, 9.8, 9.7, 11.1, 10.6.
  - 평원~일곱 빛 들판(sort 1~5)은 그대로다. 평원 수문장은 화산 폭풍 세기를 써서 × 3.52가 됐다. 경험치·금화·드랍 식과 화면은 그대로다.
- 2026-11-23: 평원(`adv_1`) 보스 세기 × 0.9. 사용자가 실행한 SQL: `update public.adventure_zones set boss_strength = boss_strength * 0.9 where id = 'adv_1';`. 값 6.4 → 5.76(앞 값은 `20261119200000_adventure_expansion.sql`이 넣은 것이고 그 뒤 SQL은 이 값을 바꾸지 않았다. PM이 실제 DB에서 본 값은 아니다). 평원 보스의 체력과 공격이 모두 그 전의 90%가 된다(경험치·금화·드랍은 그대로).

지킬 것:
- 업데이트 내역(`src/updates.ts`)에도, 커밋 메시지에도 넣지 않는다(2026-11-23 사용자 "너만 기록하고, 배포될때 사람들에게 새로운걸 알리는 부분에는 포함하지 않는다"). PM만 기록한다. 기획 세션과 코드 세션에 따로 고치라고 하지 않는다.
- 모험 SQL을 새로 만들 때 이 목록의 값을 덮어쓰지 않는다. 세기나 레벨을 다시 넣는 SQL이면 이 목록의 값을 쓴다(PM이 정한 것).
- `20261123000000_adventure_drop8_weaker.sql` 확인 쿼리의 세기 합 칸(strengths_same, 405.8)은 이제 false로 나온다(위 직접 바꾼 세기 때문에 실제 DB 합이 다름, 2026-11-24에는 405.16). 다른 칸은 그대로다.

## 사용자가 아직 정하지 않은 것

- 모험 균형의 보석 드랍 자리(2026-12-02 away 모험): 드랍 줄이 없어 어디서도 안 나온다. 사용자 "맵은 나중에 내가 추가 해줄것이다". 단계별 적정 보스 레벨 표는 `git show dd697b9:docs/agent/inbox/away-1202-adventure-handoff.md` 6절, 요약은 배포 절 마흔아홉째 항목.
- 던전 몬스터 능력치와 보상: 실제 DB는 2026-11-16부터 대장간용 최종값이다. 던전 세션이 사용자와 밸런스를 정해 `docs/balance/dungeon.md`에 적었다(2026-11-15: 평원 기준 +10 장검·체력 100에서 작업의 5배, 지옥 기준 +20 장검·체력 200·방어구 +10에서 8배, 처치 골드에 1 + LUK/300, 몬스터 체력은 다시 차지 않음). 대장간 전에 쓸 값(dungeon.md 5)은 사용자가 지금 실제 DB에 넣기로 했다(SQL은 dungeon.md 7, 실행했다는 알림은 아직 없음). 대장간·전투(B·C) 배포 때 넣을 값(dungeon.md 4)과 `kill_monster` LUK 배율은 사용자가 "넘겨"를 골라 PM 세션('rpg총괄세션')을 거쳐 코드 세션에 넘어왔고, `20261116000000_forge.sql`에 넣었고 사용자가 실제 DB에 실행했다(2026-11-16, 임시 값을 넣었든 안 넣었든 최종값으로 덮어씀). 표 값은 SQL `update public.monsters ...`로 바꾸고 재배포는 필요 없다(접속할 때 읽음). LUK 배율은 `kill_monster`를 고쳐야 한다.

- 실제 서버에 이미 놓인 나무 블록 가운데 포탈·안내판을 가리는 것을 치울지(2026-11-16 PM 전달, 아직 안 정함). 대장간 배포부터는 그런 블록이 반투명으로 보인다. 지우는 SQL은 만들지 않았다.
- 증권거래소 차익 막기: 가격이 정각에만 바뀌어 실제 시세를 보고 정각 직전에 사서 직후에 팔 수 있다고 알렸다. 막으려면 수수료나 정각 전후 거래 금지를 넣는다(지금은 수수료 없음).
- 아이티공간 주가 폭: 한 시간마다 -3% ~ +2.5%(`stocks.drift` -0.0025, `swing` 0.0275, 하루 평균 약 -6%). 표 값이라 재배포 없이 바꾼다.
- 스텟 가격(기본 20G, 1포인트마다 +10G, `20261111010000_balance.sql`의 `update public.stats set base_price = 20, price_step = 10`, 뒤의 SQL은 이 값을 바꾸지 않음). 0포인트에서 10포인트 사면 650G, 100포인트 51,500G다(스텟 다섯 모두 같음, 로컬 DB도 20·10). 예전에 알린 200G·+100G(10포인트 6,500G, 100포인트 515,000G)는 이 SQL 전 값이다. 노동 시간 환산은 그 뒤 작업 수입이 바뀌어 다시 재지 않았다.
- 휴대폰에서 아직 안 되는 조작(블록, 점프, 달리기, 작업, 인벤토리, 채팅)을 어떻게 할지. 휴대폰 화면에서는 키 안내, 미니맵, 랭킹 패널이 위쪽 절반을 가린다.
- 계단을 진짜 높이로 바꿀지(지금은 평면에 계단 무늬).
- 엘리베이터 안에서 공격을 막을지(지금은 쓸 수 있고, 막으려면 SQL `hit_player`도 바꿔야 함).
- 9층, 2·3·5·6층의 쓰임(지금은 못 감).
- 개인 방과 가구: 사용자가 행복 아파트를 철거하면서 개인 방을 없앴다. 나중에 다시 만들면 가구 한 개를 한 줄로 저장해 약 115바이트였던 측정치를 참고한다.

## 지난 결정 (다시 묻지 않는다)

- 맵 설계 기본 원칙: 큰 대륙이 있고 우리 맵은 그 일부분을 보여 준다(2026-12-21 사용자). 맵의 바깥에도 땅이 이어져 보이고, 땅이 정말 끝나는 곳은 바다와 하늘뿐이다. 대륙 안의 자리와 바깥 땅 규칙은 game.md '맵 설계 기본 원칙'. 하늘 섬은 땅 대신 구름 바다 아래로 먼 대륙을 옅게 보인다(PM이 정함). 뒷산부터 적용했고, 나머지 여덟 맵의 모습은 사용자가 사진을 보고 "이대로 확정"(2026-12-21, PM 창). 눈 고원 바깥 나무에 도는 초록빛도 알린 뒤의 답이라 그대로 둔다. 언덕 맵의 바닥 그림은 지금 맵과 바로 앞에 있던 맵 것만 GPU에 둔다(2026-12-21 PM이 정함).
- 주거단지와 행복 아파트, 개인 방은 철거했다(2026-11-07). 새 플레이어는 아이티공간 7층에서 태어난다.
- 시작마을 남쪽 포탈은 없앴다.
- 스텟 1포인트 효과는 0.1%.
- 블록은 아이티공간 1층(카페, 2026-11-10부터), 4·7·8층, 옥상과 작업장에만 놓는다. 1층은 블록은 되지만 공격은 막힌 채로 둔다.
- 엘리베이터 버튼은 7층이 맨 위인 세로 한 줄.
- 작업 도구 이름과 설명은 농담 없이 평범하게.
- 새로 쓰는 문구는 모두 담백하게, 이미 있는 위트 문구는 그대로(2026-11-13).
- 레벨은 고정 경험치 방식이고, 바꿀 때 기존 레벨을 모두 Lv.1로 되돌린다(2026-11-08).
