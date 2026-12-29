import { fieldPlant } from './fieldLeaves';
import { ranchOpen } from '../game/ranchGate';
import { FARM_RANCH_GATE, FARM_RANCH_LAMPS, FARM_WINDOWS, FARM_BRIDGE, FARM_FOG, FARM_FOG_SNOW, FARM_KNOLL, FARM_MAX_LEVEL, FARM_MILL, FARM_PAD, FARM_POND, FARM_ROADS, FARM_SAILS, FARM_SITES, FARM_SPAN, FARM_STEP, FARM_WOODS, siteView, Zone, type FarmSite } from '../game/farmLand';
import { ORIGIN_X, ORIGIN_Y, turnPoint, viewTurn } from '../iso';
import { farmBeyondSteps, type FarmBeyond } from './farmLook';
import { hash2 } from './pixels';
import { groundPoint, sprite, type SpriteName } from './sprites';

/**
 * 농장 바깥 들판을 한 장으로 굽는다(2026-12-24 농장 다시 디자인, game/farmLand.ts의 땅). 방향마다 한 장이고 바닥 그림 밑에 깔린다(game/outlandLayer.ts).
 * 땅은 픽셀마다 월드 칸 좌표의 색(farmLook.ts farmBeyond)이고, 언덕은 낮은 단 셋으로 솟는다. 그 위에 건물·나무·작은 것을 뒤에서 앞으로 찍는다.
 * 맵에서 멀수록 안개색에 묻히고 그림 가장자리는 안개색이 된다(그림 밖 카메라 바탕과 이어짐).
 * 서 있는 것은 키가 맵까지의 거리 × 16px을 넘지 않는 자리에만 둔다: 어느 쪽이 앞이 되어도 맵 위로 올라오지 않는다.
 */

export interface FarmFrame {
  left: number;
  top: number;
  width: number;
  height: number;
}

const STEP_MS = 2.5;
/** 맵에서 이만큼(칸) 떨어진 데부터 안개가 끼고, 한 칸마다 이만큼씩 짙어져 HAZE_MAX에서 멈춘다. */
const HAZE_FROM = 7;
const HAZE = 0.012;
const HAZE_MAX = 0.34;
/** 그림 가장자리에서 안개에 묻히는 폭(px) */
const FADE = 110;

export const farmFog = (snow: boolean) => (snow ? FARM_FOG_SNOW : FARM_FOG);

interface Stamp {
  xs: Int16Array;
  ys: Int16Array;
  rgb: Int32Array;
  tall: number;
  half: number;
}

const stamps = new Map<string, Stamp>();

/** 그림 한 장의 불투명한 픽셀과 땅에 닿는 점. 눈 얹은 것은 위쪽 가장자리가 희다(xmas.ts snowCapTexture와 같은 모양). */
function readStamp(image: CanvasImageSource & { width: number; height: number }, foot: { x: number; y: number }, snowy: boolean, frame?: { x: number; w: number }): Stamp {
  const width = frame ? frame.w : image.width;
  const { height } = image;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, -(frame?.x ?? 0), 0);
  const { data } = ctx.getImageData(0, 0, width, height);
  const xs: number[] = [];
  const ys: number[] = [];
  const rgb: number[] = [];
  const solid = (x: number, y: number) => y >= 0 && data[(x + y * width) * 4 + 3] > 127;
  const white = (c: number, t: number) => {
    const r = (c >> 16) & 255;
    const g = (c >> 8) & 255;
    const b = c & 255;
    return (Math.round(r + (0xf4 - r) * t) << 16) | (Math.round(g + (0xf8 - g) * t) << 8) | Math.round(b + (0xff - b) * t);
  };
  let top = height;
  let wide = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!solid(x, y)) continue;
      const i = (x + y * width) * 4;
      let c = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
      if (snowy) {
        // 위쪽 가장자리에 눈이 두껍게 앉고(기둥마다 3~5px), 나머지는 겨울빛으로 조금 바랜다.
        const deep = 3 + ((x * 7) % 3);
        let above = 0;
        while (above < deep + 2 && solid(x, y - 1 - above)) above++;
        if (above < deep) c = white(c, above === deep - 1 ? 0.8 : 0.95);
        else if (above < deep + 2 && (x + y) & 1) c = white(c, 0.6);
        else {
          // 잎(풀빛 픽셀)은 밝은 데일수록 눈이 많이 앉는다: 잎 덩이의 윗면이 희어진다.
          const r = (c >> 16) & 255;
          const g = (c >> 8) & 255;
          const bl = c & 255;
          const leaf = g > r * 1.04 && g > bl * 1.25;
          const lum = r * 0.3 + g * 0.59 + bl * 0.11;
          c = white(c, !leaf ? 0.14 : lum > 150 ? 0.9 : lum > 122 ? ((x + y) & 1 ? 0.8 : 0.55) : lum > 95 ? 0.36 : 0.2);
        }
      }
      xs.push(x - Math.round(foot.x));
      ys.push(y - Math.round(foot.y));
      rgb.push(c);
      top = Math.min(top, y);
      if (y > foot.y - 6) wide = Math.max(wide, Math.abs(x - foot.x));
    }
  }
  return { xs: Int16Array.from(xs), ys: Int16Array.from(ys), rgb: Int32Array.from(rgb), tall: Math.round(foot.y) - top + 1, half: Math.max(5, wide) };
}

function stampOf(name: SpriteName, snowy: boolean) {
  name = fieldPlant(name);
  if (name.startsWith('field/')) snowy = false;
  const key = `${name}|${snowy ? 1 : 0}`;
  let s = stamps.get(key);
  if (!s) stamps.set(key, (s = readStamp(sprite(name), groundPoint(name), snowy)));
  return s;
}

/** 있는 그림 가운데 그 보기에 맞는 것: 뒷모습이 없는 그림(둥근 사일로)은 앞모습을 쓴다. */
function viewArt(base: SpriteName, tail: string): SpriteName {
  for (const name of [base + tail, base + tail.replace('-back', ''), base]) {
    try {
      sprite(name as SpriteName);
      return name as SpriteName;
    } catch {
      // 다음 이름
    }
  }
  return base;
}

/** 풍차 날개 한 장(가운데가 축). 뒤에서 볼 때 굽는 멈춘 날개는 X자 모양(위로 가장 덜 올라옴)이다. */
function sailStamp(frame: number, snowy: boolean) {
  const key = `sails|${frame}|${snowy ? 1 : 0}`;
  let s = stamps.get(key);
  if (!s) stamps.set(key, (s = readStamp(sprite(FARM_SAILS.sheet), { x: FARM_SAILS.width / 2, y: FARM_SAILS.height / 2 }, snowy, { x: frame * FARM_SAILS.width, w: FARM_SAILS.width })));
  return s;
}
const SAILS_STILL = FARM_SAILS.frames / 2;

interface Thing {
  name: SpriteName;
  /** 땅 점(월드 칸) */
  x: number;
  y: number;
  flip: boolean;
}

/** 틀 밖으로 나간 거리 가운데 큰 쪽(칸): 이 값 × 16px까지는 서 있어도 맵에 걸리지 않는다. */
const clear = (x: number, y: number) => Math.max(x < 0 ? -x : x > FARM_SPAN ? x - FARM_SPAN : 0, y < 0 ? -y : y > FARM_SPAN ? y - FARM_SPAN : 0);

const nearSite = (x: number, y: number, pad: number) => [...FARM_SITES, FARM_BRIDGE, ...(ranchOpen() ? [FARM_RANCH_GATE] : [])].some((s) => x > s.x - pad && x < s.x + s.w + pad && y > s.y - pad && y < s.y + s.d + pad);

let planned: Thing[] | null = null;

/** 들판에 서는 나무와 작은 것의 자리. 칸마다 좌표로 정해 늘 같다. */
function planThings(land: FarmBeyond): Thing[] {
  if (planned) return planned;
  const out: Thing[] = [];
  const W = FARM_WOODS;
  const fits = (name: SpriteName, x: number, y: number) => stampOf(name, false).tall + land.level(x, y) * FARM_STEP <= clear(x, y) * 16 - 3;
  const put = (name: SpriteName, x: number, y: number, flip = false) => {
    if (fits(name, x, y)) out.push({ name, x, y, flip });
    else if (name !== W.shrub && fits(W.shrub, x, y) && hash2(x * 8, y * 8) > 0.5) out.push({ name: W.shrub, x, y, flip });
  };
  for (let cy = -FARM_PAD; cy < FARM_SPAN + FARM_PAD; cy++) {
    for (let cx = -FARM_PAD; cx < FARM_SPAN + FARM_PAD; cx++) {
      if (cx >= 0 && cy >= 0 && cx < FARM_SPAN && cy < FARM_SPAN) continue;
      const x = cx + 0.5 + (hash2(cx + 21, cy) - 0.5) * 0.5;
      const y = cy + 0.5 + (hash2(cx, cy + 33) - 0.5) * 0.5;
      const h = hash2(cx + 5, cy + 63);
      const pick = hash2(cx + 3, cy + 71);
      const flip = hash2(cx + 9, cy + 3) > 0.5;
      const road = land.road(x, y);
      const water = land.water(x, y);
      if (road < 0.7 || water < 0.35 || nearSite(x, y, 1.2)) continue;
      // 물가: 갈대와 돌, 조금 떨어져 버드나무
      if (water < 1.5) {
        if (h < 0.34) put(pick < 0.6 ? W.reeds : pick < 0.8 ? W.rock : W.shrub, x, y, flip);
        continue;
      }
      if (water < 2.8 && h < 0.13) {
        put(W.willow, x, y, flip);
        continue;
      }
      if (land.level(x, y) > 0) continue;
      const zone = land.zone(x, y);
      if (zone >= 0) {
        const zi = land.zoneIndex(x, y);
        if (zone === Zone.Orchard) {
          if (land.zoneIndex(cx - 1, cy) === zi && land.zoneIndex(cx + 1, cy) === zi && ((cx % 3) + 3) % 3 === 1 && ((cy % 3) + 3) % 3 === 1) put(W.apple, cx + 0.5, cy + 0.5, flip);
        } else if (zone === Zone.Hay) {
          if (h < 0.07) put(W.hayroll, x, y);
        } else if (zone === Zone.Wheat) {
          if (h < 0.03) put(W.stook, x, y);
        } else if (zone === Zone.Sunflower) {
          if (h < 0.1) put(W.sunflower, x, y);
        }
        continue;
      }
      // 숲: 멀리서 빽빽하게
      if (land.away(x, y) > land.woods(x, y)) {
        if (h < 0.5) put(pick < 0.36 ? W.oak : pick < 0.68 ? W.oakSmall : pick < 0.88 ? W.birch : pick < 0.93 ? W.poplar : W.shrub, x, y, flip);
        continue;
      }
      // 들판: 드문드문
      if (h < 0.028) put(pick < 0.4 ? W.oak : pick < 0.7 ? W.oakSmall : W.birch, x, y, flip);
      else if (h < 0.06) put(W.shrub, x, y, flip);
      else if (h < 0.068) put(W.rock, x, y, flip);
    }
  }
  // 마을로 가는 길가의 미루나무 줄
  const [village] = FARM_ROADS;
  let carry = 1.5;
  for (let k = 0; k + 1 < village.points.length; k++) {
    const [ax, ay] = village.points[k];
    const [bx, by] = village.points[k + 1];
    const len = Math.hypot(bx - ax, by - ay);
    for (; carry < len; carry += 2.7) {
      for (const side of [-1, 1]) {
        const x = ax + ((bx - ax) * carry) / len + (-(by - ay) / len) * side * 2.1;
        const y = ay + ((by - ay) * carry) / len + ((bx - ax) / len) * side * 2.1;
        if (land.road(x, y) > 0.6 && land.water(x, y) > 0.6 && !nearSite(x, y, 1) && fits(W.poplar, x, y)) out.push({ name: W.poplar, x, y, flip: false });
      }
    }
    carry -= len;
  }
  // 손으로 둔 것: 농가의 장작과 등, 갈림길 팻말, 헛간의 건초와 호박, 연못의 배
  const hand: readonly [SpriteName, number, number][] = [
    [W.woodpile, -10.2, 30.6],
    [W.lamp, -8.1, 28.9],
    [W.pumpkins, -8.6, 25.4],
    [W.sign, -4.9, 49.9],
    [W.haystack, 15.6, 61.4],
    [W.hayroll, 16.9, 62.3],
    [W.pumpkins, 22.2, 60.6],
    [W.lamp, 21.6, 55.2],
    [W.boat, FARM_POND.x - 1.6, FARM_POND.y + 1.4],
    [W.lamp, 54.6, 20.2],
  ];
  if (ranchOpen()) for (const [x, y] of FARM_RANCH_LAMPS) out.push({ name: W.lamp, x, y, flip: false });
  for (const [name, x, y] of hand) if (fits(name, x, y)) out.push({ name, x, y, flip: false });
  return (planned = out);
}

/** 그 방향의 농장 바깥 그림 한 장을 조금씩 굽는다(FloorBaker). */
export function* paintFarmOutlandSteps(r: number, frame: FarmFrame, snow: boolean): Generator<void, HTMLCanvasElement, void> {
  const land = yield* farmBeyondSteps(snow);
  yield;
  const things = planThings(land);
  yield;
  const { width: W, height: H } = frame;
  const image = new ImageData(W, H);
  const dst = new Uint32Array(image.data.buffer);
  const fog = farmFog(snow);
  const fogR = (fog >> 16) & 255;
  const fogG = (fog >> 8) & 255;
  const fogB = fog & 255;
  dst.fill((0xff000000 | (fogB << 16) | (fogG << 8) | fogR) >>> 0);
  const back = (4 - r) % 4;
  const N = FARM_SPAN;
  const world = (vx: number, vy: number) => turnPoint(vx, vy, back, N);
  const view = (gx: number, gy: number) => turnPoint(gx, gy, r, N);
  /** 월드 칸 좌표의 그림 안 픽셀 */
  const spot = (gx: number, gy: number, lift = 0) => {
    const v = view(gx, gy);
    return { x: Math.round(ORIGIN_X + (v.x - v.y) * 16 - frame.left), y: Math.round(ORIGIN_Y + (v.x + v.y) * 8 - frame.top - lift), depth: v.x + v.y };
  };
  /** 맵에서 떨어진 거리로 안개를 섞는 비율(여덟 단계) */
  const hazeAt = (d: number) => {
    const t = (d - HAZE_FROM) * HAZE;
    return t <= 0 ? 0 : Math.round(Math.min(HAZE_MAX, t) * 24) / 24;
  };
  const put = (i: number, c: number, t: number) => {
    const R = (c >> 16) & 255;
    const G = (c >> 8) & 255;
    const B = c & 255;
    dst[i] = (0xff000000 | ((B + (fogB - B) * t) << 16) | ((G + (fogG - G) * t) << 8) | (R + (fogR - R) * t)) >>> 0;
  };

  // 언덕이 화면에서 차지하는 범위: 이 안의 픽셀만 높이를 따진다.
  const kc = spot(FARM_KNOLL.x, FARM_KNOLL.y);
  const kHalfX = (FARM_KNOLL.r + 2) * 32;
  const kHalfY = (FARM_KNOLL.r + 2) * 16;
  const topMost = FARM_MAX_LEVEL * FARM_STEP;
  const SLOPE = snow ? [0xb3c4d8, 0xa3b6cc] : [0x5a9440, 0x4c8436];
  const LIP = snow ? 0xffffff : 0xa4d468;

  let t0 = performance.now();
  for (let y = 0; y < H; y++) {
    const wy = frame.top + y + 0.5;
    const v0 = (wy - ORIGIN_Y) / 8;
    const inKnollRow = Math.abs(y - kc.y + topMost / 2) < kHalfY + topMost;
    for (let x = 0; x < W; x++) {
      const u = (frame.left + x + 0.5 - ORIGIN_X) / 16;
      let p = world((u + v0) / 2, (v0 - u) / 2);
      // 맵 안쪽은 바닥 그림이 덮는다.
      if (p.x > 1 && p.y > 1 && p.x < N - 1 && p.y < N - 1) {
        x += Math.max(0, Math.floor(Math.min(p.x - 1, p.y - 1, N - 1 - p.x, N - 1 - p.y) * 16) - 1);
        continue;
      }
      const sx = frame.left + x;
      const sy = frame.top + y;
      let c: number;
      if (inKnollRow && Math.abs(x - kc.x) < kHalfX) {
        // 높은 데부터 내려오며 이 픽셀에 보이는 땅을 찾는다: 윗면이거나, 그보다 높은 단의 앞 비탈이다.
        c = -1;
        for (let h = topMost; h >= 0; h--) {
          const v = v0 + h / 8;
          const q = world((u + v) / 2, (v - u) / 2);
          const lv = land.level(q.x, q.y) * FARM_STEP;
          if (lv < h) continue;
          p = q;
          if (lv === h) {
            c = land.color(q.x, q.y, sx, sy);
            // 단 끝의 밝은 턱: 바로 앞(화면 아래)이 낮으면
            if (h > 0) {
              const v2 = v0 + (h + 1.5) / 8;
              const q2 = world((u + v2) / 2, (v2 - u) / 2);
              if (land.level(q2.x, q2.y) * FARM_STEP < h && land.road(q.x, q.y) > 0) c = LIP;
            }
          } else {
            const faceTop = lv - h;
            c = land.road(q.x, q.y) < 0 ? (snow ? 0xaab0bb : 0x8e6c44) : SLOPE[faceTop < FARM_STEP / 2 || hash2(sx, sy) > 0.8 ? 0 : 1];
          }
          break;
        }
        if (c < 0) c = land.color(p.x, p.y, sx, sy);
      } else c = land.color(p.x, p.y, sx, sy);
      put(x + y * W, c, hazeAt(land.away(p.x, p.y)));
    }
    if ((y & 3) === 3 && performance.now() - t0 > STEP_MS) {
      yield;
      t0 = performance.now();
    }
  }

  // 서 있는 것을 뒤에서 앞으로
  interface Draw {
    s: Stamp;
    x: number;
    y: number;
    depth: number;
    flip: boolean;
    haze: number;
    shadow: boolean;
  }
  const draws: Draw[] = [];
  for (const t of things) {
    // 눈 덮인 밭에는 해바라기가 없다.
    if (snow && t.name === FARM_WOODS.sunflower && land.zone(t.x, t.y) >= 0) continue;
    const at = spot(t.x, t.y, land.level(t.x, t.y) * FARM_STEP);
    const s = stampOf(t.name, snow);
    if (at.x + s.half + 40 < 0 || at.x - s.half - 40 >= W || at.y < 0 || at.y - s.tall >= H) continue;
    draws.push({ s, x: at.x, y: at.y, depth: at.depth, flip: t.flip, haze: hazeAt(land.away(t.x, t.y)), shadow: true });
  }
  const site = (st: FarmSite, tail: string) => {
    // 차지하는 칸의 앞 꼭짓점(보기 좌표에서 가장 앞)이 그림의 밑변 가운데다.
    const a = view(st.x, st.y);
    const b = view(st.x + st.w, st.y + st.d);
    const fx = Math.max(a.x, b.x);
    const fy = Math.max(a.y, b.y);
    const f = world(fx, fy);
    const lift = land.level(st.x + st.w / 2, st.y + st.d / 2) * FARM_STEP;
    const at = spot(f.x, f.y, lift);
    return { s: stampOf(viewArt(st.sprite, tail), snow), x: at.x, y: at.y, depth: fx + fy - 0.5, flip: false, haze: hazeAt(land.away(st.x + st.w / 2, st.y + st.d / 2)), shadow: false };
  };
  for (const st of FARM_SITES) {
    const { tail, front } = siteView(st, r);
    const d = site(st, tail);
    if (st === FARM_MILL && !front) {
      // 뒤에서 본 풍차: 멈춘 날개가 탑 뒤에 있다(앞에서 볼 때는 GameScene이 도는 날개를 얹는다).
      const hub = farmSailsAt(r, frame);
      draws.push({ s: sailStamp(SAILS_STILL, snow), x: hub.x, y: hub.y, depth: d.depth - 0.01, flip: false, haze: d.haze, shadow: false });
    }
    draws.push(d);
  }
  draws.push(site(FARM_BRIDGE, r % 2 ? '-x' : ''));
  if (ranchOpen()) draws.push(site(FARM_RANCH_GATE, r % 2 ? '' : '-x'));
  draws.sort((a, b) => a.depth - b.depth);
  yield;
  t0 = performance.now();
  let count = 0;
  for (const { s, x: fx, y: fy, flip, haze, shadow } of draws) {
    if (shadow) {
      const rx = Math.round(s.half + 3);
      for (let j = -3; j <= 3; j++) {
        const Y = fy + j;
        if (Y < 0 || Y >= H) continue;
        const half = Math.floor(rx * Math.sqrt(1 - (j * j) / 10));
        for (let X = Math.max(0, fx - half); X <= Math.min(W - 1, fx + half); X++) {
          const o = dst[X + Y * W];
          dst[X + Y * W] = (0xff000000 | ((((o >> 16) & 255) * 0.78) << 16) | ((((o >> 8) & 255) * 0.78) << 8) | ((o & 255) * 0.78)) >>> 0;
        }
      }
    }
    const { xs, ys, rgb } = s;
    const dir = flip ? -1 : 1;
    for (let i = 0; i < rgb.length; i++) {
      const X = fx + xs[i] * dir;
      const Y = fy + ys[i];
      if (X >= 0 && Y >= 0 && X < W && Y < H) put(X + Y * W, rgb[i], haze);
    }
    if ((++count & 7) === 0 && performance.now() - t0 > STEP_MS) {
      yield;
      t0 = performance.now();
    }
  }

  // 가장자리 안개: 다섯 단계로 끊고 경계는 잡음으로 굽이지게
  for (let y = 0; y < H; y++) {
    const ey = Math.min(y, H - 1 - y);
    for (let x = 0; x < W; x++) {
      if (ey >= FADE && x === FADE) x = W - FADE;
      const ex = x < W - 1 - x ? x : W - 1 - x;
      const e = ex < ey ? ex : ey;
      const raw = 1 - e / FADE + (hash2(x >> 3, y >> 2) - 0.5) * 0.3 + (hash2(x, y) - 0.5) * 0.1;
      if (raw <= 0) continue;
      const t = Math.min(1, Math.ceil(raw * 6) / 6);
      const k = e < 2 ? 1 : t * t;
      const o = dst[x + y * W];
      const B = (o >> 16) & 255;
      const G = (o >> 8) & 255;
      const R = o & 255;
      dst[x + y * W] = (0xff000000 | ((B + (fogB - B) * k) << 16) | ((G + (fogG - G) * k) << 8) | (R + (fogR - R) * k)) >>> 0;
    }
    if ((y & 15) === 15 && performance.now() - t0 > STEP_MS) {
      yield;
      t0 = performance.now();
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  yield;
  for (let y = 0; y < H; y += 160) {
    ctx.putImageData(image, 0, 0, 0, y, W, Math.min(160, H - y));
    yield;
  }
  return canvas;
}

/**
 * 풍차 날개의 축이 놓이는 자리. frame을 주면 그 그림 안의 픽셀, 없으면 월드 픽셀이다.
 * front는 날개가 탑 앞에 보이는 방향인지(이때만 도는 날개를 얹는다).
 */
export function farmSailsAt(r: number, frame?: FarmFrame) {
  const { tail, front } = siteView(FARM_MILL, r);
  const a = turnPoint(FARM_MILL.x, FARM_MILL.y, r, FARM_SPAN);
  const b = turnPoint(FARM_MILL.x + FARM_MILL.w, FARM_MILL.y + FARM_MILL.d, r, FARM_SPAN);
  const fx = Math.max(a.x, b.x);
  const fy = Math.max(a.y, b.y);
  const lift = FARM_MAX_LEVEL * FARM_STEP;
  const footX = Math.round(ORIGIN_X + (fx - fy) * 16 - (frame?.left ?? 0));
  const footY = Math.round(ORIGIN_Y + (fx + fy) * 8 - (frame?.top ?? 0) - lift);
  // 탑 그림(밑변 가운데가 땅 점) 안의 축 끝. '-x' 그림은 좌우가 뒤집혔고, 뒷모습은 축이 탑 가운데선 건너편으로 간다.
  const dx = FARM_SAILS.hubX - FARM_SAILS.towerW / 2;
  const dy = FARM_SAILS.hubY - (FARM_SAILS.towerH - 1);
  const mirror = tail === '-x' || tail === '-x-back' ? -1 : 1;
  return front ? { x: footX + dx * mirror, y: footY + dy, front } : { x: footX - dx * mirror, y: footY + dy - dx, front };
}

/** 창 빛(glow.ts farm_window)의 빛무리 높이: 빛 자리는 땅 점으로 받으므로 창 가운데에서 이만큼 내린 점을 준다. */
const WINDOW_HEAD = 18;

/**
 * 바깥 건물의 창 빛(lights.ts enter에 넘김). 건물 그림은 방향마다 따로 그려져 창 자리가 달라, 지금 방향에 구운 그림의 창(FARM_WINDOWS)에 맞춘다.
 * 그 방향 그림에 창이 없으면 null을 돌려 끈다.
 */
export function farmSiteGlows(): { sprite: string; x: number; y: number; at: () => { x: number; y: number } | null }[] {
  const out: { sprite: string; x: number; y: number; at: () => { x: number; y: number } | null }[] = [];
  for (const st of ranchOpen() ? [...FARM_SITES, FARM_RANCH_GATE] : FARM_SITES) {
    for (let k = 0; k < 2; k++) {
      out.push({
        sprite: 'fm-window',
        x: st.x + k,
        y: st.y,
        at: () => {
          const r = viewTurn();
          const name = viewArt(st.sprite, st === FARM_RANCH_GATE ? (r % 2 ? '' : '-x') : siteView(st, r).tail);
          const spot = FARM_WINDOWS[name]?.[k];
          if (!spot) return null;
          const a = turnPoint(st.x, st.y, r, FARM_SPAN);
          const b = turnPoint(st.x + st.w, st.y + st.d, r, FARM_SPAN);
          const fx = Math.max(a.x, b.x);
          const fy = Math.max(a.y, b.y);
          const image = sprite(name);
          const lift = st === FARM_MILL ? FARM_MAX_LEVEL * FARM_STEP : 0;
          return {
            x: Math.round(ORIGIN_X + (fx - fy) * 16) + spot[0] - Math.round(image.width / 2),
            y: Math.round(ORIGIN_Y + (fx + fy) * 8) - lift + spot[1] - (image.height - 1) + WINDOW_HEAD,
          };
        },
      });
    }
  }
  return out;
}
