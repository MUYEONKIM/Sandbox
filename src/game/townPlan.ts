import { PLAINS_SIZE } from '../config';
import type { SpriteName } from '../art/sprites';
import type { BlockId } from '../blocks';
import { SNOW, XMAS } from './season';

/**
 * 시작마을 B2 배치(2026-12-12, 사용자 "마을을 다시 예쁘게 꾸며줘", ChatGPT와 짠 안에서 사용자가 "안 B"·"B2로 만들기"를 고름).
 * 기획 자료는 본 checkout docs/balance/ITS_NPC_DESIGN/town_redesign_1212/B2_*(커밋하지 않음)이고, 이 파일의 지도·구역·소품·자리는 그 자료를 그대로 옮겼다.
 * 예전 46칸 땅까지 64×64 전체를 한 판으로 다시 짰다: 건물 일곱 곳과 광장·트리·일어나는 칸·우체통·게시판·명예의 전당·산길 아치를 옮기고(maps.ts),
 * 열 구역(가운데 광장·공방가·주거가·시장·공원·주택가·정원·새 광장·금융가·산길)마다 바닥·소품·앉는 자리·서는 자리를 둔다.
 *
 * 지도 글자(MAP_ROWS): '=' 길, 'B' 건물, 'o' 소품 자리, '*' 트리(크리스마스)·모닥불(평소) 자리, '.' 자유 건축 칸(2026-12-12 fix2로 모두 꾸며 지금은 없음), 'X' 플레이어 블록이 있던 칸,
 * '1'·'2'·'3' 농장·전쟁터·모험하기 포탈(2026-12-13부터 마을 길 끝 (63, 27)·(10, 63)·(63, 49), 전쟁터·모험하기 칸은 행인이 드나드는 끝도 겸함, maps.ts PLAINS_PORTALS), '4' 뒷산 포탈(2026-12-19, 북쪽 시장 길 끝 (50, 0)),
 * 'g' 행인이 드나드는 끝(residentSchedule.ts HOME_GATES), '@' 일어나는 칸, 그 밖의 대문자는 구역 바닥(아래 ZONE_ROWS와 같은 글자).
 * 블록 금지 칸은 예전 땅(x·y 0~45) 전부와 새 땅의 '.' 아닌 칸이다. fix2부터 '.'가 없어 4096칸 전부(서버 plains_reserved 20261212200000_plains_reserved_all.sql과 같음).
 * 바닥 그림은 이 지도대로 미리 굽는다(art-source/town-pixels, village/ground-field*와 banks*).
 *
 * 2026-12-25 꾸밈 다시 배치(2026-12-24 시안 둘 가운데 사용자가 B안을 고름): 건물·문·포탈·게시판·명예의 전당·우체통·트리와 모닥불·구역(ZONE_ROWS)은 그대로 두고
 * 바닥(길 위계: 큰길 판석 3칸, 골목 보도블록 2칸, 집 앞 1칸), 소품, 벤치, 가구, 난간을 모두 새로 놓았다. 남동쪽에 연못(TOWN_WATER), 장터에 차양 가판대 여섯,
 * 맵 끝의 길은 바깥 그림에 구운 다리로 이어진다. 플레이어의 블록, 치운 장식·바닥 기록이 있는 칸에는 새 장식을 놓지 않았다.
 * 농협 동쪽 (43..46, 5..8)은 부엌 건물 자리로 비워 텃밭으로 두었다. 아래 판과 목록은 공유 노트의 배치 도구가 한꺼번에 만든다(커밋 안 함).
 */

/** B2 지도 64줄(B2_map.txt, 줄 = y, 글자 = x). 가림 검사로 옮긴 노동청·대장간·명예의 전당·게시판·입간판 하나만 B2_map.txt와 다르다(maps.ts, 제가 정한 것).
 * 2026-12-12 fix1(사용자 "도로도 끊겨있고 문도 다른 장애물로 막혀있다"): 문·포탈 앞을 막던 소품 19개를 빼고, 길('=')과 구역 글자를 다시 구운 바닥(art-source/town-b2/fix1/floor.txt)에 맞췄다. 금지 칸('.' 아닌 칸)은 그대로다.
 * 2026-12-25 다시 배치: 게임이 읽는 글자는 'B'와 '4'뿐이다. '='는 포장한 칸, '~'는 연못, 'o'는 소품·가구·난간·벤치 칸이다.
 * 2026-12-12 TZ2: 'o'는 지금 소품·가구·난간·벤치 칸이다. 가운데 광장·테라스·시장의 넓은 포장 안에 소품을 둔 20칸은 '='에서 'o'로 바꿨다(바닥은 그대로 포장, 길 그물은 한 덩어리) */
const MAP_ROWS = [
  'FFFFBBBBRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRMM=g4MMMMMMMMMMoMM', // 0
  'FFFFBBBB=======RRRRRRRRRRRRRRRRRRRRoRRRRRRRRRRMM===MMMMMMMMMMMMo', // 1
  'FFFFBBBBFRRR===RRRoRRRRoR=ooooRRRoRRRRRRRRRRRMMM===MMMMMMMMMMMoM', // 2
  'FoFFBBBBFFRR===RRRRRRRRRR=ooooRRRRRRoRRRRRRRMMMM===MMMMMoBBBMMMM', // 3
  'FFFFFFFFFFFR===RRoRRooRRo=ooooRRoRoRRRRRRRRMMMMM===MMMMMMBBBMMMM', // 4
  'FFFFFFFFFFFF===oRooRooRoo=ooooRRRRRRRBBBBRMBBBBM===MMMMooMMMoooM', // 5
  'FoFFFFFFFFFF===RRRRRooRRR====ooRRRRRoBBBBMMBBBBM===MMMMMMMMMMMMM', // 6
  'FFFFFFFFFFFF===RRooRooRRo====RRRRRRRoBBBBMMBBBBM===MMMMMMMMMMMMM', // 7
  'FFFFFFFFFFFF===RRRo===oR========RRoooBBBBMMBBBBM===MMMMMMMMMMMMM', // 8
  'FoFFFFFFFFFF=======================================MBBBMMMMMMMMM', // 9
  'FFFFFFFFFFFF=======================================MBBBoMMMMMMMM', // 10
  'BBBBBBBBBBBF===FRRRRRRRR==ooooooooRRM==MMMMMMM=o===========MMMMM', // 11
  'BBBBBBBBBBBF===FRRRRRRRR==oBBBRRRoRMM==MMMMMMMoo===========MMMMM', // 12
  'BBBBBBBBBBBF===FFRRRRRRR==oBBBRRRRMMM==MMMMMMM=o===o=MMMMMMMMMMM', // 13
  'BBBBBBBBBBBF===FFFRRRRRR==oBBBRRRoMMM==MMMMMMM=o===ooMMMMMMMMMMM', // 14
  'BBBBBBBBBBB====FoBBBCCCC==oooCCoooMMM==MMMMMMMoo===o=MoMMMMMMMMM', // 15
  'BBBBBBBBBBB====FFBBBCCCC==ooooooooMMM==MMMMMMM=o===o=MMMBBBBBBBM', // 16
  'BBBBBBBBBBB====FoBBBCo============oMM==MMMBBBMM====ooMMMBBBBBBBM', // 17
  'BBBBBBBBBBBo=====================o=MM==MMMBBBMM====o=MoMBBBBBBBM', // 18
  'BBBBBBBBBBBF==================ooo==MM==MMMBBBMM======MMoBBBBBBBM', // 19
  'BBBBBBBBBBBo===FFFCCC==============================MoMoMBBBBBBBM', // 20
  'BBBBBBBBBBBF===FFFCooo====****==o==================MoooMooMMMMoM', // 21
  'ooTTooTTTFFF===FFFCCC=====****==o==MMMMMMMMM=======MooMMMoMMMMMo', // 22
  'TToTToTTTTFF====FFCCC=====****=====MMMMMMMMM=======MoBBBooMMMMMM', // 23
  'TTTTTTTTTTTF===FFFCCC=====****==o=oMMMBBBBBB=======MoBBBooMMMMMM', // 24
  'TBBBBTTTTTTT===FFFCCC===========o==MoMBBBBBB=======MoBBBooMMMMMM', // 25
  'TBBBB==========WWWWCC==@===========MMMBBBBBB====================', // 26
  'TBBBB==========WoWWCC=======oo=====PMMBBBBBB===================1', // 27
  'TBBBB==========WWWWCC==============PoMBBBBBB==============o====g', // 28
  'TTTTTTTT==WWWWWWWWWCC============o=PPPBBBBBB=======PPPPPPPPPPPPP', // 29
  'ToTTBBBB==WWWWWWoWWCC============ooPPPBBBBBB=======PPPPPPPPPPPPo', // 30
  'TooTBBBB==WWWWWWWWWCCCCC==ooooooooCPPPBBBBBB=======PPPPPPPPPPPPB', // 31
  'TTTTBBBB==WWWWWWWWWCCCCG==ooooooPoPPPPPooPoPPPPP===PPPoPPoPPoPPB', // 32
  'TTTWBBBB==WWWWWWoWWWCCGG==ooooooPPoPPPPPPPPPPPPP===PPPPPPPPPPPPB', // 33
  'TTWWWWWWWWoWWWWWWWWWWGGG==ooooooGPPPPPPPPPPPPPPP===PPPPPPPPPPPPB', // 34
  'TooWWWWWWWoWWWWWWWWWWGGG==ooooooGGPoPPPPPPPPPPPP===PPPPPPoPPPPPo', // 35
  'WWWWWWWWWWoWWWWWWWWBBBGG==ooooooGGGPPBBBBPPPPPPP===PPPPPPPPPPPPP', // 36
  'WoooooooWWoWWWWWWWoBBBGG=======GGGGGPBBBBooPPPPP===PPPoPooPPPPPo', // 37
  'WWWWWoWW==WWWWWWWWWBBBGG=======GGGGGGBBBB==========PPPPPooPoPPPP', // 38
  '==========================GGGGGGGGGGGBBBBo=========oPPPPPPPPPPPo', // 39
  'g=========================GGGGGGGGGGGGGPPPPPPPPP===PPPPPoPPPPPPP', // 40
  'WWWoooooooWWWWWWWWWWWGGG==GGGGoGGGGGGGGoPPPPPPPP===PPPPPPPPPPPPP', // 41
  'WWWooooWooWWWWWWWooWoooG==GGGGGGGGGGGGGGGPPPPPPP===PPPPPPPPPPPPP', // 42
  'WWWWWWWWWoooWooWWooWoGoG==GGGGGGGGGGGGGGGGPPPPPP===PPPPPPPPPPPPo', // 43
  'WWWoWBBBWoooWooWWoWWWGoG==GGoGGoGGoGGoGGoGGoPPoP===PPPoPPoPPoPPP', // 44
  'WWWoWBBBoooWWWoWWoBBBGoG==GGGGGGGGGGGGGGGGGGPPPP===PPPPPPPPPPPPP', // 45
  'HHHooHHHoooBBBoHHoBBBooH==GGGGGGGGGGGGGGGGGGGGQQ===QQQQQQQQQQQQQ', // 46
  'HHHHHHHHHHoBBBoHHoBBBooH==GGGGGGGGGGGGGGGGGGGGQQ===QQQQQQQQQQQQQ', // 47
  'HHHHHHHHHHoBBBoHHH===HHH==GGGGGGGGGGGGGGGGGGGGQQ===QQQQQQQQ=====', // 48
  'HHHH===========================================================3', // 49
  'HHHH============================================================', // 50
  'HHHH============================================================', // 51
  'HHHHHHHHHH==HHHHHHHHHHH===GGGGGGGGGGGGGGG==GGGQQQQQQQQQQQQQQQQQQ', // 52
  'HHHHHHHHHH==HHHHHHHHHHH===GGGGooGGGGoGGGG==GGGQQQQQQQoQQQQoQoQQQ', // 53
  'oHoooHoooH==HHHHHHHHHHH===GGoGGGGGGGGGGoG==GGGQQQQQQoQQQQQQQQoQo', // 54
  'HHooHHHooH==HooHHHHHHHH===GGGoGGGGGGoGGGG==GGGQoQQoQ~~~~~~~QQQQQ', // 55
  'HHooHoHooH==HHooHHooHHH===GGGGGoGGGGGGoGG==GGoQQQQQ~~~~~~~~~QQQQ', // 56
  'oHoHHHHHoH==HHHHoHHHHHH===GGGGoGoGGoGoGGG==GGGQQoQ~~~~~~~~~~~QQQ', // 57
  'HHooHoHooH==HHooHHooHHH===GGGGGGGooGGGGGG==GGGQQQQ~~~~~~~~~~~QQo', // 58
  'HHoHHHHHoH==HHHHHoHHHHH===GGGGGGGooGGGGGG==GGGQQoQQ~~~~~~~~~QQQQ', // 59
  'oHoooooooH==HHHHHHHHHHH===GGGGGGoGGoGGGGGGGGGGQQQQQQ~~~~~~~QQQQQ', // 60
  'H===========HHHHHHHHHHH===GGGoGoGGGGoGoGGGGGoGoQQQoQQQQQQQQQQQQQ', // 61
  'H===========HHoHHoHHoHH===GGoGGGGGGGGGGoGGGGGGQQQQQoQQQQQQQQooQo', // 62
  'HHHHHHHHHH2gHHHHHHHHHHH=g=GGGGGGGGGGGGGGGGGGGGQQQoQQQQoQQoQQQQQQ', // 63
];
/** 구역 64줄(B2_zones.txt) */
const ZONE_ROWS = [
  'FFFFFFFRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRMMMMMMMMMMMMMMMMMM', // 0
  'FFFFFFFFRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRMMMMMMMMMMMMMMMMMM', // 1
  'FFFFFFFFFRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRMMMMMMMMMMMMMMMMMMM', // 2
  'FFFFFFFFFFRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRMMMMMMMMMMMMMMMMMMMM', // 3
  'FFFFFFFFFFFRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRMMMMMMMMMMMMMMMMMMMMM', // 4
  'FFFFFFFFFFFFRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRMMMMMMMMMMMMMMMMMMMMMM', // 5
  'FFFFFFFFFFFFFRRRRRRRRRRRRRRRRRRRRRRRRRRRRMMMMMMMMMMMMMMMMMMMMMMM', // 6
  'FFFFFFFFFFFFFFRRRRRRRRRRRRRRRRRRRRRRRRRRMMMMMMMMMMMMMMMMMMMMMMMM', // 7
  'FFFFFFFFFFFFFFFRRRRRRRRRRRRRRRRRRRRRRRRMMMMMMMMMMMMMMMMMMMMMMMMM', // 8
  'FFFFFFFFFFFFFFFFRRRRRRRRRRRRRRRRRRRRRRMMMMMMMMMMMMMMMMMMMMMMMMMM', // 9
  'FFFFFFFFFFFFFFFFRRRRRRRRRRRRRRRRRRRRRMMMMMMMMMMMMMMMMMMMMMMMMMMM', // 10
  'FFFFFFFFFFFFFFFFRRRRRRRRRRRRRRRRRRRRMMMMMMMMMMMMMMMMMMMMMMMMMMMM', // 11
  'FFFFFFFFFFFFFFFFRRRRRRRRRRRRRRRRRRRMMMMMMMMMMMMMMMMMMMMMMMMMMMMM', // 12
  'FFFFFFFFFFFFFFFFFRRRRRRRRRRRRRRRRRMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM', // 13
  'FFFFFFFFFFFFFFFFFFRRRRRRRRRRRRRRRMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM', // 14
  'FFFFFFFFFFFFFFFFFFCCCCCCCCCCCCCCMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM', // 15
  'FFFFFFFFFFFFFFFFFFCCCCCCCCCCCCCCCMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM', // 16
  'FFFFFFFFFFFFFFFFFFCCCCCCCCCCCCCCCCCMMMMMMMMMMMMMMMMMMMMMMMMMMMMM', // 17
  'FFFFFFFFFFFFFFFFFFCCCCCCCCCCCCCCCCCMMMMMMMMMMMMMMMMMMMMMMMMMMMMM', // 18
  'TFFFFFFFFFFFFFFFFFCCCCCCCCCCCCCCCCCMMMMMMMMMMMMMMMMMMMMMMMMMMMMM', // 19
  'TTFFFFFFFFFFFFFFFFCCCCCCCCCCCCCCCCCMMMMMMMMMMMMMMMMMMMMMMMMMMMMM', // 20
  'TTTFFFFFFFFFFFFFFFCCCCCCCCCCCCCCCCCMMMMMMMMMMMMMMMMMMMMMMMMMMMMM', // 21
  'TTTTTTTTTFFFFFFFFFCCCCCCCCCCCCCCCCCMMMMMMMMMMMMMMMMMMMMMMMMMMMMM', // 22
  'TTTTTTTTTTFFFFFFFFCCCCCCCCCCCCCCCCCMMMMMMMMMMMMMMMMMMMMMMMMMMMMM', // 23
  'TTTTTTTTTTTFFFFFFFCCCCCCCCCCCCCCCCCMMMMMMMMMMMMMMMMMMMMMMMMMMMMM', // 24
  'TTTTTTTTTTTTFFFFFFCCCCCCCCCCCCCCCCCMMMMMMMMMMMMMMMMMMMMMMMMMMMMM', // 25
  'TTTTTTTTTTTTWWWWWWWCCCCCCCCCCCCCCCCMMMMMMMMMMMPPPPPPPPPPPPPPPPPP', // 26
  'TTTTTTTTTTTWWWWWWWWCCCCCCCCCCCCCCCCPMMMMMMMMMMPPPPPPPPPPPPPPPPPP', // 27
  'TTTTTTTTTTWWWWWWWWWCCCCCCCCCCCCCCCCPPMMMMMMMMMPPPPPPPPPPPPPPPPPP', // 28
  'TTTTTTTTTWWWWWWWWWWCCCCCCCCCCCCCCCCPPPPPPPPPMMPPPPPPPPPPPPPPPPPP', // 29
  'TTTTTTTTWWWWWWWWWWWCCCCCCCCCCCCCCCCPPPPPPPPPPMPPPPPPPPPPPPPPPPPP', // 30
  'TTTTTWWWWWWWWWWWWWWCCCCCCCCCCCCCCCCPPPPPPPPPPPPPPPPPPPPPPPPPPPPP', // 31
  'TTTTWWWWWWWWWWWWWWWCCCCGGGGGGGGPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP', // 32
  'TTTWWWWWWWWWWWWWWWWWCCGGGGGGGGGGPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP', // 33
  'TTWWWWWWWWWWWWWWWWWWWGGGGGGGGGGGGPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP', // 34
  'TWWWWWWWWWWWWWWWWWWWWGGGGGGGGGGGGGPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP', // 35
  'WWWWWWWWWWWWWWWWWWWWWGGGGGGGGGGGGGGPPPPPPPPPPPPPPPPPPPPPPPPPPPPP', // 36
  'WWWWWWWWWWWWWWWWWWWWWGGGGGGGGGGGGGGGPPPPPPPPPPPPPPPPPPPPPPPPPPPP', // 37
  'WWWWWWWWWWWWWWWWWWWWWGGGGGGGGGGGGGGGGPPPPPPPPPPPPPPPPPPPPPPPPPPP', // 38
  'WWWWWWWWWWWWWWWWWWWWWGGGGGGGGGGGGGGGGGPPPPPPPPPPPPPPPPPPPPPPPPPP', // 39
  'WWWWWWWWWWWWWWWWWWWWWGGGGGGGGGGGGGGGGGGPPPPPPPPPPPPPPPPPPPPPPPPP', // 40
  'WWWWWWWWWWWWWWWWWWWWWGGGGGGGGGGGGGGGGGGGPPPPPPPPPPPPPPPPPPPPPPPP', // 41
  'WWWWWWWWWWWWWWWWWWWWWGGGGGGGGGGGGGGGGGGGGPPPPPPPPPPPPPPPPPPPPPPP', // 42
  'WWWWWWWWWWWWWWWWWWWWWGGGGGGGGGGGGGGGGGGGGGPPPPPPPPPPPPPPPPPPPPPP', // 43
  'WWWWWWWWWWWWWWWWWWWWWGGGGGGGGGGGGGGGGGGGGGGPPPPPPPPPPPPPPPPPPPPP', // 44
  'WWWWWWWWWWWWWWWWWWWWWGGGGGGGGGGGGGGGGGGGGGGGPPPPPPPPPPPPPPPPPPPP', // 45
  'HHHHHHHHHHHHHHHHHHHHHHHHHHGGGGGGGGGGGGGGGGGGGGQQQQQQQQQQQQQQQQQQ', // 46
  'HHHHHHHHHHHHHHHHHHHHHHHHHHGGGGGGGGGGGGGGGGGGGGQQQQQQQQQQQQQQQQQQ', // 47
  'HHHHHHHHHHHHHHHHHHHHHHHHHHGGGGGGGGGGGGGGGGGGGGQQQQQQQQQQQQQQQQQQ', // 48
  'HHHHHHHHHHHHHHHHHHHHHHHHHHGGGGGGGGGGGGGGGGGGGGQQQQQQQQQQQQQQQQQQ', // 49
  'HHHHHHHHHHHHHHHHHHHHHHHHHHGGGGGGGGGGGGGGGGGGGGQQQQQQQQQQQQQQQQQQ', // 50
  'HHHHHHHHHHHHHHHHHHHHHHHHHHGGGGGGGGGGGGGGGGGGGGQQQQQQQQQQQQQQQQQQ', // 51
  'HHHHHHHHHHHHHHHHHHHHHHHHHHGGGGGGGGGGGGGGGGGGGGQQQQQQQQQQQQQQQQQQ', // 52
  'HHHHHHHHHHHHHHHHHHHHHHHHHHGGGGGGGGGGGGGGGGGGGGQQQQQQQQQQQQQQQQQQ', // 53
  'HHHHHHHHHHHHHHHHHHHHHHHHHHGGGGGGGGGGGGGGGGGGGGQQQQQQQQQQQQQQQQQQ', // 54
  'HHHHHHHHHHHHHHHHHHHHHHHHHHGGGGGGGGGGGGGGGGGGGGQQQQQQQQQQQQQQQQQQ', // 55
  'HHHHHHHHHHHHHHHHHHHHHHHHHHGGGGGGGGGGGGGGGGGGGGQQQQQQQQQQQQQQQQQQ', // 56
  'HHHHHHHHHHHHHHHHHHHHHHHHHHGGGGGGGGGGGGGGGGGGGGQQQQQQQQQQQQQQQQQQ', // 57
  'HHHHHHHHHHHHHHHHHHHHHHHHHHGGGGGGGGGGGGGGGGGGGGQQQQQQQQQQQQQQQQQQ', // 58
  'HHHHHHHHHHHHHHHHHHHHHHHHHHGGGGGGGGGGGGGGGGGGGGQQQQQQQQQQQQQQQQQQ', // 59
  'HHHHHHHHHHHHHHHHHHHHHHHHHHGGGGGGGGGGGGGGGGGGGGQQQQQQQQQQQQQQQQQQ', // 60
  'HHHHHHHHHHHHHHHHHHHHHHHHHHGGGGGGGGGGGGGGGGGGGGQQQQQQQQQQQQQQQQQQ', // 61
  'HHHHHHHHHHHHHHHHHHHHHHHHHHGGGGGGGGGGGGGGGGGGGGQQQQQQQQQQQQQQQQQQ', // 62
  'HHHHHHHHHHHHHHHHHHHHHHHHHHGGGGGGGGGGGGGGGGGGGGQQQQQQQQQQQQQQQQQQ', // 63
];

/**
 * 끝을 줄인 길 칸(2026-12-26): 북쪽 가장자리 길, 서쪽 y 49~51의 x 0~3, 남쪽 x 41~42의 y 60~63. 이어지는 곳이 없는데 맵 밖까지 난 것처럼 보였다.
 * 바닥 그림에는 아직 포장이 구워져 있어 그 칸을 둘레와 같은 맨땅으로 칠하고 길 끝에 경계석을 두른다(GameScene paintFieldBare, art/bareGround.ts). 바닥 그림을 다시 구우면 비운다.
 * 남쪽 x 23~25는 플레이어가 새로 포장한 길이라 그대로 둔다.
 */
export const TOWN_ROAD_ENDS: readonly (readonly [number, number])[] = [
  ...span(8, 26, 0, 0),
  ...span(15, 26, 1, 1),
  ...span(0, 3, 49, 51),
  ...span(41, 42, 60, 63),
];
function span(x0: number, x1: number, y0: number, y1: number) {
  const cells: [number, number][] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) cells.push([x, y]);
  return cells;
}
const ROAD_END_AT: ReadonlySet<number> = new Set(TOWN_ROAD_ENDS.map(([x, y]) => x + y * PLAINS_SIZE));
/** 끝을 줄인 길 칸인지(바닥 그림에는 포장이 구워져 있음) */
export const isRoadEnd = (x: number, y: number) => ROAD_END_AT.has(x + y * PLAINS_SIZE);

/** 지도 칸 글자(맵 밖이면 null) */
export function townCell(x: number, y: number): string | null {
  if (x < 0 || y < 0 || x >= PLAINS_SIZE || y >= PLAINS_SIZE) return null;
  return MAP_ROWS[y][x];
}

/**
 * 블록 금지 칸 판(2026-12-12 사용자 "마을에는 이미 장식품 있는 곳 제외하고 모두 커스텀으로 블록노고 할 수 있도록한다", PM 전달).
 * y 0~63 줄마다 x 0~63(64글자), '1'이 금지 칸이다. 서버 plains_reserved(SQL 20261225800000_town_look_boards.sql)와 같은 판이다.
 * 2026-12-25 꾸밈을 다시 배치해 다시 만들었다. 금지 1415칸: 장식 791칸(건물, 소품, 벤치, 난간, 야외 탁자·의자, 가로등, 나무, 크리스마스 전용 소품, 트리·모닥불, 우체통),
 * 연못 54칸, 쓰임 492칸(문·포탈·명예의 전당·게시판·우체통·마을 가장자리 출입 끝의 문 앞 통로(앞 칸부터 세 칸, 폭 세 칸), 포탈과 도착 칸(뒷산 포탈은 둘레 2칸까지),
 * 일어나는 칸 둘레 3×3, 벤치가 보는 쪽 앞 칸·의자에 다가가는 칸·그루터기 바깥 칸), 1칸 돌 블록을 놓으면 네 방향 가운데 하나라도
 * 문·포탈·우체통·게시판을 덮는 칸 78칸(크리스마스 켬·끔 합침). 나머지 2681칸(길·광장 포장·잔디·흙길·꽃밭·서는 자리)에 블록을 놓는다.
 * 만드는 법(커밋 안 함): art-source/town-look/open/reserve.js(게임 안, 크리스마스 켬·끔 두 번) → 공유 노트 boards.py → gen_sql.py. 소품·건물을 옮기면 다시 만든다.
 * 2026-12-27 주방(43..46, 5..8): 텃밭 넷을 걷고 건물 16칸과 문 앞 통로 (47..49, 6..8)를 금지 칸으로 더했다(손으로 고침, 금지 1430칸). 서버 판은 SQL 20261227110000_kitchen_boards.sql.
 * 2026-12-25 빌라가 옮겨 간 빈터 (17..24, 2..7): 건물 48칸을 풀고 쉼터 장식 15칸만 금지 칸으로 두었다. 서쪽 길의 정류장 표지판 (5, 38)과 서는 칸 (5, 39)을 더했다(손으로 고침, 금지 1399칸).
 * 예전 빌라 문 앞 통로였던 칸은 그대로 금지 칸이다(판을 도구로 다시 만들 때 푼다). 서버 판은 이 묶음의 SQL(plains 판 셋)이다.
 * 2026-12-25 쉼터 다듬기: 우물을 (15, 5)로, 다듬은 나무 둘을 (17, 4), (24, 4)로 옮기고 등 (18, 7), 디딤 바닥 넷 (20..21, 6..7), 벤치 둘의 앞 칸 (18, 6), (23, 6)을 더했다(손으로 고침, 금지 1406칸).
 * 서버 판은 SQL 20261229410000_new_map_h_polish.sql.
 * 2026-12-26 이정표 기둥 다섯과 길 끝 표지 열두 칸(waySigns.ts)을 더했다(손으로 고침, 금지 1416칸). 서버 판은 SQL 20270107100000_way_signs.sql.
 * 2026-12-29 농장 거리의 축사와 과수원 문을 더했다(금지 1477칸). 서버 판 셋은 SQL 20270310100002_yard_town.sql.
 */
const RESERVED_ROWS = [
  '0000111111110000000000011100000000000000000000011111100000000100', // 0
  '0000111111110000000000011100000000010000000000011111100000000001', // 1
  '0000111111110000001000010111110001000000000000011111100000000010', // 2
  '0100111101000000000000000111110000001000000000011111000011110000', // 3
  '0000000000000000010011001011110010100000000000011111000001110000', // 4
  '0000000000000001011011011011110000000111100111111111000111111110', // 5
  '0100000000000000001011010011111000001111100111111110000011111000', // 6
  '0000000000000000011011001111110000001111100111111100000001110000', // 7
  '0000000000000000001111100011100000111111100111111100000001110000', // 8
  '0100000000000000001111100011100000000111100000000000111000000000', // 9
  '0000000000000000000011100000000000001111100000000000111100000000', // 10
  '1111111111100000000011100011111111000011100000010000111000000000', // 11
  '1111111111100000000011100011111111000011100000110001111100000000', // 12
  '1111111111100000000011100011111111000011100000010001111000000000', // 13
  '1111111111101000000000000011111111000011100000010001111000000000', // 14
  '1111111111111100111100000011100111000000000000110001001000000000', // 15
  '1111111111111111111100000011111111000000000000110001000011111110', // 16
  '1111111111111111111101000000000000100000001111111001100011111110', // 17
  '1111111111111111111100000000000001000000001111111001001011111110', // 18
  '1111111111100000111110000000011111000000001111111000000111111110', // 19
  '1111111111110000011100000000000000000000000000100000101011111110', // 20
  '1111111111100011111111100011111110000000000111000000111011111010', // 21
  '1100110000000011100000000011110110000000001111110001110001111001', // 22
  '0010010000000011100000000011111000000000001111110000111111111000', // 23
  '0001111100000011100000000111111110100011111111110000111111000000', // 24
  '0111111100000011100000111001100110001011111111110000111111111111', // 25
  '0111111111100011100000111000110000000011111111110000011101111111', // 26
  '0111111111100000100000111000110000000011111111110000111111111111', // 27
  '0111111111100000000000000000000000001011111111110000011100101111', // 28
  '0000000000000000000000000000000001000011111111110000011100001111', // 29
  '0100111100000000100000010000000001100011111111110000000000000001', // 30
  '1110111100000000000000000011111111000011111111110000000000000111', // 31
  '1100111100000000000000000011111101000001101111110000001001001111', // 32
  '1101111100000000100000000011111100100000000011100000000000000111', // 33
  '1000111000100000000000000011111100000000000011100000000000000111', // 34
  '0111111100100000000000010011111100010000000000000000000001000001', // 35
  '0000111000100000000111111111111100000111101000000000000001000000', // 36
  '0111111100100000001111111101110000000111111111100000001111000001', // 37
  '1000010000100000000111111111111000000111111111100000000011110000', // 38
  '1111010000000000000000010001110000000111111111100001000010000001', // 39
  '1111000000000000000000000001110000000000001000000000000010000000', // 40
  '1111111111000000000000010000001000000001000000000000000000000000', // 41
  '0001111011000000011011100000001000000001000000000000000000000000', // 42
  '0000000001110110011010100000000000000000000000000000000000000001', // 43
  '0001011101110110010000100000100100100100100100100000001001001000', // 44
  '0001011111100010011110100000000000000000000000000000000000000000', // 45
  '0001111111111110011111100000000000000000000000000000000000000000', // 46
  '0000111110111110011111100000000000000000000000000000000001111111', // 47
  '0000011100111110001110000010000000000000000000000000000001111111', // 48
  '0000011100011100011111000000000000000000000000000000000001111111', // 49
  '0000000000111110001110000000000000000000000000000000000000001111', // 50
  '0000000000011100001110000000000000000000000000000000000000000111', // 51
  '0000000000011100000000000000000000000000000000000000000000000001', // 52
  '0000000000000000000000000000001100001000000000000000010000101000', // 53
  '1011101110000000000000000000100100001001000000000000110000100101', // 54
  '0011000110000110000000000000010000001000000000010010111111100000', // 55
  '0011010110000011001100000000000100000010000001000001111111110000', // 56
  '1010000010111000100000000000001010010100000000001111111111111000', // 57
  '0011010110111011001100000000000001100000000000000011111111111011', // 58
  '0010000010111000010000000000000001100000000000001101111111110000', // 59
  '1011111111111000000000011100000010010000011100000000111111100000', // 60
  '0000000011111000000000011100010100001010011110100010000000000000', // 61
  '0000000011111010010010011100100000000001011100000001001001001101', // 62
  '0000000011111000000000011100000000000000011100000100001001000000', // 63
];

/** 블록 금지 칸인지(맵 밖이면 false, 서버 plains_reserved와 같음) */
export function isTownReserved(x: number, y: number) {
  if (x < 0 || y < 0 || x >= PLAINS_SIZE || y >= PLAINS_SIZE) return false;
  return RESERVED_ROWS[y].charCodeAt(x) === 49;
}

/** 블록 금지 칸 목록(map.ts가 씀) */
export const TOWN_RESERVED: readonly { x: number; y: number }[] = (() => {
  const out: { x: number; y: number }[] = [];
  for (let y = 0; y < PLAINS_SIZE; y++) for (let x = 0; x < PLAINS_SIZE; x++) if (isTownReserved(x, y)) out.push({ x, y });
  return out;
})();

/**
 * 지울 수 있는 장식 칸 판(2026-12-13 PM 전달 사용자 "마을을 꾸민 장식품들도 사람들이 삭제 할 수 있도록한다", townDecor.ts가 씀).
 * y 0~63 줄마다 x 0~63(64글자). '0'은 지울 수 있는 장식이 아닌 칸, 'a'~'f'는 그 장식을 지우면 블록을 놓을 수 있게 되는 칸,
 * 'A'~'F'는 지워도 계속 막는 칸(문 앞 통로·포탈과 도착 칸·일어나는 칸 둘레·자리에 다가가는 칸, 또는 블록이 문·포탈·우체통·게시판을 덮는 칸)이다.
 * 글자 차례 k(a·A = 0)는 dx + 3 × dy로, 그 칸에서 장식 왼쪽 위 칸(지운 기록 town_decor_removed의 x, y)까지 거리다.
 * '#'은 무엇도 놓거나 지울 수 없는 칸 514개(건물·지울 수 없는 장식·우체통·게시판·명예의 전당·트리·모닥불·그루터기·아치·동굴, 포탈 칸, 연못, 두 철 합침).
 * 바닥 타일 블록과 깔린 바닥 지우기(2026-12-13 PM 덧붙임 사용자 "깔려있는 타일도 자유롭게 했으면 좋겠다")는 '#' 칸과 지우지 않은 장식 칸만 막는다.
 * 서버 plains_decor_code(SQL 20261225800000_town_look_boards.sql)와 같은 판이다. 2026-12-25 다시 배치: 조각 310개(소품 135·벤치 22·야외 가구 45·난간 108칸, 두 철 합침),
 * 칸 340개 가운데 지우면 풀리는 칸 327, 계속 막는 칸 13. 만드는 법(커밋 안 함): art-source/town-look/open/decor.js(크리스마스 켬·끔) → 공유 노트 boards.py.
 * 2026-12-27 주방: 텃밭 조각 넷(8칸)을 빼고 건물 16칸을 '#'으로 했다(조각 306개, 칸 332개, '#' 530개).
 * 2026-12-25 빌라 빈터: 건물 48칸의 '#'을 풀고 쉼터 조각 12개(15칸)를 더했다. 정류장 표지판 (5, 38)은 지울 수 없는 '#'이다(조각 318개, 칸 347개, '#' 483개).
 * 2026-12-25 쉼터 다듬기: 우물과 다듬은 나무 둘을 옮기고 등 하나와 디딤 바닥 넷을 더했다(조각 323개, 칸 352개).
 * 2026-12-25 번화가로 옮기기: 거래소 36칸과 성형외과 16칸의 '#'을 풀고 분수 마당(분수 9칸은 '#'), 화원 뜰, 주점 앞 조각을 더했다(SQL 20261230100000).
 * 2026-12-26 이정표 기둥 다섯과 길 끝 표지 열두 칸은 지울 수 없는 '#'이다(SQL 20270107100000).
 * 2026-12-29 축사 35칸, 과수원 문 4칸, 갈림목 이정표 한 칸은 지울 수 없는 '#'이다(SQL 20270310100002).
 */
const DECOR_ROWS = [
  '0000####000000000000000000000000000000000000000#00#0#00000000a00', // 0
  '0000####000000000000000000000000000a000000000000000000000000000a', // 1
  '0000####0000000000a0000a00aaba000a0000000000000000000000000000a0', // 2
  '0a00####000000000000000000adea000000a0000000000000000000a###0000', // 3
  '00000000000000000a00ab00a0aaaa00a0a0000000000000000000000###0000', // 4
  '000000000000000a0aa0de0aa0aaaa0000000####00####00000000ab000abc0', // 5
  '0a000000000000000000aa0000000aa00000a####00####00000000000000000', // 6
  '00000000000000000aa0aa00a00000000000a####00####00000000000000000', // 7
  '000000000000000000a000A00000000000aba####00####00000000000000000', // 8
  '0a00000000000000000000000000000000000000000000000000###000000000', // 9
  '0000000000000000000000000000000000000000000000000000###a00000000', // 10
  '###########000000000000000aaaaaAaa0000000000000a0000000000000000', // 11
  '###########000000000000000a###000A000000000000ad0000000000000000', // 12
  '###########000000000000000a###00000000000000000a000a000000000000', // 13
  '###########000000000000000a###000A0000000000000d000dA00000000000', // 14
  '###########00000a###000000aaa00Aaa000000000000aa000a00a000000000', // 15
  '###########000000###000000aaaaaaaa0000000000000d000d0000#######0', // 16
  '###########00000A###0a000000000000a0000000###000000aa000#######0', // 17
  '###########a000000000000000000000a00000000###000000d00a0#######0', // 18
  '###########0000000000000000000aaa000000000###0000000000a#######0', // 19
  '###########a0000000000000000000000000000000000000000a0a0#######0', // 20
  '###########00000000Aaa0000####00a0000000000000000000aaa0aa0000a0', // 21
  'aa00aa000000000#0000000000####00a000000000000000000#aa000a00000a', // 22
  '00a00a00000000000000000000####00000000000000#0000000a###aa000000', // 23
  '00000000000000000000000000####00a0a000######0#000000a###aa000000', // 24
  '0####000000000000000000000000000a000a0######00000000a###aA00000#', // 25
  '0#####00000000000000000000000000000000######00000000000000000000', // 26
  '0####00000000000a00000000000aa00000000######0000000000000000000#', // 27
  '0####0000000000000000000000000000000a0######00000000000000#00000', // 28
  '000000000000000000000000000000000a0000#######000000000000000000#', // 29
  '0a00####00000000a000000#000000000aa000######0#00000000000000000a', // 30
  '#aa0####000000000000000000aaaaaaaa0000######0000000000000000000#', // 31
  '##00####000000000000000000a###aa0a00000ab0a00000000000a00a00a00#', // 32
  '##00####00000000a000000000a###Aa00a0000000000000000000000000000#', // 33
  '#000000000a000000000000000a###aa0000000000000000000000000000000#', // 34
  '0ab0000000a000000000000000aaAaaa000a000000000000000000000a00000a', // 35
  '0000000000a00000000###0000aaaaaa00000####00000000000000000000000', // 36
  '0abaBAAa00a0000000a###000000000000000####aa00000000000a0ab00000a', // 37
  '#0000#0000#00000000###000000000000000####000000000000000de0a0000', // 38
  '0000000000000000000000000000000000000####a000000000a00000000000a', // 39
  '00000000000000000000000000000000000000000000000000000000a0000000', // 40
  '#00Aaaaaaa0000000000000#000000a00000000a000000000000000000000000', // 41
  '000aabc0aa0000000aa0aaa00000000000000000000000000000000000000000', // 42
  '000000000aaa0aa00aa0a0a0000000000000000000000000000000000000000a', // 43
  '000a0###0aaa0aa00a0000a00000a00a00a00a00a00a00a0000000a00a00a000', // 44
  '000a0###aaa000a00a###0a00000000000000000000000000000000000000000', // 45
  '000aa000aaa###a00a###aa00000000000000000000000000000000000000000', // 46
  '0000000000a###a00a###aa0000000000000000000000000000000000000000#', // 47
  '0000000000a###a00000000000#0000000000000000000000000000000000000', // 48
  '000000000000000000000000000000000000000000000000000000000000000#', // 49
  '0000000000000000000000000000000000000000000000000000000000000000', // 50
  '0000000000000000000000000000000000000000000000000000000000000000', // 51
  '000000000000000000000000000000000000000000000000000000000000000#', // 52
  '000000000000000000000000000000aa0000a0000000000000000a0000a0a000', // 53
  'a0aaa0aaa0000000000000000000a0000000000a000000000000a00000000a0a', // 54
  '00aa000aa0000aa00000000000000a000000a0000000000a00a0#######00000', // 55
  '00aa0a0aa00000ab00ab00000000000a000000a000000a00000#########0000', // 56
  'a0a00000a0000000a0000000000000a0a00a0a0000000000a0###########000', // 57
  '00aa0a0aa00000ab00ab0000000000000ab000000000000000###########00a', // 58
  '00a00000a00000000a000000000000000de0000000000000a00#########0000', // 59
  'a0aaaaaaa00000000000000000000000a00a0000000000000000#######00000', // 60
  '00000000000000000000000000000a0a0000a0a00000a0a000a0000000000000', // 61
  '00000000000000a00a00a0000000a0000000000a00000000000a00000000aa0a', // 62
  '00000000#0#0#000000000000000000000000000000000000a0000a00a000000', // 63
];

/** 칸의 장식 글자(맵 밖이면 '0', 서버 plains_decor_code와 같음) */
export function townDecorCode(x: number, y: number): string {
  if (x < 0 || y < 0 || x >= PLAINS_SIZE || y >= PLAINS_SIZE) return '0';
  return DECOR_ROWS[y][x];
}

/**
 * 깔린 바닥 판(2026-12-13 PM 덧붙임 사용자 "깔려있는 타일도 자유롭게 했으면 좋겠다"). 미리 구운 바닥 그림(village/ground-field*)의 재질과 같다.
 * 'g' 잔디(지울 것 없음), 'T' 보도블록, 'S' 판석, 'P' 광장 돌, 'd' 흙길(디딤돌 놓인 칸도 'd'), 'f' 꽃밭, 'm' 상점 문 앞 매트(바닥에 구운 매트라 지우지 않음, 제가 정한 것),
 * 'w' 연못 물(2026-12-25, 지울 수 없음). 지울 수 있는 바닥 칸 1782개(보도블록 488·판석 495·광장 돌 206·흙길 428·꽃밭 165). 서버 plains_floor_code와 같은 판이다.
 * 2026-12-27 주방: 텃밭 흙길 16칸을 잔디로, 문 앞 (47, 7)을 보도블록으로 했다(지울 수 있는 칸 1767개: 보도블록 489·흙길 412).
 * 2026-12-26 길 안내: 맵 끝까지 가지만 이어지는 곳이 없던 길 셋의 끝을 잔디로 했다(TOWN_ROAD_ENDS 51칸, 지울 수 있는 칸 1716개: 보도블록 450·판석 483. SQL 20270107110000_road_ends.sql).
 */
const FLOOR_ROWS = [
  'ggggggggggggggggggggggggggggggggggggggggggggggggSSSggggggggggggg', // 0
  'ggggggggTTTTTTTgggggggggggggggggggggggggggggggggSSSggggggggggggg', // 1
  'ggggggggggggTTTggggggggggTggggggggggggggggggggggSSSggggggggggggg', // 2
  'ggggggggggggTTTggggggggggTggggggggggggggggggggggSSSggggggggggggg', // 3
  'ggggggggggggTTTggggggggggTggggggggggggggggggggggSSSggggggggggggg', // 4
  'ggggggggggggTTTggggggggggTggggggggggggggggggggggSSSgggggggdggggg', // 5
  'ggggggggggggTTTggggggggggTTTTgggggggggggggggggggSSSgggggggdggggg', // 6
  'ggggggggggggTTTggggggggggTTTTggggggggggggggggggTSSSgggggggdggggg', // 7
  'ggggggggggggTTTggffTTTffTTTTTTTTggggggggggggggggSSSgggggggdggggg', // 8
  'ggggggggggggTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTSSSggggffgdggggg', // 9
  'ggggggggggggTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTSSSggggffgdggggg', // 10
  'ggggggggggggTTTgggggggggTTgggggggggggTTgggggggSSSSSSSTTTTTTggggg', // 11
  'ggggggggggggTTTgggggggggTTgggggggggggTTgggggggSSSSSSSTTTTTTggggg', // 12
  'ggggggggggggTTTgggggggggTTggggdddddggTTgggggggSSSSSSSggggggggggg', // 13
  'ggggggggggggTTTgggggggggTTggggggggdggTTgggggggSSSSSSSggggggggggg', // 14
  'gggggggggggTTTTffgggggggTTgffffffgdggTTgggggggSSSSSSSggggggggggg', // 15
  'gggggggggggTTTTffgggggggTTggggggggdggTTgggggggSSSSSSSggggggggggg', // 16
  'gggggggggggTTTTffggggPPPPPPPPPPPPPPggTTggggggggSSSSSSggggggggggg', // 17
  'ggggggggggggTTTTTTTTTPPPPPPPPPPPPPPggTTggggggdgSSSSSSggggggggggg', // 18
  'ggggggggggggTTTTTTTTTPPPPPPPPPPPPPPggTTggggggdgSSSSSSggggggggggg', // 19
  'ggggggggggggTTTggggggPPPPPPPPPPPPPPSSSSSSSSSSSSSSSSggggggggggggg', // 20
  'ggggggggggggTTTggggggPPPPPPPPPPPPPPSSSSSSSSSSSSSSSSgggggggdddggg', // 21
  'ggggggggggggTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSgggggggdddggg', // 22
  'ggggggggggggTTTTgggggPPPPPPPPPPPPPPgggggggggSSSSSSSggggggggddggg', // 23
  'ggggggggggggTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSggggggggddggg', // 24
  'ggggggggggggTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSggggggggddggg', // 25
  'gggggTTTTTTTTTTggggggPPPPPPPPPPPPPPgggggggggmSSSSSSSSSSSSSSSSSSS', // 26
  'gggggTTTTTTTTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSSSSSSSSSSSSSS', // 27
  'gggggTTTTTTTTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSSSSSSSSSSSSSS', // 28
  'ggggggggTTgggggggggggPPPPPPPPPPPPPPgggggggggSSSSSSSggggggddggggg', // 29
  'ggggggggTTgggggggggggPPPPPPPPPPPPPPgggggggggSSSSSSSgdddddddddddg', // 30
  'ggggggggTTggggggggggggggTTggggggggggggggggggSSSSSSSgdddddddddddg', // 31
  'gdddggggTTggggggggggggggTTgggggggfffggggggggggggSSSgddgggggggddd', // 32
  'gdddggggTTggggggggggggggTTgggggggfffggggggggggggSSSgddgfffffgddd', // 33
  'gddddddddddgggggggggggggTTgggggggfffggggggggggggSSSgddgggggggddg', // 34
  'gddddddddddgggggggggggggTTgggggggfffggggggggggggSSSgddgggggggddg', // 35
  'gddddddddddgggggggfgggggTTggggggggggggggggggggggSSSgddgggggggddg', // 36
  'gddddddddddgggggggfgggddTTPPPPPgggggggggggggggggSSSdddgggggggddg', // 37
  'ggggggggTTggggggggfgggggTTPPPPPggggggggggSSSSSSSSSSdddgggggggddg', // 38
  'TTTTTTTTTTTTTTTTTTTTTTTTTTgggggggggggggggSSSSSSSSSSgddgggggggddg', // 39
  'TTTTTTTTTTTTTTTTTTTTTTTTTTggggggggggggggggggggggSSSgddgggggggddg', // 40
  'ggggggggggggggggggggggggTTggggggggggggggggggggggSSSgddgggggggddg', // 41
  'ggggggggggggggggggggggggTTddddddddddddddddddddddSSSgddgggggggddg', // 42
  'ggggfffffgggggggggggggggTTddddddddddddddddddddddSSSgddgfffffgddg', // 43
  'ggggggggggggggggggffffggTTggggggggggggggggggggggSSSgddgggggggddg', // 44
  'gggggggggggfffggggggggggTTgfffffffffffffffffffffSSSgdddddddddddg', // 45
  'ggggggdgggggggggggggggggTTgfffffffffffffffffffffSSSgdddddddddddg', // 46
  'ggggggdgggggggggggggggggTTggggggggggggggggggggggSSSggggggddggggg', // 47
  'ggggggdgggggggggggTTTgggTTggggggggggggggggggggggSSSggggggddSSSSS', // 48
  'ggggSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS', // 49
  'ggggSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS', // 50
  'ggggSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS', // 51
  'gggggdggggTTggggddgggggTTTgggggggddggggggTTgggggggggggdddggggggg', // 52
  'gggggdggggTTggggddgggggTTTgggggggddggggggTTggggggggdddddddddgggg', // 53
  'gggggdggggTTggggddgggggTTTggfffffddfffffgTTgggggggdddddddddddggg', // 54
  'ggggggggggTTgddddddddggTTTggfffffddfffffgTTggggggdddwwwwwwwdddgg', // 55
  'ggggggggggTTgddddddddggTTTggfffffddfffffgTTgggggdddwwwwwwwwwdddg', // 56
  'ggggggggggTTgddddddddggTTTggffffddddffffgTTgggggddwwwwwwwwwwwddg', // 57
  'ggggggggggTTgddddddddggTTTdddddddddddddddTTdddddddwwwwwwwwwwwddg', // 58
  'ggggggggggTTgddddddddggTTTdddddddddddddddTTddddddddwwwwwwwwwdddg', // 59
  'ggggggggggTTgddddddddggTTTggffffddddffffgggggggggdddwwwwwwwdddgg', // 60
  'gTTTTTTTTTTTgggggggggggTTTggfffffddfffffggggggggggdddddddddddggg', // 61
  'gTTTTTTTTTTTgggggggggggTTTggfffffddfffffgggggggggggdddddddddgggg', // 62
  'ggggggggggTTgggggggggggTTTggggggggggggggggggggggggggggdddggggggg', // 63
];

/** 칸의 깔린 바닥 글자(맵 밖이면 'g', 서버 plains_floor_code와 같음) */
export function townFloorCode(x: number, y: number): string {
  if (x < 0 || y < 0 || x >= PLAINS_SIZE || y >= PLAINS_SIZE) return 'g';
  return FLOOR_ROWS[y][x];
}

/** 플레이어가 지울 수 있는 깔린 바닥 칸인지(보도블록·판석·광장 돌·흙길·꽃밭) */
export function isTownFloorTile(x: number, y: number): boolean {
  return 'TSPdf'.includes(townFloorCode(x, y));
}
// 장식 칸 판 끝

/** 구역 글자: C 가운데 광장, W 공방가, R 주거·진료가, M 시장, P 공원, H 주택가, G 정원, Q 새 만남 광장, F 금융가, T 산길 */
export type TownArea = 'C' | 'W' | 'R' | 'M' | 'P' | 'H' | 'G' | 'Q' | 'F' | 'T';
/** 칸의 구역 글자(맵 밖이면 null) */
export function townAreaOf(x: number, y: number): TownArea | null {
  if (x < 0 || y < 0 || x >= PLAINS_SIZE || y >= PLAINS_SIZE) return null;
  return ZONE_ROWS[y][x] as TownArea;
}

/** 주민 구역 이름(주민 넓힌 땅 머무름·행인 구역, 2026-12-11 5C부터). B2의 시장·공원·주택가·정원·새 광장 다섯이다 */
export type TownZoneId = 'market' | 'park' | 'houses' | 'garden' | 'square';
const ZONE_OF_AREA: Partial<Record<TownArea, TownZoneId>> = { M: 'market', P: 'park', H: 'houses', G: 'garden', Q: 'square' };

/** 칸이 든 주민 구역(가운데 광장·공방가·주거가·금융가·산길이면 null) */
export function townZoneOf(x: number, y: number): TownZoneId | null {
  const a = townAreaOf(x, y);
  return a ? (ZONE_OF_AREA[a] ?? null) : null;
}

/**
 * 소품. 2026-12-12 TZ2(ChatGPT 구역 안 TZ2, 사용자 "고쳐서 만들기", art-source/town-b2/tz2/build.py가 PM 수정 다섯을 얹은 것)로 fix2까지의 소품을 모두 바꿨다:
 * 구역마다 뜻 있는 묶음(3개 안팎, TZ_groups.csv)으로만 두고 흩뿌린 것은 없다. 두 철 합쳐 281개(크리스마스 동안만 6, 평소만 그루터기 4)와 가구 18(TOWN_FURNITURE)이 299·소품 상한 300 안이다.
 * 여기 목록은 벤치(TOWN_BENCHES)·가구·난간(아래)·게시판·명예의 전당(maps.ts)·우체통·산길 아치·모닥불(campfire.ts)·크리스마스 트리(xmas.ts)를 뺀 나머지다.
 * 2026-12-25 다시 배치: 소품 132개와 철 따라 서는 7개(크리스마스 동안 눈사람·선물·포인세티아, 평소 그루터기 넷)로 줄였다. 길가 가로수 줄, 문 옆 화분, 텃밭·과수원·화단 묶음으로만 둔다.
 * [그림 번호, x, y, 가로, 세로, 철('s' 크리스마스 동안만, 'a' 크리스마스가 아닐 때만)]. 번호는 PROP_ART(숫자·N·O·P는 예전 번호, R은 TZ2에서 처음 마을에 쓰는 그림).
 */
type RawProp = readonly [id: string, x: number, y: number, w: number, d: number, season?: 's' | 'a'];
const RAW_PROPS: readonly RawProp[] = [
  // 축사 앞마당(2026-12-29): 건초
  ['HY', 54, 18, 1, 1], ['HY', 55, 19, 1, 1], ['HY', 54, 20, 1, 1], ['HY', 62, 21, 1, 1], ['HY', 63, 22, 1, 1],
  // 거래소와 성형외과가 번화가로 옮겨 간 두 자리(2026-12-25): 분수 마당(분수, 등 둘), 화원 뜰(작은 온실, 연장, 화분 선반, 물뿌리개), 문이 닫힌 주점 앞(통, 입간판)
  ['FT', 27, 32, 3, 3], ['1', 31, 31, 1, 1], ['1', 26, 36, 1, 1], ['GH', 27, 2, 2, 2], ['GT', 26, 2, 1, 1], ['GS', 29, 3, 1, 1], ['GC', 26, 4, 1, 1], ['64', 41, 37, 1, 1], ['O3', 41, 39, 1, 1],
  // 빌라가 옮겨 간 빈터의 쉼터(2026-12-25): 덩굴 정자, 우물, 가로수 둘, 디딤돌 옆 등
  ['HA', 20, 4, 2, 2], ['HW', 15, 5, 1, 1], ['O7', 18, 2, 1, 1], ['O7', 23, 2, 1, 1], ['1', 18, 7, 1, 1],
  ['N2', 21, 17, 1, 1], ['N2', 34, 17, 1, 1], ['N2', 34, 30, 1, 1], ['1', 33, 18, 1, 1], ['1', 33, 29, 1, 1], ['O2', 34, 24, 1, 1],
  ['N2', 18, 8, 1, 1], ['N2', 22, 8, 1, 1], ['N2', 30, 6, 1, 1], ['P4', 27, 15, 1, 1], ['N2', 16, 17, 1, 1], ['N2', 11, 18, 1, 1],
  ['N2', 11, 20, 1, 1], ['O7', 1, 3, 1, 1], ['O7', 1, 6, 1, 1], ['O7', 1, 9, 1, 1], ['P6', 33, 2, 1, 1], ['O7', 35, 1, 1, 1],
  ['O7', 34, 4, 1, 1], ['15', 36, 3, 1, 1], ['62', 36, 7, 1, 1], ['61', 36, 8, 1, 1], ['RC', 34, 8, 2, 1], ['R7', 36, 6, 1, 1],
  ['P6', 0, 22, 1, 1], ['15', 1, 22, 1, 1],
  ['15', 2, 23, 1, 1], ['P6', 4, 22, 1, 1], ['15', 5, 22, 1, 1], ['P6', 5, 23, 1, 1], ['15', 1, 30, 1, 1], ['P6', 1, 31, 1, 1],
  ['15', 2, 31, 1, 1], ['R5', 1, 37, 2, 1], ['R5', 3, 37, 2, 1], ['P3', 5, 37, 1, 1], ['P3', 6, 37, 1, 1], ['R1', 10, 35, 1, 1],
  ['R2', 10, 36, 1, 1], ['64', 10, 37, 1, 1], ['64', 7, 37, 1, 1], ['R4', 1, 35, 2, 1], ['1', 10, 34, 1, 1], ['R8', 4, 42, 3, 1],
  ['P4', 8, 42, 1, 1], ['N2', 8, 45, 1, 1], ['P4', 11, 44, 1, 1], ['P4', 18, 43, 1, 1], ['P4', 20, 43, 1, 1], ['N2', 21, 46, 1, 1],
  ['O7', 16, 27, 1, 1], ['O7', 16, 30, 1, 1], ['O7', 16, 33, 1, 1], ['P4', 3, 56, 1, 1], ['P4', 5, 56, 1, 1], ['P4', 7, 56, 1, 1],
  ['P4', 3, 58, 1, 1], ['P4', 5, 58, 1, 1], ['P4', 7, 58, 1, 1], ['PA', 3, 55, 1, 1], ['R7', 7, 55, 1, 1], ['O5', 14, 56, 2, 1],
  ['O5', 18, 56, 2, 1], ['O5', 14, 58, 2, 1], ['O5', 18, 58, 2, 1], ['O7', 14, 62, 1, 1], ['O7', 17, 62, 1, 1], ['O7', 20, 62, 1, 1],
  ['P6', 0, 54, 1, 1], ['15', 0, 57, 1, 1], ['P6', 0, 60, 1, 1], ['O6', 33, 58, 2, 2], ['11', 28, 54, 1, 1], ['12', 39, 54, 1, 1],
  ['12', 28, 62, 1, 1], ['11', 39, 62, 1, 1], ['1', 30, 53, 1, 1], ['O7', 28, 44, 1, 1], ['O7', 31, 44, 1, 1], ['O7', 34, 44, 1, 1],
  ['O7', 37, 44, 1, 1], ['O7', 40, 44, 1, 1], ['O7', 43, 44, 1, 1], ['O7', 46, 44, 1, 1], ['O7', 36, 25, 1, 1], ['O7', 36, 28, 1, 1],
  ['O8', 39, 32, 2, 1], ['O2', 42, 32, 1, 1], ['SA', 47, 11, 1, 2], ['SB', 47, 13, 1, 2], ['SC', 47, 15, 1, 2], ['SD', 51, 13, 1, 2],
  ['SE', 51, 15, 1, 2], ['SF', 51, 17, 1, 2], ['O4-apple', 46, 12, 1, 1], ['62', 46, 15, 1, 1], ['O4-pear', 52, 14, 1, 1], ['61', 52, 17, 1, 1],
  ['1', 52, 20, 1, 1], ['O5', 55, 5, 2, 1], ['R8', 60, 5, 3, 1], ['P4', 56, 3, 1, 1], ['P6', 61, 0, 1, 1], ['15', 63, 1, 1, 1],
  ['O7', 62, 2, 1, 1], ['P4', 53, 22, 1, 1], ['N2', 56, 24, 1, 1], ['O6', 56, 37, 2, 2], ['O7', 54, 32, 1, 1], ['O7', 54, 44, 1, 1],
  ['O7', 57, 32, 1, 1], ['O7', 57, 44, 1, 1], ['O7', 60, 32, 1, 1], ['O7', 60, 44, 1, 1], ['1', 51, 39, 1, 1], ['O4-apple', 63, 30, 1, 1],
  ['O4-apple', 63, 35, 1, 1], ['15', 63, 37, 1, 1], ['P6', 63, 39, 1, 1], ['15', 63, 43, 1, 1], ['P6', 47, 55, 1, 1], ['O7', 45, 56, 1, 1], ['15', 46, 61, 1, 1],
  ['O7', 44, 61, 1, 1], ['P6', 63, 54, 1, 1], ['O7', 49, 63, 1, 1], ['O7', 63, 62, 1, 1], ['1', 52, 54, 1, 1], ['1', 60, 53, 1, 1],
  // 크리스마스 동안만 광장 남서 귀퉁이 셋, 평소에만 모닥불 둘레 그루터기 넷(campfire.ts STOOL_FACE)
  ['69', 33, 30, 1, 1, 's'], ['70', 32, 31, 1, 1, 's'], ['RE', 33, 31, 1, 1, 's'], ['7', 29, 21, 1, 1, 'a'], ['7', 29, 24, 1, 1, 'a'], ['7', 26, 24, 1, 1, 'a'], ['7', 27, 24, 1, 1, 'a'],
];

/** 소품 번호 → 그림(크리스마스 동안 눈 판이 따로 있으면 snow). 이미 있던 그림의 눈 판은 GameScene.capSnow가 바꿔 낀다 */
const PROP_ART: Readonly<Record<string, { sprite: string; snow?: string }>> = {
  '1': { sprite: 'work-lantern' },
  '7': { sprite: 'campfire/vstump' },
  '11': { sprite: 'camp/bush-a' },
  '12': { sprite: 'camp/bush-b' },
  '15': { sprite: 'camp/fir-s' },
  '61': { sprite: 'coop-crates' },
  '62': { sprite: 'coop-sacks' },
  '64': { sprite: 'smithy-barrel' },
  '69': { sprite: 'xmas/snowman' },
  '70': { sprite: 'xmas/gifts' },
  FT: { sprite: 'town/court-fountain' },
  GH: { sprite: 'town/nursery-house' },
  GT: { sprite: 'town/nursery-tools' },
  GS: { sprite: 'town/nursery-shelf' },
  GC: { sprite: 'town/nursery-can' },
  HY: { sprite: 'farm-haystack' },
  HA: { sprite: 'town/rest-arbor', snow: 'town/rest-arbor-snow' },
  HW: { sprite: 'town/rest-well', snow: 'town/rest-well-snow' },
  N2: { sprite: 'town/planter-stone', snow: 'town/planter-stone-snow' },
  O1: { sprite: 'town/bollard' },
  O2: { sprite: 'town/trash-bin' },
  O3: { sprite: 'town/a-board' },
  'O4-apple': { sprite: 'town/crate-apple' },
  'O4-pear': { sprite: 'town/crate-pear' },
  'O4-basket': { sprite: 'town/crate-basket' },
  O5: { sprite: 'town/bed-2x1', snow: 'town/bed-2x1-snow' },
  O6: { sprite: 'town/bed-2x2', snow: 'town/bed-2x2-snow' },
  O7: { sprite: 'town/street-tree', snow: 'town/street-tree-snow' },
  O8: { sprite: 'town/bike-rack' },
  O9: { sprite: 'town/fruit-stand' },
  P2: { sprite: 'work-stump' },
  P3: { sprite: 'work-firewood' },
  P4: { sprite: 'work-fruittree' },
  P6: { sprite: 'camp/fir-m' },
  P9: { sprite: 'work-sawhorse' },
  PA: { sprite: 'work-basket' },
  R1: { sprite: 'smithy-anvil' },
  R2: { sprite: 'smithy-coal' },
  R3: { sprite: 'work-blocks' },
  R4: { sprite: 'work-cart' },
  R5: { sprite: 'work-logpile' },
  R6: { sprite: 'work-rubble' },
  R7: { sprite: 'work-wheelbarrow' },
  R8: { sprite: 'villa/laundry' },
  RB: { sprite: 'bull' },
  RC: { sprite: 'coop-seedlings' },
  RD: { sprite: 'mart-baskets' },
  RE: { sprite: 'xmas/deco/poinsettia' },
  // 차양 가판대 여섯(2026-12-24, 1×2칸, 앞뒤가 같은 꼴이라 그림은 -x 한 장과 눈 판)
  SA: { sprite: 'town/stall-a-x', snow: 'town/stall-a-x-snow' },
  SB: { sprite: 'town/stall-b-x', snow: 'town/stall-b-x-snow' },
  SC: { sprite: 'town/stall-c-x', snow: 'town/stall-c-x-snow' },
  SD: { sprite: 'town/stall-d-x', snow: 'town/stall-d-x-snow' },
  SE: { sprite: 'town/stall-e-x', snow: 'town/stall-e-x-snow' },
  SF: { sprite: 'town/stall-f-x', snow: 'town/stall-f-x-snow' },
};

/** 이번 철에 서는 소품(그림 이름, 왼쪽 위 칸, 넓이). B2 번호도 남긴다(구경 대상·검사용) */
export const TOWN_PROPS: readonly { id: string; sprite: SpriteName; x: number; y: number; w: number; d: number }[] = RAW_PROPS.filter(
  ([, , , , , season]) => !season || (season === 's') === XMAS,
).map(([id, x, y, w, d]) => {
  const art = PROP_ART[id];
  return { id, sprite: ((SNOW && art.snow) || art.sprite) as SpriteName, x, y, w, d };
});

/**
 * 벤치(villa/bench-out, 한 칸 한 사람). 2026-12-25 다시 배치로 22곳이고 벤치마다 보는 쪽 f가 있다(0 +x, 1 +y, 2 −x, 3 −y): 트리·꽃밭·화단·연못을 본다. 다가가는 칸은 보는 쪽 바로 앞 칸이다.
 * 가운데 광장(C) 여섯을 앞에 둔다(앉는 자리 차례, campfire.ts PROP_SEATS.plains). 기본 방향에서 큰 트리와 건물에 가려지지 않는 칸에만 두었다.
 */
export const TOWN_BENCHES: readonly { x: number; y: number; f: 0 | 1 | 2 | 3 }[] = (
  [
    [32, 24, 2], [32, 25, 2], [32, 21, 2], [32, 22, 2], [28, 27, 3], [29, 27, 3], [29, 6, 2], [31, 53, 1], [36, 53, 1],
    [30, 41, 1], [39, 41, 1], [54, 37, 0], [59, 38, 2], [57, 35, 1], [56, 40, 3], [48, 57, 0], [48, 59, 0], [53, 53, 1],
    [58, 53, 1], [63, 58, 2], [54, 63, 3], [57, 63, 3],
    // 쉼터 정자 양옆(2026-12-25, 앉는 자리 차례가 밀리지 않게 맨 뒤)
    [18, 5, 1], [23, 5, 1],
    // 분수 마당 둘과 주점 앞 하나(2026-12-25, 맨 뒤)
    [31, 33, 2], [28, 36, 3], [42, 37, 1],
  ] as const
).map(([x, y, f]) => ({ x, y, f }));
/** 칸 (x, y)에 선 벤치의 f(없으면 -1) */
export function benchTurnAt(x: number, y: number): number {
  return TOWN_BENCHES.find((b) => b.x === x && b.y === y)?.f ?? -1;
}
/**
 * 벤치 그림 고르기(2026-12-24): villa/bench-out 그림은 월드 +y를 본다(interiorTurn.ts propArt 규칙, 보기를 돌리면 앞, 뒤 뒤집기, 뒤, 앞 뒤집기 차례).
 * f만큼 돌아선 벤치(0은 +x)는 보기 turn에서, +y를 보는 벤치를 보기 (turn + f − 1)에서 본 것과 같다. 앉은 사람이 보는 쪽(campfire.ts SEAT_FACES[f])과 같은 쪽이다.
 */
const BENCH_VIEWS = [
  { name: 'villa/bench-out', flip: false },
  { name: 'villa/bench-out-back', flip: true },
  { name: 'villa/bench-out-back', flip: false },
  { name: 'villa/bench-out', flip: true },
] as const satisfies readonly { name: SpriteName; flip: boolean }[];
export function benchArt(f: number, turn: number): { name: SpriteName; flip: boolean } {
  return BENCH_VIEWS[(f + turn + 3) & 3];
}
/** 가운데 광장 벤치 수(TOWN_BENCHES 앞쪽) */
export const PLAZA_BENCH_COUNT = 6;

/** 앉을 수 있는 그루터기(크리스마스가 아닐 때 모닥불 둘레 넷, TOWN_PROPS의 campfire/vstump) */
export const TOWN_STOOLS: readonly { x: number; y: number }[] = TOWN_PROPS.filter((p) => p.sprite === 'campfire/vstump');

/**
 * 2026-12-25 다시 배치: 야외 탁자·의자 두 벌, 개집, 꽃·나무·허수아비·장독·억새(hd_*), 채소 바구니 45개다.
 * 2026-12-12 TZ2(ChatGPT 구역 안, 사용자 "고쳐서 만들기"): 방 꾸미기 블록 그림을 그대로 쓰는 마을 가구. 블록이 아니라 맵 소품이라 치울 수 없고 칸을 막는다(map.ts).
 * 그림은 블록과 같은 길(GameScene.showTownFurniture → dressBlock)로 그려 Q/E로 돌리면 그 방향 그림이 된다. 의자 번호 _1 앞이 +y, _2 +x, _3 −y, _4 −x(탁자 쪽).
 */
export const TOWN_FURNITURE: readonly { id: BlockId; x: number; y: number }[] = [
  // 분수 마당의 디딤돌과 꽃, 화원 뜰의 디딤돌과 꽃(2026-12-25)
  { id: 'rd_tile_town_slab', x: 26, y: 31 },
  { id: 'rd_tile_town_slab', x: 27, y: 31 },
  { id: 'rd_tile_town_slab', x: 28, y: 31 },
  { id: 'rd_tile_town_slab', x: 29, y: 31 },
  { id: 'rd_tile_town_slab', x: 30, y: 31 },
  { id: 'rd_tile_town_slab', x: 26, y: 32 },
  { id: 'rd_tile_town_slab', x: 30, y: 32 },
  { id: 'rd_tile_town_slab', x: 26, y: 33 },
  { id: 'rd_tile_town_slab', x: 30, y: 33 },
  { id: 'rd_tile_town_slab', x: 26, y: 34 },
  { id: 'rd_tile_town_slab', x: 30, y: 34 },
  { id: 'rd_tile_town_slab', x: 26, y: 35 },
  { id: 'rd_tile_town_slab', x: 27, y: 35 },
  { id: 'rd_tile_town_slab', x: 28, y: 35 },
  { id: 'rd_tile_town_slab', x: 29, y: 35 },
  { id: 'rd_tile_town_slab', x: 30, y: 35 },
  { id: 'hd_hydrangea_1', x: 31, y: 32 },
  { id: 'hd_tulip', x: 31, y: 34 },
  { id: 'hd_hydrangea_3', x: 31, y: 35 },
  { id: 'hd_lily', x: 27, y: 36 },
  { id: 'hd_hydrangea_2', x: 29, y: 36 },
  { id: 'hd_tulip', x: 30, y: 36 },
  { id: 'hd_topiary', x: 31, y: 36 },
  { id: 'rd_tile_town_slab', x: 27, y: 4 },
  { id: 'rd_tile_town_slab', x: 28, y: 4 },
  { id: 'rd_tile_town_slab', x: 27, y: 5 },
  { id: 'rd_tile_town_slab', x: 28, y: 5 },
  { id: 'hd_tulip', x: 26, y: 3 },
  { id: 'hd_hydrangea_2', x: 26, y: 5 },
  { id: 'hd_lily', x: 29, y: 2 },
  { id: 'hd_hydrangea_1', x: 29, y: 4 },
  { id: 'hd_camellia', x: 29, y: 5 },
  // 빌라가 옮겨 간 빈터의 쉼터(2026-12-25): 길에서 정자까지 디딤돌 넷(걸을 수 있음), 다듬은 나무와 꽃. 벤치는 TOWN_BENCHES
  { id: 'rd_tile_town_slab', x: 20, y: 6 },
  { id: 'rd_tile_town_slab', x: 21, y: 6 },
  { id: 'rd_tile_town_slab', x: 20, y: 7 },
  { id: 'rd_tile_town_slab', x: 21, y: 7 },
  { id: 'hd_topiary', x: 17, y: 4 },
  { id: 'hd_topiary', x: 24, y: 4 },
  { id: 'hd_hydrangea_1', x: 17, y: 7 },
  { id: 'hd_hydrangea_3', x: 24, y: 7 },
  { id: 'hd_tulip', x: 17, y: 5 },
  { id: 'hd_lily', x: 24, y: 5 },
  { id: 'rd_table_cafe', x: 20, y: 21 },
  { id: 'rd_chair_wood_4', x: 21, y: 21 },
  { id: 'rd_chair_wood_2', x: 19, y: 21 },
  { id: 'rd_table_cafe', x: 31, y: 19 },
  { id: 'rd_chair_wood_4', x: 32, y: 19 },
  { id: 'rd_chair_wood_2', x: 30, y: 19 },
  { id: 'hd_hydrangea_3', x: 28, y: 15 },
  { id: 'hd_hydrangea_1', x: 32, y: 15 },
  { id: 'hd_tulip', x: 31, y: 15 },
  { id: 'hd_hydrangea_2', x: 16, y: 15 },
  { id: 'hd_camellia', x: 32, y: 4 },
  { id: 'rd_dog_house_1', x: 13, y: 44 },
  { id: 'hd_camellia', x: 18, y: 37 },
  { id: 'hd_scarecrow', x: 16, y: 57 },
  { id: 'basket_veg', x: 17, y: 59 },
  { id: 'hd_onggi', x: 13, y: 55 },
  { id: 'hd_onggi', x: 14, y: 55 },
  { id: 'hd_topiary', x: 32, y: 57 },
  { id: 'hd_topiary', x: 35, y: 57 },
  { id: 'hd_topiary', x: 32, y: 60 },
  { id: 'hd_topiary', x: 35, y: 60 },
  { id: 'hd_tulip', x: 29, y: 55 },
  { id: 'hd_lily', x: 31, y: 56 },
  { id: 'hd_lupine', x: 30, y: 57 },
  { id: 'hd_iris', x: 36, y: 55 },
  { id: 'hd_tulip', x: 38, y: 56 },
  { id: 'hd_bluebell', x: 37, y: 57 },
  { id: 'hd_hydrangea_1', x: 29, y: 61 },
  { id: 'hd_lily', x: 31, y: 61 },
  { id: 'hd_lupine', x: 36, y: 61 },
  { id: 'hd_hydrangea_3', x: 38, y: 61 },
  { id: 'hd_hydrangea_1', x: 33, y: 32 },
  { id: 'hd_hydrangea_3', x: 35, y: 35 },
  { id: 'hd_hydrangea_2', x: 34, y: 33 },
  { id: 'hd_hydrangea_2', x: 55, y: 10 },
  { id: 'hd_persimmon', x: 54, y: 15 },
  { id: 'hd_hydrangea_1', x: 56, y: 23 },
  { id: 'hd_iris', x: 50, y: 55 },
  { id: 'hd_silver_pampas', x: 61, y: 54 },
  { id: 'hd_golden_pampas', x: 50, y: 61 },
  { id: 'hd_marram', x: 61, y: 62 },
  { id: 'hd_iris', x: 60, y: 62 },
  { id: 'hd_silver_pampas', x: 51, y: 62 },
];
/** 크리스마스 동안 눈을 얹은 사본으로 그리는 꾸밈 블록(눈 판 그림이 없는 언덕 맵 꽃·나무·살림과 채소 바구니, GameScene.snowOver) */
export const isTownSnowBlock = (id: string) => id.startsWith('hd_') || id === 'basket_veg';
/** 그 가운데 잎의 밝은 자리까지 눈으로 덮는 것(꽃·덤불·다듬은 나무·억새) */
export const isTownLeafy = (frame: string) => /hydrangea|tulip|lily|lupine|iris|bluebell|camellia|topiary|pampas|marram/.test(frame);
/** 크리스마스 동안 시작마을에서 두꺼운 눈을 얹는 소품 그림(눈 판이 없던 덤불·과일나무·전나무, GameScene.snowyTexture) */
const TOWN_DEEP_SNOW = new Set(['camp/bush-a', 'camp/bush-b', 'work-fruittree', 'camp/fir-s', 'camp/fir-m', 'town/farm-arch', 'town/farm-arch-x', 'town/orchard-arch', 'town/orchard-arch-x']);
export const isTownDeepSnow = (key: string) => TOWN_DEEP_SNOW.has(key);
/** 야외 의자 앉는 자리 [x, y, 보는 쪽(기본 보기), 앉으러 가는 칸 x, y](TZ_seats.csv, campfire.ts TOWN_CHAIR_SEATS) */
export const TOWN_CHAIRS: readonly (readonly [number, number, 'SE' | 'SW' | 'NW' | 'NE', number, number])[] = [
  [21, 21, 'NW', 22, 21],
  [19, 21, 'SE', 18, 21],
  [32, 19, 'NW', 33, 19],
  [30, 19, 'SE', 29, 19],
];
/**
 * 이어지는 난간(방 꾸미기 rd_rail_* 다섯 종, TZ_fences.csv에 PM 수정 1로 주택가 셋을 네모로). 이웃 난간 쪽으로 팔을 뻗고, 끝 칸이 건물에 닿으면 건물 쪽으로도 뻗는다
 * (townRailMask). 끝은 길(대문)이나 건물에 닿는다.
 */
export const TOWN_RAILS: readonly (readonly [style: string, cells: readonly (readonly [number, number])[]])[] = [
  ['rd_rail_white', [[26, 11], [26, 16], [27, 11], [27, 16], [28, 11], [28, 16], [29, 11], [29, 16], [30, 11], [30, 16], [31, 11], [31, 16], [32, 11], [32, 16], [33, 11], [33, 16], [26, 12], [33, 12], [26, 13], [26, 14], [33, 14], [26, 15], [33, 15]]],
  ['rd_rail_white', [[3, 41], [3, 46], [4, 41], [4, 46], [5, 41], [6, 41], [7, 41], [8, 41], [8, 46], [9, 41], [9, 46], [3, 42], [9, 42], [9, 43], [3, 44], [9, 44], [3, 45], [9, 45]]],
  ['rd_rail_white', [[10, 43], [10, 44], [10, 45], [10, 46], [10, 47], [10, 48], [11, 43], [13, 43], [14, 43], [14, 44], [14, 45], [14, 46], [14, 47], [14, 48]]],
  ['rd_rail_white', [[17, 42], [17, 43], [17, 44], [17, 45], [17, 46], [17, 47], [18, 42], [20, 42], [21, 42], [22, 42], [22, 43], [22, 44], [22, 45], [22, 46], [22, 47], [21, 47]]],
  ['rd_rail_white', [[2, 54], [2, 60], [3, 54], [3, 60], [4, 54], [4, 60], [5, 60], [6, 54], [6, 60], [7, 54], [7, 60], [8, 54], [8, 60], [2, 55], [8, 55], [2, 56], [8, 56], [2, 57], [8, 57], [2, 58], [8, 58], [2, 59], [8, 59]]],
  ['rd_rail_white', [[52, 21], [52, 22], [52, 23], [52, 24], [52, 25], [53, 21], [54, 21], [56, 21], [57, 21], [57, 22], [57, 23], [57, 24], [57, 25], [56, 25]]],
];
/** 연못 물 칸(2026-12-24): 걷지 못하고 블록도 바닥 타일도 놓지 못한다(map.ts가 solid로, DECOR_ROWS는 '#', FLOOR_ROWS는 'w'). 물은 바닥 그림에 구워져 있다 */
export const TOWN_WATER: readonly { x: number; y: number }[] = (
  [
    [50, 57], [50, 58], [51, 56], [51, 57], [51, 58], [51, 59], [52, 55], [52, 56], [52, 57], [52, 58], [52, 59], [52, 60],
    [53, 55], [53, 56], [53, 57], [53, 58], [53, 59], [53, 60], [54, 55], [54, 56], [54, 57], [54, 58], [54, 59], [54, 60],
    [55, 55], [55, 56], [55, 57], [55, 58], [55, 59], [55, 60], [56, 55], [56, 56], [56, 57], [56, 58], [56, 59], [56, 60],
    [57, 55], [57, 56], [57, 57], [57, 58], [57, 59], [57, 60], [58, 55], [58, 56], [58, 57], [58, 58], [58, 59], [58, 60],
    [59, 56], [59, 57], [59, 58], [59, 59], [60, 57], [60, 58],
  ] as const
).map(([x, y]) => ({ x, y }));
/**
 * 정류장(2026-12-25, cityTransit.ts): 서쪽 길가의 표지판 칸(막힘, 지울 수 없음)과 이름, 타고 내려 서는 칸. 꼴은 hillMaps.ts HillStop과 같다.
 * name은 정류장을 고르는 목록의 이름, sign은 마을 안 표지판의 이름표다(길 끝 이름과 헷갈리지 않게 2026-12-26 나눔). 표지판은 village.ts가 세운다. 두 칸 모두 블록 금지 칸이다(RESERVED_ROWS).
 */
export const TOWN_STOPS: readonly { name: string; sign: string; x: number; y: number; stand: readonly [number, number]; sprite: SpriteName }[] = [
  { name: '시작마을', sign: '정류장', x: 5, y: 38, stand: [5, 39], sprite: 'town/bus-sign' },
];
/** 가구·난간이 막는 칸(map.ts가 solid로). 바닥 타일(디딤돌)은 막지 않는다 */
export const TOWN_FIXTURE_CELLS: readonly { x: number; y: number }[] = [
  ...TOWN_FURNITURE.filter(({ id }) => !id.startsWith('rd_tile_')).map(({ x, y }) => ({ x, y })),
  ...TOWN_RAILS.flatMap(([, cells]) => cells.map(([x, y]) => ({ x, y }))),
];
const RAIL_AT: ReadonlySet<number> = new Set(TOWN_RAILS.flatMap(([, cells]) => cells.map(([x, y]) => x + y * PLAINS_SIZE)));
/**
 * 마을 난간 칸의 이음 비트(월드 기준, art/partition.ts NEIGHBOR와 같은 값: +x 1, −x 2, +y 4, −y 8). 이웃 칸이 난간인 쪽으로 팔을 뻗는다.
 * 이웃 난간이 하나뿐인 끝 칸이 건물('B')에 닿으면 그 건물 쪽으로도 뻗어 벽에 붙인다(제가 정한 것). 혼자 선 칸은 없다(검사: 토막 0).
 * gone은 플레이어가 지운 난간 칸(2026-12-13 장식 지우기, townDecor.ts decorGoneAt): 그쪽으로는 팔을 뻗지 않는다.
 */
export function townRailMask(x: number, y: number, gone?: (x: number, y: number) => boolean): number {
  const dirs = [[1, 0, 1], [-1, 0, 2], [0, 1, 4], [0, -1, 8]] as const;
  let mask = 0;
  let arms = 0;
  for (const [dx, dy, bit] of dirs) {
    if (RAIL_AT.has(x + dx + (y + dy) * PLAINS_SIZE) && !gone?.(x + dx, y + dy)) {
      mask |= bit;
      arms++;
    }
  }
  if (arms <= 1) for (const [dx, dy, bit] of dirs) if (townCell(x + dx, y + dy) === 'B') mask |= bit;
  return mask;
}
