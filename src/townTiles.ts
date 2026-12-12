import { viewDir } from './iso';

/**
 * 시작마을 B2 바닥 타일(2026-12-12, 꾸미기 아이템 목록 docs/balance/ITS_NPC_DESIGN/TOWN_DECOR_ITEMS_B2_1212.md 1절, 처음부터 무제한).
 * 보도블록·판석·꽃밭 바닥·경계석 길이고, 크리스마스 동안 시작마을에서는 눈 판으로 보인다(공원 타일과 같은 규칙).
 * 그림 room/room-tiles-town.png는 art-source/town-b2/floor/town_tiles.py(커밋 안 함)가 시작마을 B2 바닥 굽기(bake_b2.py)와 같은 무늬로 만든다.
 * - 공원 타일(src/parkTiles.ts)과 같은 방식: 재질·철마다 화면 축으로 192 × 96px마다 되풀이되는 무늬에서, 칸이 화면에 놓이는 자리를 잘라 낸 그림이다.
 *   보기 칸 (vx, vy)로 a = (vx − vy) mod 12, b = (vx + vy) mod 12(홀짝이 같음) → 72가지. 돌린 보기에서도 좌우로 뒤집지 않는다.
 *   그래서 이웃 칸끼리, 그리고 같은 무늬로 구운 시작마을 바닥(village/ground-field*)의 보도블록·판석·꽃밭과 이음매 없이 이어진다.
 * - 경계석 길: 보도블록 칸의 한 변을 따라 경계석 띠(바닥 굽기의 연석과 같은 그림)를 그린다. 변은 월드에 묶여 있다(제가 정한 것).
 *   kerb_a 월드 +x 변(회전 0에서 오른쪽 아래 변, ↗ 방향 선), kerb_b +y 변(왼쪽 아래, ↘), kerb_c −x 변(왼쪽 위, ↗), kerb_d −y 변(오른쪽 위, ↘).
 *   R로 a → b → c → d 차례로 바뀐다(TOWN_TILE_NEXT). 인벤토리에는 a·b만 낸다. 화면을 돌리면 그 변이 보이는 화면 변의 그림을 고른다(돌린 보기에서 ↗·↘가 서로 바뀜).
 * - 시트: 24열 × 42줄(칸 34 × 19, 가로 35px·세로 20px 간격). 묶음마다 3줄(72칸).
 *   묶음 0·1 보도블록 평소·눈, 2·3 판석, 4·5 꽃밭, 6 + 화면 변 × 2 + 철 = 경계석 길(화면 변 0 오른쪽 아래, 1 왼쪽 아래, 2 왼쪽 위, 3 오른쪽 위).
 * - 프레임은 처음 쓰는 것만 단다(addFrameOnce, 1008칸을 미리 달지 않음). 그리는 그림 수는 늘지 않는다.
 */

export const TOWN_TILE_SHEET = 'room/room-tiles-town' as const;

type Frame = readonly [number, number, number, number, number, number, number, number];

/** 블록 id → 무늬 묶음(평소 판). 경계석 길은 월드 변 차례(0 +x, 1 +y, 2 −x, 3 −y) */
const PLAIN = { rd_tile_town_block: 0, rd_tile_town_slab: 2, rd_tile_town_flowerbed: 4 } as const;
const KERB = { rd_tile_town_kerb_a: [1, 0], rd_tile_town_kerb_b: [0, 1], rd_tile_town_kerb_c: [-1, 0], rd_tile_town_kerb_d: [0, -1] } as const;
const isPlain = (id: string): id is keyof typeof PLAIN => id in PLAIN;
const isKerb = (id: string): id is keyof typeof KERB => id in KERB;

/** 화면 자리 (a, b) 72가지의 차례(town_tiles.py VARIANTS와 같음) */
const VARIANTS: readonly (readonly [number, number])[] = (() => {
  const out: [number, number][] = [];
  for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) if ((a - b) % 2 === 0) out.push([a, b]);
  return out;
})();
const VARIANT_INDEX = new Map(VARIANTS.map(([a, b], k) => [a * 12 + b, k]));

const frameAt = (group: number, k: number): Frame => [(k % 24) * 35, (group * 3 + Math.floor(k / 24)) * 20, 34, 19, 17, 10, 1, 1];

/** 화면 변 차례(화면 방향 (dx, dy) → 0 +x, 1 +y, 2 −x, 3 −y) */
const viewEdge = (dx: number, dy: number) => (dx > 0 ? 0 : dy > 0 ? 1 : dx < 0 ? 2 : 3);

/** 블록 정의(blocks.ts BLOCKS에 합침). 이름은 기획 문서 그대로(철과 상관없는 이름). frame은 인벤토리 그림(회전 0, 평소 판) */
const townTile = (name: string, group: number) => ({ name, solid: false, top: 0, art: { kind: 'ftile', sheet: TOWN_TILE_SHEET, frame: frameAt(group, 0) } }) as const;
export const TOWN_TILE_BLOCKS = {
  rd_tile_town_block: townTile('보도블록', 0),
  rd_tile_town_slab: townTile('판석', 2),
  rd_tile_town_kerb_a: townTile('경계석 길 ↗', 6),
  rd_tile_town_kerb_b: townTile('경계석 길 ↘', 8),
  rd_tile_town_kerb_c: townTile('경계석 길 ↗', 10),
  rd_tile_town_kerb_d: townTile('경계석 길 ↘', 12),
  rd_tile_town_flowerbed: townTile('꽃밭 바닥', 4),
};
/** 인벤토리 타일 탭 맨 뒤(공원 타일 다음)에 내는 차례 */
export const TOWN_TILE_TAB = ['rd_tile_town_block', 'rd_tile_town_slab', 'rd_tile_town_kerb_a', 'rd_tile_town_kerb_b', 'rd_tile_town_flowerbed'] as const;
/** R 돌리기: 경계석 변을 월드 +x → +y → −x → −y 차례로 */
export const TOWN_TILE_NEXT: Readonly<Record<string, string>> = {
  rd_tile_town_kerb_a: 'rd_tile_town_kerb_b',
  rd_tile_town_kerb_b: 'rd_tile_town_kerb_c',
  rd_tile_town_kerb_c: 'rd_tile_town_kerb_d',
  rd_tile_town_kerb_d: 'rd_tile_town_kerb_a',
};

const mod = (v: number, n: number) => ((v % n) + n) % n;

/** 보기 칸 (vx, vy)에 놓인 시작마을 B2 타일의 프레임 이름과 프레임(지금 보기 회전 기준). snow면 눈 판. 이 타일이 아니면 null */
export function townTileFrame(id: string, vx: number, vy: number, snow: boolean): { name: string; frame: Frame } | null {
  let group: number;
  if (isPlain(id)) group = PLAIN[id];
  else if (isKerb(id)) {
    const [dx, dy] = KERB[id];
    const v = viewDir(dx, dy);
    group = 6 + viewEdge(v.dx, v.dy) * 2;
  } else return null;
  group += snow ? 1 : 0;
  const k = VARIANT_INDEX.get(mod(vx - vy, 12) * 12 + mod(vx + vy, 12))!;
  return { name: `town:${group}:${k}`, frame: frameAt(group, k) };
}

/** 텍스처에 그 이름의 프레임이 없으면 단다(처음 쓸 때 한 번). Phaser 텍스처를 받는다. */
export function addFrameOnce(
  texture: { has(name: string): boolean; add(name: string, source: number, x: number, y: number, w: number, h: number): unknown },
  name: string,
  frame: readonly number[],
) {
  if (!texture.has(name)) texture.add(name, 0, frame[0], frame[1], frame[2], frame[3]);
}
