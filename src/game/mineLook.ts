import { clamp01, hash2, Pixels, shade, type Color } from '../art/pixels';
import { worldRect } from '../art/ground';
import { TILE_H, TILE_W } from '../config';
import { gridToWorld, projectView, viewCell } from '../iso';
import type { MineRun } from '../net/mine';

/**
 * 광산 한 층의 겉모습(2026-12-25): 바닥 한 장 칠하기, 꾸밈 놓을 칸 고르기, 벽 칸 나누기.
 * 층 모양은 서버가 정한 그대로이고 여기서는 그림만 정한다. 꾸밈은 층 번호와 모양으로만 골라 새로고침해도 같은 자리에 선다.
 * 좌표는 층 안의 칸 번호이고, 맵에 놓을 때 at만큼 더한다.
 */
export interface Tone {
  /** 바닥 돌, 벽 바위에 곱하는 색, 무른 바위에 곱하는 색, 속이 찬 벽 윗면, 등불 빛 */
  floor: Color;
  wall: Color;
  rock: Color;
  deep: Color;
  lamp: Color;
}
const TONES: Record<string, Tone> = {
  brown: { floor: 0x86694f, wall: 0xc9a27c, rock: 0xf0d2ac, deep: 0x1d140d, lamp: 0xffcf8a },
  red: { floor: 0x8a5344, wall: 0xcf8468, rock: 0xf0b8a0, deep: 0x200f0b, lamp: 0xffb878 },
  blue: { floor: 0x566a86, wall: 0x8ea8d0, rock: 0xc4d6f0, deep: 0x0d131f, lamp: 0xffdca8 },
};
export const toneOf = (tone: string) => TONES[tone] ?? TONES.brown;

export type PropKind = 'stalag' | 'stalagS' | 'barrel' | 'sacks' | 'mush' | 'crystal' | 'post' | 'cart' | 'bed' | 'table' | 'sign';
export interface Prop {
  kind: PropKind;
  x: number;
  y: number;
  solid: boolean;
  flip: boolean;
}
/** 굴 받침틀: 두 칸 폭의 길목을 가로지른다. (x, y)는 격자 꼭짓점, alongY면 y 쪽으로 걸친다 */
export interface Frame {
  x: number;
  y: number;
  alongY: boolean;
}
export interface Dressing {
  props: Prop[];
  frames: Frame[];
  rails: { x: number; y: number; alongY: boolean }[];
}

const RING = [
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
] as const;

export const isFloor = (run: MineRun, x: number, y: number) => run.layout.rows[y]?.[x] === '.';

/** 쉬는 곳에 놓는 것(방 모양 12×9, 서버 mine_chunks의 rest). 그 칸이 바닥이 아니면 놓지 않는다 */
const REST_PROPS: readonly [PropKind, number, number, boolean?][] = [
  ['barrel', 1, 1],
  ['sign', 4, 1],
  ['sacks', 6, 1],
  ['barrel', 7, 1, true],
  ['table', 7, 5],
  ['bed', 9, 5],
  ['bed', 9, 7, true],
  ['sacks', 1, 4],
  ['mush', 1, 7],
  ['mush', 10, 1],
  ['post', 4, 7],
];

const cache = new WeakMap<object, Dressing>();

/** 이 층의 꾸밈. 막는 것은 길을 끊지 않는 칸에만, 바위·광맥·몬스터·드나드는 칸에서 떨어져 놓는다 */
export function dressing(run: MineRun): Dressing {
  const had = cache.get(run.layout);
  if (had) return had;
  const made = run.layout.rest ? restDressing(run) : floorDressing(run);
  cache.set(run.layout, made);
  return made;
}

function restDressing(run: MineRun): Dressing {
  const { start, shaft, fire, lift } = run.layout;
  const keep = [start, shaft, fire, lift];
  const props = REST_PROPS.filter(([, x, y]) => isFloor(run, x, y) && !keep.some((p) => p && p[0] === x && p[1] === y)).map(
    ([kind, x, y, flip]) => ({ kind, x, y, solid: kind !== 'mush', flip: flip === true }),
  );
  return { props, frames: [], rails: [] };
}

function floorDressing(run: MineRun): Dressing {
  const { w, h, start, shaft, tone } = run.layout;
  const seed = run.floor * 131 + start[0] * 7 + start[1] * 3 + run.nodes.length * 17;
  const roll = (x: number, y: number, k: number) => hash2(x * 13 + seed + k * 101, y * 29 + seed * 3 + k);
  const node = new Set(run.nodes.map((n) => n.x + n.y * w));
  const busy = new Set(run.mobs.map((m) => m.x + m.y * w));
  const taken = new Set<number>();
  const far = (x: number, y: number, p: readonly [number, number] | null, d: number) => !p || Math.max(Math.abs(p[0] - x), Math.abs(p[1] - y)) > d;
  const open = (x: number, y: number) => isFloor(run, x, y) && !taken.has(x + y * w);

  // 레일: 바위가 없는 가장 긴 곧은 길 하나(네 칸 이상, 아홉 칸까지)
  let best: { x: number; y: number; alongY: boolean; n: number } | null = null;
  for (const alongY of [false, true]) {
    for (let a = 0; a < (alongY ? w : h); a++) {
      let n = 0;
      for (let b = 0; b <= (alongY ? h : w); b++) {
        const x = alongY ? a : b;
        const y = alongY ? b : a;
        if (isFloor(run, x, y) && !node.has(x + y * w) && far(x, y, shaft, 0) && n < 9) {
          n++;
          continue;
        }
        if (n >= 4 && (!best || n > best.n)) best = { x: alongY ? a : b - n, y: alongY ? b - n : a, alongY, n };
        n = 0;
      }
    }
  }
  const rails: Dressing['rails'] = [];
  if (best) for (let i = 0; i < best.n; i++) rails.push({ x: best.x + (best.alongY ? 0 : i), y: best.y + (best.alongY ? i : 0), alongY: best.alongY });

  /** 이 칸을 막아도 둘레 칸들이 서로 이어져 있는지(여덟 칸 고리에서 변으로 맞닿은 칸이 든 토막이 하나뿐) */
  const spare = (x: number, y: number) => {
    const ring = RING.map(([dx, dy]) => open(x + dx, y + dy));
    if (ring.every(Boolean)) return true;
    const from = ring.indexOf(false);
    let runs = 0;
    let side = false;
    for (let i = 1; i <= 8; i++) {
      const k = (from + i) % 8;
      if (ring[k]) side ||= k % 2 === 0;
      else {
        if (side) runs++;
        side = false;
      }
    }
    return runs === 1;
  };
  const props: Prop[] = [];
  const put = (kind: PropKind, x: number, y: number, solid: boolean) => {
    props.push({ kind, x, y, solid, flip: roll(x, y, 5) < 0.5 });
    if (solid) taken.add(x + y * w);
  };
  const free = (x: number, y: number) =>
    open(x, y) && !node.has(x + y * w) && !busy.has(x + y * w) && far(x, y, start, 1) && far(x, y, shaft, 1);
  const clear = (x: number, y: number) => free(x, y) && spare(x, y) && ![0, 2, 4, 6].some((k) => node.has(x + RING[k][0] + (y + RING[k][1]) * w));
  const end = rails[rails.length - 1];
  for (const at of end ? [end, rails[0]] : []) {
    if (!clear(at.x, at.y)) continue;
    props.push({ kind: 'cart', x: at.x, y: at.y, solid: true, flip: !at.alongY });
    taken.add(at.x + at.y * w);
    break;
  }
  const onRail = new Set(rails.map((r) => r.x + r.y * w));
  const spots: { x: number; y: number; k: number }[] = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (!free(x, y) || onRail.has(x + y * w)) continue;
      if ([0, 2, 4, 6].some((k) => !isFloor(run, x + RING[k][0], y + RING[k][1]))) spots.push({ x, y, k: roll(x, y, 1) });
    }
  }
  spots.sort((a, b) => a.k - b.k);
  const solids: PropKind[] = tone === 'blue' ? ['stalag', 'crystal', 'stalagS', 'post', 'stalag', 'barrel'] : ['stalag', 'barrel', 'stalagS', 'post', 'sacks', 'stalag'];
  let stood = 0;
  let soft = 0;
  for (const { x, y } of spots) {
    if (props.some((p) => Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) < 3)) continue;
    if (stood < 9 && clear(x, y)) put(solids[stood++ % solids.length], x, y, true);
    else if (soft < 4) {
      soft++;
      put('mush', x, y, false);
    }
    if (stood >= 9 && soft >= 4) break;
  }

  // 받침틀: 조각과 조각이 만나는 두 칸 길목(서버가 8칸마다 3, 4번 칸을 뚫어 둠)
  const frames: Frame[] = [];
  for (const edge of [8, 16]) {
    for (let c = 0; c < 3; c++) {
      for (const alongY of [true, false]) {
        const cell = (across: number, along: number) => (alongY ? ([edge + across, c * 8 + along] as const) : ([c * 8 + along, edge + across] as const));
        const lane = [cell(-1, 3), cell(-1, 4), cell(0, 3), cell(0, 4)];
        if (!lane.every(([x, y]) => isFloor(run, x, y) && !node.has(x + y * w) && !taken.has(x + y * w))) continue;
        if ([cell(-1, 2), cell(-1, 5)].some(([x, y]) => isFloor(run, x, y))) continue;
        if (roll(edge, c, alongY ? 7 : 8) < 0.6) frames.push(alongY ? { x: edge, y: c * 8 + 4, alongY } : { x: c * 8 + 4, y: edge, alongY });
      }
    }
  }
  return { props, frames, rails };
}

/** 벽 칸의 종류: 0 바닥, 1 속이 찬 칸(둘레 여덟 칸이 모두 벽), 2 바닥과 맞닿은 칸 */
export function wallKind(run: MineRun, x: number, y: number) {
  if (isFloor(run, x, y)) return 0;
  return RING.some(([dx, dy]) => isFloor(run, x + dx, y + dy)) ? 2 : 1;
}

const VARIANTS = 6;

/** 바닥 칸 하나의 윗면. 넓은 돌결에 작은 얼룩, 몇 가지에는 금이나 자갈 */
function paintFloorTile(base: Color, variant: number) {
  const p = new Pixels(TILE_W, TILE_H);
  for (let y = 0; y < TILE_H; y++) {
    for (let x = 0; x < TILE_W; x++) {
      const sx = (x + 0.5 - TILE_W / 2) / (TILE_W / 2);
      const sy = (y + 0.5 - TILE_H / 2) / (TILE_H / 2);
      if (Math.abs(sx) + Math.abs(sy) > 1.04) continue;
      const patch = hash2((x >> 2) + variant * 37, (y >> 1) + variant * 11);
      const grain = hash2(x + variant * 71, y + variant * 53);
      let light = 0.94 + patch * 0.1 + (grain > 0.93 ? 0.12 : grain < 0.06 ? -0.12 : 0);
      // 칸 사이 이음새는 아래쪽 두 변에만 옅게
      if (Math.abs(sx) + sy > 0.93) light *= 0.88;
      const vein = Math.abs(sx * 0.9 + sy * (variant % 2 ? 0.7 : -0.8) + (hash2(x >> 1, variant) - 0.5) * 0.18);
      if (variant >= 4 && vein < 0.045 && Math.abs(sx) < 0.62) light *= 0.72;
      p.set(x, y, shade(base, light));
    }
  }
  return p.toCanvas();
}

/** 이 층 바닥 한 장(맵 전체 크기, 지금 보기 회전). 레일도 바닥에 함께 칠한다 */
export function paintMineGround(run: MineRun, at: { x: number; y: number }, size: number) {
  const tone = toneOf(run.layout.tone);
  const rect = worldRect(size);
  const canvas = document.createElement('canvas');
  canvas.width = rect.width;
  canvas.height = rect.height;
  // CPU 쪽 캔버스로 칠한다: 텍스처로 올릴 때 GPU에서 되읽느라 50ms 넘게 멈추던 것이 없어진다.
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const tiles = Array.from({ length: VARIANTS }, (_, i) => paintFloorTile(tone.floor, i));
  const { w, h } = run.layout;
  const dark = paintFloorTile(shade(tone.floor, 0.3), 0);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const kind = wallKind(run, x, y);
      if (kind === 1) continue;
      const v = viewCell(x + at.x, y + at.y);
      const c = projectView(v.x, v.y);
      const pick = hash2(x * 3 + run.floor, y * 5 + run.floor * 7);
      ctx.drawImage(kind === 2 ? dark : tiles[pick < 0.8 ? Math.floor(pick * 5) : 4 + Math.floor((pick - 0.8) * 9.99)], c.x - TILE_W / 2 - rect.left, c.y);
    }
  }
  // 벽 밑 그늘: 벽과 맞닿은 변을 따라 두 겹
  const point = (gx: number, gy: number) => {
    const p = gridToWorld(gx + at.x, gy + at.y);
    return [p.x - rect.left, p.y] as const;
  };
  for (const [depth, alpha] of [
    [0.55, 0.16],
    [0.26, 0.24],
  ]) {
    ctx.fillStyle = `rgba(6, 4, 3, ${alpha})`;
    ctx.beginPath();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!isFloor(run, x, y)) continue;
        const band = (x0: number, y0: number, x1: number, y1: number) => {
          ctx.moveTo(...point(x0, y0));
          ctx.lineTo(...point(x1, y0));
          ctx.lineTo(...point(x1, y1));
          ctx.lineTo(...point(x0, y1));
          ctx.closePath();
        };
        if (!isFloor(run, x, y - 1)) band(x, y, x + 1, y + depth);
        if (!isFloor(run, x, y + 1)) band(x, y + 1 - depth, x + 1, y + 1);
        if (!isFloor(run, x - 1, y)) band(x, y, x + depth, y + 1);
        if (!isFloor(run, x + 1, y)) band(x + 1 - depth, y, x + 1, y + 1);
      }
    }
    ctx.fill('nonzero');
  }
  const { rails } = dressing(run);
  if (rails.length) {
    const { alongY } = rails[0];
    /** 레일 길이 쪽 t(칸), 가운데에서 옆으로 side(칸)인 점 */
    const on = (t: number, side: number) => {
      const [px, py] = alongY ? point(rails[0].x + 0.5 + side, rails[0].y + t) : point(rails[0].x + t, rails[0].y + 0.5 + side);
      return [Math.round(px), Math.round(py)] as const;
    };
    const dot = (at2: readonly [number, number], color: string, tall: number) => {
      ctx.fillStyle = color;
      ctx.fillRect(at2[0], at2[1], 2, tall);
    };
    for (let t = 0.2; t < rails.length; t += 0.4) {
      for (let s = -0.38; s <= 0.38; s += 0.04) dot(on(t, s), '#5a3420', 3);
      for (let s = -0.38; s <= 0.38; s += 0.04) dot(on(t, s), '#a8683a', 2);
    }
    for (const side of [-0.22, 0.22]) {
      for (let t = 0; t <= rails.length; t += 0.05) {
        const [x, y] = on(t, side);
        ctx.fillStyle = '#4a4a54';
        ctx.fillRect(x, y, 1, 2);
        ctx.fillStyle = '#b4b4c0';
        ctx.fillRect(x, y - 1, 1, 1);
      }
    }
  }
  return canvas;
}

/** 속이 찬 벽의 윗면: 거의 검은 돌 한 칸 */
export function paintDeep(tone: string) {
  const { deep } = toneOf(tone);
  const p = new Pixels(TILE_W, TILE_H + 1);
  for (let y = 0; y < TILE_H + 1; y++) {
    for (let x = 0; x < TILE_W; x++) {
      const d = Math.abs(x + 0.5 - TILE_W / 2) / (TILE_W / 2) + Math.abs(y - TILE_H / 2) / (TILE_H / 2);
      if (d <= 1.08) p.set(x, y, shade(deep, hash2(x >> 1, y) > 0.9 ? 1.5 : 1));
    }
  }
  return { canvas: p.toCanvas(), ax: TILE_W / 2, ay: TILE_H / 2 };
}

/** 금이 간 사본: 그림이 있는 자리에만 검은 금을 긋는다. level 1은 한 갈래, 2는 세 갈래 */
export function paintCracks(source: HTMLCanvasElement, level: number) {
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = image;
  let top = canvas.height;
  let bottom = 0;
  let left = canvas.width;
  let right = 0;
  for (let i = 3; i < data.length; i += 4) {
    if (!data[i]) continue;
    const x = ((i - 3) / 4) % canvas.width;
    const y = Math.floor((i - 3) / 4 / canvas.width);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    left = Math.min(left, x);
    right = Math.max(right, x);
  }
  const dot = (x: number, y: number, light: number) => {
    const i = (Math.round(x) + Math.round(y) * canvas.width) * 4;
    if (!data[i + 3]) return;
    for (let k = 0; k < 3; k++) data[i + k] = Math.min(255, data[i + k] * light);
  };
  const cx = (left + right) / 2;
  const cy = top + (bottom - top) * 0.45;
  const reach = Math.max(right - left, bottom - top) / 2;
  const arms = level === 1 ? [-1.9, 1.1] : [-1.9, 1.1, -0.4, 2.5, 3.6];
  arms.forEach((angle, a) => {
    let x = cx;
    let y = cy;
    let turn = angle;
    for (let s = 0; s < reach * (level === 1 ? 0.6 : 0.85); s++) {
      turn = angle + (hash2((s >> 1) + a * 17, level) - 0.5) * 1.7;
      x += Math.cos(turn);
      y += Math.sin(turn) * 0.8;
      dot(x, y, 0.32);
      dot(x + 1, y + 1, 1 + clamp01(0.25));
    }
  });
  ctx.putImageData(image, 0, 0);
  return canvas;
}
