/**
 * 시작마을 들판 바닥 타일(2026-12-04, 사용자 "지금 마을을 모래빛 타일, 잔디로 꾸몄으니깐, 사람들이 해당 타일로 마을을 꾸밀 수 있게 타일로도 있어야 된다").
 * 디자인 세션 14 5·6판 들판 바닥(public/sprites/village/ground-field*.webp)과 같은 색·같은 잔무늬로 그린 바닥 타일 넷이다(roomUse.ts rd_tile_field_*).
 * 그림 room/room-tiles-field.png는 art-source/field-tiles/make.py(커밋 안 함)가 만든다: 칸 34 × 19, 가로 35px·세로 20px 간격, 4열 × 7줄.
 * - 흙 셋(모래빛·자갈 섞인·숲길): 무늬만 다른 넷 가운데 놓인 칸 자리 해시로 하나. 같은 그림이 칸마다 되풀이되어 보이지 않게.
 * - 들판 잔디: 들판 바닥의 잔디 밝기는 여러 칸 크기 얼룩(잡음 n)을 따라 바뀐다. 놓인 칸 가운데에서 바닥 그림과 같은 식으로 n을 구해
 *   밝기 네 단계 가운데 가까운 것을 고르고(그래서 주변 잔디와 톤이 같다), 무늬 둘은 칸 자리 해시로 고른다.
 *   크리스마스 동안 시작마을에서는 서리 판(바닥 -snow 판과 같은 섞기) 줄을 쓴다.
 * 고른 프레임은 칸 자리로만 정해져 모든 사람 화면에서 같다. 그리는 그림 수와 텍스처는 늘지 않는다(한 시트의 프레임만 바꿈).
 */

export const FIELD_TILE_SHEET = 'room/room-tiles-field' as const;

type Frame = readonly [number, number, number, number, number, number, number, number];
const frameAt = (col: number, row: number): Frame => [col * 35, row * 20, 34, 19, 17, 10, 1, 1];

/** 블록 id → 시트 줄(흙은 그 줄의 네 무늬, 잔디는 줄 3·4(서리 5·6)의 밝기 열) */
const ROWS = { rd_tile_field_sand: 0, rd_tile_field_gravel: 1, rd_tile_field_trail: 2, rd_tile_field_grass: 3 } as const;
type FieldTileId = keyof typeof ROWS;
const isFieldTile = (id: string): id is FieldTileId => id in ROWS;

/** 인벤토리 그림과 대표 프레임(roomUse.ts 블록 정의) */
export const FIELD_TILE_ICON: Readonly<Record<FieldTileId, Frame>> = {
  rd_tile_field_sand: frameAt(0, 0),
  rd_tile_field_gravel: frameAt(0, 1),
  rd_tile_field_trail: frameAt(0, 2),
  rd_tile_field_grass: frameAt(2, 3),
};

// 들판 바닥 그림을 만든 식(art-source/xmas/final/src/fieldGround.js hash·smooth)을 그대로 옮김. 바닥과 같은 자리에서 같은 값을 내야 한다.
function hash(a: number, b: number, c = 0) {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function smooth(x: number, y: number, seed: number) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const v = (a: number, b: number) => hash(a, b, seed);
  return (v(x0, y0) * (1 - sx) + v(x0 + 1, y0) * sx) * (1 - sy) + (v(x0, y0 + 1) * (1 - sx) + v(x0 + 1, y0 + 1) * sx) * sy;
}
/** 잔디 밝기 단계(시트 열)의 n: make.py TONES와 같다 */
const TONES = [0.34, 0.45, 0.55, 0.66];

/** 블록 정의(blocks.ts BLOCKS에 합침). 이름과 자갈·숲길 두 가지는 코드 세션 13이 정함. frame은 인벤토리 그림 */
const fieldTile = (name: string, id: FieldTileId) => ({ name, solid: false, top: 0, art: { kind: 'ftile', sheet: FIELD_TILE_SHEET, frame: FIELD_TILE_ICON[id] } }) as const;
export const FIELD_BLOCKS = {
  rd_tile_field_sand: fieldTile('모래빛 흙', 'rd_tile_field_sand'),
  rd_tile_field_gravel: fieldTile('자갈 섞인 흙', 'rd_tile_field_gravel'),
  rd_tile_field_trail: fieldTile('숲길 흙', 'rd_tile_field_trail'),
  rd_tile_field_grass: fieldTile('들판 잔디', 'rd_tile_field_grass'),
};
/** 인벤토리 타일 탭 맨 뒤에 내는 차례 */
export const FIELD_TILE_TAB = ['rd_tile_field_sand', 'rd_tile_field_gravel', 'rd_tile_field_trail', 'rd_tile_field_grass'] as const;

/** 칸 자리 해시(무늬 고르기, 0 ~ 1) */
const pick = (x: number, y: number, k: number) => hash(x * 7 + 3, y * 13 + 5, k);

/** 그 칸에 놓인 들판 타일의 프레임 이름과 프레임. 들판 타일이 아니면 null */
export function fieldTileFrame(id: string, x: number, y: number, frost: boolean): { name: string; frame: Frame } | null {
  if (!isFieldTile(id)) return null;
  if (id !== 'rd_tile_field_grass') {
    const col = Math.floor(pick(x, y, 71) * 4);
    return { name: `${id}:${col}`, frame: frameAt(col, ROWS[id]) };
  }
  const gx = x + 0.5;
  const gy = y + 0.5;
  const n = smooth(gx / 3.1, gy / 3.1, 11) * 0.6 + smooth(gx / 1.2, gy / 1.2, 12) * 0.4;
  let col = 0;
  for (let i = 1; i < TONES.length; i++) if (Math.abs(TONES[i] - n) < Math.abs(TONES[col] - n)) col = i;
  const row = 3 + (frost ? 2 : 0) + (pick(x, y, 73) < 0.5 ? 0 : 1);
  return { name: `${id}:${col}:${row}`, frame: frameAt(col, row) };
}

/** 시트에 달 프레임 전부(이름, [x, y, w, h]) */
export function fieldTileFrames(): [string, number, number, number, number][] {
  const out: [string, number, number, number, number][] = [];
  for (const id of Object.keys(ROWS) as FieldTileId[]) {
    if (id !== 'rd_tile_field_grass') {
      for (let col = 0; col < 4; col++) out.push([`${id}:${col}`, col * 35, ROWS[id] * 20, 34, 19]);
      continue;
    }
    for (let row = 3; row < 7; row++) for (let col = 0; col < 4; col++) out.push([`${id}:${col}:${row}`, col * 35, row * 20, 34, 19]);
  }
  return out;
}
