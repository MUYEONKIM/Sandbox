import Phaser from 'phaser';
import { sprite, type SpriteName } from '../art/sprites';
import { projectView, turnPoint } from '../iso';
import { TILE_H, TILE_W } from '../config';
import type { Building } from './map';
import { HILL_MAP_IDS, hillMap } from './hillMaps';
import type { DayPhase } from './daylight';
import { XMAS_ORNAMENT_ART, XMAS_ORNAMENT_LIGHT } from './xmasArt';
import { XMAS } from './xmasFlag';

/**
 * 크리스마스 마을(2026-12-04, PM 기획 plan-xmas-friends-1204.md 5·6, 디자인 세션 14 xmas-design-1204.md 2판 안 1).
 * 사용자: "크리스마스 느낌으로 마을을 꾸며줘. 그때만 얻는 가구와 꾸밈은 뺀다.", "마을 한 가운데 커다란 트리를 놓고 사람들이 꾸밀 수 있도록",
 * "마을이랑 작업장에 계속 눈이 내리도록 하고, 작업장에도 눈이 쌓여있도록", "마을 캠프파이어를 없애고 거기에 트리를 놓으면".
 * 켜고 끄기는 XMAS 하나(xmasFlag.ts, 사용자가 끄라고 할 때까지 켬, 끌 때는 배포). 끄면 xmas 그림을 하나도 읽지 않고 모닥불이 돌아온다.
 */
export { XMAS } from './xmasFlag';

// ───────── 광장: 모닥불 대신 1.5배 트리와 둘레 통나무(안 1) ─────────

/**
 * 트리(10판 안 A 바닥 4×4칸 (21~24, 20~23), 가운데 (23, 22), 그림 192×310, 땅 줄 = 높이 − 1). 8판 (25~28, 18~21)에서 2026-12-05 사용자
 * "트리등을 왼쪽으로 한칸만 옮겨라", "트리 왼쪽 한칸더랑 위쪽으로 한칸 더 움직여줘"로 옮겼다(안 A를 사용자가 고름). 그림은 9판(아래 층 넓힘, 크기 그대로). 장식을 구운 캔버스 텍스처가 이 이름을 쓴다.
 */
export const XMAS_TREE = {
  sprite: 'xmas/tree-15' as SpriteName,
  // 2026-12-12 B2 배치(townPlan.ts '*' 칸): (21, 20)에서 (26, 21)로. 바닥 4×4칸 (26~29, 21~24), 가운데 (28, 23)
  x: 26,
  y: 21,
  w: 4,
  d: 4,
  width: 192,
  height: 310,
  /** 꼭대기 별 매다는 점(그림 px) */
  topStar: { x: 96, y: 2 },
  /** 밤 전구 빛 자리(그림 px, 앞면 나선) */
  /** 9판 아래 층 넓힌 그림에 맞춘 자리(json center4.xmas.treeArt.lights) */
  lights: [
    [136, 249], [60, 233], [128, 216], [68, 200], [121, 184], [74, 168], [115, 152],
    [80, 136], [110, 120], [85, 104], [105, 88], [89, 72], [101, 56], [92, 40],
  ] as const,
};
/** 트리 앞에 서는 칸(10판 안 A stand, 트리 앞 두 변 가운데, 누르면 가까운 쪽으로 걸어가 꾸미기 창). 2026-12-12 트리와 같이 옮김 */
export const XMAS_STAND = [
  { x: 28, y: 25 },
  { x: 30, y: 23 },
];
/**
 * 크리스마스 동안 광장 모닥불 자리에 서는 트리. 2026-12-12 B2 배치에서 둘레 통나무·그루터기는 빼고(트리 둘레는 벤치와 서는 자리),
 * 눈사람·선물 상자는 다른 B2 소품과 같이 townPlan.ts에 둔다(크리스마스 동안만). 우편함은 크리스마스와 상관없이 늘 있다(campfire.ts VILLAGE_MAILBOX).
 */
export const XMAS_PLAZA: Building[] = [{ sprite: XMAS_TREE.sprite, x: XMAS_TREE.x, y: XMAS_TREE.y, w: XMAS_TREE.w, d: XMAS_TREE.d }];
/** 크리스마스 동안 빼는 모닥불 조각(campfire.ts VILLAGE_CAMP_PROPS 가운데) */
export const XMAS_REMOVED = new Set(['campfire/pit2', 'campfire/vlog-ne', 'campfire/vlog-nw', 'campfire/vstump', 'campfire/vlog-sw', 'campfire/woodpile']);

export { XMAS_SNOWY } from './xmasArt';

/** 밤 빛 진하기(디자인: 아침 0, 노을 0.55, 저녁 1, 새벽 0.65) */
export const XMAS_GLOW_ALPHA: Record<DayPhase, number> = { morning: 0, sunset: 0.55, evening: 1, dawn: 0.65 };

/** 크리스마스와 상관없이 늘 눈이 깊은 언덕 맵(hillMaps.ts deepSnow) */
export const DEEP_SNOW_MAPS = new Set<string>(HILL_MAP_IDS.filter((id) => hillMap(id).deepSnow));
/** 흰 눈밭 위에서 눈송이가 보이는 빛깔 */
export const DEEP_SNOW_FLAKE = 0xa6c3e2;
/** 크리스마스에 눈이 쌓이는 언덕 맵(hillMaps.ts snowless를 적은 맵은 뺌) */
const SNOWY_HILLS = HILL_MAP_IDS.filter((id) => !hillMap(id).snowless && !hillMap(id).deepSnow);

/**
 * 지금 그림 위쪽에 눈을 얹는 맵: 크리스마스의 시작마을과 작업장 넷, 높낮이가 있는 맵(hillMaps.ts), 그리고 늘 눈이 깊은 맵. 내리는 눈은 2026-12-06부터 모험 맵과 건물 안(maps.ts INDOOR)을 뺀 모든 바깥 맵이다(GameScene.syncSnow).
 */
export const SNOW_MAPS = new Set<string>([...(XMAS ? ['plains', 'quarry', 'logging', 'gathering', 'fishing', 'farm', ...SNOWY_HILLS] : []), ...DEEP_SNOW_MAPS]);
/**
 * 지금 바닥 눈 얼룩·서리를 칠하는 맵. 늘 눈이 깊은 맵은 바닥 무늬 자체가 눈이라 들지 않는다. 시작마을은 눈 덮인 들판 바닥 그림(campfire.ts VILLAGE_FIELD -snow 판)에 서리·눈 더미가 이미 있어 빼고,
 * 낚시터는 겨울 배경에서 바닥을 굽으므로 뺀다.
 */
export const SNOW_GROUND_MAPS = new Set<string>(XMAS ? ['quarry', 'logging', 'gathering', ...SNOWY_HILLS] : []);

// ───────── 트리 장식(이미 있는 꾸미기 장식 72종을 줄인 그림, 7판) ─────────

export interface OrnamentDef {
  id: string;
  sheet: SpriteName;
  /** 시트 안 자리 [x, y, w, h] */
  frame: readonly [number, number, number, number];
  /** 줄인 크기와 매다는 점(줄인 그림 px) */
  size: readonly [number, number];
  anchor: readonly [number, number];
  light: boolean;
}

/** 디자인 세션 14 7판 장식 시트(xmas/ornaments.png, 이미 줄인 그림, xmasArt.ts). 서버 ornament_kind_ok와 같은 72종이다. */
const ornamentFrom = ([id, x, y, w, h, ax, ay]: readonly [string, number, number, number, number, number, number]): OrnamentDef => ({
  id,
  sheet: 'xmas/ornaments',
  frame: [x, y, w, h],
  size: [w, h],
  anchor: [ax, ay],
  light: false,
});
export const ORNAMENTS: readonly OrnamentDef[] = XMAS_ORNAMENT_ART.filter(([id]) => id !== 'top_star').map(ornamentFrom);
const ORNAMENT_BY_ID = new Map(ORNAMENTS.map((o) => [o.id, o]));
export const ornamentDef = (id: string) => ORNAMENT_BY_ID.get(id);
/** 꼭대기 별(벽 별 등 1배, 매다는 점 아래 가운데, 하나뿐) */
export const TOP_STAR = ornamentFrom(XMAS_ORNAMENT_ART.find(([id]) => id === 'top_star')!);
/** 트리에 그리는 장식 수(최근 것부터, 기획 "예: 300개") */
export const ORNAMENTS_SHOWN = 300;

/** 2×2칸마다 한 픽셀(가장 많은 색, 같으면 밝은 색)로 줄인 장식 그림. 처음 쓸 때 한 번 만든다. */
const smallArt = new Map<string, HTMLCanvasElement>();
export function ornamentArt(def: OrnamentDef): HTMLCanvasElement {
  const have = smallArt.get(def.id);
  if (have) return have;
  const [fx, fy, fw, fh] = def.frame;
  const src = document.createElement('canvas');
  src.width = fw;
  src.height = fh;
  const sg = src.getContext('2d', { willReadFrequently: true })!;
  sg.drawImage(sprite(def.sheet), fx, fy, fw, fh, 0, 0, fw, fh);
  const out = document.createElement('canvas');
  const [w, h] = def.size;
  out.width = w;
  out.height = h;
  const og = out.getContext('2d')!;
  if (w === fw && h === fh) {
    og.drawImage(src, 0, 0);
  } else {
    const data = sg.getImageData(0, 0, fw, fh).data;
    const img = og.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const counts = new Map<number, number>();
        let best = -1;
        let bestN = 0;
        let bestL = -1;
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            const sx = x * 2 + dx;
            const sy = y * 2 + dy;
            if (sx >= fw || sy >= fh) continue;
            const i = (sy * fw + sx) * 4;
            if (data[i + 3] < 128) continue;
            const c = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
            const n = (counts.get(c) ?? 0) + 1;
            counts.set(c, n);
            const l = data[i] + data[i + 1] + data[i + 2];
            if (n > bestN || (n === bestN && l > bestL)) {
              best = c;
              bestN = n;
              bestL = l;
            }
          }
        }
        if (best < 0) continue;
        const o = (y * w + x) * 4;
        img.data[o] = (best >> 16) & 255;
        img.data[o + 1] = (best >> 8) & 255;
        img.data[o + 2] = best & 255;
        img.data[o + 3] = 255;
      }
    }
    og.putImageData(img, 0, 0);
  }
  smallArt.set(def.id, out);
  return out;
}

/** 트리 위 장식 하나(서버 tree_ornaments 한 줄) */
export interface Ornament {
  id: number;
  owner: string;
  kind: string;
  x: number;
  y: number;
  createdAt: number;
}

/** 트리 그림 위 그 장식의 그림 자리(왼쪽 위) */
export function ornamentBox(o: { kind: string; x: number; y: number }) {
  const def = ornamentDef(o.kind);
  if (!def) return null;
  return { def, left: o.x - def.anchor[0], top: o.y - def.anchor[1], w: def.size[0], h: def.size[1] };
}

/**
 * 트리 바탕 + 장식(오래된 것부터 그려 최근 것이 위) + 꼭대기 별을 캔버스에 굽는다. 장식 줄은 최근 ORNAMENTS_SHOWN개만.
 * origin을 주면 트리 그림의 그 점(그림 px)이 캔버스 왼쪽 위에 온다(꾸미기 창이 빈 가장자리를 잘라 그릴 때, TREE_CROP).
 */
export function bakeTree(canvas: HTMLCanvasElement, list: readonly Ornament[], scale = 1, highlight: number | null = null, origin = { x: 0, y: 0 }, mound = false, glow = 0) {
  const g = canvas.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.save();
  g.translate(-origin.x * scale, -origin.y * scale);
  if (mound) paintMound(g, scale);
  g.drawImage(sprite(XMAS_TREE.sprite), 0, 0, XMAS_TREE.width * scale, XMAS_TREE.height * scale);
  const shown = [...list].sort((a, b) => b.createdAt - a.createdAt || b.id - a.id).slice(0, ORNAMENTS_SHOWN).reverse();
  for (const o of shown) {
    const box = ornamentBox(o);
    if (!box) continue;
    g.drawImage(ornamentArt(box.def), box.left * scale, box.top * scale, box.w * scale, box.h * scale);
    if (highlight === o.id) {
      g.strokeStyle = '#ffe14a';
      g.lineWidth = Math.max(1, scale);
      g.strokeRect(box.left * scale - 1, box.top * scale - 1, box.w * scale + 2, box.h * scale + 2);
    }
  }
  const star = TOP_STAR;
  g.drawImage(ornamentArt(star), (XMAS_TREE.topStar.x - star.anchor[0]) * scale, (XMAS_TREE.topStar.y - star.anchor[1] + 14) * scale, star.size[0] * scale, star.size[1] * scale);
  // 꾸미기 창(밤하늘)에서는 트리 전구와 불 들어오는 장식의 빛을 더해 그린다(glow = 진하기).
  if (glow > 0) {
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = glow;
    paintGlows(g, shown, scale);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  g.restore();
}

/**
 * 꾸미기 창의 트리 밑 눈 둔덕(디자인 7판 창 견본 "밑에는 눈 둔덕"): 줄기 발(그림 y 278) 둘레 납작한 타원을 그림 px 줄마다 칠한다(가운데 줄은 밝고 가장자리는 푸른 그늘).
 */
function paintMound(g: CanvasRenderingContext2D, scale: number) {
  const cx = 96;
  const cy = 279;
  const rx = 80;
  const ry = 7;
  for (let dy = -ry; dy <= ry; dy++) {
    const half = Math.round(rx * Math.sqrt(1 - (dy / (ry + 0.5)) ** 2));
    g.fillStyle = dy <= -ry + 1 ? '#ffffff' : dy >= ry - 1 ? '#b9c8de' : dy > 2 ? '#d6e2f0' : '#eef4fb';
    g.fillRect((cx - half) * scale, (cy + dy) * scale, half * 2 * scale, scale);
  }
}

/**
 * 꾸미기 창에 그리는 트리 그림 부분(그림 px): 9판 트리(불투명한 곳 (15~170, 2~287), 아래 층 넓힘)에 여백 8px(오른쪽은 그림 끝까지), 아래는 눈 둔덕 끝(286)까지.
 * 높이 288은 창 높이 800px 화면(아래 HUD 막대를 피한 높이)에서 2배(576px)가 들어가는 값이다(디자인 값 294면 1배로 줄어 제가 정함).
 * 그림 아래 29px·왼쪽 31px의 빈 땅 자리(4×4 바닥)를 잘라 트리가 판에 꽉 차게 한다(2026-12-04 사용자 "트리사진 왼쪽, 밑으로 빈공간이 너무 많다. 사진을 더 크게 해라.").
 */
export const TREE_CROP = { x: 7, y: 0, w: 185, h: 288 };

/** 트리 그림의 불투명 칸(장식을 달 수 있는 곳). 처음 쓸 때 한 번 읽는다. */
let treeMask: Uint8ClampedArray | null = null;
export function onTree(x: number, y: number) {
  if (x < 0 || y < 0 || x >= XMAS_TREE.width || y >= XMAS_TREE.height) return false;
  if (!treeMask) {
    const c = document.createElement('canvas');
    c.width = XMAS_TREE.width;
    c.height = XMAS_TREE.height;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(sprite(XMAS_TREE.sprite), 0, 0);
    treeMask = g.getImageData(0, 0, c.width, c.height).data;
  }
  return treeMask[(Math.floor(y) * XMAS_TREE.width + Math.floor(x)) * 4 + 3] > 100;
}

// ───────── 밤 전구 빛 ─────────

/** 빛나는 장식 수 상한(최근 단 것부터, 제가 정한 것): 빛 그림은 장식이 바뀔 때만 한 장에 굽지만 굽는 시간을 짧게 둔다. */
export const ORNAMENT_GLOWS = 48;

/** 장식 빛 색: 그 장식 그림에서 가장 밝고 선명한 픽셀(종류마다 한 번 셈) */
const glowColors = new Map<string, [number, number, number]>();
function glowColor(def: OrnamentDef): [number, number, number] {
  const have = glowColors.get(def.id);
  if (have) return have;
  const art = ornamentArt(def);
  const data = art.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, art.width, art.height).data;
  let best: [number, number, number] = [255, 226, 150];
  let bestScore = -1;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = data[i];
    const gg = data[i + 1];
    const b = data[i + 2];
    const max = Math.max(r, gg, b);
    const min = Math.min(r, gg, b);
    const score = max * 2 + (max - min);
    if (score > bestScore) {
      bestScore = score;
      best = [r, gg, b];
    }
  }
  // 너무 어두운 색이면 따뜻한 흰빛으로
  if (Math.max(...best) < 150) best = [255, 226, 150];
  glowColors.set(def.id, best);
  return best;
}

/** 트리 그림 px 좌표에 빛무리 하나 */
function glowDot(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, scale: number) {
  const grad = g.createRadialGradient(x * scale, y * scale, 0, x * scale, y * scale, r * scale);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect((x - r) * scale, (y - r) * scale, r * 2 * scale, r * 2 * scale);
}

/**
 * 트리 전구(앞면 나선 14 + 꼭대기 별)와 불 들어오는 장식(XMAS_ORNAMENT_LIGHT, 최근 ORNAMENT_GLOWS개)의 빛무리를 그린다(2026-12-04 사용자 "트리 장식품들 중 조명같은것들은 빛나야 한다").
 * 장식 빛은 그림 가운데에 그 장식의 밝은 색으로, 가로로 긴 줄 장식은 6px마다 작은 빛을 늘어놓는다.
 */
function paintGlows(g: CanvasRenderingContext2D, list: readonly Ornament[], scale: number) {
  for (const [x, y] of XMAS_TREE.lights) glowDot(g, x, y, 9, 'rgba(255,230,160,0.85)', scale);
  glowDot(g, XMAS_TREE.topStar.x, XMAS_TREE.topStar.y + 8, 14, 'rgba(255,210,74,0.9)', scale);
  const lit = list.filter((o) => XMAS_ORNAMENT_LIGHT.has(o.kind));
  for (const o of lit.slice(Math.max(0, lit.length - ORNAMENT_GLOWS))) {
    const box = ornamentBox(o);
    if (!box) continue;
    const [r, gg, b] = glowColor(box.def);
    const cy = box.top + box.h / 2;
    if (box.w >= box.h * 2) {
      const color = `rgba(${r},${gg},${b},0.8)`;
      for (let x = box.left + 3; x <= box.left + box.w - 3; x += 6) glowDot(g, x, cy, 5, color, scale);
    } else {
      glowDot(g, box.left + box.w / 2, cy, Math.min(14, Math.max(7, Math.max(box.w, box.h) * 0.9)), `rgba(${r},${gg},${b},0.85)`, scale);
    }
  }
}

/** 트리 빛 그림(트리와 같은 크기, 가산 혼합, 밤 덮개 위): 전구와 불 들어오는 장식. canvas를 주면 그 캔버스에 다시 굽는다(장식이 바뀔 때). */
export function paintTreeGlow(list: readonly Ornament[] = [], canvas?: HTMLCanvasElement) {
  const c = canvas ?? document.createElement('canvas');
  c.width = XMAS_TREE.width;
  c.height = XMAS_TREE.height;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, c.width, c.height);
  const shown = [...list].sort((a, b) => b.createdAt - a.createdAt || b.id - a.id).slice(0, ORNAMENTS_SHOWN).reverse();
  paintGlows(g, shown, 1);
  return c;
}

// ───────── 내리는 눈 ─────────

const SNOW_KEY = 'xmas-snow-off';
/** 눈 내리기 설정(이 기기, 소리 판의 '눈' 줄). 기본은 켬 */
export function snowOn() {
  try {
    return localStorage.getItem(SNOW_KEY) !== '1';
  } catch {
    return true;
  }
}
export function setSnowOn(on: boolean) {
  try {
    if (on) localStorage.removeItem(SNOW_KEY);
    else localStorage.setItem(SNOW_KEY, '1');
  } catch {
    // 저장하지 못해도 지금 화면에서는 바뀐다.
  }
}

/** 눈 그림 한 장에서 떼어 낸 눈송이 하나: 그림 속 자리와 크기 */
interface Flake {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 눈 그림에서 이어진 픽셀 덩어리(눈송이)를 찾는다. 그림마다 한 번만 센다(256 × 256, 한 장에 45·18송이). */
const flakesOf = new Map<SpriteName, Flake[]>();
function findFlakes(key: SpriteName): Flake[] {
  const known = flakesOf.get(key);
  if (known) return known;
  const art = sprite(key);
  const { width: w, height: h } = art;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(art, 0, 0);
  const { data } = g.getImageData(0, 0, w, h);
  const seen = new Uint8Array(w * h);
  const flakes: Flake[] = [];
  for (let from = 0; from < seen.length; from++) {
    if (seen[from] || !data[from * 4 + 3]) continue;
    let [x0, y0, x1, y1] = [w, h, 0, 0];
    const stack = [from];
    seen[from] = 1;
    while (stack.length) {
      const at = stack.pop()!;
      const x = at % w;
      const y = (at - x) / w;
      [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
      for (let ny = Math.max(0, y - 1); ny <= Math.min(h - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(w - 1, x + 1); nx++) {
          const next = ny * w + nx;
          if (seen[next] || !data[next * 4 + 3]) continue;
          seen[next] = 1;
          stack.push(next);
        }
      }
    }
    flakes.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
  }
  flakesOf.set(key, flakes);
  return flakes;
}

/** 눈송이를 키우는 배율의 아래 한도. 끝까지 축소하면 점이 작아지는 만큼 개수가 네 배가 되어(812 × 794에서 405 → 1,620개) 여기서 멈춘다. */
const MIN_FLAKE_SCALE = 1.5;

/**
 * 화면에 붙은 눈 두 겹(뒤 1초 14px·흔들림 ±4, 앞 30px·±8, 주기 6초)을 아래로 흘린다. 폭 620px 이하(휴대폰)는 뒤 한 겹만.
 * 눈송이만 작은 조각으로 그린다(2026-12-26). 예전에는 화면을 덮는 투명한 그림 두 장을 겹쳐서, 1920 × 1080에서 그래픽 카드가 한 프레임에 쓰는 시간의 절반 가까이를 썼다.
 * 눈송이는 화면 크기나 배율이 바뀔 때만 다시 깔고, 매 프레임 하는 일은 겹마다 자리 하나를 옮기는 것뿐이다. 카메라 배율만큼 키워 화면과 같은 도트 크기로 보인다.
 */
export class SnowFall {
  private layers: { box: Phaser.GameObjects.Container; flakes: Phaser.GameObjects.Blitter; list: Flake[]; tile: { w: number; h: number }; speed: number; sway: number }[] = [];
  /** 눈송이를 깐 화면 크기와 배율 */
  private laid = '';
  private tint = 0xffffff;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly depth: number,
  ) {}

  get shown() {
    return this.layers.length > 0;
  }

  /** tint: 흰 눈밭 위에서도 눈송이가 보이게 입히는 빛깔(늘 눈이 깊은 맵) */
  show(tint = 0xffffff) {
    if (this.tint !== tint) this.laid = '';
    this.tint = tint;
    if (this.layers.length) return;
    const add = (key: SpriteName, speed: number, sway: number, depth: number) => {
      const { textures } = this.scene;
      if (!textures.exists(key)) textures.addImage(key, sprite(key));
      const texture = textures.get(key);
      const list = findFlakes(key);
      list.forEach((f, i) => texture.has(`flake${i}`) || texture.add(`flake${i}`, 0, f.x, f.y, f.w, f.h));
      const flakes = this.scene.add.blitter(0, 0, key).setScrollFactor(0);
      const box = this.scene.add.container(0, 0, [flakes]).setScrollFactor(0).setDepth(depth);
      const { width: w, height: h } = sprite(key);
      this.layers.push({ box, flakes, list, tile: { w, h }, speed, sway });
    };
    add('xmas/snow-far', 14, 4, this.depth);
    if (this.scene.cameras.main.width > 620) add('xmas/snow-near', 30, 8, this.depth + 0.01);
    this.laid = '';
  }

  hide() {
    for (const l of this.layers) l.box.destroy();
    this.layers = [];
  }

  /** 화면에 보이는 자리(그림 한 장 크기의 칸 단위, 한 칸 여유)에 눈송이를 깐다 */
  private lay() {
    const cam = this.scene.cameras.main;
    const { zoom } = cam;
    const scale = Math.max(zoom, MIN_FLAKE_SCALE);
    for (const l of this.layers) {
      l.box.setScale(scale);
      l.flakes.clear();
      // 화면에 붙은 것도 카메라 가운데를 축으로 배율만큼 커지므로, 보이는 폭은 화면 폭 ÷ 카메라 배율 ÷ 눈송이 배율이다.
      const span = (size: number, tile: number) => {
        const half = size / zoom / scale / 2;
        const mid = size / scale / 2;
        return { from: Math.floor((mid - half - l.sway) / tile) - 1, to: Math.floor((mid + half + l.sway) / tile) };
      };
      const across = span(cam.width, l.tile.w);
      const down = span(cam.height, l.tile.h);
      for (let j = down.from; j <= down.to; j++) {
        for (let i = across.from; i <= across.to; i++) {
          l.list.forEach((f, k) => {
            l.flakes.create(i * l.tile.w + f.x, j * l.tile.h + f.y, `flake${k}`).setTint(this.tint);
          });
        }
      }
    }
  }

  update(time: number) {
    if (!this.layers.length) return;
    const cam = this.scene.cameras.main;
    const now = `${cam.width},${cam.height},${cam.zoom}`;
    if (this.laid !== now) {
      this.laid = now;
      this.lay();
    }
    const t = time / 1000;
    for (const l of this.layers) l.flakes.setPosition(-Math.sin((t / 6) * Math.PI * 2) * l.sway, (t * l.speed) % l.tile.h);
  }
}

// ───────── 쌓인 눈 ─────────

const worldHash = (x: number, y: number, k: number) => {
  let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/**
 * 바닥 그림을 만들 때 한 번 칠한다: 땅 칸마다 옅은 서리(흰빛 알파 0.2), 그리고 고른 칸에 눈 얼룩(snow-patches.png, 한 칸 넷·2×2칸 둘).
 * kind(x, y): 'grass' 풀 칸(약 30%), 'path' 길·흙·돌(약 12%), null 물·빈 땅·막힌 칸(건너뜀). 칸은 고정 hash로 골라 늘 같다.
 */
export function paintSnowGround(ctx: CanvasRenderingContext2D, left: number, size: number, worldKind: (x: number, y: number) => 'grass' | 'path' | null, r = 0) {
  const patches = sprite('xmas/snow-patches');
  // r: 이 보기 회전으로 그린다(2026-12-06 작업장 Q/E). 칸은 보기 칸으로 돌고, 무늬 고르기(hash)는 그 칸의 월드 칸으로 한다. 회전 0이면 예전과 같다.
  const back = (4 - r) % 4;
  const cell = (vx: number, vy: number) => (back ? turnPoint(vx, vy, back, size - 1) : { x: vx, y: vy });
  const kind = (vx: number, vy: number) => {
    const w = cell(vx, vy);
    return worldKind(w.x, w.y);
  };
  const hash = (vx: number, vy: number, k: number) => {
    const w = cell(vx, vy);
    return worldHash(w.x, w.y, k);
  };
  ctx.save();
  ctx.fillStyle = 'rgba(238,246,255,0.2)';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!kind(x, y)) continue;
      const top = projectView(x, y);
      ctx.beginPath();
      ctx.moveTo(top.x - left, top.y);
      ctx.lineTo(top.x - left + TILE_W / 2, top.y + TILE_H / 2);
      ctx.lineTo(top.x - left, top.y + TILE_H);
      ctx.lineTo(top.x - left - TILE_W / 2, top.y + TILE_H / 2);
      ctx.closePath();
      ctx.fill();
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const k = kind(x, y);
      if (!k || hash(x, y, 1) >= (k === 'grass' ? 0.3 : 0.12)) continue;
      const top = projectView(x, y);
      const big = k === 'grass' && hash(x, y, 2) < 0.2 && kind(x + 1, y) === 'grass' && kind(x, y + 1) === 'grass' && kind(x + 1, y + 1) === 'grass';
      if (big) {
        const f = 4 + Math.floor(hash(x, y, 3) * 2);
        ctx.drawImage(patches, 128 + (f - 4) * 64, 0, 64, 32, top.x - left - TILE_W, top.y, 64, 32);
      } else {
        const f = Math.floor(hash(x, y, 4) * 4);
        ctx.drawImage(patches, f * 32, 0, 32, 16, top.x - left - TILE_W / 2, top.y, 32, 16);
      }
    }
  }
  ctx.restore();
}

/**
 * 그림 위쪽 가장자리에 2px 눈(+1px 디더)을 얹은 사본 텍스처를 만든다(맵 소품·나무·자원). 같은 이름이면 다시 만들지 않는다.
 * 프레임도 같은 이름·자리로 옮겨 setTexture만 바꾸면 된다(그리는 그림 수는 늘지 않음).
 */
export function snowCapTexture(scene: Phaser.Scene, key: string): string | null {
  const capKey = `${key}@snow`;
  const textures = scene.textures;
  if (textures.exists(capKey)) return capKey;
  const texture = textures.get(key);
  const source = texture?.getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined;
  if (!source || !('width' in source) || !source.width) return null;
  const w = source.width;
  const h = source.height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(source as CanvasImageSource, 0, 0);
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 128;
  const paint = (x: number, y: number, v: number) => {
    const i = (y * w + x) * 4;
    d[i] = Math.round(d[i] * (1 - v) + 244 * v);
    d[i + 1] = Math.round(d[i + 1] * (1 - v) + 248 * v);
    d[i + 2] = Math.round(d[i + 2] * (1 - v) + 255 * v);
  };
  const edges: [number, number][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid(x, y) && !solid(x, y - 1)) edges.push([x, y]);
  for (const [x, y] of edges) {
    paint(x, y, 1);
    if (solid(x, y + 1)) paint(x, y + 1, 0.9);
    if (solid(x, y + 2) && (x + y) % 2 === 0) paint(x, y + 2, 0.6);
  }
  g.putImageData(img, 0, 0);
  const capped = textures.addCanvas(capKey, c);
  if (!capped) return null;
  for (const name of texture.getFrameNames()) {
    const f = texture.get(name);
    capped.add(name, 0, f.cutX, f.cutY, f.cutWidth, f.cutHeight);
  }
  return capKey;
}
