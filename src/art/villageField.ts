import { MAP_SIZE, PLAINS_SIZE, TILE_H, TILE_W } from '../config';
import { ORIGIN_Y, turnPoint } from '../iso';
import type { GameMap } from '../game/map';
import { isTownRoad, TOWN_LINKS } from '../game/townPlan';
import { XMAS } from '../game/xmasFlag';

/**
 * 넓힌 시작마을 바닥(2026-12-11 마을 넓히기 5A): 예전 46칸 들판 바닥 그림(디자인 세션 14, 방향마다 한 장)을 64칸 바닥 한 장으로 늘려 굽는다.
 * 새 그림 없이 예전 그림에서 떼어 붙인다(새 바닥 그림은 5D에 따로 그림, PM 결정 2):
 * 1. 예전 그림을 예전 땅 자리에 그대로 놓는다. 이제 안쪽이 된 두 변(x 46·y 46 쪽)의 가장자리 잔디 술은 잘라 낸다.
 * 2. 새 땅(x 또는 y가 46~63)은 예전 잔디밭 4×4칸 덩어리를 그 방향 그림에서 떼어 붙인다(덩어리마다 고르는 자리는 칸 해시).
 *    덩어리 가장자리 0.6칸은 투명하게 흐려 이웃 덩어리·예전 땅 끝과 섞는다(이음 선이 보이지 않게).
 * 3. 새 보행로('=', 출입 끝, 포탈)와 예전 길을 잇는 칸(TOWN_LINKS)은 예전 흙길에서 네 이웃(길·잔디)이 가장 닮은 칸을 떼어 칸마다 붙인다.
 *    그래서 길 가장자리의 흙과 잔디가 섞인 결이 이어진다. 공공 자리(시장·공원·쉼터·정원·새 광장)는 5D 그림이 오기 전까지 잔디다.
 * 4. 새 땅 맨 바깥 잔디 칸 바깥쪽에는 예전 그림의 같은 변 가장자리 칸 바깥 술(뒤쪽 변 3~4px)만 떼어 붙인다.
 * 칸 좌표로 정해 네 방향 그림에서 같은 자리를 떼므로 돌려도 같은 바닥이다. 크기 2048 × 1112(GPU 약 9.1MB), 여러 프레임에 나눠 굽는다(FloorBaker).
 */

const OLD = MAP_SIZE;
const N = PLAINS_SIZE;
/** 예전 그림·새 캔버스에서 월드 x = 0인 자리(그림 왼쪽 끝에서 px): 예전 46칸은 0, 64칸은 288 더 왼쪽까지 나간다 */
const OLD_CX = (OLD * TILE_W) / 2;
const NEW_CX = (N * TILE_W) / 2;
/** 새 땅 바탕색(잔디 덩어리 사이 틈에 비침, 예전 그림 잔디 평균색) */
const BASE = XMAS ? '#e6e9f3' : '#ba923b';
/** 잔디 덩어리 한 변(칸) */
const BLOCK = 4;
/** 칸을 오릴 때 사방으로 넓히는 양(칸, 약 1px): 이웃 칸과 겹쳐 틈이 생기지 않게 */
const SEAM = 0.05;
/** 맨 바깥 칸을 바깥쪽으로 넓히는 양(칸): 예전 그림 뒤쪽 변의 잔디 술(3~4px)까지 */
const FRINGE = 0.5;
/** 잔디 덩어리를 사방으로 넓혀 흐리는 양(칸) */
const FEATHER = 0.6;

let featherMask: HTMLCanvasElement | null = null;
/**
 * 잔디 덩어리 가면: (BLOCK + 2·FEATHER)칸 마름모, 가장자리 2·FEATHER칸에서 불투명 → 투명. 덩어리 마름모는 어느 방향에서나 같은 모양이라 하나만 만든다.
 */
function blockMask() {
  if (featherMask) return featherMask;
  const cells = BLOCK + FEATHER * 2;
  const w = Math.round(cells * TILE_W);
  const h = Math.round(cells * TILE_H);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const inner = (BLOCK - FEATHER * 2) / cells;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = Math.abs(x + 0.5 - w / 2) / (w / 2) + Math.abs(y + 0.5 - h / 2) / (h / 2);
      const t = Math.min(1, Math.max(0, (1 - u) / (1 - inner)));
      img.data[(x + y * w) * 4 + 3] = Math.round(255 * t * t * (3 - 2 * t));
    }
  }
  ctx.putImageData(img, 0, 0);
  featherMask = canvas;
  return canvas;
}

type Kind = 'road' | 'grass' | 'other';
interface Plan {
  /** 새 땅 칸 차례(앞뒤 정렬은 방향마다 따로) */
  roads: { x: number; y: number; src: { x: number; y: number } }[];
  /** 새 땅 잔디 덩어리: 붙일 자리(왼쪽 위 칸)와 떼어 올 예전 덩어리(왼쪽 위 칸) */
  blocks: { x: number; y: number; src: { x: number; y: number } }[];
  /** 새 땅 맨 바깥 잔디 칸과 떼어 올 예전 가장자리 칸, 바깥쪽 변 */
  rims: { x: number; y: number; src: { x: number; y: number }; side: 'x0' | 'y0' | 'x1' | 'y1' }[];
}

let cached: Plan | null = null;

/** 32비트 해시(칸 좌표) */
function hash(a: number, b: number, c: number) {
  let h = 0x51ed270b;
  for (const v of [a, b, c]) {
    h = Math.imul(h ^ (v | 0), 0x27d4eb2d);
    h ^= h >>> 15;
  }
  return h >>> 0;
}

/** 예전 땅 칸의 바닥 종류: 흙길(STONE_ROADS 타일), 잔디, 그 밖(광장·산길·건물 바닥·나무·소품) */
function oldKinds(map: GameMap) {
  const kinds: Kind[] = new Array(OLD * OLD).fill('grass');
  const set = (x: number, y: number, k: Kind) => {
    if (x >= 0 && y >= 0 && x < OLD && y < OLD) kinds[x + y * OLD] = k;
  };
  for (const [index, tile] of map.floorTiles) {
    const x = index % map.size;
    const y = Math.floor(index / map.size);
    set(x, y, tile === 61 || tile === 63 ? 'road' : 'other');
  }
  for (const { x, y } of map.reserved) set(x, y, 'other');
  for (const { x, y, w, d } of map.buildings) for (let j = y - 1; j <= y + d; j++) for (let i = x - 1; i <= x + w; i++) set(i, j, 'other');
  for (const { x, y } of [...map.trees, ...map.props]) set(x, y, 'other');
  return (x: number, y: number): Kind | 'out' => (x < 0 || y < 0 || x >= OLD || y >= OLD ? 'out' : kinds[x + y * OLD]);
}

const NEIGHBORS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
const DIAGONALS = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/** 칸마다 무엇을 어디서 떼어 올지(방향과 상관없음, 한 번만 셈) */
function planOf(map: GameMap): Plan {
  if (cached) return cached;
  const old = oldKinds(map);
  const links = new Set(TOWN_LINKS.map(({ x, y }) => x + y * N));
  /** 넓힌 맵 칸이 흙길인지(맵 밖은 길로 봄: 길이 맵 끝에서 잘린 모습) */
  const roadAt = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= N || y >= N) return true;
    if (x < OLD && y < OLD) return old(x, y) === 'road' || links.has(x + y * N);
    return isTownRoad(x, y);
  };

  // 떼어 올 예전 흙길 칸: 네 이웃이 모두 길·잔디이고, 여덟 이웃에 광장·건물·산길이 없고, 맵 끝이 아닌 칸
  const sources: { x: number; y: number; around: boolean[] }[] = [];
  for (let y = 1; y < OLD - 1; y++) {
    for (let x = 1; x < OLD - 1; x++) {
      if (old(x, y) !== 'road') continue;
      if ([...NEIGHBORS, ...DIAGONALS].some(([dx, dy]) => old(x + dx, y + dy) !== 'road' && old(x + dx, y + dy) !== 'grass')) continue;
      sources.push({ x, y, around: [...NEIGHBORS, ...DIAGONALS].map(([dx, dy]) => old(x + dx, y + dy) === 'road') });
    }
  }
  const roads: Plan['roads'] = [];
  const want = (x: number, y: number) => [...NEIGHBORS, ...DIAGONALS].map(([dx, dy]) => roadAt(x + dx, y + dy));
  const pickRoad = (x: number, y: number) => {
    const around = want(x, y);
    let best = Infinity;
    let picks: typeof sources = [];
    for (const s of sources) {
      let score = 0;
      for (let i = 0; i < 8; i++) if (s.around[i] !== around[i]) score += i < 4 ? 4 : 1;
      if (score < best) {
        best = score;
        picks = [s];
      } else if (score === best) picks.push(s);
    }
    const s = picks[hash(x, y, 1) % picks.length];
    return { x: s.x, y: s.y };
  };
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const fresh = x >= OLD || y >= OLD;
      if (fresh ? isTownRoad(x, y) : links.has(x + y * N)) roads.push({ x, y, src: pickRoad(x, y) });
    }
  }

  // 잔디 덩어리: 덩어리와 그 둘레 한 칸이 모두 잔디인 예전 4×4칸
  const grassBlocks: { x: number; y: number }[] = [];
  for (let y = 1; y + BLOCK < OLD - 1; y++) {
    for (let x = 1; x + BLOCK < OLD - 1; x++) {
      let ok = true;
      for (let j = -1; j <= BLOCK && ok; j++) for (let i = -1; i <= BLOCK && ok; i++) ok = old(x + i, y + j) === 'grass';
      if (ok) grassBlocks.push({ x, y });
    }
  }
  const blocks: Plan['blocks'] = [];
  // 새 땅을 덮는 덩어리 격자(46에 맞춰 x·y 46, 50, ... 과 42, 38, ...)
  for (let by = OLD - BLOCK * Math.ceil(OLD / BLOCK); by < N; by += BLOCK) {
    for (let bx = OLD - BLOCK * Math.ceil(OLD / BLOCK); bx < N; bx += BLOCK) {
      if (bx + BLOCK <= 0 || by + BLOCK <= 0) continue;
      if (bx + BLOCK <= OLD && by + BLOCK <= OLD) continue;
      blocks.push({ x: bx, y: by, src: grassBlocks[hash(bx, by, 2) % grassBlocks.length] });
    }
  }

  // 맨 바깥 잔디 칸: 같은 변의 예전 가장자리 잔디 칸(이웃도 잔디)
  const edgeSources = (side: 'x0' | 'y0' | 'x1' | 'y1') => {
    const out: { x: number; y: number }[] = [];
    for (let k = 2; k < OLD - 2; k++) {
      const [x, y] = side === 'x0' ? [0, k] : side === 'y0' ? [k, 0] : side === 'x1' ? [OLD - 1, k] : [k, OLD - 1];
      const along = side === 'x0' || side === 'x1' ? [0, 1] : [1, 0];
      if ([-2, -1, 0, 1, 2].every((t) => old(x + along[0] * t, y + along[1] * t) === 'grass')) out.push({ x, y });
    }
    return out;
  };
  const rims: Plan['rims'] = [];
  const rimSides: Record<string, { x: number; y: number }[]> = { x0: edgeSources('x0'), y0: edgeSources('y0'), x1: edgeSources('x1'), y1: edgeSources('y1') };
  for (let k = 0; k < N; k++) {
    const cells: [number, number, 'x0' | 'y0' | 'x1' | 'y1'][] = [
      [k, 0, 'y0'],
      [0, k, 'x0'],
      [N - 1, k, 'x1'],
      [k, N - 1, 'y1'],
    ];
    for (const [x, y, side] of cells) {
      if (x < OLD && y < OLD) continue;
      if (roadAt(x, y)) continue;
      const list = rimSides[side];
      if (list.length) rims.push({ x, y, side, src: list[hash(x, y, 3) % list.length] });
    }
  }
  cached = { roads, blocks, rims };
  return cached;
}

/**
 * 방향 r의 넓힌 바닥을 굽는다. image는 그 방향 예전 바닥 그림(1472 × 824), map은 넓힌 시작마을 맵 자료.
 * 조금씩 그리고 멈춘다(FloorBaker가 프레임 예산 안에서 돌림).
 */
export function* paintVillageField(image: CanvasImageSource, r: number, map: GameMap): Generator<void, HTMLCanvasElement, void> {
  const plan = planOf(map);
  const canvas = document.createElement('canvas');
  canvas.width = N * TILE_W;
  canvas.height = ORIGIN_Y + N * TILE_H + 16;
  const ctx = canvas.getContext('2d')!;
  /** 월드의 이어진 점(넓힌 맵) → 새 캔버스 px */
  const at = (gx: number, gy: number) => {
    const v = turnPoint(gx, gy, r, N);
    return { x: NEW_CX + ((v.x - v.y) * TILE_W) / 2, y: ORIGIN_Y + ((v.x + v.y) * TILE_H) / 2 };
  };
  /** 월드의 이어진 점(예전 맵) → 예전 그림 px */
  const src = (gx: number, gy: number) => {
    const v = turnPoint(gx, gy, r, OLD);
    return { x: OLD_CX + ((v.x - v.y) * TILE_W) / 2, y: ORIGIN_Y + ((v.x + v.y) * TILE_H) / 2 };
  };
  const path = (points: [number, number][]) => {
    ctx.beginPath();
    points.forEach(([gx, gy], i) => {
      const p = at(gx, gy);
      if (i) ctx.lineTo(p.x, p.y);
      else ctx.moveTo(p.x, p.y);
    });
    ctx.closePath();
  };
  /**
   * 예전 사각형(칸 sx0..sx1 × sy0..sy1)을 새 자리(왼쪽 위 칸 dx, dy)로 떼어 붙인다. 오리는 모양은 새 자리 사각형을 변마다 grow만큼 넓힌 것
   * (−x, −y, +x, +y 변 차례). 같은 방향 그림끼리라 옮기기만 하면 된다.
   */
  const transplant = (sx: number, sy: number, w: number, d: number, dx: number, dy: number, grow: readonly [number, number, number, number]) => {
    const [gl, gt, gr, gb] = grow;
    const corners: [number, number][] = [
      [dx - gl, dy - gt],
      [dx + w + gr, dy - gt],
      [dx + w + gr, dy + d + gb],
      [dx - gl, dy + d + gb],
    ];
    const pts = corners.map(([gx, gy]) => at(gx, gy));
    const a = at(dx + w / 2, dy + d / 2);
    const b = src(sx + w / 2, sy + d / 2);
    const left = Math.floor(Math.min(...pts.map((p) => p.x))) - 1;
    const top = Math.floor(Math.min(...pts.map((p) => p.y))) - 1;
    const right = Math.ceil(Math.max(...pts.map((p) => p.x))) + 1;
    const bottom = Math.ceil(Math.max(...pts.map((p) => p.y))) + 1;
    ctx.save();
    path(corners);
    ctx.clip();
    ctx.drawImage(image, left - a.x + b.x, top - a.y + b.y, right - left, bottom - top, left, top, right - left, bottom - top);
    ctx.restore();
  };
  /** 화면 뒤(보기 x + y가 작은 칸)부터 */
  const order = <T extends { x: number; y: number }>(list: readonly T[], w = 1) =>
    [...list].sort((p, q) => {
      const a = turnPoint(p.x + w / 2, p.y + w / 2, r, N);
      const b = turnPoint(q.x + w / 2, q.y + w / 2, r, N);
      return a.x + a.y - (b.x + b.y);
    });

  // 0. 맵 전체 바탕색(그림 이음 자리의 반투명 픽셀 아래로 배경 그림이 비치지 않게)
  path([
    [0, 0],
    [N, 0],
    [N, N],
    [0, N],
  ]);
  ctx.fillStyle = BASE;
  ctx.fill();

  // 1. 예전 그림: 맵 끝으로 남은 두 변(x 0·y 0 쪽)은 잔디 술까지, 안쪽이 된 두 변은 칸 끝에서 자른다.
  ctx.save();
  path([
    [-FRINGE, -FRINGE],
    [OLD, -FRINGE],
    [OLD, OLD],
    [-FRINGE, OLD],
  ]);
  ctx.clip();
  const o = at(OLD / 2, OLD / 2);
  const s = src(OLD / 2, OLD / 2);
  ctx.drawImage(image, o.x - s.x, o.y - s.y);
  ctx.restore();
  yield;

  // 2. 흐린 잔디 덩어리(새 땅 모양을 예전 땅 쪽으로 FEATHER만큼 넓혀 오림: 예전 땅 끝과 섞임)
  ctx.save();
  path([
    [OLD - FEATHER, 0],
    [N, 0],
    [N, N],
    [0, N],
    [0, OLD - FEATHER],
    [OLD - FEATHER, OLD - FEATHER],
  ]);
  ctx.clip();
  const mask = blockMask();
  const piece = document.createElement('canvas');
  piece.width = mask.width;
  piece.height = mask.height;
  const pc = piece.getContext('2d')!;
  let count = 0;
  for (const block of order(plan.blocks, BLOCK)) {
    const a = at(block.x + BLOCK / 2, block.y + BLOCK / 2);
    const b = src(block.src.x + BLOCK / 2, block.src.y + BLOCK / 2);
    pc.globalCompositeOperation = 'copy';
    pc.drawImage(image, Math.round(b.x - mask.width / 2), Math.round(b.y - mask.height / 2), mask.width, mask.height, 0, 0, mask.width, mask.height);
    pc.globalCompositeOperation = 'destination-in';
    pc.drawImage(mask, 0, 0);
    ctx.drawImage(piece, Math.round(a.x - mask.width / 2), Math.round(a.y - mask.height / 2));
    if (++count % 24 === 0) yield;
  }
  ctx.restore();
  yield;

  // 3. 흙길(새 보행로와 잇는 칸)
  count = 0;
  for (const road of order(plan.roads)) {
    transplant(road.src.x, road.src.y, 1, 1, road.x, road.y, [SEAM, SEAM, SEAM, SEAM]);
    if (++count % 48 === 0) yield;
  }

  // 4. 맨 바깥 잔디 칸 바깥쪽 술(칸 안은 그대로 두고 맵 밖 띠만)
  for (const rim of order(plan.rims)) {
    const { x, y, side } = rim;
    const strip: [number, number][] =
      side === 'y0'
        ? [[x, -FRINGE], [x + 1, -FRINGE], [x + 1, 0], [x, 0]]
        : side === 'x0'
          ? [[-FRINGE, y], [0, y], [0, y + 1], [-FRINGE, y + 1]]
          : side === 'x1'
            ? [[N, y], [N + FRINGE, y], [N + FRINGE, y + 1], [N, y + 1]]
            : [[x, N], [x + 1, N], [x + 1, N + FRINGE], [x, N + FRINGE]];
    const a = at(x + 0.5, y + 0.5);
    const b = src(rim.src.x + 0.5, rim.src.y + 0.5);
    ctx.save();
    path(strip);
    ctx.clip();
    ctx.drawImage(image, Math.round(b.x - 40), Math.round(b.y - 30), 80, 60, Math.round(a.x - 40), Math.round(a.y - 30), 80, 60);
    ctx.restore();
  }
  return canvas;
}
