/**
 * 공원 바닥 타일(2026-12-07, PM 전달 사용자 결정: 네 가지, 처음부터 무제한, 평소·눈 두 가지. 코드 세션 28, 기록 공유 노트 code-village-follow-1207.md).
 * 땅·풀·흙길·돌길 넷이고, 크리스마스 동안 시작마을에서는 눈 판(눈 덮인 땅·눈 덮인 풀·눈 위 흙길·눈 덮인 돌길)으로 보인다.
 * 그림 room/room-tiles-park.png는 art-source/village-follow/tiles/park_tiles.py(커밋 안 함)가 ChatGPT 바닥 그림에서 잘라 만든다.
 * - 재질·철마다 화면 축으로 192 × 96px마다 되풀이되는 무늬 한 장이 있고, 칸 그림은 그 칸이 화면에 놓이는 자리를 그 무늬에서 잘라 낸 것이다.
 *   그래서 이웃한 칸끼리 이음매 없이 이어지고, 같은 무늬로 칠한 시작마을 바닥(village/ground-field*) 위에 놓아도 이어진다.
 * - 화면 자리는 보기 칸 (vx, vy)로 정해진다: a = (vx − vy) mod 12, b = (vx + vy) mod 12(홀짝이 같음) → 72가지.
 *   돌린 보기에서는 칸을 다시 입힐 때(dressBlock) 그 보기의 칸 자리로 고르고, 무늬가 화면 축이라 좌우로 뒤집지 않는다.
 * - 시트: 24열 × 24줄(칸 34 × 19, 가로 35px·세로 20px 간격). 묶음 g = 재질 × 2 + 철(0 평소, 1 눈), 묶음마다 3줄, 묶음 안 차례 k는 a·b 차례.
 * 그리는 그림 수와 텍스처는 늘지 않는다(한 시트의 프레임만 바꿈).
 */

export const PARK_TILE_SHEET = 'room/room-tiles-park' as const;

type Frame = readonly [number, number, number, number, number, number, number, number];

/** 블록 id → 재질 차례(시트 묶음 = 차례 × 2 + 철) */
const MATS = { rd_tile_park_ground: 0, rd_tile_park_grass: 1, rd_tile_park_dirt: 2, rd_tile_park_stone: 3 } as const;
type ParkTileId = keyof typeof MATS;
const isParkTile = (id: string): id is ParkTileId => id in MATS;

/** 화면 자리 (a, b) 72가지의 차례(park_tiles.py VARIANTS와 같음) */
const VARIANTS: readonly (readonly [number, number])[] = (() => {
  const out: [number, number][] = [];
  for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) if ((a - b) % 2 === 0) out.push([a, b]);
  return out;
})();
const VARIANT_INDEX = new Map(VARIANTS.map(([a, b], k) => [a * 12 + b, k]));

const frameAt = (group: number, k: number): Frame => [(k % 24) * 35, (group * 3 + Math.floor(k / 24)) * 20, 34, 19, 17, 10, 1, 1];

/** 블록 정의(blocks.ts BLOCKS에 합침). 이름은 제가 정한 것(철과 상관없는 이름). frame은 인벤토리 그림(평소 판) */
const parkTile = (name: string, id: ParkTileId) => ({ name, solid: false, top: 0, art: { kind: 'ftile', sheet: PARK_TILE_SHEET, frame: frameAt(MATS[id] * 2, 0) } }) as const;
export const PARK_BLOCKS = {
  rd_tile_park_ground: parkTile('공원 땅', 'rd_tile_park_ground'),
  rd_tile_park_grass: parkTile('공원 풀밭', 'rd_tile_park_grass'),
  rd_tile_park_dirt: parkTile('공원 흙길', 'rd_tile_park_dirt'),
  rd_tile_park_stone: parkTile('공원 돌길', 'rd_tile_park_stone'),
};
/** 인벤토리 타일 탭 맨 뒤에 내는 차례 */
export const PARK_TILE_TAB = ['rd_tile_park_ground', 'rd_tile_park_grass', 'rd_tile_park_dirt', 'rd_tile_park_stone'] as const;

const mod = (v: number, n: number) => ((v % n) + n) % n;

/** 보기 칸 (vx, vy)에 놓인 공원 타일의 프레임 이름과 프레임. snow면 눈 판. 공원 타일이 아니면 null */
export function parkTileFrame(id: string, vx: number, vy: number, snow: boolean): { name: string; frame: Frame } | null {
  if (!isParkTile(id)) return null;
  const k = VARIANT_INDEX.get(mod(vx - vy, 12) * 12 + mod(vx + vy, 12))!;
  const group = MATS[id] * 2 + (snow ? 1 : 0);
  return { name: `park:${group}:${k}`, frame: frameAt(group, k) };
}

/** 시트에 달 프레임 전부(이름, [x, y, w, h]) */
export function parkTileFrames(): [string, number, number, number, number][] {
  const out: [string, number, number, number, number][] = [];
  for (let group = 0; group < 8; group++) {
    for (let k = 0; k < VARIANTS.length; k++) {
      const [x, y, w, h] = frameAt(group, k);
      out.push([`park:${group}:${k}`, x, y, w, h]);
    }
  }
  return out;
}
