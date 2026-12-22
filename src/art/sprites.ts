import { XMAS } from '../game/xmasFlag';
import { assetUrl } from '../assetUrl';
import { HOMES } from '../game/homes';

/** public/sprites 폴더의 이미지를 게임 시작 전에 한 번에 읽어 둔다. */
const NAMES = [
  'Smoke0000',
  'Smoke0001',
  'Smoke0002',
  'block-textures',
  'board',
  // 게시판·명예의 전당 간판, 빌라 앞 벤치, 산길 아치, 우체통 뒷모습(2026-12-07 시작마을 후속, ChatGPT 그림, art-source/village-follow fit_props.py).
  // 돌린 시작마을에서 뒤를 보는 방향에 쓴다(interiorTurn.ts propArt).
  'board-back',
  'villa/bench-out-back',
  'camp/arch-y-back',
  'xmas/mailbox-back',
  'bull',
  'cabin',
  'cafe-table',
  'castle',
  'chapel',
  'clock',
  'counter',
  // 카운터 네 방향(2026-12-12 1층 카페 B2 C01, art-source/cafe/make_cafe_art.py): -x 앞이 +x, -back·-x-back 뒷모습(수납장). interiorTurn.ts propArt
  'counter-x',
  'counter-back',
  'counter-x-back',
  'crops',
  'exchange',
  'firtree',
  'fish',
  'fruit',
  'furniture',
  // 가구 뒷모습 _3·_4(2026-12-05 화면 회전 1단계, 디자인 세션 16 art-source/rotate/back)
  'furniture-back',
  'house',
  'inn',
  'oaktree',
  'pinetree',
  'plant',
  'tailor',
  'tavern',
  'team',
  'team-back',
  'thatched',
  'tiles',
  'treehouse',
  'villa',
  'watchtower',
  // 던전 몬스터(art-source/monsters/make-monsters.cjs)
  'monsters/orc',
  'monsters/soldier',
  'monsters/demon',
  'monsters/blood',
  // 상점 안 소품(디자인 세션, art-source/interior/make-props.cjs). -x는 앞면이 +x로 돌아간 그림이다.
  'mart-counter',
  'mart-counter-x',
  'mart-shelf-fruit',
  'mart-shelf-fruit-x',
  'mart-shelf-goods',
  'mart-shelf-goods-x',
  'mart-shelf-drinks',
  'mart-shelf-drinks-x',
  'mart-fridge',
  'mart-fridge-x',
  // 체력 포션(newassets/포션의 potion86, 90, 87)
  'potions/small',
  'potions/medium',
  'potions/large',
  // 농장 작물(art-source/farm/make-crops.cjs)
  'farm/crops',
  // 시작마을 동굴 입구(디자인 세션 art-source/adventure, 2026-11-17). 기존 던전 입구다. -x는 문이 오른쪽 면이다.
  'cave-x',
  // 대장간 건물과 안 소품(디자인 세션, 2026-11-15). 이름에 -x가 붙은 소품은 앞면이 오른쪽 면이다.
  'smithy',
  'smithy-forge',
  'smithy-forge-x',
  'smithy-anvil',
  'smithy-anvil-x',
  'smithy-weapon-rack',
  'smithy-weapon-rack-x',
  'smithy-armor-stand',
  'smithy-armor-stand-x',
  'smithy-case',
  'smithy-case-x',
  'smithy-barrel',
  'smithy-coal',
  // 대장간 무기: 손에 든 그림과 아이콘(src/art/forgeArt.ts가 칸 자리)
  'forge/held',
  'forge/icons',
  // 무기 강화 금빛(2026-11-28, 디자인 세션 16 art-source/weapon-glow/out/final, src/art/goldArt.ts가 칸 자리): 손에 든 그림·밤 빛·아이콘,
  // +30 칼자국·총구 터짐·총알. 게임 텍스처는 처음 금빛 무기를 그릴 때 올린다(src/game/weaponGlow.ts).
  'forge/gold-held',
  'forge/gold-light',
  'forge/gold-icons',
  'forge/gold-slash',
  'forge/gold-muzzle',
  'forge/gold-bullet',
  // 건물 안 다시 꾸미기 소품 28장(디자인 세션, 2026-11-16, interior-restyle.md)
  'mart-freezer',
  'mart-freezer-x',
  'mart-coffee',
  'mart-coffee-x',
  'mart-baskets',
  'mart-pallet',
  'casino-slot',
  'casino-slot-x',
  'casino-roulette',
  'casino-cashier',
  'casino-cashier-x',
  'exchange-desk',
  'exchange-desk-x',
  'exchange-kiosk',
  'exchange-kiosk-x',
  'office-server',
  'office-server-x',
  'office-bookshelf',
  'office-bookshelf-x',
  'office-cooler',
  'office-cooler-x',
  'office-printer',
  'office-printer-x',
  'lobby-vending',
  'lobby-vending-x',
  'roof-hvac',
  'roof-solar',
  'roof-solar-x',
  // 노동청·농협 안 소품(디자인 세션, 2026-11-16, labor-coop-rooms.md). 쓰는 것만 읽는다.
  'labor-counter',
  'labor-lockers',
  'labor-toolrack',
  'labor-bench-x',
  'labor-ticket',
  'coop-counter',
  'coop-seeds',
  'coop-seeds-x',
  'coop-seedlings',
  'coop-seedlings-x',
  'coop-sacks',
  'coop-crates',
  'coop-scale-x',
  // 화면을 돌리면 보이는 다른 쪽 짝(2026-12-06 Q/E 1.5단계, 그림은 디자인 세션이 그려 둔 것)
  'labor-counter-x',
  'labor-lockers-x',
  'labor-toolrack-x',
  'labor-bench',
  'labor-ticket-x',
  'coop-counter-x',
  'coop-scale',
  // 성형외과 건물과 안 소품(2026-12-06, ChatGPT 그림을 줄여 색을 맞춤, art-source/clinic/). -x는 앞면이 +x로 돌아간 그림이다.
  'clinic',
  'clinic-desk',
  'clinic-desk-x',
  'clinic-chair',
  'clinic-chair-x',
  'clinic-cabinet',
  'clinic-cabinet-x',
  'clinic-mirror',
  'clinic-mirror-x',
  // 작업장 네 곳 소품(디자인 세션, 2026-11-16, workplace-art.md, src/game/workLayouts.ts). 쓰는 것만 읽는다.
  'work-cliff',
  'work-cliff-x',
  'work-crane',
  'work-cart',
  'work-rubble',
  'work-blocks',
  'work-logpile',
  'work-logpile-x',
  'work-sawhorse',
  'work-firewood',
  'work-stump',
  'work-campfire',
  'work-fruittree',
  'work-bush',
  'work-scarecrow',
  'work-basket',
  'work-wheelbarrow',
  'work-wheelbarrow-x',
  'work-dock',
  'work-boat',
  'work-bench',
  'work-bench-x',
  'work-rodrack',
  'work-tackle',
  'work-dryrack',
  'work-lantern',
  // 농장 꾸밈(2026-11-16, 디자인 세션 farm-decor.md, src/game/farmLayout.ts)
  'farm-haystack',
  'farm-bales',
  'farm-bales-x',
  'farm-well',
  'farm-shed',
  'farm-shed-x',
  'farm-fence',
  'farm-fence-x',
  // 돌린 화면의 뒷모습(-back 앞면이 화면 오른쪽 위, -x-back 왼쪽 위)과 새로 그린 -x(2026-12-06 화면 회전 2단계, ChatGPT 그림을 줄여
  // 색을 맞춤, art-source/rotate-2/). 고르는 곳은 interiorTurn.ts propArt.
  'cabin-x',
  'cabin-back',
  'cabin-x-back',
  'fruit-x',
  'fruit-back',
  'fruit-x-back',
  'fish-x',
  'fish-back',
  'fish-x-back',
  'farm-shed-back',
  'farm-shed-x-back',
  'work-cliff-back',
  'work-cliff-x-back',
  'work-scarecrow-x',
  'work-scarecrow-back',
  'work-scarecrow-x-back',
  'work-wheelbarrow-back',
  'work-wheelbarrow-x-back',
  'work-dock-back',
  'work-dock-x-back',
  'work-boat-back',
  'work-boat-x-back',
  'work-bench-back',
  'work-bench-x-back',
  'work-rodrack-back',
  'work-rodrack-x-back',
  'work-tackle-back',
  'work-tackle-x-back',
  'work-dryrack-back',
  'work-dryrack-x-back',
  // 횃불(2026-11-24, 디자인 세션 art-source/torch, 공유 노트 torch.md): 아이콘 20 × 20, 들고 있는 그림 7 × 22 불꽃 4장 × 2방향
  'torch/torch-icon',
  'torch/torch-held',
  // 방 꾸미기 장식품(2026-11-24, 디자인 세션 3·5, src/roomDecor.ts). 장식품 두 장, 놓는 벽, 바닥 타일, 벽지 두 장, 바깥용 장식품
  'room/room-decor',
  'room/room-decor-more',
  'room/room-walls',
  'room/room-tiles',
  'room/wall-textures',
  'room/wall-textures-more',
  'room/outdoor-decor',
  // 방 꾸미기 새 거리(2026-11-27, src/roomUse.ts). 디자인 세션 5: 가구·장식품, 놓는 벽·높은 벽·구멍 벽, 문·창문·커튼, 바닥 타일, 벽지.
  // 디자인 세션 8: 단·계단·천장 것, 난간, 앉은·누운 자세
  'room/room-decor-3',
  'room/room-walls-3',
  'room/room-openings',
  'room/room-tiles-3',
  'room/wall-textures-3',
  // 민무늬 단색 바닥 타일·벽지 14색(2026-12-04, art-source/plain-tiles/make.py)
  'room/room-tiles-plain',
  // 시작마을 들판 바닥 타일(2026-12-04, art-source/field-tiles/make.py, src/fieldTiles.ts)
  'room/room-tiles-field',
  // 공원 바닥 타일(2026-12-07, art-source/village-follow/tiles/park_tiles.py, src/parkTiles.ts)
  'room/room-tiles-park',
  'room/wall-textures-plain',
  'room/new-decor',
  'room/new-rails',
  'room/poses',
  // 방 꾸미기 4차(디자인 세션 5: 러그·탁자·벽 조명·벽걸이 TV·벽 장식·탁상 소품, 새 창문)와 연말·크리스마스 묶음(디자인 세션 8)
  'room/room-decor-4',
  'room/room-decor-4-sides',
  'room/room-openings-4',
  'room/room-decor-xmas',
  // 방 꾸밈 뒷모습 _3·_4(2026-12-05 화면 회전 1단계, 디자인 세션 16)
  'room/room-decor-back',
  // 시작마을 B2 바닥 타일과 소품을 꾸미기 인벤토리에(2026-12-12, art-source/town-b2/floor/town_tiles.py·props/make_town_props.py, src/townTiles.ts·src/townDecor.ts)
  'room/room-tiles-town',
  'room/room-decor-town',
  // 1층 카페 로비 소품 안내대·잡지꽂이·우산꽂이(2026-12-12 안 B2 C03~C05, art-source/cafe/make_cafe_art.py, src/cafeDecor.ts)
  'room/room-decor-cafe',
  // 발코니(2026-11-27, 디자인 세션 8): 바탕 그림, 앞 난간 조각, 방 안쪽 문과 발코니 쪽 문의 여닫힘 네 장. 야경 층은 그 맵에 들어갈 때 따로 읽는다.
  'balcony/balcony-base',
  'balcony/rail-x',
  'balcony/rail-y',
  'balcony/rail-corner',
  'balcony/door-room-frames',
  'balcony/door-balcony-frames',
  // 시작마을 빌라(2026-11-27, 디자인 세션 11 villa.md): 마을 겉모습·앞뜰 벤치, 로비·복도·옥상 층 그림, 현관문 여닫힘 두 벌, 옥상 소품. 옥상 풍경은 cityViews.ts가 따로 읽는다.
  'villa/house',
  'villa/bench-out',
  'villa/lobby',
  'villa/hall',
  'villa/roof',
  'villa/door-hall-frames',
  'villa/door-room-frames',
  'villa/tank',
  'villa/laundry',
  'villa/tub-red',
  'villa/tub-blue',
  'villa/bench',
  // 캠프파이어(2026-11-28, 디자인 세션 14 art-source/campfire/final/sprites): 시작마을 2×2칸 모닥불·광장·산길 아치와 캠프파이어 맵 소품.
  // 맵 밖 하늘·별·산·숲 층과 별똥별은 그 맵에 들어갈 때 따로 읽는다(campfire.ts CampSky).
  // 2판·넓힌 맵(같은 날): 마을 통나무 셋·그루터기(vlog-*, vstump), 산길 둘레 덤불·바위(마을과 캠프파이어 맵이 같이 씀),
  // 캠프파이어 맵 큰 불·불티·통나무 넷·그루터기·어린 전나무. 1판 불(flame, flare)과 통나무(log-x·y, log-x2·y2)는 뺐다.
  'campfire/pit2',
  'campfire/flame2',
  'campfire/vlog-ne',
  'campfire/vlog-nw',
  'campfire/vlog-sw',
  'campfire/vstump',
  'campfire/woodpile',
  'campfire/pit',
  'campfire/blaze',
  'campfire/blaze-flare',
  'campfire/embers',
  'camp/bush-a',
  'camp/bush-b',
  'camp/rock-m',
  'camp/rock-s',
  'camp/log-a',
  'camp/log-b',
  'camp/log-c',
  'camp/log-d',
  'camp/stump',
  'camp/fir-s',
  'camp/fir-m',
  'camp/arch-y',
  'camp/arch-x',
  'camp/floor',
  'camp/chair',
  'camp/chair-x',
  'camp/tent-a',
  'camp/tent-b',
  'camp/lantern',
  'camp/grill',
  'camp/log-throw',
  'camp/sparks',
  // 출입문과 NPC(2026-11-28, 디자인 세션 13 art-source/doors-npc/final/sprites): 마을 건물 문 여닫힘(건물마다 한 줄, 4장),
  // 건물 안 나가는 문 여닫힘(방마다 한 줄, 48 × 81 4장), NPC(한 줄에 22 × 40 5장). 나가는 문 텍스처는 건물 안에 있을 때만 GPU에 둔다.
  // 시작마을 건물 네 방향(2026-12-06 시작마을 회전 3단계, ChatGPT 그림, art-source/village-rotate install_buildings.py). 기본 그림이 회전 0이고
  // -x-back·-back·-x가 회전 1·2·3이다(interiorTurn.ts propArt). 동굴은 cave-x가 회전 0, cave·cave-x-back·cave-back이 1·2·3이다.
  'inn-x',
  'inn-back',
  'inn-x-back',
  'villa-x',
  'villa-back',
  'villa-x-back',
  'tavern-x',
  'tavern-back',
  'tavern-x-back',
  'castle-x',
  'castle-back',
  'castle-x-back',
  'cave',
  'cave-back',
  'cave-x-back',
  'smithy-x',
  'smithy-back',
  'smithy-x-back',
  'thatched-x',
  'thatched-back',
  'thatched-x-back',
  'exchange-x',
  'exchange-back',
  'exchange-x-back',
  'villa/house-x',
  'villa/house-back',
  'villa/house-x-back',
  'clinic-x',
  'clinic-back',
  'clinic-x-back',
  'doors/village-doors',
  'doors/exit-doors',
  // 상점 문 앞 붉은 테 매트(2026-11-28 상점 입구 안 A). 마을 바닥 그림에 한 번 칠한다.
  'npcs',
  // 펫(2026-11-28, 디자인 세션 12 art-source/pets/out/final·faces, 공유 노트 pets.md): 게임 안 8종 × 18칸(34 × 32, 2026-11-28 7-2에서 갈색 강아지 줄을 더함), 효과(손·하트·밥그릇·공·반짝이),
  // 다른 사람 펫 머리 위 기분 얼굴(도트 40px 시트를 처음 쓸 때 16px로 줄임). 상태 창 얼굴·방석·발바닥·간식 그림은 CSS가 주소로 읽는다(src/ui/petPanel.ts).
  'pets/pets',
  'pets/pet-fx',
  'pets/faces-pixel',
  // 크리스마스 마을(2026-12-04, 디자인 세션 14 xmas-design-1204.md 2판): XMAS가 꺼져 있으면 읽지 않는다(loadSprites가 거름).
  'xmas/tree-15',
  'xmas/mailbox',
  'xmas/snowman',
  'xmas/gifts',
  'xmas/zz',
  'xmas/snow-far',
  'xmas/snow-near',
  'xmas/snow-patches',
  'xmas/street-lamp-xmas',
  // 크리스마스 시작마을 건물 지붕 눈·처마 전구 겹침과 밤 빛(2026-12-07 시작마을 후속, villageCap). 예전 건물 그림용 겹침(xmas/b-*)은 뺐다.
  'xmas/cap/inn',
  'xmas/cap/inn-glow',
  'xmas/cap/inn-back',
  'xmas/cap/inn-back-glow',
  'xmas/cap/villa',
  'xmas/cap/villa-glow',
  'xmas/cap/villa-back',
  'xmas/cap/villa-back-glow',
  'xmas/cap/tavern',
  'xmas/cap/tavern-glow',
  'xmas/cap/tavern-back',
  'xmas/cap/tavern-back-glow',
  'xmas/cap/castle',
  'xmas/cap/castle-glow',
  'xmas/cap/castle-back',
  'xmas/cap/castle-back-glow',
  'xmas/cap/smithy',
  'xmas/cap/smithy-glow',
  'xmas/cap/smithy-back',
  'xmas/cap/smithy-back-glow',
  'xmas/cap/thatched',
  'xmas/cap/thatched-glow',
  'xmas/cap/thatched-back',
  'xmas/cap/thatched-back-glow',
  'xmas/cap/exchange',
  'xmas/cap/exchange-glow',
  'xmas/cap/exchange-back',
  'xmas/cap/exchange-back-glow',
  'xmas/cap/villa-house',
  'xmas/cap/villa-house-glow',
  'xmas/cap/villa-house-back',
  'xmas/cap/villa-house-back-glow',
  'xmas/cap/clinic',
  'xmas/cap/clinic-glow',
  'xmas/cap/clinic-back',
  'xmas/cap/clinic-back-glow',
  'xmas/cap/cave-x',
  'xmas/cap/cave-x-glow',
  'xmas/cap/cave-x-back',
  'xmas/cap/cave-x-back-glow',
  // 시작마을 단독주택(2026-12-18, 디자인 세션 19 houses-1218, game/homes.ts): 집 그림 네 방향과 크리스마스 지붕 눈·밤 빛(기본·뒷그림만)
  'houses/a-red',
  'houses/a-red-x',
  'houses/a-red-back',
  'houses/a-red-x-back',
  'houses/a-blue',
  'houses/a-blue-x',
  'houses/a-blue-back',
  'houses/a-blue-x-back',
  'houses/b-mint',
  'houses/b-mint-x',
  'houses/b-mint-back',
  'houses/b-mint-x-back',
  'houses/b-pink',
  'houses/b-pink-x',
  'houses/b-pink-back',
  'houses/b-pink-x-back',
  'houses/c-yellow',
  'houses/c-yellow-x',
  'houses/c-yellow-back',
  'houses/c-yellow-x-back',
  'houses/d-teal',
  'houses/d-teal-x',
  'houses/d-teal-back',
  'houses/d-teal-x-back',
  'houses/e-coral',
  'houses/e-coral-x',
  'houses/e-coral-back',
  'houses/e-coral-x-back',
  'houses/f-lilac',
  'houses/f-lilac-x',
  'houses/f-lilac-back',
  'houses/f-lilac-x-back',
  'xmas/cap/houses-a-red',
  'xmas/cap/houses-a-red-glow',
  'xmas/cap/houses-a-red-back',
  'xmas/cap/houses-a-red-back-glow',
  'xmas/cap/houses-a-blue',
  'xmas/cap/houses-a-blue-glow',
  'xmas/cap/houses-a-blue-back',
  'xmas/cap/houses-a-blue-back-glow',
  'xmas/cap/houses-b-mint',
  'xmas/cap/houses-b-mint-glow',
  'xmas/cap/houses-b-mint-back',
  'xmas/cap/houses-b-mint-back-glow',
  'xmas/cap/houses-b-pink',
  'xmas/cap/houses-b-pink-glow',
  'xmas/cap/houses-b-pink-back',
  'xmas/cap/houses-b-pink-back-glow',
  'xmas/cap/houses-c-yellow',
  'xmas/cap/houses-c-yellow-glow',
  'xmas/cap/houses-c-yellow-back',
  'xmas/cap/houses-c-yellow-back-glow',
  'xmas/cap/houses-d-teal',
  'xmas/cap/houses-d-teal-glow',
  'xmas/cap/houses-d-teal-back',
  'xmas/cap/houses-d-teal-back-glow',
  'xmas/cap/houses-e-coral',
  'xmas/cap/houses-e-coral-glow',
  'xmas/cap/houses-e-coral-back',
  'xmas/cap/houses-e-coral-back-glow',
  'xmas/cap/houses-f-lilac',
  'xmas/cap/houses-f-lilac-glow',
  'xmas/cap/houses-f-lilac-back',
  'xmas/cap/houses-f-lilac-back-glow',
  'xmas/ornaments',
  'xmas/snow/watchtower',
  'xmas/snow/work-cliff',
  'xmas/snow/work-cliff-x',
  'xmas/snow/work-crane',
  'xmas/snow/work-cart',
  'xmas/snow/work-rubble',
  'xmas/snow/work-blocks',
  'xmas/snow/work-lantern',
  'xmas/snow/cabin',
  'xmas/snow/work-logpile',
  'xmas/snow/work-logpile-x',
  'xmas/snow/work-sawhorse',
  'xmas/snow/work-firewood',
  'xmas/snow/work-stump',
  'xmas/snow/work-campfire',
  'xmas/snow/oaktree',
  'xmas/snow/pinetree',
  'xmas/snow/firtree',
  'xmas/snow/fruit',
  'xmas/snow/work-fruittree',
  'xmas/snow/work-bush',
  'xmas/snow/work-scarecrow',
  'xmas/snow/work-basket',
  'xmas/snow/work-wheelbarrow-x',
  'xmas/snow/crops',
  'xmas/snow/fish',
  'xmas/snow/work-dock',
  'xmas/snow/work-boat',
  'xmas/snow/work-bench-x',
  'xmas/snow/work-bench',
  'xmas/snow/work-rodrack',
  'xmas/snow/work-tackle',
  'xmas/snow/work-dryrack',
  'xmas/snow/villa/bench-out',
  'xmas/snow/board',
  'xmas/snow/camp/log-a',
  'xmas/snow/campfire/vlog-nw',
  'xmas/snow/camp/stump',
  // 위 뒷모습·-x의 눈 덮인 사본(2026-12-06 화면 회전 2단계, 같은 눈 규칙으로 만듦). 낚시터는 이 그림이 있는 것만 눈을 얹는다.
  'xmas/snow/cabin-x',
  'xmas/snow/cabin-back',
  'xmas/snow/cabin-x-back',
  'xmas/snow/fruit-x',
  'xmas/snow/fruit-back',
  'xmas/snow/fruit-x-back',
  'xmas/snow/fish-x',
  'xmas/snow/fish-back',
  'xmas/snow/fish-x-back',
  'xmas/snow/work-cliff-back',
  'xmas/snow/work-cliff-x-back',
  'xmas/snow/work-scarecrow-x',
  'xmas/snow/work-scarecrow-back',
  'xmas/snow/work-scarecrow-x-back',
  'xmas/snow/work-wheelbarrow-back',
  'xmas/snow/work-wheelbarrow-x-back',
  'xmas/snow/work-dock-back',
  'xmas/snow/work-dock-x-back',
  'xmas/snow/work-boat-back',
  'xmas/snow/work-boat-x-back',
  'xmas/snow/work-bench-back',
  'xmas/snow/work-bench-x-back',
  'xmas/snow/work-rodrack-back',
  'xmas/snow/work-rodrack-x-back',
  'xmas/snow/work-tackle-back',
  'xmas/snow/work-tackle-x-back',
  'xmas/snow/work-dryrack-back',
  'xmas/snow/work-dryrack-x-back',
  // 모든 맵 크리스마스 장식(2026-12-06, 디자인 세션 18 xmas-all-1206.md 3절, ChatGPT 그림 그대로). 쓰는 곳은 src/game/xmasDecor.ts.
  // 바닥 소품 일곱, 벽 장식(-r 오른쪽 뒤 벽, -l 왼쪽 뒤 벽) 일곱. 눈사람·선물은 마을 그림(xmas/snowman, xmas/gifts)을 같이 쓴다.
  'xmas/deco/tree-small',
  'xmas/deco/tree-snow',
  'xmas/deco/poinsettia',
  'xmas/deco/sled',
  'xmas/deco/candy-canes',
  'xmas/deco/reindeer',
  'xmas/deco/lantern',
  'xmas/deco/garland-r',
  'xmas/deco/garland-l',
  'xmas/deco/lights-r',
  'xmas/deco/lights-l',
  'xmas/deco/wreath-r',
  'xmas/deco/wreath-l',
  'xmas/deco/stockings-r',
  // 시작마을 B2 소품(2026-12-12, ChatGPT 그림 N1~N3·O1~O9를 art-source/town-b2/props/make_town_props.py가 자르고 줄임).
  // 그림 맨 아래 줄이 바닥 칸 아래 꼭짓점 줄, 가로 가운데가 바닥 가운데(groundPoint의 town/ 규칙). -snow 짝이 있는 것은 철에 맞는 하나만 읽는다(skipped).
  'town/planter-fence',
  'town/planter-fence-snow',
  'town/planter-stone',
  'town/planter-stone-snow',
  'town/garden-rail',
  'town/garden-rail-snow',
  'town/bollard',
  'town/trash-bin',
  'town/a-board',
  'town/crate-apple',
  'town/crate-pear',
  'town/crate-cabbage',
  'town/crate-basket',
  'town/bed-2x1',
  'town/bed-2x1-snow',
  'town/bed-2x2',
  'town/bed-2x2-snow',
  'town/street-tree',
  'town/street-tree-snow',
  'town/bike-rack',
  'town/bike-rack-back',
  'town/fruit-stand',
  'town/fruit-stand-back',
  // 시작마을 들판 바닥 한 장(2026-12-04 디자인 세션 14 5·6판, webp). 평소 판과 크리스마스 판 가운데 쓰는 것 하나만 읽는다(loadSprites).
  'village/ground-field',
  'village/ground-field-snow',
  // 돌린 시작마을 바닥(2026-12-06 화면 회전 3단계, art-source/village-rotate/turnGround.js가 돌린 맵 자료로 다시 칠함). 처음에는 지금 방향 한 장만 읽고
  // 나머지는 회전할 때 읽는다(loadSpriteLater).
  'village/ground-field-r1',
  'village/ground-field-r2',
  'village/ground-field-r3',
  'village/ground-field-snow-r1',
  'village/ground-field-snow-r2',
  'village/ground-field-snow-r3',
  // 언덕 맵의 대표 장소와 유적(2026-12-20). 돌 수호상·등대·천년 단풍나무는 ChatGPT 그림(art-source/landmark/process.py), 나머지는 모험 맵 꾸밈 시트에서 잘라 낸 것(pack.py).
  // 그 맵에 들어갈 때만 읽는다(skipped, hillMaps.ts hillSprites). land/는 여러 칸 소품(땅 점은 town/ 규칙), ruin/은 한 칸(칸 가운데 = 너비 / 2, 높이 - 9).
  'land/altar-back',
  'land/altar-x-back',
  'land/altar-x',
  'land/altar',
  'land/anchor-back',
  'land/anchor-x-back',
  'land/anchor-x',
  'land/anchor',
  'land/arch-back',
  'land/arch-x-back',
  'land/arch-x',
  'land/arch',
  'land/bench-x',
  'land/bench',
  'land/c-bones',
  'land/c-butte-a',
  'land/c-butte-b',
  'land/c-tent-x',
  'land/c-tent',
  'land/c-wagon-back',
  'land/c-wagon-x-back',
  'land/c-wagon-x',
  'land/c-wagon',
  'land/g-geyser',
  'land/giant-back',
  'land/giant-x-back',
  'land/giant-x',
  'land/giant',
  'land/guardian-back',
  'land/guardian-x-back',
  'land/guardian-x',
  'land/guardian',
  'land/hut-back',
  'land/hut-x-back',
  'land/hut-x',
  'land/hut',
  'land/lighthouse-back',
  'land/lighthouse-x-back',
  'land/lighthouse-x',
  'land/lighthouse',
  'land/lily-a',
  'land/lily-b',
  'land/mast-back',
  'land/mast-x-back',
  'land/mast-x',
  'land/mast',
  'land/observatory-back',
  'land/observatory-x-back',
  'land/observatory-x',
  'land/observatory',
  'land/old-maple',
  'land/ribs-back',
  'land/ribs-x-back',
  'land/ribs-x',
  'land/ribs',
  'land/rope-x',
  'land/rope',
  'land/s-bench-x',
  'land/s-bench',
  'land/seacave-back',
  'land/seacave-x-back',
  'land/seacave-x',
  'land/seacave',
  'land/shells-back',
  'land/shells-x-back',
  'land/shells-x',
  'land/shells',
  'land/spire-b',
  'land/statue-back',
  'land/statue-x-back',
  'land/statue-x',
  'land/statue',
  'land/t-rubble-a',
  'land/t-rubble-b',
  'land/templegate-back',
  'land/templegate-x-back',
  'land/templegate-x',
  'land/templegate',
  'land/turtle-back',
  'land/turtle-x-back',
  'land/turtle-x',
  'land/turtle',
  'land/veil-back',
  'land/veil-x-back',
  'land/veil-x',
  'land/veil',
  'land/watch-back',
  'land/watch-x-back',
  'land/watch-x',
  'land/watch',
  'land/well-back',
  'land/well-x-back',
  'land/well-x',
  'land/well',
  'land/pagoda-back',
  'land/pagoda-x-back',
  'land/pagoda-x',
  'land/pagoda',
  'land/wheel-back',
  'land/wheel-x-back',
  'land/wheel-x',
  'land/wheel',
  'land/hearth-back',
  'land/hearth-x-back',
  'land/hearth-x',
  'land/hearth',
  'land/windmill-back',
  'land/windmill-x-back',
  'land/windmill-x',
  'land/windmill',
  'land/swing-back',
  'land/swing-x-back',
  'land/swing-x',
  'land/swing',
  'land/nest-back',
  'land/nest-x-back',
  'land/nest-x',
  'land/nest',
  'land/kite-back',
  'land/kite-x-back',
  'land/kite-x',
  'land/kite',
  // 셋째 차례 첫 묶음(2026-12-22 등대 곶, 소금 평원, 빙하 골짜기)
  'land/lighthouse-w-back',
  'land/lighthouse-w-x-back',
  'land/lighthouse-w-x',
  'land/lighthouse-w',
  'land/gullrock-back',
  'land/gullrock-x-back',
  'land/gullrock-x',
  'land/gullrock',
  'land/buoys-back',
  'land/buoys-x-back',
  'land/buoys-x',
  'land/buoys',
  'land/saltrock-back',
  'land/saltrock-x-back',
  'land/saltrock-x',
  'land/saltrock',
  'land/saltcart-back',
  'land/saltcart-x-back',
  'land/saltcart-x',
  'land/saltcart',
  'land/mushrock-back',
  'land/mushrock-x-back',
  'land/mushrock-x',
  'land/mushrock',
  'land/icecave-back',
  'land/icecave-x-back',
  'land/icecave-x',
  'land/icecave',
  'land/stonehut-back',
  'land/stonehut-x-back',
  'land/stonehut-x',
  'land/stonehut',
  'land/serac-back',
  'land/serac-x-back',
  'land/serac-x',
  'land/serac',
  // 셋째 차례 둘째 묶음(2026-12-22 버섯 숲, 하늘 폭포)
  'land/bigmush-back',
  'land/bigmush-x-back',
  'land/bigmush-x',
  'land/bigmush',
  'land/hstump-back',
  'land/hstump-x-back',
  'land/hstump-x',
  'land/hstump',
  'land/lookout-back',
  'land/lookout-x-back',
  'land/lookout-x',
  'land/lookout',
  'land/isrock-back',
  'land/isrock-x-back',
  'land/isrock-x',
  'land/isrock',
  'land/wreck-back',
  'land/wreck-x-back',
  'land/wreck-x',
  'land/wreck',
  'ruin/c-cactus-a',
  'ruin/c-cactus-b',
  'ruin/c-dead-a',
  'ruin/c-dead-b',
  'ruin/c-ribs',
  'ruin/c-rocks-a',
  'ruin/c-rocks-b',
  'ruin/c-rocks-c',
  'ruin/c-spire-a',
  'ruin/c-spire-b',
  'ruin/c-spire-c',
  'ruin/c-spire-d',
  'ruin/column',
  'ruin/coral-a',
  'ruin/coral-b',
  'ruin/coral-c',
  'ruin/d-col-a',
  'ruin/d-col-b',
  'ruin/d-col-c',
  'ruin/d-rocks-a',
  'ruin/d-rocks-b',
  'ruin/d-spire-a',
  'ruin/d-spire-b',
  'ruin/b-bamboo-a',
  'ruin/b-bamboo-b',
  'ruin/b-bamboo-c',
  'ruin/b-tea',
  'ruin/b-lantern',
  'ruin/v-flower-a',
  'ruin/v-flower-b',
  'ruin/v-lava-a',
  'ruin/v-lava-b',
  'ruin/w-flag',
  'ruin/w-flag-b',
  'ruin/salt-a',
  'ruin/salt-b',
  'ruin/ice-a',
  'ruin/ice-b',
  'ruin/cairn-a',
  'ruin/m-red',
  'ruin/m-purple',
  'ruin/m-white',
  'ruin/m-glow',
  'ruin/m-tiny',
  'ruin/f-bloom',
  'ruin/g-crust-a',
  'ruin/g-crust-b',
  'ruin/g-crust-c',
  'ruin/g-dead-a',
  'ruin/g-obsidian',
  'ruin/g-rocks-a',
  'ruin/g-rocks-b',
  'ruin/g-rocks-c',
  'ruin/g-spire-a',
  'ruin/g-spire-b',
  'ruin/g-vent-a',
  'ruin/g-vent-b',
  'ruin/obelisk-a',
  'ruin/obelisk-b',
  'ruin/palm-a',
  'ruin/palm-b',
  'ruin/palm-c',
  'ruin/reeds-a',
  'ruin/reeds-b',
  'ruin/reeds-c',
  'ruin/reef-a',
  'ruin/reef-b',
  'ruin/reef-c',
  'ruin/reef-d',
  'ruin/rocks-a',
  'ruin/rocks-b',
  'ruin/rocks-c',
  'ruin/s-crystal',
  'ruin/s-pillar-a',
  'ruin/s-pillar-b',
  'ruin/s-rubble-a',
  'ruin/s-rubble-b',
  'ruin/s-rubble-c',
  'ruin/s-stump-a',
  'ruin/s-stump-b',
  'ruin/s-stump-c',
  'ruin/shell-a',
  'ruin/shell-b',
  'ruin/shell-c',
  'ruin/stone',
  'ruin/stump',
  'ruin/sunk-a',
  'ruin/sunk-b',
  'ruin/sunk-c',
  'ruin/t-column',
  'ruin/t-half-a',
  'ruin/t-half-b',
  'ruin/t-obelisk',
  'ruin/t-pillar-a',
  'ruin/t-pillar-b',
  'ruin/t-post',
  'ruin/t-rocks-a',
  'ruin/t-rocks-b',
  'ruin/t-stump',
  'ruin/t-vine-a',
  'ruin/t-vine-b',
  'ruin/t-vine-c',
] as const;

export type SpriteName = (typeof NAMES)[number];

const images = new Map<string, HTMLImageElement>();

/** png가 아닌 그림(무손실 webp, 2026-12-04 시작마을 들판 바닥 약 145KB, png면 약 500KB) */
const WEBP = new Set<string>(NAMES.filter((name) => name.startsWith('village/ground-field')));

export function spriteUrl(name: string) {
  return assetUrl(`sprites/${name}.${WEBP.has(name) ? 'webp' : 'png'}`);
}

/**
 * 시작마을 새 건물 그림(2026-12-06 3단계, 네 방향) 가운데 방향 r에 쓰는 열 장(interiorTurn.ts propArt 규칙: 기본 = 회전 0, -x-back = 1, -back = 2, -x = 3,
 * 동굴만 cave-x가 회전 0이라 cave = 1, cave-x-back = 2, cave-back = 3). 시작마을에서만 쓰는 그림이다.
 */
const VILLAGE_BUILDINGS = ['inn', 'villa', 'tavern', 'castle', 'smithy', 'thatched', 'exchange', 'villa/house', 'clinic'];
const VILLAGE_VIEW_SUFFIX = ['', '-x-back', '-back', '-x'];
const CAVE_VIEWS = ['cave-x', 'cave', 'cave-x-back', 'cave-back'];
/** 문이 x면인 집(거울 그림 -x가 회전 0)의 방향별 끝말. 동굴과 같은 차례다(2026-12-18 단독주택, game/homes.ts). */
const X_FIRST_SUFFIX = ['-x', '', '-x-back', '-back'];
/** 단독주택 그림(문 면에 맞춘 방향 차례). 같은 그림을 문 면이 다른 두 집이 쓰면 한 그림이 두 방향에 쓰인다. */
const HOME_VIEWS = (r: number) => [...new Set(HOMES.map((h) => `${h.art}${(h.face === 'x' ? X_FIRST_SUFFIX : VILLAGE_VIEW_SUFFIX)[r & 3]}`))];
export function villageViewArts(r: number): SpriteName[] {
  return [...VILLAGE_BUILDINGS.map((name) => `${name}${VILLAGE_VIEW_SUFFIX[r & 3]}`), CAVE_VIEWS[r & 3], ...HOME_VIEWS(r)] as SpriteName[];
}
/** 그림 이름 → 그 그림을 쓰는 방향들 */
const VILLAGE_VIEW_OF = new Map<string, Set<number>>();
for (const r of [0, 1, 2, 3]) for (const name of villageViewArts(r)) VILLAGE_VIEW_OF.set(name, (VILLAGE_VIEW_OF.get(name) ?? new Set()).add(r));

/**
 * 크리스마스 시작마을 건물의 지붕 눈·처마 전구 겹침과 밤 빛(xmas/cap/<그림>, -glow, 2026-12-07 시작마을 후속, ChatGPT 그림, art-source/village-follow/make_xmas.py).
 * 기본 그림(회전 0)과 뒷그림(회전 2) 것만 있고, 그 정확한 거울인 두 방향은 좌우로 뒤집어 쓴다. 문이 x면인 건물(노동청·상점·도박장·성·동굴)은 회전 1이 기본 그림의 거울,
 * 회전 3이 뒷그림의 거울이고, 문이 y면인 건물은 반대다.
 */
const X_FACE = new Set(['inn', 'villa', 'tavern', 'castle', 'cave']);
const CAPS = new Map<string, { src: string; flip: boolean }>();
for (const building of [...VILLAGE_BUILDINGS, 'cave']) {
  const views = building === 'cave' ? CAVE_VIEWS : VILLAGE_VIEW_SUFFIX.map((suffix) => building + suffix);
  const x = X_FACE.has(building);
  CAPS.set(views[0], { src: views[0], flip: false });
  CAPS.set(views[2], { src: views[2], flip: false });
  CAPS.set(views[x ? 1 : 3], { src: views[0], flip: true });
  CAPS.set(views[x ? 3 : 1], { src: views[2], flip: true });
}
// 단독주택: -x는 기본 그림의 정확한 거울이라 문 면과 상관없이 이름으로 정한다(n → n, n-back → n-back, n-x → n 뒤집기, n-x-back → n-back 뒤집기).
for (const art of new Set(HOMES.map((h) => h.art))) {
  CAPS.set(art, { src: art, flip: false });
  CAPS.set(`${art}-back`, { src: `${art}-back`, flip: false });
  CAPS.set(`${art}-x`, { src: art, flip: true });
  CAPS.set(`${art}-x-back`, { src: `${art}-back`, flip: true });
}
const capFile = (src: string) => `xmas/cap/${src.replace('/', '-')}`;

/** 그림 name(시작마을 건물 한 방향)에 얹을 크리스마스 겹침·밤 빛 그림과 좌우 뒤집기. 크리스마스가 아니거나 건물 그림이 아니면 null */
export function villageCap(name: string): { cap: SpriteName; glow: SpriteName; flip: boolean } | null {
  const found = XMAS ? CAPS.get(name) : undefined;
  if (!found) return null;
  const file = capFile(found.src);
  return { cap: file as SpriteName, glow: `${file}-glow` as SpriteName, flip: found.flip };
}

/** 겹침·밤 빛 그림 → 그것을 쓰는 방향들(처음에 읽을지 고를 때) */
const CAP_VIEWS = new Map<string, Set<number>>();
for (const [name, { src }] of CAPS) {
  for (const r of VILLAGE_VIEW_OF.get(name) ?? []) {
    for (const file of [capFile(src), `${capFile(src)}-glow`]) {
      if (!CAP_VIEWS.has(file)) CAP_VIEWS.set(file, new Set());
      CAP_VIEWS.get(file)!.add(r);
    }
  }
}

/** 시작마을 방향 r을 그릴 때 있어야 하는 그림: 건물 그림 열 장과 크리스마스면 그 겹침·밤 빛 */
export function villageViewFiles(r: number): SpriteName[] {
  const arts = villageViewArts(r);
  if (!XMAS) return arts;
  const caps = arts.flatMap((name) => {
    const cap = villageCap(name);
    return cap ? [cap.cap, cap.glow] : [];
  });
  return [...arts, ...new Set(caps)];
}

/**
 * 읽지 않는 그림: 크리스마스(XMAS)가 꺼져 있으면 xmas/ 그림(우편함만 빼고, 늘 쓰는 소품), 들판 바닥은 지금 쓰지 않는 판.
 * 우편함 그림은 쪽지 우편함 소품이라 크리스마스와 상관없이 읽는다(campfire.ts VILLAGE_MAILBOX).
 * 시작마을 건물 그림은 회전 0과 기억한 방향 것만 읽고, 나머지 방향은 처음 돌릴 때 읽는다(2026-12-07 시작마을 후속, GameScene.villageArtsReady).
 */
function skipped(name: string) {
  if (name === 'xmas/mailbox' || name === 'xmas/mailbox-back') return false;
  const capViews = CAP_VIEWS.get(name);
  if (capViews) return !XMAS || !(capViews.has(0) || capViews.has(savedVillageTurn()));
  if (name.startsWith('xmas/')) return !XMAS;
  // 단풍 숲은 크리스마스에도 평소 가로수 그림으로 단풍나무를 만든다(mapleLeaf.ts).
  if (name === 'town/street-tree') return false;
  if (name.startsWith('land/') || name.startsWith('ruin/')) return true;
  // 시작마을 B2 소품(town/): 크리스마스 동안은 -snow 짝이 있는 것의 평소 판을, 평소에는 -snow 판을 읽지 않는다.
  if (name.startsWith('town/')) return name.endsWith('-snow') ? !XMAS : XMAS && TOWN_SNOW.has(`${name}-snow`);
  const field = /^village\/ground-field(-snow)?(?:-r([123]))?$/.exec(name);
  if (field) return (field[1] !== undefined) !== XMAS || Number(field[2] ?? 0) !== savedVillageTurn();
  const views = VILLAGE_VIEW_OF.get(name);
  if (views) return !views.has(savedVillageTurn());
  return false;
}

/** 시작마을 B2 소품 가운데 눈 판(-snow)이 있는 이름들 */
const TOWN_SNOW = new Set<string>(NAMES.filter((name) => name.startsWith('town/') && name.endsWith('-snow')));

/** 시작마을 바닥은 이 브라우저에 기억한 시작마을 화면 회전(GameScene TURN_KEY 'view-turn:plains') 방향 한 장만 처음에 읽는다. */
function savedVillageTurn() {
  try {
    return (Number(localStorage.getItem('view-turn:plains')) || 0) & 3;
  } catch {
    return 0;
  }
}

/** 처음에 읽지 않은 그림을 나중에 읽고 풀어 둔다(시작마을의 다른 방향 바닥). 이미 있으면 바로 끝난다. */
export function loadSpriteLater(name: SpriteName): Promise<void> {
  if (images.has(name)) return Promise.resolve();
  let pending = later.get(name);
  if (!pending) {
    pending = new Promise<void>((resolve, reject) => {
      const image = new Image();
      image.onload = () => {
        // 메인 스레드 밖에서 풀어 둔 뒤 쓸 수 있게 한다(캔버스에 처음 그릴 때 멈추지 않게).
        // 화면을 그리지 않는 창에서는 풀기가 끝나지 않아 맵에 들어가지 못하므로 잠깐만 기다린다. 이미 읽은 그림이라 그대로 써도 된다.
        void Promise.race([image.decode().catch(() => undefined), new Promise((r) => setTimeout(r, 1000))])
          .then(() => {
            images.set(name, image);
            resolve();
          });
      };
      image.onerror = () => {
        later.delete(name);
        reject(new Error(`이미지를 읽지 못했습니다: ${name}`));
      };
      image.src = spriteUrl(name);
    });
    later.set(name, pending);
  }
  return pending;
}
const later = new Map<string, Promise<void>>();

function loadImage(name: string) {
  return new Promise<void>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      images.set(name, image);
      resolve();
    };
    image.onerror = () => reject(new Error(`이미지를 읽지 못했습니다: ${name}`));
    image.src = spriteUrl(name);
  });
}

export async function loadSprites() {
  await Promise.all(NAMES.filter((name) => !skipped(name)).map(loadImage));
}

/** 처음에 읽지 않은 것이 섞여 있을 수 있는 이름들을 모두 쓸 수 있게 한다(눈이 깊은 맵에 들어갈 때, GameScene bakeAhead). 못 읽은 것은 잠시 뒤 다시 읽는다. */
export async function ensureSprites(names: readonly SpriteName[]): Promise<void> {
  for (;;) {
    const missing = names.filter((name) => !images.has(name));
    if (!missing.length) return;
    const tries = await Promise.allSettled(missing.map(loadSpriteLater));
    if (tries.some((t) => t.status === 'rejected')) await new Promise((r) => setTimeout(r, 1000));
  }
}

/** 맵에 들어갈 때 읽는 대표 장소 그림(land/)과 그 짝(-x, 뒷모습 -back, -x-back) 가운데 목록에 있는 이름들. 다른 그림은 그 이름 하나 */
export const spriteViews = (name: SpriteName): SpriteName[] =>
  !name.startsWith('land/') ? [name] : ['', '-x', '-back', '-x-back'].map((view) => `${name.replace(/-x$/, '')}${view}` as SpriteName).filter((view) => ALL.has(view));
const ALL = new Set<string>(NAMES);

/** 읽어 둔 그림인지(이름 목록에 없거나 읽지 않은 그림이면 false) */
export function hasSprite(name: string) {
  return images.has(name);
}

export function sprite(name: SpriteName) {
  const image = images.get(name);
  if (!image) throw new Error(`읽지 않은 이미지입니다: ${name}`);
  return image;
}

/** 이미지의 픽셀 값을 읽어 온다. */
export function spritePixels(name: SpriteName) {
  const image = sprite(name);
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, image.width, image.height);
}

const groundPoints = new Map<string, { x: number; y: number }>();

function findGroundPoint(name: SpriteName) {
  const { data, width, height } = spritePixels(name);
  for (let y = height - 1; y >= 0; y--) {
    let sum = 0;
    let count = 0;
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 128) continue;
      sum += x;
      count++;
    }
    if (count) return { x: sum / count, y };
  }
  return { x: width / 2, y: height };
}

/** 이미지에서 땅에 닿는 지점을 찾는다: 가장 아래 줄의 가운데다. */
export function groundPoint(name: SpriteName) {
  let point = groundPoints.get(name);
  if (!point) {
    // 캠프파이어·크리스마스 그림은 바닥 아래 꼭짓점 줄이 비어 있어 그림 맨 아래 줄(높이 − 1)이 땅 줄이다(디자인 세션 14 campfire.json·xmas-art.json groundPointY).
    // 시작마을 B2 소품(town/, 2026-12-12)도 같다: 작은 소품은 받침 가운데가 칸 가운데에 오게 아래에 빈 줄을 두었다(make_town_props.py).
    const image =
      name.startsWith('campfire/') || name.startsWith('camp/') || name.startsWith('xmas/') || name.startsWith('town/') || name.startsWith('land/') || name.startsWith('ruin/') ? sprite(name) : null;
    point = image ? { x: image.width / 2, y: image.height - (name.startsWith('ruin/') ? 9 : 1) } : findGroundPoint(name);
    groundPoints.set(name, point);
  }
  return point;
}
