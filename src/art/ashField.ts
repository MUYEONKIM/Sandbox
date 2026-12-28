import type { HillMap } from '../game/hillMaps';
import type { Outland } from '../game/outland';
import { lineGap } from '../game/rifts';
import type { HillView } from '../game/terrain';
import { ORIGIN_X, ORIGIN_Y, projectView, turnPoint } from '../iso';
import { hueField } from './hueField';
import { hash2 } from './pixels';
import { soft } from './plainLook';
import { mix, mul } from './terrainArt';
import { columns, EMBER, HEX, hexAt, hexed, hexTone, NX, NY, rope } from './volcanoLook';

/**
 * 재가 앉은 땅의 바깥(Outland.still.ash, 2026-12-28): 바닥 끝의 여섯모 돌기둥이 계단처럼 낮아져, 검은 껍질이 덮인 용암에 잠긴다. 뒤쪽에는 돌기둥이 벽처럼 솟고 멀리는 재구름에 묻힌다.
 * 기둥의 높이는 월드의 여섯모마다 하나라 어느 방향에서 보아도 같은 곳이다. 바닥보다 높이 솟는 기둥은 걷는 땅을 가리지 않을 만큼만 솟으므로, 앞에 오면 저절로 낮아진다.
 * 세로줄마다 앞에서 뒤로 훑으며 드러난 만큼만 칠한다. 방향마다 한 번 굽고, 용암의 불빛과 구름 속의 번쩍임은 4분의 1 크기의 그림으로 따로 넘긴다(game/ashAir.ts).
 */
const FAR = 0x1d1820;
const CLOUD = [0x231e23, 0x2f282f, 0x3d343d, 0x4c404c];
const CRUST = [0x221716, 0x2a1c1c, 0x342322, 0x3e2a29];
/** 재가 앉은 머리와 맨 머리. 걷는 바닥보다 한 단계 어둡다. */
const CAP = [0x604e4f, 0x685556, 0x6f5b5c];
const BARE = [0x3d3142, 0x44374a, 0x4c3d53];
const ROCK = [0x403446, 0x4d3e54, 0x594861];
/** 무리마다 자줏빛 기둥 사이에 섞이는 남빛 기둥 */
const NIGHT = [0x37384c, 0x41435a, 0x4c4d68];
const GLOW = 0xb4501c;
const SOOT = 0x151117;
/** 멀어서 무늬가 사라진 기둥 */
const OUTLINE = 0x302734;
/** 맵 둘레로 셈하는 칸 */
const PAD = 24;
/** 바깥 기둥의 굵기(바닥의 여섯모에 견준 배수). 굵은 것이 먼저 자리를 잡는다. */
const THICK = [2.2, 1.55, 1];
interface Layer {
  k: number;
  wide: number;
  tall: number;
  q0: number;
  r0: number;
  drop: Int16Array;
  away: Float32Array;
  /** 0 맨 머리, 1 재가 앉음, 2 재에 묻혀 이음매가 안 보임 */
  coat: Uint8Array;
  on: Uint8Array;
}
/** 가장 높이 솟는 기둥(px) */
const TALLEST = 190;
const STEP_MS = 2.5;
export const PART = 4;
const pack = (c: number) => (0xff000000 | ((c & 255) << 16) | (c & 0xff00) | (c >> 16)) >>> 0;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** 0~1을 여덟 단으로 끊고 사이는 점 무늬로 */
const steps = (t: number, X: number, Y: number) => Math.max(0, Math.min(1, Math.floor(t * 8 + (BAYER[(X & 3) + (Y & 3) * 4] + 0.5) / 16) / 8));

/** 바깥 그림에 딸린 두 장: 용암의 불빛, 구름 속의 번쩍임 */
export interface AshLight {
  ember: HTMLCanvasElement;
  flash: HTMLCanvasElement;
  /** 바깥 그림의 왼쪽 위(월드 px) */
  left: number;
  top: number;
}
const lights = new WeakMap<Outland, AshLight[]>();
/** 그 방향의 바깥 그림을 구웠으면 딸린 두 장 */
export const ashLight = (out: Outland, r: number) => lights.get(out)?.[r] ?? null;

/** 용암 한 자리: 검은 껍질 조각과 그 사이의 금. heat는 금이 밝은 정도(0이면 다 식은 금) */
const lava = { c: 0, heat: 0 };
/** 껍질 조각마다의 씨앗 자리와 빛깔(위치 u, v, 빛깔). 같은 맵을 네 방향으로 구우므로 맵마다 한 번 셈한다. */
const PLATES = 160;
let plates = new Float32Array(0);
let platesOf = -1;
function sow(seed: number) {
  if (platesOf === seed) return;
  platesOf = seed;
  plates = new Float32Array(PLATES * PLATES * 3);
  for (let j = 0; j < PLATES; j++) {
    for (let i = 0; i < PLATES; i++) {
      const at = (i + j * PLATES) * 3;
      plates[at] = i + 0.15 + hash2(i + seed, j + 5) * 0.7;
      plates[at + 1] = j + 0.15 + hash2(i + 71, j + seed) * 0.7;
      plates[at + 2] = hash2(i + 3, j + 91);
    }
  }
}
/** least는 금마다의 가장 낮은 밝기를 돌려주는 함수(금 가까이에서만 부른다) */
function molten(x: number, y: number, seed: number, least: () => number) {
  // 흐르는 쪽(x + y)으로 긴 조각
  const u = (x - y) * 0.62 + 80;
  const v = (x + y) * 0.36 + 40 + soft(x + 50, y + 50, 2.2, seed + 3) * 0.7;
  const i = Math.max(1, Math.min(PLATES - 2, Math.floor(u)));
  const j = Math.max(1, Math.min(PLATES - 2, Math.floor(v)));
  let a = 99;
  let b = 99;
  let one = 0;
  for (let n = -1; n <= 1; n++) {
    for (let m = -1; m <= 1; m++) {
      const at = (i + m + (j + n) * PLATES) * 3;
      const dx = plates[at] - u;
      const dy = plates[at + 1] - v;
      const d = dx * dx + dy * dy;
      if (d < a) {
        b = a;
        a = d;
        one = plates[at + 2];
      } else if (d < b) b = d;
    }
  }
  lava.heat = 0;
  const gap = Math.sqrt(b) - Math.sqrt(a);
  let near = 1;
  let warm = false;
  if (gap < 0.23) {
    const crack = gap + (soft(x + 7, y + 7, 0.4, 9) - 0.5) * 0.07;
    // 뜨거운 줄기는 좁게 굽이쳐 흐르고 나머지 금은 식어 있다.
    const run = Math.min(1, Math.max(least(), 1 - Math.min(1, Math.abs(soft(x + 60, y + 60, 5.5, seed + 23) - 0.5) * 6)));
    const wide = 0.02 + run * 0.085;
    if (crack < wide) {
      const t = 1 - crack / wide;
      lava.heat = run * (0.35 + t * 0.65);
      lava.c = run < 0.16 ? EMBER[0] : t > 0.62 && run > 0.55 ? EMBER[3] : t > 0.25 && run > 0.3 ? EMBER[2] : EMBER[1];
      return lava;
    }
    if (crack < wide + 0.05) near = 0.7;
    warm = crack < wide + 0.07 && run > 0.3;
  }
  lava.c = mul(CRUST[Math.min(3, (rope(x * 1.1, y * 1.1) * 3 + one) | 0)], near);
  if (warm) lava.c = mix(lava.c, EMBER[1], 0.3);
  return lava;
}

export function* paintAshSteps(data: HillMap, out: Outland, view: HillView, frame: { left: number; top: number; width: number; height: number }, fade: (dst: Uint32Array, y: number) => void): Generator<void, HTMLCanvasElement, void> {
  const { left, top, width: W, height: H } = frame;
  const { r, hill } = view;
  const { size } = hill;
  const { deep, peaks = [], roof, lake, streams = [] } = out.still!.ash!;
  const seed = out.seed ?? 0;
  const back = (4 - r) % 4;
  const hues = data.hues ? hueField(data, size) : null;
  const hue = [0, 0, 0];
  const land = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && !hill.isOutside(Math.floor(x), Math.floor(y));
  const cells: number[] = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (land(x, y)) cells.push(x, y);

  // 보는 방향으로 돌린 걷는 땅. 줄마다 묻는 일이 많아 미리 펴 둔다.
  const seen = new Uint8Array(size * size);
  for (let k = 0; k < cells.length; k += 2) {
    const v = turnPoint(cells[k] + 0.5, cells[k + 1] + 0.5, r, size);
    seen[Math.floor(v.x) + Math.floor(v.y) * size] = 1;
  }
  const lies = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && seen[(x | 0) + (y | 0) * size] === 1;

  // 앞쪽(화면 아래)인 정도 0~1: 위로 거슬러 올라가 걷는 땅이 있거나, 땅의 가운데보다 한참 앞이다.
  let middle = 0;
  for (let k = 0; k < cells.length; k += 2) {
    const v = turnPoint(cells[k] + 0.5, cells[k + 1] + 0.5, r, size);
    middle += (v.x + v.y) / (cells.length / 2);
  }
  const ahead = (v: { x: number; y: number }) => {
    let hits = 0;
    for (const o of [-1.4, 0, 1.4]) {
      for (let s = 0.4; s < 7; s += 0.6) {
        if (lies(v.x - s + o, v.y - s - o)) {
          hits++;
          break;
        }
      }
    }
    return Math.max(hits / 3, Math.min(1, (v.x + v.y - middle - 4) / 7));
  };

  // 굵기마다 여섯모 하나하나가 바닥에서 내려간 만큼(px, 0보다 작으면 솟았다). 용암이면 deep이다.
  const layers: Layer[] = [];
  let t0 = performance.now();
  for (const [n, k] of THICK.entries()) {
    const unit = HEX * k;
    const wide = Math.ceil((size + PAD * 2) / unit) + 4;
    const tall = Math.ceil((size + PAD * 2) / (unit * 0.8660254)) + 4;
    const q0 = Math.floor(-PAD / unit) - 2;
    const r0 = Math.floor(-PAD / (unit * 0.8660254)) - 2;
    const total = wide * tall;
    const layer: Layer = { k, wide, tall, q0, r0, drop: new Int16Array(total).fill(deep), away: new Float32Array(total), coat: new Uint8Array(total), on: new Uint8Array(total) };
    layers.push(layer);
    for (let at = 0; at < total; at++) {
      const hq = q0 + (at % wide);
      const hr = r0 + Math.floor(at / wide);
      const x = hq * unit + (hr & 1 ? unit / 2 : 0);
      const y = hr * unit * 0.8660254;
      // 굵은 기둥은 무리 지어 서고, 바닥에 맞닿은 줄은 바닥과 같은 굵기다.
      const own = k === 1 || soft(x + 70 + n * 9, y + 70, 2.8, seed + 61 + n) + hexTone(hq + n * 40, hr) * 0.3 > 0.76;
      if (!own) continue;
      let far = 99;
      for (let c = 0; c < cells.length; c += 2) {
        const dx = Math.max(cells[c] - x, 0, x - cells[c] - 1);
        const dy = Math.max(cells[c + 1] - y, 0, y - cells[c + 1] - 1);
        const d = dx * dx + dy * dy;
        if (d < far) far = d;
      }
      far = Math.sqrt(far);
      layer.away[at] = far;
      if (k > 1 && far < unit * 0.6) continue;
      layer.on[at] = 1;
      const v = turnPoint(x, y, r, size);
      const front = far < 16 ? ahead(v) : 1;
      // 기둥은 서넛씩 무리 지어 같은 높이이고, 군데군데 하나만 튀어나온다.
      const stray = hexTone(hq, hr);
      const one = stray > 0.8 ? stray : hash2(Math.floor(x / 1.5 + (hr & 2) * 0.3) + 17, Math.floor(y / 1.3) + 29);
      const calm = soft(x + 33, y + 33, 2.6, seed + 51) > 0.52;
      layer.coat[at] = calm ? 1 : 0;
      // 바닥 끝에서 이어지는 계단. 넓이는 자리마다 다르고, 앞쪽은 두세 줄 만에 용암에 닿는다.
      const span = 0.5 + Math.max(0, soft(x + 60, y + 60, 3.2, seed + 5) - (lake ? 0.55 : 0.4)) * (lake ? 2.4 : 5) * (1 - front * 0.62);
      let d = far < 0.05 ? 3 + one * 6 : far < span ? 6 + Math.floor((far / span) * 3.4) * deep * 0.2 + (calm ? 0 : (one - 0.4) * Math.min(20, deep * 0.4)) : deep;
      if (calm && far < span) layer.coat[at] = 2;
      // 용암에서 솟은 섬들
      const isle = soft(x + 90, y + 90, 3.6, seed + 31) - 0.66 - front * 0.1;
      if (!lake && far > 2.2 && isle > 0) {
        d = Math.min(d, deep - 6 - Math.floor(isle * 11) * 13 - (calm ? 0 : one * 12));
        if (calm) layer.coat[at] = 2;
      }
      let high = 0;
      for (const [px, py, reach, top] of peaks) {
        const near = 1 - Math.hypot(x - px, y - py) / reach;
        if (near > 0) high = Math.max(high, top * Math.min(1, near * 2.4) * (0.62 + one * 0.38));
      }
      // 솟은 기둥은 뒤와 옆만 둘러싸고 앞은 트인다.
      high *= 1 - front;
      if (high > 4 && far > 0.05) {
        // 뒤로 걷는 땅이 나올 때까지의 거리만큼만 솟는다.
        let room = TALLEST;
        for (let s = 0.12; s * 16 < high + 8; s += 0.12) {
          let hit = false;
          for (const o of [-0.42 * k, 0, 0.42 * k]) {
            if (lies(v.x - s + o, v.y - s - o)) hit = true;
          }
          if (hit) {
            room = lake ? -deep : Math.min(26, s * 5) - 9 - one * 8;
            break;
          }
        }
        d = Math.min(d, Math.max(-high, -TALLEST, Math.min(-room, d)));
        if (d < 0 && layer.coat[at] === 2) layer.coat[at] = 1;
      }
      layer.drop[at] = Math.max(-TALLEST, Math.min(deep, Math.round(d)));
      if ((at & 31) === 0 && performance.now() - t0 > STEP_MS) {
        yield;
        t0 = performance.now();
      }
    }
  }
  yield;

  // 월드의 칸마다: 0 용암뿐이고 구름에 다 묻힘, 1 용암뿐, 2 기둥이 섬. 굽는 동안 기둥을 찾는 수고를 던다.
  const span = size + PAD * 2;
  const busy = new Uint8Array(span * span);
  for (const { k, wide, q0, r0, drop, away, on } of layers) {
    const unit = HEX * k;
    for (let at = 0; at < on.length; at++) {
      if (!on[at]) continue;
      const code = drop[at] < deep ? 2 : away[at] < PAD * 0.62 ? 1 : 0;
      if (!code) continue;
      const hr = r0 + Math.floor(at / wide);
      const x = (q0 + (at % wide)) * unit + (hr & 1 ? unit / 2 : 0) + PAD;
      const y = hr * unit * 0.8660254 + PAD;
      for (let j = Math.max(0, Math.floor(y - unit * 0.6)); j <= Math.min(span - 1, y + unit * 0.6); j++) {
        for (let i = Math.max(0, Math.floor(x - unit * 0.6)); i <= Math.min(span - 1, x + unit * 0.6); i++) busy[i + j * span] = Math.max(busy[i + j * span], code);
      }
    }
  }

  const image = new ImageData(W, H);
  const dst = new Uint32Array(image.data.buffer);
  dst.fill(pack(FAR));
  const pw = Math.ceil(W / PART);
  const ph = Math.ceil(H / PART);
  const warm = new Float32Array(pw * ph);
  const white = new Float32Array(pw * ph);
  const light = NX.map((nx, k) => {
    // 보는 방향에서 그 변이 왼쪽을 보면 밝고 오른쪽을 보면 어둡다.
    const a = turnPoint(size / 2 + nx, size / 2 + NY[k], r, size);
    const side = a.x - size / 2 - (a.y - size / 2);
    return side < -0.6 ? 1.12 : side < 0.35 ? 0.92 : 0.66;
  });
  sow(seed + 13);
  const lee = light.reduce((low, v, k) => (v < light[low] ? k : low), 0);
  /** 가장 가는 기둥만 */
  const bare = layers.slice(2);
  const w = { x: 0, y: 0 };
  t0 = performance.now();
  for (let X = 0; X < W; X++) {
    const a = (X + left + 0.5 - ORIGIN_X) / 16;
    // 세로줄을 따라 올라가면 월드의 자리는 곧은 줄을 따라 움직인다.
    const zero = turnPoint(a / 2, -a / 2, back, size);
    const next = turnPoint((a + 1) / 2, (1 - a) / 2, back, size);
    const slope = { x: next.x - zero.x, y: next.y - zero.y };
    /** 아직 안 칠한 가장 아래 줄 */
    let low = H;
    let last = -1;
    let side = 0;
    /** 지금 기둥에서 보이는 옆면 */
    let face = 0;
    let along = 0;
    let lid = 0;
    let glow = 0;
    let brim = 8;
    let layer = layers[2];
    let at = -1;
    let q = 0;
    let hr = 0;
    let cx = 0;
    let cy = 0;
    /** 앞으로 이만큼의 줄은 같은 기둥이다 */
    let hold = 0;
    let cool = false;
    for (let base = H + TALLEST; base > -deep && low > 0; base--) {
      const b = (base + top + 0.5 - ORIGIN_Y) / 8;
      const vx = (a + b) / 2;
      const vy = (b - a) / 2;
      w.x = zero.x + slope.x * b;
      w.y = zero.y + slope.y * b;
      const on = lies(vx, vy);
      if (on) hold = 0;
      else if (hold > 0) hold--;
      else {
        const gx = Math.floor(w.x) + PAD;
        const gy = Math.floor(w.y) + PAD;
        const code = gx >= 0 && gy >= 0 && gx < span && gy < span ? busy[gx + gy * span] : 0;
        // 변까지 남은 거리만큼은 위로 올라가도 같은 기둥이다(한 줄에 0.0884칸).
        let room = 9;
        if (!code) at = -1;
        else for (layer of code === 2 ? layers : bare) {
          const { k } = layer;
          hexAt(w.x / k, w.y / k);
          room = Math.min(room, hexed.edge * k);
          const i = hexed.q - layer.q0;
          const j = hexed.r - layer.r0;
          at = i >= 0 && j >= 0 && i < layer.wide && j < layer.tall ? i + j * layer.wide : -1;
          if (at >= 0 && layer.on[at]) break;
        }
        hold = code ? Math.floor(room / 0.089) : 0;
        q = hexed.q;
        hr = hexed.r;
        cx = hexed.x * layer.k;
        cy = hexed.y * layer.k;
        side = hexed.side;
      }
      const inside = !on && at >= 0;
      const down = on ? 0 : inside ? layer.drop[at] : deep;
      const key = on ? -2 : at * 4 + layers.indexOf(layer);
      if (key !== last) {
        last = key;
        if (!on) {
          face = side;
          cool = soft(cx + 40, cy + 40, 3.4, seed + 81) > 0.5;
          lid = hexTone(q, hr);
          glow = hues ? hues.read(Math.max(0, Math.min(size, w.x)), Math.max(0, Math.min(size, w.y)), hue) : 0;
          along = Math.round((-(w.x - cx) * NY[face] + (w.y - cy) * NX[face]) * 26);
          brim = 11 * 0.7 * layer.k;
        } else glow = 0;
      }
      const y = base + down;
      if (y >= low) continue;
      const from = Math.max(0, y);
      const far = on ? 0 : inside ? layer.away[at] : PAD;
      const gone = Math.max(0, Math.min(1, (far - 4) / 9));
      if (from < H) {
        // 윗면
        let c: number;
        const hid = veil(gone, X + left, from + top, seed, X, from) >= 1;
        if (hid || on) c = SOOT;
        else if (down >= deep) {
          c = molten(w.x, w.y, seed + 13, () => streams.reduce((most, line) => Math.max(most, 1.15 - lineGap(line, w.x, w.y) * 0.5), 0.1 + (streams.length ? 0.1 : lake ? 0.2 : 0.24) * Math.max(0, Math.min(1, 1.3 - far / 6)))).c;
          if (lava.heat > 0.1) warm[(X >> 2) + (from >> 2) * pw] += lava.heat * (1 - gone);
        } else {
          const coat = layer.coat[at];
          let most = 0;
          for (let n = 0; n < 6; n++) most = Math.max(most, (w.x - cx) * NX[n] + (w.y - cy) * NY[n]);
          const edge = (HEX * layer.k) / 2 - most;
          c = (coat ? CAP : BARE)[Math.min(2, (lid * 3) | 0)];
          if (coat === 2) c = mul(CAP[1], (edge < 0.04 ? 0.92 : 1) * (0.94 + soft(w.x + 11, w.y + 11, 0.7, 33) * 0.16));
          else c = edge < 0.05 ? mul(c, 0.56) : edge < 0.11 ? mul(c, 1.14) : c;
          c = mix(c, OUTLINE, steps(gone * 1.6, X, from));
          // 낮은 기둥일수록 재 대신 그을음이다.
          c = mix(c, 0x2f263a, steps(Math.max(0, down / deep) * 0.8, X, from));
          if (roof && down < -90) c = SOOT;
        }
        dst[X + from * W] = pack(cloud.k > 0 ? mix(c, cloud.c, cloud.k) : c);
      }
      // 앞면: 윗면 바로 밑에서 앞에 칠한 것까지
      const end = Math.min(H, low);
      for (let Y = Math.max(0, y + 1); Y < end; Y++) {
        const k = Y - y;
        if (veil(gone, X + left, Y + top, seed, X, Y) >= 1) {
          dst[X + Y * W] = pack(cloud.c);
          continue;
        }
        let c: number;
        if (on) c = mul(columns(Math.round((vx - vy) * 16), k), vx - Math.floor(vx) < vy - Math.floor(vy) ? 0.72 : 1);
        else {
          const joint = (k + Math.floor(lid * 31)) % 31 === 0;
          c = k < 2 ? mul((layer.coat[at] ? CAP : BARE)[1], 1.05) : Math.abs(along) > brim ? SOOT : joint ? 0x261f2f : (cool ? NIGHT : ROCK)[Math.min(2, (hash2(q + 7, hr + 3) * 3) | 0)];
          if (k >= 2 && !joint) c = mul(c, light[face] * (hash2(along + q * 31, Y >> 3) > 0.86 ? 0.86 : 1));
        }
        if (gone > 0) c = mix(c, OUTLINE, steps(gone * 1.6, X, Y));
        // 깊을수록 어둡고, 용암 가까이의 밑동에는 주황빛이 비친다.
        const under = y + k - base;
        const sink = under > 0 ? under / deep : 0;
        c = mix(c, SOOT, steps(sink * 0.62, X, Y));
        const foot = deep - under;
        // 용암을 보는 면에는 주황빛이 은은하게 올라온다.
        if (foot < 58 && far < 10) c = mix(c, GLOW, steps((1 - foot / 58) ** 2 * (face === lee ? 0.2 : 0.38) * (1 - gone), X, Y));
        if (foot < 13 && far < 9) c = mix(c, EMBER[1], steps((1 - foot / 13) * 0.62 * (1 - gone), X, Y));
        // 불가의 빛이 둘레의 기둥에 비친다. 위로 갈수록 옅다.
        if (glow > 0) c = tint(c, hue, Math.max(0, 1 - Math.abs(under) / (roof ? 150 : 96)) * steps(Math.min(1, glow * (roof ? 2.4 : 1.5)), X, Y));
        // 큰 바위 지붕 밑: 높은 기둥의 위쪽은 어둠에 묻힌다.
        if (roof && under < -60) c = mix(c, 0x0d0c0d, steps((-under - 60) / 110, X, Y));
        dst[X + Y * W] = pack(cloud.k > 0 ? mix(c, cloud.c, cloud.k) : c);
      }
      low = Math.min(low, from);
    }
    if (performance.now() - t0 > STEP_MS) {
      yield;
      t0 = performance.now();
    }
  }
  if (roof) {
    yield* eaves(dst, W, H, cells.map((_, k) => (k & 1 ? null : turnPoint(cells[k] + 0.5, cells[k + 1] + 0.5, r, size))).flatMap((v) => (v ? [[(v.x - v.y) * 16 + ORIGIN_X - left, (v.x + v.y) * 8 + ORIGIN_Y - top - 8]] : [])));
    yield;
  }
  // 멀리 깔린 구름의 안쪽: 번쩍일 때만 희게 비친다.
  const mid = projectView(size / 2, size / 2);
  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) {
      const X = x * PART + left - mid.x;
      const Y = y * PART + top - mid.y;
      const out0 = Math.hypot(X / 460, Y / 250) - 0.9;
      if (out0 <= 0) continue;
      const puff = soft(X / 90 + 60, Y / 46 + 60, 1, seed + 41);
      white[x + y * pw] = Math.max(0, Math.min(1, out0 * 1.6)) * Math.max(0, puff - 0.42) * 1.9;
    }
  }
  yield;
  for (let y = 0; y < H; y++) {
    fade(dst, y);
    if ((y & 63) === 63) yield;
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
  const pair = lights.get(out) ?? [];
  pair[r] = { ember: haze(blur(warm, pw, ph), pw, ph, 0xe8641e, 0.2), flash: haze(white, pw, ph, 0xd9d6d2, 1), left, top };
  lights.set(out, pair);
  yield;
  return canvas;
}

/** 스민 불빛을 더한다. */
function tint(c: number, hue: readonly number[], k: number) {
  const at = (i: number) => Math.min(255, ((c >> (16 - i * 8)) & 255) + hue[i] * k * 92) << (16 - i * 8);
  return at(0) | at(1) | at(2);
}

/** 앞으로 내민 큰 바위의 처마: 여섯모 밑면이 비늘처럼 겹쳐 뒷벽 위로 내려오고, 바로 밑의 벽에는 그늘이 진다. at은 걷는 칸마다 위 꼭짓점(그림 px) */
function* eaves(dst: Uint32Array, W: number, H: number, at: number[][]): Generator<void, void, void> {
  const edge = new Float32Array(W).fill(H);
  let from = W;
  let to = 0;
  for (const [x, y] of at) {
    for (let d = -16; d < 16; d++) {
      const X = Math.round(x + d);
      if (X < 0 || X >= W) continue;
      edge[X] = Math.min(edge[X], y + Math.abs(d) / 2);
      from = Math.min(from, X);
      to = Math.max(to, X);
    }
  }
  if (to <= from) return;
  const apex = edge.reduce((a, b) => Math.min(a, b), H);
  /** 그 세로줄에서 처마가 내려오는 곳 */
  const hem = (x: number) => apex - 58 + (edge[Math.max(from, Math.min(to, Math.round(x)))] - apex) * 0.4 - Math.max(0, from - 20 - x, x - to - 20) * 1.1;
  // 밑면은 화면에 눕힌 여섯모(가로 36, 세로 약 20px)가 비늘처럼 겹친 것이다. 여섯모 하나는 통째로 있거나 없다.
  const wide = 36 / HEX;
  const tall = 21 / HEX;
  const centre = (from + to) / 2;
  const half = (to - from) / 2;
  let t0 = performance.now();
  for (let X = 0; X < W; X++) {
    if (performance.now() - t0 > STEP_MS) {
      yield;
      t0 = performance.now();
    }
    let drip = -1;
    for (let Y = Math.min(H - 1, Math.ceil(hem(X)) + 34); Y >= 0; Y--) {
      // 크기와 모양이 저마다 다르게 자리를 일그러뜨린다.
      hexAt((X + (soft(X / 38 + 9, Y / 30 + 9, 1, 3) - 0.5) * 19) / wide + 40, (Y + (soft(X / 34 + 9, Y / 26 + 9, 1, 17) - 0.5) * 14) / tall + 40);
      const x = (hexed.x - 40) * wide;
      const y = (hexed.y - 40) * tall;
      const one = hexTone(hexed.q, hexed.r);
      const k = hem(x) + (hash2(Math.floor(hexed.q / 2), 11) - 0.5) * 16 - y;
      const at = X + Y * W;
      if (k < 0) continue;
      if (drip < 0) drip = Y;
      const { edge: rim } = hexed;
      const low = (Y - y) / 9;
      // 불빛은 아래에서 올라온다: 여섯모마다 아래 끝이 밝고, 안쪽과 옆으로 갈수록 어둠에 묻힌다.
      const base = one > 0.66 ? 0x503633 : one > 0.33 ? 0x46302c : 0x3e2a27;
      const lip = hexed.side === 1 || hexed.side === 2;
      const c = rim < 0.016 ? 0x171213 : lip && rim < 0.075 ? mul(base, 1.55) : mul(base, low > 0.5 ? 1.18 : low > -0.1 ? 1 : low > -0.6 ? 0.8 : 0.62);
      dst[at] = pack(mix(c, 0x0f0e0f, steps(Math.min(1, k / 84 + Math.max(0, Math.abs(X - centre) / half - 0.7) * 0.9), X, Y)));
    }
    if (drip < 0) continue;
    for (let Y = drip + 1; Y < Math.min(H, drip + 32); Y++) {
      const old = dst[X + Y * W];
      dst[X + Y * W] = pack(mix(((old & 255) << 16) | (old & 0xff00) | ((old >> 16) & 255), SOOT, steps(0.72 * (1 - (Y - drip) / 32), X, Y)));
    }
  }
}

/** 멀수록 재구름에 묻힌다: 그 자리 구름의 빛깔(cloud.c)과 덮은 정도(cloud.k). 다 덮였으면 밑은 셈하지 않는다. */
const cloud = { c: 0, k: 0 };
function veil(gone: number, x: number, y: number, seed: number, X: number, Y: number) {
  cloud.k = 0;
  if (gone <= 0) return 0;
  const puff = soft(x / 84 + 80, y / 34 + 80, 1, seed + 41) * 0.68 + soft(x / 27 + 80, y / 13 + 80, 1, seed + 43) * 0.32;
  cloud.c = CLOUD[Math.max(0, Math.min(3, Math.floor(puff * 5.4 - 0.8 + (BAYER[(X & 3) + (Y & 3) * 4] / 16 - 0.5) * 0.9)))];
  return (cloud.k = steps(gone * 1.25 + (puff - 0.5) * 0.9 * Math.min(1, gone * 3), X, Y));
}

function blur(from: Float32Array, w: number, h: number) {
  let now = from;
  for (let n = 0; n < 2; n++) {
    const to = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const k = x + y * w;
      to[k] = now[k] * 0.3 + (now[k - 1] + now[k + 1]) * 0.2 + (now[k - w] + now[k + w]) * 0.15;
    }
    now = to;
  }
  return now;
}

function haze(field: Float32Array, w: number, h: number, color: number, power: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const image = new ImageData(w, h);
  for (let k = 0; k < field.length; k++) {
    image.data[k * 4] = color >> 16;
    image.data[k * 4 + 1] = (color >> 8) & 255;
    image.data[k * 4 + 2] = color & 255;
    image.data[k * 4 + 3] = Math.min(255, field[k] * power * 255);
  }
  canvas.getContext('2d')!.putImageData(image, 0, 0);
  return canvas;
}
