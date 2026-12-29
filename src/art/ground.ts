import { TILE_H, TILE_W } from '../config';
import { Terrain, type GameMap } from '../game/map';
import { ORIGIN_X, ORIGIN_Y, projectView, turnPoint } from '../iso';
import { hash2 } from './pixels';
import { sprite } from './sprites';

/** tiles.png는 32×32 칸이 가로 11개씩 놓인 그림이다. */
export const TILE_CELL = 32;
const COLUMNS = 11;

/** 꽃과 바위 타일은 블록 윗면 위에 놓이도록 그려져 있어 그만큼 올려 그린다. */
export const DECOR_LIFT = 8;

/** 연못에 까는 물 타일. 잔잔한 타일을 여러 번 넣어 파도가 가끔만 보이게 한다. */
const WATER_TILES = [93, 93, 93, 93, 92, 94, 95, 88];

/** 맵 앞쪽 가장자리 아래로 드러나는 블록 옆면의 높이 (아트 픽셀) */
const BLOCK_SIDE = 8;

/** 한 변이 size칸인 맵이 차지하는 월드 범위. 기본 크기 맵은 왼쪽 끝이 0이고, 넓은 맵은 왼쪽으로 더 나간다. */
export function worldRect(size: number) {
  return { left: ORIGIN_X - (size * TILE_W) / 2, width: size * TILE_W, height: ORIGIN_Y + size * TILE_H + BLOCK_SIDE * 2 };
}

/**
 * 맵 앞쪽 두 변(왼쪽 아래·오른쪽 아래) 아래로 보이는 블록 옆면을 바닥 그림에서 지운다(2026-12-03, 맵 바깥에 풍경 그림이 이어지는 맵:
 * 떠 있는 판처럼 보이지 않게, mapBackdrop.ts). 윗면 마름모(격자 꼭짓점 넷)는 그대로 두고, 그 아래를 투명하게 한다.
 * inset(px)만큼 안쪽부터 지운다: 바깥 그림이 같은 무늬로 이어지는 맵은 변에 남는 옆면 점까지 지운다.
 * 자를 자리는 보기 좌표로 셈한다: 지금 보는 방향(gridToWorld)으로 셈하면 미리 굽는 다른 방향 그림의 한쪽 옆면이 남는다.
 */
export function trimGroundSides(canvas: HTMLCanvasElement, size: number, inset = 0) {
  const rect = worldRect(size);
  const ctx = canvas.getContext('2d')!;
  const at = (gx: number, gy: number) => {
    const p = projectView(gx, gy);
    return { x: p.x - rect.left, y: p.y - inset };
  };
  const left = at(0, size);
  const bottom = at(size, size);
  const right = at(size, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.moveTo(0, left.y);
  ctx.lineTo(left.x, left.y);
  ctx.lineTo(bottom.x, bottom.y);
  ctx.lineTo(right.x, right.y);
  ctx.lineTo(canvas.width, right.y);
  ctx.lineTo(canvas.width, canvas.height);
  ctx.lineTo(0, canvas.height);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** 같은 칸에는 항상 같은 타일이 나오도록 좌표로 고른다. */
function pick(tiles: number[], x: number, y: number) {
  return tiles[Math.floor(hash2(x, y) * tiles.length)];
}

/**
 * 지형 전체를 큰 이미지 한 장으로 그린다. 타일마다 스프라이트를 만들지 않아 가볍다.
 * 뒤쪽 칸부터 그려서 앞 칸이 뒤 칸의 옆면을 덮게 한다. 물 타일은 블록보다 얇아서
 * 같은 높이에 그리면 바닥보다 낮은 연못처럼 보인다.
 */
/**
 * deco: 모험 맵 새 바닥 아틀라스(2026-11-20). 땅 칸에 decoTiles 번호가 있으면 아틀라스 그 칸(32 × 32, tiles.png와 같은 모양)을 같은 자리에 그린다.
 * 물 칸과 번호 없는 칸은 지금처럼 tiles.png. 뒤 칸부터 한 번에 그리는 차례는 그대로다(앞 칸이 뒤 칸 옆면을 덮음).
 * deco.water가 있으면 물 칸은 그 그림(그 지역 밝기를 구운 tiles.png 사본, 2026-11-22)에서 같은 타일 번호로 그린다.
 */
export function paintGround(
  map: GameMap,
  deco?: { image: CanvasImageSource; tiles: { x: number; y: number }[]; water?: CanvasImageSource },
  r = 0,
  /** 칠한 뒤 픽셀을 다시 읽을 그림이면 true(CPU 쪽 캔버스) */
  readBack = false,
): HTMLCanvasElement {
  const steps = paintTileRows(map, deco, r, readBack);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

/** 큰 맵에서 칸 그림을 읽어 오기 전에 여러 프레임에 나누어 그린다. */
export function* paintTileRows(
  map: GameMap,
  deco: Parameters<typeof paintGround>[1],
  r: number,
  readBack: boolean,
): Generator<void, HTMLCanvasElement, void> {
  const { size } = map;
  // r: 이 보기 회전으로 그린다(2026-12-06 작업장 Q/E). 보기 칸을 뒤에서 앞으로 돌며 그 칸의 월드 칸을 그린다. 회전 0이면 예전과 같은 차례·자리다.
  const back = (4 - r) % 4;
  const rect = worldRect(size);
  const canvas = document.createElement('canvas');
  canvas.width = rect.width;
  canvas.height = rect.height;
  const context = canvas.getContext('2d', readBack ? { willReadFrequently: true } : undefined)!;
  const sheet = sprite('tiles');
  const waterSheet = deco?.water ?? sheet;

  const draw = (tile: number, left: number, top: number, from: CanvasImageSource = sheet) => {
    const sx = (tile % COLUMNS) * TILE_CELL;
    const sy = Math.floor(tile / COLUMNS) * TILE_CELL;
    context.drawImage(from, sx, sy, TILE_CELL, TILE_CELL, left, top, TILE_CELL, TILE_CELL);
  };

  for (let vy = 0; vy < size; vy++) {
    for (let vx = 0; vx < size; vx++) {
      const { x, y } = r ? turnPoint(vx, vy, back, size - 1) : { x: vx, y: vy };
      const index = x + y * size;
      if (map.terrain[index] === Terrain.Void) continue;
      const water = map.terrain[index] === Terrain.Water;
      const corner = projectView(vx, vy);
      const left = corner.x - TILE_CELL / 2 - rect.left;
      const top = corner.y - map.floorTop;
      const dt = deco && !water ? map.decoTiles.get(index) : undefined;
      const dr = dt !== undefined ? deco!.tiles[dt] : undefined;
      if (dr) {
        context.drawImage(deco!.image, dr.x, dr.y, TILE_CELL, TILE_CELL, left, top, TILE_CELL, TILE_CELL);
        continue;
      }
      // 건물 안처럼 바닥 타일이 없는 맵은 바닥을 따로 그린다.
      const tile = map.floorTiles.get(index) ?? pick(water ? WATER_TILES : map.floor, x, y);
      if (tile !== undefined) draw(tile, left, top, water ? waterSheet : sheet);
      const decal = map.decals.get(index);
      if (decal !== undefined) draw(decal, left, top - DECOR_LIFT);
    }
    if (size >= 100 && vy % 10 === 9) yield;
  }
  return canvas;
}

/** 바닥 그림 앞 두 옆면의 두께로 잡는 값(px, 그림은 8~10px. 도는 애니메이션에서 조금 넉넉하게) */
const GROUND_EDGE = 16;

type Corner = { x: number; y: number };

/**
 * 도는 애니메이션(turnMotion.ts 'pieces', 2026-12-06 작업장 Q/E): paintGround 그림(원점 0,0, 왼쪽 끝이 left)을 윗면 마름모와 앞 두 옆면으로 나눈다.
 * 돌린 방향 그림도 보기 좌표로 칠해 같은 조각이다.
 */
export function groundPieces(size: number, left: number): { corners: readonly [Corner, Corner, Corner, Corner]; rig: 'flat' | readonly [Corner, Corner] }[] {
  const at = (vx: number, vy: number) => {
    const p = projectView(vx, vy);
    return { x: p.x - left, y: p.y };
  };
  const top = at(0, 0);
  const l = at(0, size);
  const r = at(size, 0);
  const b = at(size, size);
  const down = (p: Corner) => ({ x: p.x, y: p.y + GROUND_EDGE });
  return [
    { corners: [top, l, r, b], rig: 'flat' },
    { corners: [l, down(l), b, down(b)], rig: [l, b] },
    { corners: [b, down(b), r, down(r)], rig: [b, r] },
  ];
}
