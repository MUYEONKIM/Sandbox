import { MAP_SIZE, PLAINS_SIZE } from '../config';
import type { Area } from './maps';

/**
 * 시작마을 넓히기(2026-12-11, 5A~5C). 기획은 본 checkout docs/balance/ITS_NPC_DESIGN/CHATGPT_REPLY_TOWN_1211.md 2-1절 64×64 글자 지도이고,
 * 확정 사항은 TOWN_DECISIONS_1211.md(사용자: 새 땅 블록 금지 칸은 ChatGPT 안 969칸). 예전 46칸 땅(x·y 0~45)은 여기 없다.
 *
 * 글자: '.' 자유 건축 잔디, '=' 보행로(큰길은 x 48~50·y 48~50 세 칸 폭), 공공 자리 'm' 시장 골목·'p' 산책 공원·'h' 주택가 쉼터·'w' 정원·'q' 새 만남 광장,
 * 'g' 행인이 드나드는 끝, '1' 농장·'2' 전쟁터·'3' 모험하기 포탈. '.'이 아닌 칸이 모두 블록 금지 칸이다(969칸, 서버 plains_reserved와 같음).
 * 공공 자리(m·p·h·w·q)는 바닥과 걷는 자리까지 예약한 넓이이고 모두 소품으로 채우는 것이 아니다.
 */

const EAST_ROWS = [
  '..===============1', // 0
  '==================', // 1
  '==================', // 2
  '=====.............', // 3
  '..===.............', // 4
  '..===.............', // 5
  '..===.............', // 6
  '..===.............', // 7
  '..===..mmmmmmm....', // 8
  '..===..mmmmmmm....', // 9
  '..===..mmmmmmm....', // 10
  '..=====mmmmmmm....', // 11
  '..=====mmmmmmm....', // 12
  '..=====mmmmmmm....', // 13
  '..===..mmmmmmm....', // 14
  '..===..mmmmmmm....', // 15
  '..===..mmmmmmm....', // 16
  '..===.............', // 17
  '..===.............', // 18
  '..===.............', // 19
  '..===.............', // 20
  '..===.............', // 21
  '..===.............', // 22
  '..===.............', // 23
  '..===.............', // 24
  '..===.............', // 25
  '..===.............', // 26
  '==================', // 27
  '=================g', // 28
  '==================', // 29
  '..===..ppppppp....', // 30
  '..===..ppppppp....', // 31
  '..===..ppppppp....', // 32
  '..=====ppppppp....', // 33
  '..=====ppppppp....', // 34
  '..=====ppppppp....', // 35
  '..===..ppppppp....', // 36
  '..===..ppppppp....', // 37
  '..===..ppppppp....', // 38
  '..===.............', // 39
  '..===.............', // 40
  '..===.............', // 41
  '..===.............', // 42
  '=====.............', // 43
  '=====.............', // 44
  '=====.............', // 45
];
const SOUTH_ROWS = [
  '.............===...............===........===...===.............', // 46
  '.............===...............===........===...===.............', // 47
  '================================================================', // 48
  '===============================================================g', // 49
  '================================================================', // 50
  '===.......====..........=.......===.......=.....===...===....===', // 51
  '===.......====..........=.......===.......=.....===...===....===', // 52
  '===.......====..........=.......===.......=.....===.qqqqqqqqq===', // 53
  '===.....hhhhhhhhhh......=....wwwwwwwwwww..=.....===.qqqqqqqqq===', // 54
  '===.....hhhhhhhhhh......=....wwwwwwwwwww..=.....===.qqqqqqqqq===', // 55
  '===.....hhhhhhhhhh......=....wwwwwwwwwww..=.....===.qqqqqqqqq===', // 56
  '===.....hhhhhhhhhh......=....wwwwwwwwwww..=.....===.qqqqqqqqq===', // 57
  '===.....hhhhhhhhhh......=....wwwwwwwwwww..=.....===.qqqqqqqqq===', // 58
  '===.....hhhhhhhhhh......=....wwwwwwwwwww..=.....===.qqqqqqqqq===', // 59
  '===.......=.............=.................=.....===.qqqqqqqqq===', // 60
  '===.......=.............=.................=.....===.qqqqqqqqq===', // 61
  '===.......=.............=.................=.....===..........===', // 62
  '2==.......g.............g.................g.....===..........==3', // 63
];

/** 새 땅 칸의 글자. 예전 46칸 땅이나 맵 밖이면 null */
export function townCell(x: number, y: number): string | null {
  if (x < 0 || y < 0 || x >= PLAINS_SIZE || y >= PLAINS_SIZE) return null;
  if (y >= MAP_SIZE) return SOUTH_ROWS[y - MAP_SIZE][x];
  if (x >= MAP_SIZE) return EAST_ROWS[y][x - MAP_SIZE];
  return null;
}

/** 새 땅의 블록 금지 칸인지(보행로·공공 자리·출입 끝·포탈, 969칸). 서버 plains_reserved의 새 땅 몫과 같다. */
export function isTownReserved(x: number, y: number) {
  const c = townCell(x, y);
  return c !== null && c !== '.';
}

/** 새 땅 보행로(바닥을 흙길로 칠하는 칸): '=' · 출입 끝 · 포탈 */
export function isTownRoad(x: number, y: number) {
  const c = townCell(x, y);
  return c === '=' || c === 'g' || c === '1' || c === '2' || c === '3';
}

/** 새 땅 블록 금지 칸 목록(969칸) */
export const TOWN_RESERVED: readonly { x: number; y: number }[] = (() => {
  const out: { x: number; y: number }[] = [];
  for (let y = 0; y < PLAINS_SIZE; y++) for (let x = 0; x < PLAINS_SIZE; x++) if (isTownReserved(x, y)) out.push({ x, y });
  return out;
})();

/**
 * 예전 땅 끝에서 새 보행로로 잇는 칸(바닥만 흙길로 칠함, 블록 금지 칸은 아님, 제가 정한 것). 예전 길이 46칸 땅 끝 한 칸 앞에서 끝나
 * 새 길과 잔디 한 칸으로 떨어져 보여서다: 농장 길(y 1~2), 던전 쪽 동쪽 길(y 43~44), 전쟁터 길(x 13~15), 거래소 아래 길(x 31~33), 도박장 아래 길(x 42~44).
 */
export const TOWN_LINKS: readonly { x: number; y: number }[] = [
  { x: 45, y: 1 }, { x: 45, y: 2 },
  { x: 45, y: 43 }, { x: 45, y: 44 },
  { x: 13, y: 45 }, { x: 14, y: 45 }, { x: 15, y: 45 },
  { x: 31, y: 45 }, { x: 32, y: 45 }, { x: 33, y: 45 },
  { x: 42, y: 45 }, { x: 43, y: 45 }, { x: 44, y: 45 },
];

/** 새 구역 이름 */
export type TownZoneId = 'market' | 'park' | 'houses' | 'garden' | 'square';

/** 새 구역(생활권, 양 끝 칸 포함)과 그 안 공공 자리 */
export const TOWN_ZONES: readonly { id: TownZoneId; name: string; area: Area; pocket: Area }[] = [
  { id: 'market', name: '시장 골목', area: [46, 0, 63, 25], pocket: [53, 8, 59, 16] },
  { id: 'park', name: '산책 공원', area: [46, 26, 63, 45], pocket: [53, 30, 59, 38] },
  { id: 'houses', name: '주택가 길', area: [0, 46, 25, 63], pocket: [8, 54, 17, 59] },
  { id: 'garden', name: '정원 산책길', area: [26, 46, 45, 63], pocket: [29, 54, 39, 59] },
  { id: 'square', name: '새 만남 광장', area: [46, 46, 63, 63], pocket: [52, 53, 60, 61] },
];

/** 칸이 든 새 구역(없으면 null, 예전 46칸 땅) */
export function townZoneOf(x: number, y: number): TownZoneId | null {
  for (const z of TOWN_ZONES) if (x >= z.area[0] && x <= z.area[2] && y >= z.area[1] && y <= z.area[3]) return z.id;
  return null;
}

/**
 * 넓힌 땅 소품(2026-12-11 5C 뒤, 사용자 "소품 먼저 채우기", PM 지시). 새 그림 없이 게임에 있는 그림만 쓴다(5D 그림은 나중).
 * 모두 공공 자리(m·p·h·w·q) 안에만 두고 보행로·큰길과 자유 건축 칸은 비운다. 서는 자리(residentSchedule.ts TOWN_SPOTS)에서 2칸 넘게,
 * 소품끼리는 같은 무리(나무 무리, 진열대 줄, 울타리)만 붙인다. 꽃 바닥 타일은 시작마을 바닥이 한 장 그림이라 그려지지 않아 안 쓴다.
 */
/**
 * 소품(마을 건물 목록에 들어가 칸을 막는다). 2026-12-11 사용자 "배치등 디자인을 잘 못짜겠으면 chatgpt 에게 넘겨라"로 ChatGPT가 짠 배치
 * (본 checkout docs/balance/ITS_NPC_DESIGN/TOWN_PROPS_LAYOUT_1211.md, 공유 노트 town-props-catalog-1211.md 규칙)를 그대로 옮기고, 실제 그림으로 잰
 * 네 방향 가림·길 검사에 걸린 것만 가까운 칸으로 옮겼다. 게임에 있는 그림만 쓴다. w·d가 없으면 한 칸, 2칸 소품은 왼쪽 위 칸과 w·d.
 * 눈 덮인 작은 나무 그림은 없어서 늘 푸른 작은 전나무(camp/fir-s·fir-m)를 쓴다. xmas/ 그림(선물 상자·눈사람)은 크리스마스를 끄면 빠진다(village.ts).
 */
export const TOWN_PROPS: readonly { sprite: string; x: number; y: number; w?: number; d?: number }[] = [
  // 시장 골목 21
  { sprite: 'work-lantern', x: 53, y: 8 }, { sprite: 'camp/fir-s', x: 59, y: 8 }, { sprite: 'smithy-barrel', x: 53, y: 9 },
  { sprite: 'work-lantern', x: 59, y: 9 }, { sprite: 'coop-crates', x: 58, y: 10 }, { sprite: 'mart-baskets', x: 59, y: 10 },
  { sprite: 'work-basket', x: 54, y: 12 }, { sprite: 'coop-seedlings', x: 54, y: 13, w: 2, d: 1 }, { sprite: 'coop-crates', x: 57, y: 13 },
  { sprite: 'coop-sacks', x: 58, y: 13 }, { sprite: 'work-lantern', x: 59, y: 13 }, { sprite: 'coop-sacks', x: 54, y: 14 },
  { sprite: 'smithy-barrel', x: 55, y: 14 }, { sprite: 'work-basket', x: 57, y: 14 }, { sprite: 'work-wheelbarrow', x: 59, y: 14 },
  { sprite: 'work-lantern', x: 53, y: 15 }, { sprite: 'coop-crates', x: 54, y: 15 }, { sprite: 'mart-baskets', x: 55, y: 15 },
  { sprite: 'smithy-barrel', x: 53, y: 16 }, { sprite: 'coop-sacks', x: 54, y: 16 }, { sprite: 'xmas/gifts', x: 55, y: 16 },
  // 산책 공원 16. 그루터기는 배치안 (53,38)에서 앉은 사람 바로 앞에 가로등(54,38)·전나무(54,37)가 서게 되어, 앞이 트인 가장 가까운 칸 (54,35)로 옮김
  { sprite: 'camp/fir-m', x: 53, y: 30 }, { sprite: 'camp/fir-s', x: 54, y: 30 }, { sprite: 'camp/bush-a', x: 55, y: 30 },
  { sprite: 'camp/fir-s', x: 53, y: 31 }, { sprite: 'camp/bush-b', x: 55, y: 31 }, { sprite: 'camp/bush-a', x: 55, y: 33 },
  { sprite: 'camp/rock-s', x: 54, y: 34 }, { sprite: 'plant', x: 57, y: 34 }, { sprite: 'plant', x: 59, y: 35 },
  { sprite: 'work-campfire', x: 56, y: 36 }, { sprite: 'camp/bush-a', x: 58, y: 36 }, { sprite: 'camp/rock-s', x: 59, y: 36 },
  { sprite: 'camp/fir-m', x: 54, y: 37 }, { sprite: 'campfire/vstump', x: 54, y: 35 }, { sprite: 'work-lantern', x: 54, y: 38 },
  { sprite: 'camp/fir-s', x: 55, y: 38 },
  // 주택가 길 21
  { sprite: 'camp/fir-s', x: 8, y: 54 }, { sprite: 'work-lantern', x: 9, y: 54 }, { sprite: 'plant', x: 15, y: 54 },
  { sprite: 'work-lantern', x: 16, y: 54 }, { sprite: 'camp/fir-s', x: 17, y: 54 }, { sprite: 'farm-fence', x: 8, y: 55 },
  { sprite: 'farm-fence', x: 17, y: 55 }, { sprite: 'farm-fence', x: 8, y: 56 }, { sprite: 'plant', x: 9, y: 56 },
  { sprite: 'farm-fence', x: 17, y: 56 }, { sprite: 'camp/fir-m', x: 8, y: 57 }, { sprite: 'plant', x: 14, y: 57 },
  { sprite: 'cafe-table', x: 15, y: 57 }, { sprite: 'work-firewood', x: 16, y: 57 }, { sprite: 'camp/fir-m', x: 17, y: 57 },
  { sprite: 'plant', x: 11, y: 58 }, { sprite: 'plant', x: 16, y: 58 }, { sprite: 'farm-fence', x: 17, y: 58 },
  { sprite: 'work-lantern', x: 9, y: 59 }, { sprite: 'work-lantern', x: 16, y: 59 }, { sprite: 'camp/bush-b', x: 17, y: 59 },
  // 정원 산책길 14
  { sprite: 'camp/fir-s', x: 29, y: 54 }, { sprite: 'plant', x: 35, y: 54 }, { sprite: 'plant', x: 37, y: 55 },
  { sprite: 'plant', x: 38, y: 55 }, { sprite: 'work-lantern', x: 39, y: 55 }, { sprite: 'camp/rock-s', x: 29, y: 57 },
  { sprite: 'camp/rock-m', x: 30, y: 57 }, { sprite: 'camp/rock-s', x: 34, y: 57 }, { sprite: 'camp/bush-a', x: 29, y: 58 },
  { sprite: 'work-bush', x: 30, y: 58 }, { sprite: 'work-bush', x: 34, y: 58 }, { sprite: 'camp/bush-b', x: 35, y: 58 },
  { sprite: 'camp/fir-s', x: 34, y: 59 }, { sprite: 'work-lantern', x: 35, y: 59 },
  // 새 만남 광장 20
  { sprite: 'work-lantern', x: 52, y: 53 }, { sprite: 'work-lantern', x: 59, y: 53 }, { sprite: 'plant', x: 60, y: 53 },
  { sprite: 'camp/bush-a', x: 52, y: 54 }, { sprite: 'plant', x: 59, y: 54 }, { sprite: 'plant', x: 59, y: 55 },
  { sprite: 'plant', x: 60, y: 55 }, { sprite: 'work-lantern', x: 60, y: 56 }, { sprite: 'plant', x: 52, y: 57 },
  { sprite: 'cafe-table', x: 54, y: 57 }, { sprite: 'plant', x: 58, y: 57 }, { sprite: 'camp/bush-a', x: 52, y: 58 },
  { sprite: 'camp/bush-b', x: 60, y: 58 }, { sprite: 'plant', x: 52, y: 59 }, { sprite: 'camp/bush-b', x: 53, y: 59 },
  { sprite: 'plant', x: 59, y: 59 }, { sprite: 'plant', x: 60, y: 59 }, { sprite: 'xmas/snowman', x: 57, y: 60 },
  { sprite: 'work-lantern', x: 60, y: 60 }, { sprite: 'work-lantern', x: 58, y: 61 },
];

/**
 * 앉을 수 있는 벤치(빌라 앞뜰 벤치 그림 villa/bench-out, 한 칸 한 사람). 모두 같은 쪽(남동)을 본다.
 * 네 방향 어디서도 가로등·나무 기둥이 앉은 사람 바로 앞(옆 한 줄, 네 칸 안)에 서지 않는 칸으로 골랐다.
 */
export const TOWN_BENCHES: readonly { x: number; y: number }[] = [
  { x: 53, y: 10 }, { x: 59, y: 11 },
  { x: 53, y: 33 }, { x: 55, y: 34 }, { x: 57, y: 35 }, { x: 59, y: 34 },
  { x: 12, y: 58 }, { x: 14, y: 59 },
  { x: 29, y: 56 }, { x: 35, y: 56 },
  { x: 52, y: 55 }, { x: 53, y: 58 }, { x: 58, y: 56 }, { x: 56, y: 58 },
];

/** 정원 산울타리 줄(칸을 막는 덤불 타일) */
export const TOWN_HEDGE_ROWS: readonly Area[] = [
  [29, 59, 33, 59],
  [36, 54, 39, 54],
];

/** 앉을 수 있는 그루터기(TOWN_PROPS의 campfire/vstump, 마을 가운데 그루터기처럼 앉는 자리를 campfire.ts TOWN_STOOL_SEATS로 붙인다) */
export const TOWN_STOOLS: readonly { x: number; y: number }[] = TOWN_PROPS.filter((p) => p.sprite === 'campfire/vstump');
