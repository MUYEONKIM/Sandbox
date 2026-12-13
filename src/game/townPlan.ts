import { PLAINS_SIZE } from '../config';
import type { SpriteName } from '../art/sprites';
import type { BlockId } from '../blocks';
import { XMAS } from './xmasFlag';

/**
 * 시작마을 B2 배치(2026-12-12, 사용자 "마을을 다시 예쁘게 꾸며줘", ChatGPT와 짠 안에서 사용자가 "안 B"·"B2로 만들기"를 고름).
 * 기획 자료는 본 checkout docs/balance/ITS_NPC_DESIGN/town_redesign_1212/B2_*(커밋하지 않음)이고, 이 파일의 지도·구역·소품·자리는 그 자료를 그대로 옮겼다.
 * 예전 46칸 땅까지 64×64 전체를 한 판으로 다시 짰다: 건물 일곱 곳과 광장·트리·일어나는 칸·우체통·게시판·명예의 전당·산길 아치를 옮기고(maps.ts),
 * 열 구역(가운데 광장·공방가·주거가·시장·공원·주택가·정원·새 광장·금융가·산길)마다 바닥·소품·앉는 자리·서는 자리를 둔다.
 *
 * 지도 글자(MAP_ROWS): '=' 길, 'B' 건물, 'o' 소품 자리, '*' 트리(크리스마스)·모닥불(평소) 자리, '.' 자유 건축 칸(2026-12-12 fix2로 모두 꾸며 지금은 없음), 'X' 플레이어 블록이 있던 칸,
 * '1'·'2'·'3' 농장·전쟁터·모험하기 포탈(2026-12-13부터 마을 길 끝 (63, 27)·(10, 63)·(63, 49), 전쟁터·모험하기 칸은 행인이 드나드는 끝도 겸함, maps.ts PLAINS_PORTALS),
 * 'g' 행인이 드나드는 끝(residentSchedule.ts HOME_GATES), '@' 일어나는 칸, 그 밖의 대문자는 구역 바닥(아래 ZONE_ROWS와 같은 글자).
 * 블록 금지 칸은 예전 땅(x·y 0~45) 전부와 새 땅의 '.' 아닌 칸이다. fix2부터 '.'가 없어 4096칸 전부(서버 plains_reserved 20261212200000_plains_reserved_all.sql과 같음).
 * 바닥 그림은 이 지도대로 미리 구운 한 장이다(art-source/town-b2, sprites.ts village/ground-field*).
 */

/** B2 지도 64줄(B2_map.txt, 줄 = y, 글자 = x). 가림 검사로 옮긴 노동청·대장간·명예의 전당·게시판·입간판 하나만 B2_map.txt와 다르다(maps.ts, 제가 정한 것).
 * 2026-12-12 fix1(사용자 "도로도 끊겨있고 문도 다른 장애물로 막혀있다"): 문·포탈 앞을 막던 소품 19개를 빼고, 길('=')과 구역 글자를 다시 구운 바닥(art-source/town-b2/fix1/floor.txt)에 맞췄다. 금지 칸('.' 아닌 칸)은 그대로다.
 * 2026-12-12 TZ2: 'o'는 지금 소품·가구·난간·벤치 칸이다. 가운데 광장·테라스·시장의 넓은 포장 안에 소품을 둔 20칸은 '='에서 'o'로 바꿨다(바닥은 그대로 포장, 길 그물은 한 덩어리) */
const MAP_ROWS = [
  'FFFoBBBB================g=oRRRRRRRRRRRRRRRRRRRMM======MMM=====oo', // 0
  'FFFoBBBB===================RRRXRRRRRRRRRRRRoooM================o', // 1
  'FFFoBBBB===RRoooRBBBBBBBB=BBBBRRRRRRRRRRRRRoRMM=================', // 2
  'FoFoBBBBXFRRRRoooBBBBBBBB=BBBBRRRRRRRRoooRRRMMM=====MMMMMMMMM==M', // 3
  'FFFFFFXXXooRRRRooBBBBBBBB=BBBBRRRRRRRooooRXMMoo=====MoooMMMMooMM', // 4
  'FFFFFFFFFoFFRRRooBBBBBBBB=BBBBoooRRRRBBBBRMMMMo======oMMMMMMoMMM', // 5
  'FoFFFFXFFFoFFRRooBBBBBBBB====RoRRRRRRBBBBMoMMMM======MMMMMMMoMMM', // 6
  'FFFFFFFFFoFFoooRoBBBBBBBB====XRRRRRRRBBBBXooMM================MM', // 7
  'FoFFFFFXooFoFFFRRRRR==RRR===XXXXRRRRRBBBBX==========MMMMMM=M===M', // 8
  'FFFFFFFFFFFooFFooooR======RRRooRRRRooR=============MooMMM======M', // 9
  'FFoooooooFoFoooooRRX===RoRRRRoRRRRRRR==============MoMMo===M==MM', // 10
  'BBBBBBBBBBBFFFFFXoRR===RXRRRRXRRRRRoM=====MMMM=========M===M=MoM', // 11
  'BBBBBBBBBBBFooBBBBBB===RRoRRRRRRRRRMMM===MMMooM===========o=MMoo', // 12
  'BBBBBBBBBBBFooBBBBBBRR==RooRRRRRRRMXMM===MMMooM========o=o==MMMM', // 13
  'BBBBBBBBBBBFooBBBBBBRR==RRRRRRRRRMMMMMMMMMMXXMM=====M===M=M====M', // 14
  'BBBBBBBBBBBF==BBBBBBCC==oooCooCCMooMMMMXooMMXMM=====oM==========', // 15
  'BBBBBBBBBBB===BBBBBBCC==CCCCoCCoCooMMMMMoMMMMMM==oo=MM=======oo=', // 16
  'BBBBBBBBBBB===BBBBBBC=============CMMMMMoMMMMM===oo==========o==', // 17
  'BBBBBBBBBBBF=============oo=====oC=MMMMMMMMMMM========MM====MM==', // 18
  'BBBBBBBBBBBF=================CC=Co=MMMMMXMMMMM=======MMMM==MMM==', // 19
  'BBBBBBBBBBBF======oCC========CC=CC=MMMMMMMMMMMM=====MMMMMMMMM===', // 20
  'BBBBBBBBBBBF=====FCCo=====****=====MoooMMMMMMMM=====MooMMMooo==M', // 21
  'TTTXooTTTFFX===FFFCCo=====****===C=MXMMMMMMMMMM======oMMMMoMM=MM', // 22
  'TTTTToTTToF=o==FFFCCo=====****===o=MMMMMMMMMMMM======ooMMMMMMMoo', // 23
  'TTTTTTTXTooF===FFFCC======****=====MMMBBBBBBM========MoMMMMMMMoo', // 24
  'oBBBBTTTTTT===oFFFCC===C===========MMMBBBBBB=========MoMMMMMMMMM', // 25
  'oBBBB=========WWWWWC===@===========MMMBBBBBB===================P', // 26
  'oBBBB========WWWWoooC===C==========PMMBBBBBB===================1', // 27
  'oBBBBT=====WWWWWWoWCC============o=PPMBBBBBB==PP===============g', // 28
  'TTToTTTT===WWWWWWWWCC==============PPPBBBBBBM=PP===PPPPPooooPoPP', // 29
  'ToTTBBBB===WWWWWWWWCC=C====oo===o==PPPBBBBBBP=PP===PoooPooooPoPP', // 30
  'TooTBBBBW==WXWWWWWWCCC=====o======CPXPBBBBBB=======PPPPPPooooooP', // 31
  'T==TBBBB===WWWWWWWWCCCCG==oooooPPPPPPPPPPPPP=======PPo=PooooooPP', // 32
  'T===BBBBo==WWWWWWWWWCCGG==GooooGPPPPPPPPPPPP=======oPo=Po=PPPPPP', // 33
  'o======WW==WWWWWWWWWWGGG==GGGooGGPPPPPPPPPPPPPPo========o=PPPPPP', // 34
  'TW=o======WWWWooWWWWWooG==GooooGGGPPPPPPPPPXPPPo===PP=====PPPPoP', // 35
  'Woo======WooWWoWWWWWWGGG==GoooGGGGGPPBBBBPPPPPPo===PP=====PPPPPo', // 36
  'WoWo====WWoWWWoWWWWWWGGG==GGGoGGGGGGPBBBBPP===Po===PP=PPPPPPPPoP', // 37
  'oWWWWWWWWWWWWWWWWWWWWGGG==ooooGGGGGGGBBBB==========oP=PPPPPPPPPP', // 38
  'WWWWWWWWWWWoooWWWWWWWGGG==GoooGGGGGGGBBBBP====PP================', // 39
  'gWWWWWWWWWWoWWWWWWWWWXGG==GGGGGGGGGGGGGPPPPPPPPP===PPPPoPPoPPoPP', // 40
  '=XWWWWWooWWWXWWWWWWWWGGG==XGGGGGGGGXGGGGPPXPPPPP===PoPPoooooooPP', // 41
  '==WWWWWooWWWWWoooWWWWGGG==GGGGGGGGGGGGGGGPPPPPPP===PPoPoPooPooPP', // 42
  '==WWWWWWWWWWWWoWWWWWWGGG==GGGGGoooGGGGGGGGPPPPPP===PPPooPooPPoPP', // 43
  '==WWWWWWWWWWWWWWWWWWWGGG==GoooooooGGGGGGGGGPPPPP===PPPPoPoooPoPP', // 44
  '==WoooWWWWooooWWWWWWWGGG==GoooooooGGGGGGGGGGPPPP===============P', // 45
  '=HHHHHHHoHHHHHHHHHHHHHHH==GoGGGoooGGGGGGGGGGGGQ======QQQQoQQoo==', // 46
  '=HHHHHHHHoHHHHHHHHHHHHHH==GoGGGGGoGGGGGGGGGGGG=======oooQQQQQ===', // 47
  '================================================================', // 48
  '=================================================o=============3', // 49
  '=================================================o==============', // 50
  '======================H=================GG=======o==============', // 51
  '=================================================o=========oo===', // 52
  '=oooooHHHHHH=HHoHHHHHHH==HG=GGGGoG======oGGGGoQ============oo===', // 53
  '=ooooHHHHHHo=ooooHHHHHH==HG=GGGGGG====GGooGoooQ=========Qo==ooo=', // 54
  '=ooooHHHHHHH=ooooHooooo==HG=GGGGGG=GGGGGooooooQ==========Q==QQ==', // 55
  '=HHooHHHHHHo=HHooHooooo==HG=GGGGo==GGoGGooooooo==========Q======', // 56
  '=ooooHHHHHHo=ooooHHoooo==HG=GGoG===GGGoooGooGGo====Qo==o=o=====Q', // 57
  '=ooooHHoHHHHHHoooHooHHH==HG=GGGG====GGGGGGGGGGo====Qo====o====QQ', // 58
  '=ooooHHooHHHHHHHHoooooo==HG=GGGG====GGooGGGGGGQ====Qo====Q====Qo', // 59
  '==HHHHHH=======HHHHoooo===oGGooo=======GGGGGGGo==========o==oo=o', // 60
  '==HHHHH=========HHHoooo===GGGGGG========GGGGGG=======oo=========', // 61
  '==========================GGGGGGG===============================', // 62
  '==========2HHHHHHHHHHHH=gHGGGGGoGoGGGGGGGGg=========Qo===QQQ====', // 63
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

/**
 * 블록 금지 칸 판(2026-12-12 사용자 "마을에는 이미 장식품 있는 곳 제외하고 모두 커스텀으로 블록노고 할 수 있도록한다", PM 전달).
 * y 0~63 줄마다 x 0~63(64글자), '1'이 금지 칸이다. 서버 plains_reserved(SQL 20261213000000_plains_reserved_portals.sql)와 같은 판이다.
 * 금지 1275칸: 장식 864칸(건물, 소품, 벤치, 난간, 야외 탁자·의자, 가로등, 나무, 크리스마스 전용 소품, 트리·모닥불, 우체통),
 * 쓰임 352칸(문·포탈·명예의 전당·게시판·우체통·마을 가장자리 출입 끝의 문 앞 통로(앞 칸부터 세 칸, 폭 세 칸), 포탈과 도착 칸,
 * 일어나는 칸 둘레 3×3, 벤치 앞 칸·의자에 다가가는 칸·그루터기 바깥 칸), 1칸 돌 블록을 놓으면 네 방향 가운데 하나라도
 * 문·포탈·우체통·게시판을 덮는 칸 59칸(크리스마스 켬·끔 합침). 나머지 2821칸(길·광장 포장·잔디·흙길·꽃밭·서는 자리)에 블록을 놓는다.
 * 만드는 법(커밋 안 함): art-source/town-b2/open/reserve.js(게임 안, 크리스마스 켬·끔 두 번) → merge.py → gen.py. 소품·건물을 옮기면 다시 만든다.
 * 2026-12-13 포탈 세 곳을 길 끝으로 옮겨(maps.ts PLAINS_PORTALS) 다시 만들었다: 새 포탈·도착 칸·통로를 막고 옛 귀퉁이를 풀어 금지 1286 → 1275칸(새로 금지 52칸, 새로 자유 63칸).
 */
const RESERVED_ROWS = [
  '0001111111110000000000011111000000000000000000000000000000000011', // 0
  '0001111111110000000000011100000000000000000111000000000000000001', // 1
  '0001111111110111111111111111110000000000000100000000000000000000', // 2
  '0101111101000011111111111111110000000011100000000000000000000000', // 3
  '0000000001100001111111111011110000000111100001100000011100001100', // 4
  '0000000001000001111111111011111110000111100000100000010000001000', // 5
  '0100000000100001111111111011101000000111101000000000000000001000', // 6
  '0000000001001111111111111111110000000111101100000000000000000000', // 7
  '0100000011010000000111100011100000000111100000000000000000000000', // 8
  '0000000000011001111111100011111000011111100000000000110000000000', // 9
  '0011111110101111100011101000010000001111100000000000100100000000', // 10
  '1111111111100000010011100000000000010011100000000000000000000010', // 11
  '1111111111101111111111100100000000000011100011000000000000110011', // 12
  '1111111111101111111111100110000000000011100011000000000111100000', // 13
  '1111111111101111111100000000000000000011100000000000000000000000', // 14
  '1111111111111111111100011111110001100000110000000000100000000000', // 15
  '1111111111111111111100000000110101100000100000000110000000000110', // 16
  '1111111111111111111100000000000000000000100000000110000000000100', // 17
  '1111111111101111110000000110000010000000000000000000000000000000', // 18
  '1111111111100011111000000000000001000000000000000000000000000000', // 19
  '1111111111100001111100000000000000000000000000000000000000000000', // 20
  '1111111111100001110010000011111000001110000111000000011000111000', // 21
  '0000110000000000000010000011110000000000001111110000010000100000', // 22
  '0000010001001000000011000011111001100000001111110000011000000011', // 23
  '0001111101100000001111110111111000000011111111110000001000000011', // 24
  '1111111100000011001111111001100000000011111111110000001001111111', // 25
  '1111111111100000001111111000000000000011111111110000000001111111', // 26
  '1111111111100000011100111000000000000011111111110000000001111111', // 27
  '1111111111100000010000000000000001100011111111110000000000001111', // 28
  '0001100000000000000000000000000000000011111111110000000011111111', // 29
  '0100111100000000000000000001100010000011111111110001111111110100', // 30
  '0110111100000000000000000001000000000011111111110000000001111110', // 31
  '1100111100000000000000000011111000000000000111110000011011111100', // 32
  '1101111111000000000000000001111000000000000011100001011011000000', // 33
  '1100111000000000000000000000011000000000000011110000000011000000', // 34
  '0001111100000011000001100001111000000000000000010000000000000010', // 35
  '0110111000110010000000000001110000000111101000010000000000000001', // 36
  '0101111000100010000000000000010000000111111111110000000000000010', // 37
  '1100000000000000000000000011110000000111111111100001100000000000', // 38
  '1111000000011100000000000001110000000111111111100000000000000000', // 39
  '1111000000010000000000000000000000000000001000000000000100100100', // 40
  '1111000110000000000000000000000000000000000000000000100111111100', // 41
  '0000000110000011100000000000000000000000000000000000010101101100', // 42
  '0000000000000010000000000000000111000000000000000000001101100100', // 43
  '0000000000000000000000000001111111000000000000000000000101110100', // 44
  '0001110000111100000000000001111111000000000000000000000000000000', // 45
  '0000000010000000000000000001000111000000000000000000000001001100', // 46
  '0000000001000000000000000001000001000000000000000000111111111111', // 47
  '0000000000000000000000000000000000000000000000000000000001111111', // 48
  '0000000000000000000000000000000000000000000000000100000001111111', // 49
  '0000000000000000000000000000000000000000000000000110000000001111', // 50
  '0000000000000000000000000000000000000000000000000110000000000111', // 51
  '0000000000000000000000000000000000000000000000000100000000011000', // 52
  '0111110000000001000000000000000010000000100001000000000000011000', // 53
  '0111100000011111100000000000000000000000110111000000000001111111', // 54
  '0111100000000111101111100000000000000000111111000000000000000000', // 55
  '0001100000011001101111100000000011000110111111100000100000000000', // 56
  '0111100000011111100111100000001100000011101100100000100101100000', // 57
  '0111100100000011101100000000000000000000000000100000100001100000', // 58
  '0111100110011110011111100000000000000011000000000000100000000001', // 59
  '0000000001111110000111111110011100000000011100100000100001101101', // 60
  '0000000011111110000111111100000000000000011100000000011100000000', // 61
  '0000000011111000000000011100000000000000011100000000000000000000', // 62
  '0000000011111000000000011100000101000000011100000000010000000000', // 63
];

/** 블록 금지 칸인지(맵 밖이면 false, 서버 plains_reserved와 같음) */
export function isTownReserved(x: number, y: number) {
  if (x < 0 || y < 0 || x >= PLAINS_SIZE || y >= PLAINS_SIZE) return false;
  return RESERVED_ROWS[y].charCodeAt(x) === 49;
}

/** 블록 금지 칸 목록(1275칸, map.ts가 씀) */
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
 * '#'은 무엇도 놓거나 지울 수 없는 칸 378개(건물·지울 수 없는 장식·우체통·게시판·명예의 전당·트리·모닥불·그루터기·아치·동굴, 포탈 칸, 두 철 합침).
 * 바닥 타일 블록과 깔린 바닥 지우기(2026-12-13 PM 덧붙임 사용자 "깔려있는 타일도 자유롭게 했으면 좋겠다")는 '#' 칸과 지우지 않은 장식 칸만 막는다.
 * 서버 plains_decor_code(SQL 20261213100000_town_decor_removed.sql)와 같은 판이다. 조각 451개(소품 263·벤치 35·야외 가구 18·난간 135칸, 두 철 합침),
 * 칸 494개 가운데 지우면 풀리는 칸 489, 계속 막는 칸 5. 만드는 법(커밋 안 함): art-source/town-b2/open/decor.js(크리스마스 켬·끔) → decor_gen.py.
 */
const DECOR_ROWS = [
  '000a####000000000000000000a00000000000000000000000000000000000aa', // 0
  '000a####00000000000000000000000000000000000abc00000000000000000a', // 1
  '000a####00000aaa0########0####0000000000000a00000000000000000000', // 2
  '0a0a####000000aaa########0####00000000aaa00000000000000000000000', // 3
  '000000000ab0000aa########0####0000000aaaa0000aa000000aaa0000aa00', // 4
  '000000000a00000aa########0####abc0000####00000a000000d000000d000', // 5
  '0a00000000a0000aa########00000a000000####0a00000000000000000a000', // 6
  '000000000a00aba0a########000000000000####0aa00000000000000000000', // 7
  '0a000000ab0a0000000000000000000000000####00000000000000000000000', // 8
  '00000000000aa00aaaB0000000000ab0000ab000000000000000aa0000000000', // 9
  '00aaaaaaa0a0aaaaa0000000a0000a0000000000000000000000a00a00000000', // 10
  '###########000000a00000000000000000a00000000000000000000000000a0', // 11
  '###########0ab######00000a000000000000000000ab000000000000a000aa', // 12
  '###########0de######00000aa00000000000000000aa000000000a0a000000', // 13
  '###########0Aa######00000000000000000000000000000000000000000000', // 14
  '###########000######0000aaa0aa000ab00000aa0000000000a00000000000', // 15
  '###########000######00000000a00a0aa00000d00000000aa0000000000aa0', // 16
  '###########000######00000000000000000000a00000000da0000000000a00', // 17
  '###########00000000000000aa00000a0000000000000000000000000000000', // 18
  '###########0000000000000000000000a000000000000000000000000000000', // 19
  '###########0000000a000000000000000000000000000000000000000000000', // 20
  '###########000000000a00000####000000aaa00000000000000aa000aaa000', // 21
  '0000aa00000000000000a00000####00000000000000000000000d0000d00000', // 22
  '00000a000a00a0000000a00000####000a0000000000#00000000aa0000000ab', // 23
  '000000000aa000000000000000####00000000######0#00000000a0000000aa', // 24
  'a####000000000a0000#000000000000000000######0000000000a000000000', // 25
  'a#####00000000000000000000000000000000######00000000000000000000', // 26
  'a####000000000000aab000000000000000000######0000000000000000000#', // 27
  'a####000000000000a000000000000000a0000######00000000000000000000', // 28
  '000a0000000000000000000000000000000000#######00000000000aaab0A00', // 29
  '0a00####0000000000000000000aa000a00000######0#000000aaa0aade0a00', // 30
  '0aa0####0000000000000000000a0000000000######0000000000000aaaaaa0', // 31
  '##00####000000000000000000aaaaa0000000000000000000000a00aaaaaa00', // 32
  '##00####a000000000000000000aaaa00000000000000000000a0a00a0000000', // 33
  'a0000000000000000000000000000aa0000000000000000a00000000a0000000', // 34
  '000A0000000000ab00000aa0000abaa0000000000000000a00000000000000a0', // 35
  '0aa0000000aa00a000000000000aba0000000####000000a000000000000000a', // 36
  '0a0a000000a000a00000000000000a0000000####000000a00000000000000a0', // 37
  'a0000000000000000000000000aaaa0000000####0000000000a000000000000', // 38
  '00000000000aba0000000000000aaa0000000####00000000000000000000000', // 39
  '00000000000a0000000000000000000000000000000000000000000a00a00a00', // 40
  '0000000ab0000000000000000000000000000000000000000000a00aaaaaaa00', // 41
  '0000000aa00000aba000000000000000000000000000000000000a0a0ab0aa00', // 42
  '00000000000000a0000000000000000aaa00000000000000000000aa0de00a00', // 43
  '000000000000000000000000000aaaaaaa000000000000000000000a0aaa0a00', // 44
  '000aaa0000abaa0000000000000aaaaaba000000000000000000000000000000', // 45
  '00000000a000000000000000000a000aba00000000000000000000000a00aa00', // 46
  '000000000a00000000000000000a00000a0000000000000000000aaa00000000', // 47
  '0000000000000000000000000000000000000000000000000000000000000000', // 48
  '0000000000000000000000000000000000000000000000000a0000000000000#', // 49
  '0000000000000000000000000000000000000000000000000a00000000000000', // 50
  '0000000000000000000000000000000000000000000000000a00000000000000', // 51
  '0000000000000000000000000000000000000000000000000a000000000aa000', // 52
  '0aaaaa000000000a0000000000000000a0000000a0000a0000000000000da000', // 53
  '0aaaa000000a0aaaa00000000000000000000000aa0aaa00000000000a00aaa0', // 54
  '0aaaa00000000aaaa0aaaaa00000000000000000aababa000000000000000000', // 55
  '000aa000000a000aa0aaaaa000000000a0000a00aaaaaaa00000000000000000', // 56
  '0aaaa000000A0aaaa00aaaa0000000a0000000aba0aa00a00000a00a0a000000', // 57
  '0aaaa00a000000aaa0aa00000000000000000000000000a00000a0000a000000', // 58
  '0aaaa00aa00000000aaaaaa000000000000000ab000000000000a0000000000a', // 59
  '0000000000000000000aaaa000a00aaa00000000000000a0000000000a00aa0a', // 60
  '0000000000000000000aaaa000000000000000000000000000000aa000000000', // 61
  '0000000000000000000000000000000000000000000000000000000000000000', // 62
  '0000000000#00000000000000000000a0a0000000000000000000a0000000000', // 63
];

/** 칸의 장식 글자(맵 밖이면 '0', 서버 plains_decor_code와 같음) */
export function townDecorCode(x: number, y: number): string {
  if (x < 0 || y < 0 || x >= PLAINS_SIZE || y >= PLAINS_SIZE) return '0';
  return DECOR_ROWS[y][x];
}

/**
 * 깔린 바닥 판(2026-12-13 PM 덧붙임 사용자 "깔려있는 타일도 자유롭게 했으면 좋겠다"). 미리 구운 바닥 그림(village/ground-field*)의 재질과 같다.
 * 'g' 잔디(지울 것 없음), 'T' 보도블록, 'S' 판석, 'P' 광장 돌, 'd' 흙길, 'f' 꽃밭, 'm' 상점 문 앞 매트(바닥에 구운 매트라 지우지 않음, 제가 정한 것).
 * 지울 수 있는 바닥 칸 2157개(보도블록 513·판석 890·광장 돌 220·흙길 126·꽃밭 408). 서버 plains_floor_code와 같은 판이다.
 */
const FLOOR_ROWS = [
  'ggggggggTTTTTTTTTTTTTTTTTTTgggggggggggggggffffggSSSSSSSSSSSSSSSS', // 0
  'ggggggggTTTTTTTTTTTTTTTTTTTgggggggggggggggffffgSSSSSSSSSSSSSSSSS', // 1
  'ggggggggTTTgggggggggggTTgTTgggggggggggggggfffggSSSSSSSSSSSSSSSSS', // 2
  'ggggggggggggggffggggggTTgTTgggggggggggggggffgggSSSSSgggggggggSSg', // 3
  'ggggggggggggggffggggggTTgTTgggffffgggggggggggggSSSSSgggggggggggg', // 4
  'ggggggggggggggffgggggggggTTgggffffgggggggggggggSSSSSSdggggdSgggg', // 5
  'ggggggggggggggffgggggggggTTTTfffffgggggggggggggSSSSSSdggggdSgggg', // 6
  'ggggggggggggggfggggggggggTTTTgffggggggggggggggSSSSSSSddddddSSSgg', // 7
  'ggggggggggggggggffffTTTTgTTTggggggfffgggggSSSSSSSSSSggggSSSSSSSg', // 8
  'ggggggggggggggggffffTTTTTTTgffffggffffSSSSSSSSSSSSSggggggSSSSSSg', // 9
  'ggggggggggggggggfffgTTTTgTTgffffggfffSSSSSSSSSSSSSSgggggSSSSSSgg', // 10
  'gggggggggggggggggffgTTTggffgfgfgggffgSSSSSggggSSSSSSSSSSSSSSSggg', // 11
  'ggggggggggggggggggggTTTgffffggggggfgggSSSggggggSSSSSSSSSSSSSgggg', // 12
  'ggggggggggggggggggggggTTffffgfffffgSSSSSSggggggSSSSSSSSSSSSSgggg', // 13
  'ggggggggggggggggggggggTTffffgffffggSgggggggggggSSSSSSSSSSSSSSSSg', // 14
  'ggggggggggggTTggggggggPPgggggggggggSgggggggggggSSSSSSSSSSSSSSSSS', // 15
  'gggggggggggTTTggggggggPPgggggggggggSgggggggggggSSSSSSSSSSSSSSSSS', // 16
  'gggggggggggTTTgggggggPPPPPPPPPPPPPSSggggggggggSSSSSSSSSSSSSSSSSS', // 17
  'ggggggggggggTTTTTTPPPPPPPPPPPPPPPPPgggggggggggSSSSSSSSggSSSSggSS', // 18
  'ggggggggggggTTTTTTPPPPPPPPPPPPPPPPPgggggggggggSSSSSSSggggSSgggSS', // 19
  'ggggggggggggTTTTTTgggPPPPPPPPPPPPPPggggggggggggSSSSSgggggggggSSS', // 20
  'ggggggggggggTTTTTggggPPPPPPPPPPPPPPggggggggggggSSSSSgggggggggSSg', // 21
  'gggggggggggTTTTggggggPPPPPPPPPPPPPPggggggggggggSSSSSSggggggggSgg', // 22
  'gggggggggggTTTTggggggPPPPPPPPPPPPPPggggggggggggSSSSSSggggggggggg', // 23
  'gggggggggggTTTTgggggPPPPPPPPPPPPPPPggggggggggSSSSSSSSggggggggggg', // 24
  'gggggggggggTTTTgggggPPPPPPPPPPPPPPPgggggggggSSSSSSSSSggggggggggg', // 25
  'gggggTTTTTTTTTggggggPPPPPPPPPPPPPPPgggggggggmSSSSSSSSSSSSSSSSSSg', // 26
  'gggggTTTTTTTTggggggggPPPPPPPPPPPPPPgggggggggSSSSSSSSSSSSSSSSSSSS', // 27
  'ggggggTTTTTggggggggggPPPPPPPPPPPPPPgggggggggSSSSSSSSSSSSSSSSSSSS', // 28
  'ggggggggTTTggggggggggPPPPPPPPPPPPPPggggggggggSSSSSSgggggggfffggg', // 29
  'ggggggggTTTggggggggggPPPPPPPPPPPPPPggggggggggSSSSSSgggggggfffggg', // 30
  'ggggggggTTTgggggggggggPPPPPPPPPPPPgfgfggggggSSSSSSSgggggggfffggg', // 31
  'gTTgTTggTTTggggggggggggTTTggggggggffffggfffgSSSSSSSgggdggggggggg', // 32
  'gTTTTTgggTTgggggggggggggTTgggggfggffffggfffgSSSSSSSdggdggdgggggg', // 33
  'TTTTTTTggTTgggggggggggggTTfffggffggfffggfffgggggSSSdddddgdgggggg', // 34
  'TTTTTTTTTTggggggggggggggTTfffggfffggggggfffgggggSSSdgdddddggffff', // 35
  'gggTTTTTTgggggggggggggggTTfffggfffggggggggggggggSSSggdddddggffff', // 36
  'ggggTTTTggggggggggggggggTTfffggfffgggggggggSSSggSSSggdggggggffff', // 37
  'ggggggggggggggggggggggggTTgggggggggggggggSSSSSSSSSSdgdgggggggfff', // 38
  'ggggggggggggggggggggggggTTgffffgggggggggggSSSSggSSSddddddddddddd', // 39
  'TgggggggggggggggggggggggTTgffffgggggggggggggggggSSSdgggggggggggg', // 40
  'TggggggggggggggggggggfffTTgffffgggggggggggggffffSSSgggggggggggff', // 41
  'TTgggggggggggggggggggfffTTggfffgggggggggggggffffSSSgggggfffffgff', // 42
  'TTgggggggggggggggggggfffTTggggggggggggggggggffffSSSgggggfffffgff', // 43
  'TTggggggggggggggggggggggTTggggggggggggffffggffffSSSdggggffffggff', // 44
  'TTggggggggggggggggggggggTTggggfffgggggffffggfffgSSSddddddddddddf', // 45
  'TggggggffffgggffffgggggTTTggggfffgggggffffgggggSSSSdddgggggddddd', // 46
  'TgggTTgffffgggffffgggggTTTTgggfffgggggfffgggggSSSSSSSSgggggSSSSS', // 47
  'TTTTTTTTTTTTTTTTTTTTTTTTTTSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS', // 48
  'TTTTTTTTTTTTTTTTTTTTTTTTTTSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS', // 49
  'TTTTTTTTTTTTTTTTTTTTTTTTTTSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS', // 50
  'TTTTTTTTTTTTTTTTTTTTTTTTTTSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS', // 51
  'TTTTTTTTTTTTTTTTTTTTTTTTTTSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS', // 52
  'TTTTTgggfffdddggfffggggTTggSggggggddddddgggggggSSSSSSSSSSSSSSSSS', // 53
  'TgffggggfffgdgggffffgggTTggTggffffddddgggffffggSSSSSSSSSSSSSSSSS', // 54
  'TgffggggfffgdffgfffggggTTggTggffffdggggggffffggSSSSSSSSSSSSSSSSS', // 55
  'TgffggggfffgdffgfffgfffTTggTggfffddggfgfgggggggSSSSSSSSSSSSSSSSS', // 56
  'TgffggfffffgdgggggggfffTTggTggfgdddggffffggggggSSSSSSSSSSSSSSSSS', // 57
  'TgffggfffffffffgfffggggTTggTggggddddgffffggggggSSSSSSSSSSSSSSSSS', // 58
  'TgggTTfffffffTTgfffgffTTTggTffffddddgffffgggggSSSSSSSSSSSSSSSSSS', // 59
  'TTffTTffTTTTTTTgfffgffTTTTggffffdddddddffgggggSSSSSSSSSSSSSSSSSS', // 60
  'TTffTTgTTTTTTTTTggggggTTTTggffffddddddddgdSgggSSSSSSSSSSSSSSSSSS', // 61
  'TTTTTTTTTTTTTTTTTTTTTTTTTTgggggggdddddddddSSSSSSSSSSSSSSSSSSSSSS', // 62
  'TTTTTTTTTTTTTTTTTTTTTTTTTggggggggggggggggdSSSSSSSSSSSSSSSSSSSSSS', // 63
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
 * [그림 번호, x, y, 가로, 세로, 철('s' 크리스마스 동안만, 'a' 크리스마스가 아닐 때만)]. 번호는 PROP_ART(숫자·N·O·P는 예전 번호, R은 TZ2에서 처음 마을에 쓰는 그림).
 */
type RawProp = readonly [id: string, x: number, y: number, w: number, d: number, season?: 's' | 'a'];
const RAW_PROPS: readonly RawProp[] = [
  // C 가운데 광장 13
  ['N2', 32, 18, 1, 1], ['N2', 33, 19, 1, 1], ['N2', 25, 18, 1, 1], ['N2', 26, 18, 1, 1], ['O2', 28, 15, 1, 1], ['N2', 29, 15, 1, 1],
  ['O2', 20, 21, 1, 1], ['N2', 20, 22, 1, 1], ['1', 31, 16, 1, 1], ['1', 32, 30, 1, 1], ['69', 27, 30, 1, 1, 's'], ['70', 28, 30, 1, 1, 's'],
  ['RE', 27, 31, 1, 1, 's'],
  // W 대장간·작업 마당 28
  ['R1', 10, 36, 1, 1], ['64', 11, 36, 1, 1], ['R2', 10, 37, 1, 1], ['R1', 1, 36, 1, 1], ['64', 2, 36, 1, 1], ['R2', 1, 37, 1, 1],
  ['R1', 3, 45, 1, 1], ['64', 4, 45, 1, 1], ['R2', 5, 45, 1, 1], ['P9', 7, 41, 2, 1], ['P3', 7, 42, 1, 1], ['P2', 8, 42, 1, 1],
  ['P9', 18, 27, 2, 1], ['P3', 17, 27, 1, 1], ['P2', 17, 28, 1, 1], ['P9', 10, 45, 2, 1], ['P3', 12, 45, 1, 1], ['P2', 13, 45, 1, 1],
  ['R4', 11, 39, 2, 1], ['R3', 13, 39, 1, 1], ['R6', 11, 40, 1, 1], ['R4', 14, 42, 2, 1], ['R3', 16, 42, 1, 1], ['R6', 14, 43, 1, 1],
  ['R5', 14, 35, 2, 1], ['P3', 14, 36, 1, 1], ['64', 14, 37, 1, 1], ['1', 3, 37, 1, 1],
  // R 빌라·생활·진료가 26
  ['N2', 25, 12, 1, 1], ['N2', 25, 13, 1, 1], ['N2', 26, 13, 1, 1], ['N2', 15, 4, 1, 1], ['N2', 15, 5, 1, 1], ['N2', 15, 6, 1, 1],
  ['O5', 29, 9, 2, 1], ['N2', 29, 10, 1, 1], ['O5', 17, 9, 2, 1], ['N2', 17, 11, 1, 1], ['O5', 35, 9, 2, 1], ['N2', 35, 11, 1, 1],
  ['R8', 30, 5, 3, 1], ['N2', 30, 6, 1, 1], ['R8', 43, 1, 3, 1], ['N2', 43, 2, 1, 1], ['1', 13, 2, 1, 1], ['1', 24, 10, 1, 1],
  ['O7', 38, 3, 1, 1], ['11', 39, 3, 1, 1], ['12', 40, 3, 1, 1], ['11', 16, 9, 1, 1], ['12', 16, 10, 1, 1], ['O7', 14, 2, 1, 1],
  ['11', 14, 3, 1, 1], ['12', 15, 3, 1, 1],
  // M 농산물 시장 53
  ['O9', 53, 4, 1, 2], ['O4-apple', 54, 4, 1, 1], ['O4-pear', 55, 4, 1, 1], ['O9', 40, 15, 1, 2], ['O4-apple', 41, 15, 1, 1], ['O4-pear', 40, 17, 1, 1],
  ['O9', 60, 4, 1, 2], ['O4-apple', 61, 4, 1, 1], ['O4-pear', 60, 6, 1, 1], ['O9', 58, 21, 1, 2], ['O4-apple', 59, 21, 1, 1], ['O4-pear', 60, 21, 1, 1],
  ['O9', 53, 21, 1, 2], ['O4-apple', 54, 21, 1, 1], ['O4-pear', 53, 23, 1, 1], ['61', 52, 9, 1, 1], ['62', 53, 9, 1, 1], ['O4-basket', 52, 10, 1, 1],
  ['61', 45, 4, 1, 1], ['62', 46, 4, 1, 1], ['O4-basket', 46, 5, 1, 1], ['61', 36, 21, 1, 1], ['62', 37, 21, 1, 1], ['O4-basket', 38, 21, 1, 1],
  ['61', 62, 11, 1, 1], ['62', 62, 12, 1, 1], ['O4-basket', 63, 12, 1, 1], ['RC', 44, 12, 2, 1], ['PA', 44, 13, 1, 1], ['61', 45, 13, 1, 1],
  ['RC', 33, 15, 2, 1], ['PA', 33, 16, 1, 1], ['61', 34, 16, 1, 1], ['RC', 62, 23, 2, 1], ['PA', 62, 24, 1, 1], ['61', 63, 24, 1, 1],
  ['RD', 42, 6, 1, 1], ['O3', 42, 7, 1, 1], ['O4-apple', 43, 7, 1, 1], ['1', 55, 10, 1, 1], ['1', 52, 15, 1, 1], ['P4', 54, 23, 1, 1],
  ['P4', 54, 24, 1, 1], ['P4', 54, 25, 1, 1], ['O9', 49, 16, 1, 2], ['O4-apple', 50, 16, 1, 1], ['O4-basket', 50, 17, 1, 1], ['61', 61, 16, 1, 1],
  ['62', 62, 16, 1, 1], ['O4-basket', 61, 17, 1, 1], ['61', 62, 0, 1, 1], ['62', 63, 0, 1, 1], ['O4-basket', 63, 1, 1, 1],
  // P 산책 공원 23
  ['O6', 57, 42, 2, 2], ['N2', 60, 42, 1, 1], ['O6', 58, 29, 2, 2], ['N2', 58, 31, 1, 1], ['1', 51, 33, 1, 1], ['O7', 55, 40, 1, 1],
  ['O7', 58, 40, 1, 1], ['O7', 61, 40, 1, 1], ['O7', 62, 35, 1, 1], ['O7', 63, 36, 1, 1], ['O7', 62, 37, 1, 1], ['O7', 52, 41, 1, 1],
  ['O7', 53, 42, 1, 1], ['O7', 54, 43, 1, 1], ['11', 57, 44, 1, 1], ['12', 58, 44, 1, 1], ['11', 59, 44, 1, 1], ['11', 59, 31, 1, 1],
  ['12', 60, 31, 1, 1], ['11', 62, 31, 1, 1], ['11', 56, 29, 1, 1], ['12', 56, 30, 1, 1], ['11', 56, 32, 1, 1],
  // H 주택가 앞뜰 32
  ['N2', 20, 56, 1, 1], ['N2', 21, 56, 1, 1], ['N2', 21, 57, 1, 1], ['N2', 3, 55, 1, 1], ['N2', 3, 56, 1, 1], ['N2', 3, 57, 1, 1],
  ['N2', 15, 55, 1, 1], ['N2', 14, 55, 1, 1], ['N2', 15, 56, 1, 1], ['N2', 7, 58, 1, 1], ['N2', 7, 59, 1, 1], ['N2', 8, 59, 1, 1],
  ['N2', 21, 59, 1, 1], ['N2', 18, 59, 1, 1], ['N2', 9, 47, 1, 1], ['1', 15, 53, 1, 1], ['1', 5, 53, 1, 1], ['P4', 20, 57, 1, 1],
  ['P4', 20, 59, 1, 1], ['P4', 20, 60, 1, 1], ['P4', 18, 55, 1, 1], ['P4', 18, 56, 1, 1], ['P4', 18, 58, 1, 1], ['P4', 2, 54, 1, 1],
  ['P4', 3, 54, 1, 1], ['P4', 2, 55, 1, 1], ['P4', 2, 58, 1, 1], ['P4', 3, 58, 1, 1], ['P4', 2, 57, 1, 1], ['P4', 15, 58, 1, 1],
  ['P4', 14, 58, 1, 1], ['P4', 16, 58, 1, 1],
  // G 꽃·관목 정원 38
  ['O5', 31, 45, 2, 1], ['O5', 31, 46, 2, 1], ['O5', 41, 55, 2, 1], ['O5', 43, 55, 2, 1], ['O5', 27, 35, 2, 1], ['O5', 27, 36, 2, 1],
  ['O5', 38, 57, 2, 1], ['O5', 38, 59, 2, 1], ['N2', 29, 60, 1, 1], ['N2', 30, 60, 1, 1], ['N2', 31, 60, 1, 1], ['R7', 31, 63, 1, 1],
  ['PA', 33, 63, 1, 1], ['R7', 21, 35, 1, 1], ['PA', 22, 35, 1, 1], ['1', 32, 53, 1, 1], ['1', 26, 60, 1, 1], ['11', 27, 39, 1, 1],
  ['12', 28, 39, 1, 1], ['11', 29, 39, 1, 1], ['11', 41, 54, 1, 1], ['12', 43, 54, 1, 1], ['11', 44, 54, 1, 1], ['11', 40, 57, 1, 1],
  ['12', 42, 57, 1, 1], ['11', 43, 57, 1, 1], ['11', 28, 45, 1, 1], ['12', 29, 45, 1, 1], ['11', 30, 45, 1, 1], ['11', 30, 32, 1, 1],
  ['12', 30, 34, 1, 1], ['11', 30, 35, 1, 1], ['11', 27, 33, 1, 1], ['12', 28, 33, 1, 1], ['11', 30, 33, 1, 1], ['11', 31, 43, 1, 1],
  ['12', 32, 43, 1, 1], ['11', 33, 43, 1, 1],
  // Q 만남 테라스 광장 19
  ['N2', 60, 46, 1, 1], ['N2', 61, 46, 1, 1], ['O2', 63, 59, 1, 1], ['N2', 63, 60, 1, 1], ['O2', 53, 61, 1, 1], ['N2', 53, 63, 1, 1],
  ['1', 55, 57, 1, 1], ['1', 57, 46, 1, 1], ['1', 46, 60, 1, 1], ['69', 46, 56, 1, 1, 's'], ['70', 46, 57, 1, 1, 's'], ['RE', 46, 58, 1, 1, 's'],
  ['N2', 49, 49, 1, 1], ['N2', 49, 52, 1, 1], ['O9', 59, 52, 1, 2], ['O4-apple', 60, 52, 1, 1], ['O4-pear', 60, 53, 1, 1], ['N2', 60, 60, 1, 1],
  ['N2', 61, 60, 1, 1],
  // F 금융·업무 거리 22
  ['RB', 12, 12, 2, 2], ['O1', 12, 14, 1, 1], ['O1', 13, 14, 1, 1], ['O8', 9, 4, 2, 1], ['O1', 9, 5, 1, 1], ['O8', 8, 8, 2, 1],
  ['O1', 11, 8, 1, 1], ['O8', 12, 7, 2, 1], ['O1', 12, 9, 1, 1], ['N2', 15, 9, 1, 1], ['N2', 15, 10, 1, 1], ['1', 12, 23, 1, 1],
  ['O7', 9, 7, 1, 1], ['O7', 10, 6, 1, 1], ['O7', 11, 9, 1, 1], ['O7', 10, 10, 1, 1], ['O7', 12, 10, 1, 1], ['O7', 13, 10, 1, 1],
  ['O7', 1, 6, 1, 1], ['O7', 1, 3, 1, 1], ['O7', 1, 8, 1, 1], ['O7', 14, 10, 1, 1],
  // T 동굴·숲 산길 9
  ['15', 4, 22, 1, 1], ['P6', 5, 22, 1, 1], ['15', 5, 23, 1, 1], ['15', 9, 23, 1, 1], ['P6', 9, 24, 1, 1], ['15', 10, 24, 1, 1],
  ['15', 1, 30, 1, 1], ['P6', 1, 31, 1, 1], ['15', 2, 31, 1, 1],
  // 평소 철 모닥불 둘레 그루터기 넷(campfire.ts STOOL_FACE, 크리스마스 동안은 트리 자리)
  ['7', 29, 21, 1, 1, 'a'], ['7', 29, 24, 1, 1, 'a'], ['7', 26, 24, 1, 1, 'a'], ['7', 27, 24, 1, 1, 'a'],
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
};

/** 이번 철에 서는 소품(그림 이름, 왼쪽 위 칸, 넓이). B2 번호도 남긴다(구경 대상·검사용) */
export const TOWN_PROPS: readonly { id: string; sprite: SpriteName; x: number; y: number; w: number; d: number }[] = RAW_PROPS.filter(
  ([, , , , , season]) => !season || (season === 's') === XMAS,
).map(([id, x, y, w, d]) => {
  const art = PROP_ART[id];
  return { id, sprite: ((XMAS && art.snow) || art.sprite) as SpriteName, x, y, w, d };
});

/**
 * 벤치(villa/bench-out, 한 칸 한 사람, B2 앉는 자리 37곳에서 fix1로 문 앞 넷을 빼 33곳). 모두 기본 방향에서 남동쪽(+x)을 보고, 다가가는 칸은 바로 +x 칸이다(B2_spots.csv).
 * 가운데 광장(C) 다섯을 앞에 둔다(앉는 자리 차례, campfire.ts PROP_SEATS.plains).
 */
export const TOWN_BENCHES: readonly { x: number; y: number }[] = (
  [
    [18, 20], [33, 23], [28, 16], [20, 23], [33, 28], [57, 58], [57, 54], [57, 60], [54, 61], [57, 57],
    [57, 13], [58, 12], [55, 13], [56, 33], [53, 33], [56, 34], [51, 38], [53, 32], [30, 57], [32, 56],
    [37, 56], [11, 56], [11, 57], [11, 54], [15, 2], [14, 7], [26, 0], [8, 33], [3, 35], [0, 38],
    [14, 25], [0, 34], [3, 29], [49, 50], [49, 51],
  ] as const
).map(([x, y]) => ({ x, y }));
/** 가운데 광장 벤치 수(TOWN_BENCHES 앞쪽) */
export const PLAZA_BENCH_COUNT = 5;

/** 앉을 수 있는 그루터기(크리스마스가 아닐 때 모닥불 둘레 넷, TOWN_PROPS의 campfire/vstump) */
export const TOWN_STOOLS: readonly { x: number; y: number }[] = TOWN_PROPS.filter((p) => p.sprite === 'campfire/vstump');

/**
 * 2026-12-12 TZ2(ChatGPT 구역 안, 사용자 "고쳐서 만들기"): 방 꾸미기 블록 그림을 그대로 쓰는 마을 가구. 블록이 아니라 맵 소품이라 치울 수 없고 칸을 막는다(map.ts).
 * 그림은 블록과 같은 길(GameScene.showTownFurniture → dressBlock)로 그려 Q/E로 돌리면 그 방향 그림이 된다. 의자 번호 _1 앞이 +y, _2 +x, _3 −y, _4 −x(탁자 쪽).
 */
export const TOWN_FURNITURE: readonly { id: BlockId; x: number; y: number }[] = [
  { id: 'rd_table_cafe', x: 25, y: 15 }, // CTZ2-001
  { id: 'rd_chair_wood_4', x: 26, y: 15 }, // CTZ2-001
  { id: 'rd_chair_wood_2', x: 24, y: 15 }, // CTZ2-001
  { id: 'rd_dog_house_1', x: 21, y: 60 }, // HG055
  { id: 'rd_dog_house_1', x: 17, y: 59 }, // HG056
  { id: 'rd_dog_house_1', x: 8, y: 46 }, // HG057
  { id: 'rd_table_cafe', x: 53, y: 30 }, // PTZ2-005
  { id: 'rd_chair_wood_4', x: 54, y: 30 }, // PTZ2-005
  { id: 'rd_chair_wood_2', x: 52, y: 30 }, // PTZ2-005
  { id: 'rd_table_cafe', x: 52, y: 58 }, // QTZ2-002
  { id: 'rd_chair_wood_3', x: 52, y: 59 }, // QTZ2-002
  { id: 'rd_chair_wood_1', x: 52, y: 57 }, // QTZ2-002
  { id: 'rd_table_cafe', x: 61, y: 54 }, // QTZ2-003
  { id: 'rd_chair_wood_4', x: 62, y: 54 }, // QTZ2-003
  { id: 'rd_chair_wood_2', x: 60, y: 54 }, // QTZ2-003
  { id: 'rd_table_cafe', x: 54, y: 47 }, // QTZ2-004
  { id: 'rd_chair_wood_4', x: 55, y: 47 }, // QTZ2-004
  { id: 'rd_chair_wood_2', x: 53, y: 47 }, // QTZ2-004
];
/** 야외 의자 앉는 자리 [x, y, 보는 쪽(기본 보기), 앉으러 가는 칸 x, y](TZ_seats.csv, campfire.ts TOWN_CHAIR_SEATS) */
export const TOWN_CHAIRS: readonly (readonly [number, number, 'SE' | 'SW' | 'NW' | 'NE', number, number])[] = [
  [26, 15, 'NW', 27, 15], // CTZ2-001-2
  [24, 15, 'SE', 23, 15], // CTZ2-001-3
  [52, 59, 'NE', 52, 60], // QTZ2-002-2
  [52, 57, 'SW', 52, 56], // QTZ2-002-3
  [62, 54, 'NW', 63, 54], // QTZ2-003-2
  [60, 54, 'SE', 59, 54], // QTZ2-003-3
  [55, 47, 'NW', 56, 47], // QTZ2-004-2
  [53, 47, 'SE', 52, 47], // QTZ2-004-3
  [54, 30, 'NW', 55, 30], // PTZ2-005-2
  [52, 30, 'SE', 51, 30], // PTZ2-005-3
];
/**
 * 이어지는 난간(방 꾸미기 rd_rail_* 다섯 종, TZ_fences.csv에 PM 수정 1로 주택가 셋을 네모로). 이웃 난간 쪽으로 팔을 뻗고, 끝 칸이 건물에 닿으면 건물 쪽으로도 뻗는다
 * (townRailMask). 끝은 길(대문)이나 건물에 닿는다.
 */
export const TOWN_RAILS: readonly (readonly [style: string, cells: readonly (readonly [number, number])[]])[] = [
  ['rd_rail_glass', [[2, 10], [3, 10], [4, 10], [5, 10], [6, 10], [7, 10], [8, 10]]], // FR01
  ['rd_rail_glass', [[3, 0], [3, 1], [3, 2], [3, 3]]], // FR02
  ['rd_rail_oak', [[26, 32], [27, 32], [28, 32], [29, 32], [29, 33], [29, 34], [29, 35], [29, 36], [29, 37], [26, 38], [27, 38], [28, 38], [29, 38]]], // GR01
  ['rd_rail_oak', [[27, 44], [28, 44], [29, 44], [30, 44], [31, 44], [32, 44], [33, 44], [27, 45], [33, 45], [27, 46], [33, 46], [27, 47], [33, 47]]], // GR02
  ['rd_rail_oak', [[40, 53], [45, 53], [40, 54], [45, 54], [40, 55], [45, 55], [40, 56], [41, 56], [42, 56], [43, 56], [44, 56], [45, 56]]], // GR03
  ['rd_rail_white', [[19, 55], [20, 55], [21, 55], [22, 55], [19, 56], [22, 56], [19, 57], [22, 57], [19, 58], [19, 59], [22, 59], [19, 60], [22, 60], [19, 61], [20, 61], [21, 61], [22, 61]]], // HR01
  ['rd_rail_white', [[1, 53], [2, 53], [3, 53], [4, 53], [1, 54], [4, 54], [1, 55], [4, 55], [4, 56], [1, 57], [4, 57], [1, 58], [4, 58], [1, 59], [2, 59], [3, 59], [4, 59]]], // HR02
  ['rd_rail_white', [[13, 54], [14, 54], [15, 54], [16, 54], [13, 55], [16, 55], [16, 56], [13, 57], [14, 57], [15, 57], [16, 57]]], // HR03
  ['rd_rail_iron', [[55, 41], [56, 41], [57, 41], [58, 41], [59, 41], [60, 41], [61, 41], [55, 42], [61, 42], [55, 43], [61, 43], [55, 44], [61, 44]]], // PR01
  ['rd_rail_iron', [[57, 29], [61, 29], [57, 30], [61, 30], [57, 31], [61, 31], [57, 32], [58, 32], [59, 32], [60, 32], [61, 32]]], // PR02
  ['rd_rail_iron', [[47, 34], [47, 35], [47, 36], [47, 37]]], // PR03
  ['rd_rail_white', [[16, 3], [16, 4], [16, 5], [16, 6], [16, 7]]], // RR01
  ['rd_rail_white', [[37, 4], [38, 4], [39, 4], [40, 4]]], // RR02
  ['rd_rail_rope', [[0, 25], [0, 26], [0, 27], [0, 28]]], // TR01
];
/** 가구·난간이 막는 칸(map.ts가 solid로) */
export const TOWN_FIXTURE_CELLS: readonly { x: number; y: number }[] = [
  ...TOWN_FURNITURE.map(({ x, y }) => ({ x, y })),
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
