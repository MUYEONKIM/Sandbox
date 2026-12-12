import { MAP_SIZE, PLAINS_SIZE } from '../config';
import type { SpriteName } from '../art/sprites';
import { XMAS } from './xmasFlag';

/**
 * 시작마을 B2 배치(2026-12-12, 사용자 "마을을 다시 예쁘게 꾸며줘", ChatGPT와 짠 안에서 사용자가 "안 B"·"B2로 만들기"를 고름).
 * 기획 자료는 본 checkout docs/balance/ITS_NPC_DESIGN/town_redesign_1212/B2_*(커밋하지 않음)이고, 이 파일의 지도·구역·소품·자리는 그 자료를 그대로 옮겼다.
 * 예전 46칸 땅까지 64×64 전체를 한 판으로 다시 짰다: 건물 일곱 곳과 광장·트리·일어나는 칸·우체통·게시판·명예의 전당·산길 아치를 옮기고(maps.ts),
 * 열 구역(가운데 광장·공방가·주거가·시장·공원·주택가·정원·새 광장·금융가·산길)마다 바닥·소품·앉는 자리·서는 자리를 둔다.
 *
 * 지도 글자(MAP_ROWS): '=' 길, 'B' 건물, 'o' 소품 자리, '*' 트리(크리스마스)·모닥불(평소) 자리, '.' 자유 건축 칸(303칸), 'X' 플레이어 블록이 있던 칸,
 * '1'·'2'·'3' 농장·전쟁터·모험하기 포탈, 'g' 행인이 드나드는 끝, '@' 일어나는 칸, 그 밖의 대문자는 구역 바닥(아래 ZONE_ROWS와 같은 글자).
 * 블록 금지 칸은 예전 땅(x·y 0~45) 전부와 새 땅의 '.' 아닌 칸이다(3793칸, 서버 plains_reserved 20261212100000_plains_reserved_b2.sql과 같음).
 * 바닥 그림은 이 지도대로 미리 구운 한 장이다(art-source/town-b2, sprites.ts village/ground-field*).
 */

/** B2 지도 64줄(B2_map.txt, 줄 = y, 글자 = x). 가림 검사로 옮긴 노동청·대장간·명예의 전당·게시판·입간판 하나만 B2_map.txt와 다르다(maps.ts, 제가 정한 것) */
const MAP_ROWS = [
  'FFFFBBBBRRRRRRR==RRR=RRRg=o==RRRRRRRRRRRRRRRRRMM===MMMMMMMMMMMM1', // 0
  'FFFFBBBBRRRRRRRR=============RXRRRRRRRRRRRRRRRMM================', // 1
  'FFFFBBBBFRRRRRRo=BBBBBBBB=BBBBRRRRRRRRRRRRRRRMMM================', // 2
  'FFFFBBBBXFRRRRRo=BBBBBBBB=BBBBoRRRRRRRRRRRRRMMMM===Mo........ooM', // 3
  'FFFFFFXXXFFRRRR==BBBBBBBB=BBBBooRRRRRRRRRRXMMMMM===MM........MMM', // 4
  'FFFFFFFFFooFRRR==BBBBBBBB=BBBBooRRRRRBBBBRMMMMMM===MM........MMM', // 5
  'FFFFFFXFFooFFRR==BBBBBBBB====oooRRRRRBBBBMMMMMMM===MM........oMM', // 6
  'FFFFFFFFFoFoFFo==BBBBBBBB===oXoRoRRRRBBBBXMMMMMM================', // 7
  'FFFFFFFXFFooFFF=======ooR=RoXXXXRRRRRBBBBXMMM=MM===MoooMooMoMMMM', // 8
  'FFFFFFFFFoooFF=======oo===RRooRRRRRoRo=============MoooMMMMMMMMM', // 9
  'ooFFFFFFFFFFoFF==RRX=RRRRRRRRRRRRRRRRM========MM===MMMMoM=MoMMMM', // 10
  'BBBBBBBBBBBFF===XRRo==RRXRRRRXRRRRRRMMMMMMMMooMM===MMMMoM=MoMMMM', // 11
  'BBBBBBBBBBBF==BBBBBBRRRRRooRRRRRRRRMMMMMMMMMooMM==========o=MMMM', // 12
  'BBBBBBBBBBBFF=BBBBBBRRRRRRRRRRRRRRMXMMMMMMMMMMMM===MMM=o=o==MMMM', // 13
  'BBBBBBBBBBBoo=BBBBBBRRRRRRRRRRRRRMMMMMMMMMMXXMMM===MoM=MoMo=MMMM', // 14
  'BBBBBBBBBBB===BBBBBBCCCCCooCCCCCMMMMMMMXMMMMXMMM===Moo======MMMM', // 15
  'BBBBBBBBBBB===BBBBBBCC=CCooCo=oooMoMMMMMMMMMMMMM===MooMMMMMMMMMM', // 16
  'BBBBBBBBBBB==oBBBBBBC==============MMMMMMMMMMMMM================', // 17
  'BBBBBBBBBBB===========CCCooCCCCCoo=ooMMMMMMMMM=====MMMMMMMMMMMMM', // 18
  'BBBBBBBBBBB===========CCCCCCCooCoo=ooMMMXMMMMMMM===MMoMMMMMMooMM', // 19
  'BBBBBBBBBBB===Fo==o=C=CCCCCCCooCoo=MMMMMMMMMMMMM===MM........MMM', // 20
  'BBBBBBBBBBB==FFo==CCC=CCCC****=CCC=MMMMMMMMMMMMM===MM........MMM', // 21
  'TTTXTTTTT==XFFFF===CC==CCC****=CCo=MXMMMMMMMMMMM===MM........MMM', // 22
  'T=ToT=======oF====CCC=CCCC****=CCo=MMMMMMMMMoMMM===MM........MMM', // 23
  '=======X===oFFFF======CCCC****=CCC=MMMBBBBBBMMMM===MM........MMM', // 24
  '=BBBB==oToTTFFo====o==Co=C=====CCC=MMMBBBBBBMMMM===MM........oMM', // 25
  '=BBBB==oo========ooC===@=====C==CC====BBBBBB====================', // 26
  '=BBBB=====oWWWW==WWCC=CCoC=CCCCCCC====BBBBBB==PP===PPPPPPPPPPPPP', // 27
  '=BBBB=====WWWWWWWW====CCCC=CCCCCCo=P=MBBBBBBMMPP===============g', // 28
  '===o=TTTT==WWWWWWWWCo=CCCCCCCC=CCC====BBBBBBoMPP===PPPPPPPPPPPPP', // 29
  '===oBBBBW=WWWWWWWWWCC=oCCCCCCC=CoC====BBBBBBPMPP===PooPoPoooPPPP', // 30
  'T===BBBBo=WWXWWWoWWC===============PXPBBBBBBPPPP===PPPPPPPPPPPPP', // 31
  'o==oBBBBW=WWWWWWWWWCCCCGGGGooGGPooPPPPPPPPPPPPP====PPo=PoPPPPPPP', // 32
  'o===BBBBo=WWWWWWWWWWCCGGGGGooGGGooPPPPPPPPPPPPPP===Poo=oo=PPPPPP', // 33
  'T======ooWWWWWWWWWoWWGGGGGGGGGGoGPPPPPPPPPPPPPPP========o=PPPPPP', // 34
  'o==o=o=WWWWWWWWWWWWWWGGGGGGGGGGGGGPoPPPPPPPXPPPP===PoP==P=PPPPPP', // 35
  'W==WWo==WWWWWWWWWWWWWGGGGGGGGGGGGGGPPBBBBPPPooPP===PP=====PPPPPP', // 36
  'W==WWWWWWWWWWWWWWWWWWGGGGGGGGGGGGGGGPBBBBPPPPPPP===Po=ooPPPPPPPP', // 37
  'W==WWWWWWWooWWWWWWWWWGGGGGGGGGGGGGGGGBBBB==========Po=oPooPPPPPP', // 38
  'o==WWWWWWWoWWWWWWWWWWGGGGGGGGGGGGGGGGBBBB=====Po================', // 39
  'g====WWWWWWWWWWWWWWWWXGGGGGGGGGGGGGGGGGPP=PPPPPP===Po........ooP', // 40
  '=XoWWWWWWWWWXWWWWWWWWGGGGGXGGGGGGGGXGGG===XPPPPP===PP........PPP', // 41
  '==WWWWWWWWWWWWWWWWWWWGGGGGGGGGGGGGGGGGGGGPoPPPPP===PP........PPP', // 42
  '====WWWooWWWWWWWWWWWWGGGGGGGGGGGGGGGGGGGGGPPPPPP===PP........PPP', // 43
  '==WWWWWooWoWWWWWWWWoWGGGGGGGGGGGGGGGGGGGGGGPPPPP===Po........PPP', // 44
  '==WWWWWWWWWWooWoWWWWWGGGGGGGGGGGGGGGGGGGGGGGPPPP================', // 45
  '=HHHHHHHHHHHHHHHHHHHHH=HH=GGGGGGGGG=GGGGGGGGGGQQ===QQ........oQQ', // 46
  '=HHHHHHHHHHHHHHHHHHHHH=HH=GGGGGGGGG=GGGGoGGGGGQQ=====........===', // 47
  '================================================================', // 48
  '===============================================================g', // 49
  '================================================================', // 50
  '=HHHHHH=HHHH=HHHHHHHHHo==HG=GGGGGG=GGGG=ooGGGGQ====QQQQQQQQQ=QQQ', // 51
  '================================================================', // 52
  '=o......ooHH=HHHHo.....==HG=GGGGGG=GGGG=.......====QQQQ====QQQQQ', // 53
  '=H......Hooo=ooooo.....==HG=GooGoG====GG.......====QQQQ=oo=QQQQQ', // 54
  '=H......HoHo=oHooH.....==HG=GGGGoG=Go==G.......====QQQ===o=QQQQQ', // 55
  '=H......HoHo=oHHHH.....==HG=GGooo==GGo=G.......====QQQQQ=o=QQQQQ', // 56
  '=H......HHHo=oHHHH.....==HG=GGo==G=GGGoo.......====QQQQo=o=QQQQQ', // 57
  '=H......HoHHHooooH.....==HG=GGoG====GGoo.......====QQQQQ=o=QQQQQ', // 58
  '=o......HoHHHHHooH.....==Ho=GooGGGGGGooo.......====QQQ===o=QQQQQ', // 59
  '==......==========.....===......========.......=====QQQQ=o=QQ===', // 60
  '=HHHHHH==HHHHHHHoo.....==H......GGGGGGG=oGGGGoQ====QQoo==Qooo=QQ', // 61
  '==========================......================================', // 62
  '2HH=======gHHHHHHHHHHHH=g===oGGooGGGGGG=GGg========QQQQQQQQQ===3', // 63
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

/** 지도 칸 글자(맵 밖이면 null) */
export function townCell(x: number, y: number): string | null {
  if (x < 0 || y < 0 || x >= PLAINS_SIZE || y >= PLAINS_SIZE) return null;
  return MAP_ROWS[y][x];
}

/** 블록 금지 칸인지: 예전 땅(x·y 0~45) 전부와 새 땅의 자유 건축 칸('.') 아닌 칸(서버 plains_reserved와 같음) */
export function isTownReserved(x: number, y: number) {
  const c = townCell(x, y);
  if (c === null) return false;
  return (x < MAP_SIZE && y < MAP_SIZE) || c !== '.';
}

/** 블록 금지 칸 목록(3793칸) */
export const TOWN_RESERVED: readonly { x: number; y: number }[] = (() => {
  const out: { x: number; y: number }[] = [];
  for (let y = 0; y < PLAINS_SIZE; y++) for (let x = 0; x < PLAINS_SIZE; x++) if (isTownReserved(x, y)) out.push({ x, y });
  return out;
})();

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
 * 소품(B2_props.csv, 눈 판 220·가을 판 219). 여기 목록은 벤치(TOWN_BENCHES)·게시판·명예의 전당(maps.ts)·우체통·산길 아치·모닥불(campfire.ts)·
 * 크리스마스 트리(xmas.ts)를 뺀 나머지다. [번호, x, y, 가로, 세로, 철('s' 크리스마스 동안만, 'a' 크리스마스가 아닐 때만)].
 * 번호는 B2 소품 표 번호다(숫자는 이미 있던 그림, N·O는 2026-12-11·12 ChatGPT 새 그림, public/sprites/town).
 */
type RawProp = readonly [id: string, x: number, y: number, w: number, d: number, season?: 's' | 'a'];
const RAW_PROPS: readonly RawProp[] = [
  // Q
  ['O2', 56, 54, 1, 1], ['11', 55, 57, 1, 1], ['12', 53, 61, 1, 1], ['O1', 57, 59, 1, 1], ['N1', 57, 55, 1, 1], ['N2', 57, 56, 1, 1],
  ['N3', 58, 61, 2, 1], ['70', 60, 61, 1, 1, 's'],
  // M
  ['1', 52, 16, 1, 1], ['1', 52, 15, 1, 1], ['O5', 53, 9, 2, 1], ['O2', 55, 11, 1, 1], ['11', 58, 14, 1, 1], ['12', 52, 14, 1, 1],
  ['O1', 56, 8, 1, 1], ['O7', 34, 16, 1, 1], ['O6', 35, 18, 2, 2], ['N1', 55, 10, 1, 1], ['N2', 59, 8, 1, 1], ['15', 53, 15, 1, 1],
  ['34', 53, 16, 1, 1], ['O9', 44, 11, 1, 2], ['O9', 45, 11, 1, 2], ['O4-apple', 59, 10, 1, 1], ['O4-pear', 52, 8, 1, 1], ['O4-basket', 57, 8, 1, 1],
  ['O3', 52, 9, 1, 1], ['61', 56, 14, 1, 1], ['62', 59, 11, 1, 1], ['O8', 53, 8, 2, 1],
  // P
  ['1', 59, 30, 1, 1], ['1', 54, 38, 1, 1], ['O5', 52, 30, 2, 1], ['O2', 55, 37, 1, 1], ['11', 55, 33, 1, 1], ['12', 52, 35, 1, 1],
  ['O1', 54, 37, 1, 1], ['O7', 35, 35, 1, 1], ['O6', 32, 32, 2, 2], ['N1', 52, 33, 1, 1], ['N2', 56, 32, 1, 1], ['15', 57, 30, 1, 1],
  ['34', 55, 30, 1, 1], ['33', 58, 30, 1, 1], ['33', 42, 42, 1, 1], ['O8', 44, 36, 2, 1], ['N3', 56, 38, 2, 1], ['70', 52, 37, 1, 1, 's'],
  ['69', 47, 39, 1, 1, 's'],
  // G
  ['1', 38, 57, 1, 1], ['1', 38, 59, 1, 1], ['O5', 38, 58, 2, 1], ['O2', 30, 58, 1, 1], ['11', 36, 55, 1, 1], ['12', 32, 54, 1, 1],
  ['O1', 32, 55, 1, 1], ['O7', 31, 34, 1, 1], ['O6', 27, 32, 2, 2], ['N1', 37, 59, 1, 1], ['N2', 31, 56, 1, 1], ['15', 39, 59, 1, 1],
  ['34', 39, 57, 1, 1], ['O5', 29, 54, 2, 1], ['15', 40, 47, 1, 1], ['12', 30, 56, 1, 1], ['N3', 29, 59, 2, 1],
  // H
  ['1', 9, 55, 1, 1], ['1', 9, 59, 1, 1], ['O5', 15, 55, 2, 1], ['O2', 11, 55, 1, 1], ['11', 13, 55, 1, 1], ['12', 13, 56, 1, 1],
  ['O1', 13, 54, 1, 1], ['O7', 17, 54, 1, 1], ['O6', 15, 58, 2, 2], ['N1', 13, 57, 1, 1], ['N2', 14, 54, 1, 1], ['15', 9, 54, 1, 1],
  ['34', 9, 56, 1, 1], ['O5', 15, 54, 2, 1], ['15', 9, 58, 1, 1], ['12', 10, 54, 1, 1], ['N3', 13, 58, 2, 1],
  // C
  ['1', 32, 16, 1, 1], ['1', 33, 18, 1, 1], ['O5', 25, 18, 2, 1], ['O2', 32, 30, 1, 1], ['11', 25, 16, 1, 1], ['12', 33, 22, 1, 1],
  ['O1', 32, 18, 1, 1], ['O6', 32, 19, 2, 2], ['N1', 20, 29, 1, 1], ['N2', 22, 30, 1, 1], ['15', 26, 16, 1, 1], ['34', 26, 15, 1, 1],
  ['33', 29, 19, 1, 1], ['33', 30, 19, 1, 1], ['O8', 29, 20, 2, 1], ['N3', 30, 16, 2, 1], ['70', 24, 27, 1, 1, 's'], ['69', 25, 15, 1, 1, 's'],
  // R
  ['1', 28, 9, 1, 1], ['1', 30, 3, 1, 1], ['O5', 30, 6, 2, 1], ['O2', 28, 7, 1, 1], ['11', 29, 6, 1, 1], ['12', 15, 3, 1, 1],
  ['O1', 19, 11, 1, 1], ['O7', 32, 7, 1, 1], ['O6', 30, 4, 2, 2], ['N1', 21, 9, 1, 1], ['N2', 37, 9, 1, 1], ['15', 30, 7, 1, 1],
  ['34', 29, 9, 1, 1], ['O5', 25, 12, 2, 1], ['15', 35, 9, 1, 1], ['12', 27, 8, 1, 1], ['N3', 22, 8, 2, 1],
  // W
  ['1', 18, 34, 1, 1], ['1', 10, 39, 1, 1], ['O5', 10, 38, 2, 1], ['O2', 8, 34, 1, 1], ['11', 5, 36, 1, 1], ['12', 7, 34, 1, 1],
  ['O1', 5, 35, 1, 1], ['O7', 10, 44, 1, 1], ['O6', 7, 43, 2, 2], ['N1', 17, 26, 1, 1], ['N2', 2, 41, 1, 1], ['15', 19, 44, 1, 1],
  ['34', 15, 45, 1, 1], ['64', 16, 31, 1, 1], ['61', 18, 26, 1, 1], ['O3', 8, 31, 1, 1], ['O8', 12, 45, 2, 1],
  // F
  ['1', 11, 9, 1, 1], ['1', 9, 9, 1, 1], ['O5', 10, 8, 2, 1], ['O2', 12, 23, 1, 1], ['11', 12, 14, 1, 1], ['12', 13, 17, 1, 1],
  ['O1', 11, 14, 1, 1], ['O7', 9, 7, 1, 1], ['O6', 9, 5, 2, 2], ['N1', 12, 10, 1, 1], ['N2', 11, 24, 1, 1], ['15', 11, 7, 1, 1],
  ['34', 10, 9, 1, 1],
  // T
  ['O2', 7, 26, 1, 1], ['11', 3, 23, 1, 1], ['12', 9, 25, 1, 1], ['O1', 10, 27, 1, 1], ['N1', 7, 25, 1, 1], ['N2', 3, 32, 1, 1],
  ['12', 3, 30, 1, 1],
  // F
  ['N3', 0, 10, 2, 1],
  // C
  ['7', 29, 21, 1, 1, 'a'], ['7', 29, 24, 1, 1, 'a'], ['7', 26, 24, 1, 1, 'a'], ['7', 27, 24, 1, 1, 'a'],
  // M
  ['N1', 52, 3, 1, 1], ['N3', 61, 3, 2, 1], ['1', 61, 6, 1, 1], ['N1', 53, 19, 1, 1], ['N3', 60, 19, 2, 1], ['1', 61, 25, 1, 1],
  // P
  ['N1', 52, 40, 1, 1], ['N3', 61, 40, 2, 1], ['1', 52, 44, 1, 1],
  // H
  ['N1', 1, 53, 1, 1], ['N3', 8, 53, 2, 1], ['1', 1, 59, 1, 1], ['N1', 17, 53, 1, 1], ['N3', 16, 61, 2, 1], ['1', 22, 51, 1, 1],
  // G
  ['N1', 26, 59, 1, 1], ['N3', 31, 63, 2, 1], ['1', 28, 63, 1, 1], ['N1', 40, 61, 1, 1], ['N3', 40, 51, 2, 1], ['1', 45, 61, 1, 1],
  // Q
  ['N1', 61, 46, 1, 1],
];

/** 소품 번호 → 그림(크리스마스 동안 눈 판이 따로 있으면 snow). 이미 있던 그림의 눈 판은 GameScene.capSnow가 바꿔 낀다 */
const PROP_ART: Readonly<Record<string, { sprite: string; snow?: string }>> = {
  '1': { sprite: 'work-lantern' },
  '7': { sprite: 'campfire/vstump' },
  '11': { sprite: 'camp/bush-a' },
  '12': { sprite: 'camp/bush-b' },
  '15': { sprite: 'camp/fir-s' },
  '33': { sprite: 'cafe-table' },
  '34': { sprite: 'plant' },
  '61': { sprite: 'coop-crates' },
  '62': { sprite: 'coop-sacks' },
  '64': { sprite: 'smithy-barrel' },
  '69': { sprite: 'xmas/snowman' },
  '70': { sprite: 'xmas/gifts' },
  N1: { sprite: 'town/planter-fence', snow: 'town/planter-fence-snow' },
  N2: { sprite: 'town/planter-stone', snow: 'town/planter-stone-snow' },
  N3: { sprite: 'town/garden-rail', snow: 'town/garden-rail-snow' },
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
};

/** 이번 철에 서는 소품(그림 이름, 왼쪽 위 칸, 넓이). B2 번호도 남긴다(구경 대상·검사용) */
export const TOWN_PROPS: readonly { id: string; sprite: SpriteName; x: number; y: number; w: number; d: number }[] = RAW_PROPS.filter(
  ([, , , , , season]) => !season || (season === 's') === XMAS,
).map(([id, x, y, w, d]) => {
  const art = PROP_ART[id];
  return { id, sprite: ((XMAS && art.snow) || art.sprite) as SpriteName, x, y, w, d };
});

/**
 * 벤치(villa/bench-out, 한 칸 한 사람, B2 앉는 자리 37곳). 모두 기본 방향에서 남동쪽(+x)을 보고, 다가가는 칸은 바로 +x 칸이다(B2_spots.csv).
 * 가운데 광장(C) 다섯을 앞에 둔다(앉는 자리 차례, campfire.ts PROP_SEATS.plains).
 */
export const TOWN_BENCHES: readonly { x: number; y: number }[] = (
  [
    // 가운데 광장
    [18, 20], [33, 23], [28, 16], [23, 25], [33, 28],
    // 새 만남 광장·시장·공원·정원·주택가
    [57, 58], [57, 54], [57, 60], [54, 61], [57, 57],
    [57, 13], [58, 12], [55, 13],
    [56, 33], [53, 33], [56, 34], [52, 38], [53, 32],
    [30, 57], [32, 56], [37, 56],
    [11, 56], [11, 57], [11, 54],
    // 주거·진료가·공방가·금융가·산길
    [15, 2], [14, 7], [26, 0], [22, 9],
    [8, 33], [3, 35], [0, 39],
    [14, 25], [15, 20], [15, 21],
    [8, 26], [0, 35], [3, 29],
  ] as const
).map(([x, y]) => ({ x, y }));
/** 가운데 광장 벤치 수(TOWN_BENCHES 앞쪽) */
export const PLAZA_BENCH_COUNT = 5;

/** 앉을 수 있는 그루터기(크리스마스가 아닐 때 모닥불 둘레 넷, TOWN_PROPS의 campfire/vstump) */
export const TOWN_STOOLS: readonly { x: number; y: number }[] = TOWN_PROPS.filter((p) => p.sprite === 'campfire/vstump');
