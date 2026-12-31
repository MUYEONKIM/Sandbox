import { clamp, ease, lot, swell, TAU, type Plot } from './dots';

/** 신호의 그림 셈. 작업 스레드(bakeWorker.ts)에서 돈다. 치수는 signs.ts도 쓴다 */
export const v07: Plot = (x, y, t, put) => {
  if (y < 8 || y > 33) return;
  const a = (y - 8) / 25;
  for (const s of [-1, 1]) {
    const d = Math.abs(x - 24 - s * (2 + 3 * a) - Math.round(a * 5 * Math.sin(t * TAU * 2 - 4 * a + s * .3)));
    if (d <= (a > .84 ? 3 : 2)) put(d >= 2 ? 0x845834 : (x + y) % 5 < 2 ? 0xffd994 : 0xfffbed, 1);
  }
};
export const v08: Plot = (x, y, t, put) => {
  const u = Math.abs(x - 24), v = y - 17, a = 1 + swell(t, .5, .45);
  const d = ((u - 10) / (5 * a)) ** 2 + ((v - u * .45) / 5) ** 2;
  if (d < 1.26) put(d > 1 ? 0x285530 : Math.abs(v - u * .45) < 1 ? 0xffef99 : v < u * .45 ? 0xbbec64 : 0x63b849, 1);
};
export const v09: Plot = (x, y, t, put) => {
  const light = x < 24 ? swell(t, .2, .2) : swell(t, .51, .11) + swell(t, .74, .11);
  const d = Math.hypot(Math.abs(x - 24) - 10, y - (x < 24 ? 14 : 24));
  if (d < 10) put(d < 3 ? 0xfffdda : 0xff8850, (.4 + light) * (d < 3 ? 1 : 1 - d / 10));
};
export const v10: Plot = (x, y, t, put) => {
  for (let i = 0; i < 3; i++) {
    const u = Math.abs(x - 12 - i * 12), v = Math.abs(y - 24 + (i === 1 ? 9 : 0));
    const light = .54 + .46 * swell(t, .22 + .24 * i, .22);
    if (u + v < 8 && u * v < 9) put(0x273174, light * .8);
    if (u + v < 7 && u * v < 4) put(i === 1 ? 0xffed9b : 0xb6eeff, light);
  }
};
export const v11: Plot = (x, y, t, put) => {
  const u = Math.abs(x - 24), v = y - 18, a = x < 24 ? 1 : 1 - .8 * swell(t, .5, .12);
  if (x > 24 && v < 10 && Math.hypot(x - 35 + 9 * Math.sin(t * TAU), v * .44) < 4) put(0x431e2b, .45);
  if (Math.abs(u - 7) < 3 && v > 2 && v < 10) put(0xffe8bf, a);
  const d = Math.hypot(u - 7 + Math.sin(t * TAU * 3 + x * .1), (v + 2) * .66);
  if (d < 9) put(d < 2 ? 0xfff8c6 : 0xff9135, a * (d < 3 ? 1 : 1 - d / 9));
};
export const v12: Plot = (x, y, t, put) => {
  const a = (t * 2) % 1, u = x - (t < .5 ? 15 : 31), v = y - 22 + a * 5;
  const d = Math.hypot(u + v * .45, v * .7);
  if (d < (v < 0 ? 7 : 5) && Math.abs(v - 3) > .5) put(0x9c5737, .78 * (1 - a));
  if (d < (v < 0 ? 6 : 4) && Math.abs(v - 3) > 1) put(d < 3 ? 0xffeaae : 0xc99054, (1 - a) * 1.4);
};
export const v13: Plot = (x, y, t, put) => {
  for (let i = 0; i < 3; i++) {
    const u = Math.abs(x - 11 - 13 * i), v = Math.abs(y - [24, 12, 21][i]);
    if (u + v <= 7 && (u <= 1 || v <= 1 || Math.abs(u - v) < 2)) put(0x4c6eab, .72);
    if (u + v <= 6 && (!u || !v || u === v)) put(u + v < 4 ? 0xffffff : 0x92dfff, .8 + .2 * Math.sin(t * TAU + i));
  }
};

export const BEAM_W = 132, BEAM_H = 140;
/** 틈에서 부챗살로 새는 빛줄기 셋이 천천히 기운다 */
export const beam: Plot = (x, y, t, put) => {
  const dx = x - BEAM_W / 2, up = BEAM_H - 4 - y;
  if (up < 0) return;
  const breath = 0.62 + 0.38 * swell(t, 0.5, 0.5);
  let v = 0, core = 0;
  for (let i = 0; i < 3; i++) {
    const lean = [-0.38, 0.03, 0.42][i] + Math.sin(t * TAU + i * 1.9) * 0.075;
    const s = Math.sin(lean), c = Math.cos(lean);
    const far = dx * s + up * c;
    const side = Math.abs(dx * c - up * s);
    const long = [112, 134, 100][i];
    const half = 3.2 + far * [0.07, 0.085, 0.065][i];
    if (far <= 0 || far > long || side > half) continue;
    const glow = (1 - far / long) ** 0.75 * (0.4 + 0.6 * (1 - side / half));
    v = Math.max(v, glow);
    if (side < half * 0.36) core = Math.max(core, 1 - far / long);
  }
  if (v > 0) put(core > 0.42 ? 0xfaf0ff : core > 0.1 ? 0xdcb4ff : 0xa866ff, v * breath * 0.92);
  // 빛줄기 안을 떠오르는 가루
  for (let i = 0; i < 9; i++) {
    const rise = (lot(i) + t) % 1;
    const mx = Math.round((lot(i + 20) - 0.5) * (18 + rise * 76)), my = Math.round(rise * 116);
    const d = Math.abs(dx - mx) + Math.abs(up - my);
    if (d === 0 || (d === 1 && i % 3 === 0)) put(0xffffff, d ? 0.45 : (1 - rise) * 1.1);
  }
};

export const RING_W = 190, RING_H = 84;
/** 종 아래에서 납작한 고리 셋이 차례로 퍼진다. 뒤쪽 절반은 옅다(건물 뒤로 돈다) */
export const ring: Plot = (x, y, t, put) => {
  const dx = x - RING_W / 2, dy = (y - RING_H / 2) * 2.2;
  const r = Math.hypot(dx, dy);
  for (let i = 0; i < 3; i++) {
    const p = (t - 0.06 - i * 0.11) / 0.42;
    if (p <= 0 || p >= 1) continue;
    const off = Math.abs(r - (14 + (1 - (1 - p) ** 1.7) * 78));
    if (off > 3.6) continue;
    const back = dy < -4 ? 0.3 : 1;
    put(off < 1.3 ? 0xf6ffe9 : 0x1fae84, (1 - p) ** 0.55 * back * (off < 1.3 ? 1.1 : 0.8));
  }
};

/** 한 층의 옥빛: 두 벽을 따라 꺾인 띠(폭 w, 가운데가 내려온다) */
export const storey = (w: number): Plot => (x, y, t, put) => {
  const dx = Math.abs(x - w / 2), base = 6 + (w / 2 - dx) / 2;
  const d = y - base;
  if (d < -3 || d > 15) return;
  const power = [0.45, 1, 0.8, 0.4][Math.round(t * 4)];
  const inside = d >= 1 && d <= 11 && dx < w / 2 - 3;
  put(inside ? (d < 7 ? 0xeafff2 : 0x6ff0bf) : 0x3fd6a2, power * (inside ? 1.05 : 0.6) * (dx < 2 ? 0.5 : 1));
};

export const PANE = 74;
/** 켜진 창: 창의 꼴(poly, 가운데에서 잰 점들)을 채우고 둘레로 빛이 번진다 */
export const pane = (poly: readonly (readonly number[])[]): Plot => (x, y, t, put) => {
  const px = x - PANE / 2 + 0.5, py = y - PANE / 2 + 0.5;
  let inside = false, near = 1e9;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inside = !inside;
    const k = clamp(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1));
    near = Math.min(near, Math.hypot(px - ax - (bx - ax) * k, py - ay - (by - ay) * k));
  }
  const breath = 0.7 + 0.3 * swell(t, 0.5, 0.5);
  if (inside) return put(near < 1.2 ? 0xf09a2c : py < 0 ? 0xfff6c4 : 0xffd968, 1);
  if (near < 26) put(near < 6 ? 0xffd070 : 0xff9f38, (1 - near / 26) ** 1.8 * 0.72 * breath);
};

export const PUFF_W = 56, PUFF_H = 84;
/** 굴뚝에서 짧게 두 번 뿜는 김 */
export const puff: Plot = (x, y, t, put) => {
  for (let i = 0; i < 8; i++) {
    const p = (t - (i < 4 ? 0.04 : 0.17) - (i % 4) * 0.018) / 0.34;
    if (p <= 0 || p >= 1) continue;
    const cx = PUFF_W / 2 + Math.sin(i * 2.4) * 3 * p + p * p * 13 + (lot(i) - 0.5) * 9 * p;
    const cy = PUFF_H - 5 - (1 - (1 - p) ** 2) * (50 + (i % 4) * 7);
    const r = 3 + p * 7.5;
    const d = Math.hypot(x - cx, y - cy) / r;
    if (d < 1) put(y - cy < -r * 0.2 ? 0xffffff : 0xd9dde8, (1 - p) ** 0.7 * (d < 0.72 ? 0.85 : 0.5));
  }
};

/** 틈 안에서 일렁이는 푸른 불(폭 w, 높이 h의 틈). 틈 위로 조금 넘친다 */
export const flame = (w: number, h: number): Plot => (x, y, t, put) => {
  const dx = (x - w / 2) / (w / 2), up = h + 13 - y;
  if (up < 0) return;
  const wave = Math.sin(x * 0.42 + t * TAU * 4) * 0.2 + Math.sin(x * 0.17 - t * TAU * 3) * 0.24 + Math.sin(x * 0.9 + t * TAU * 7) * 0.1;
  const top = h * (0.78 + wave) * (1 - dx * dx * 0.7) + 8 * swell(t, 0.5, 0.5);
  const floor = 3 + dx * dx * h * 0.5;
  if (up > top || up < floor) return;
  const heat = 1 - up / top;
  const low = up - floor < 2;
  put(low ? 0x2e9cff : heat > 0.72 ? 0xeaffff : heat > 0.42 ? 0x7cecff : heat > 0.16 ? 0x2e9cff : 0x2450d8, low ? 0.6 : 0.55 + heat * 0.5);
};

export const POOL_W = 176, POOL_H = 84;
/** 땅에 번지는 빛. 숨쉬듯 넓어진다 */
export const pool = (inner: number, outer: number): Plot => (x, y, t, put) => {
  const breath = swell(t, 0.5, 0.5);
  const d = Math.hypot((x - POOL_W / 2) / (POOL_W / 2), (y - POOL_H / 2) / (POOL_H / 2)) / (0.8 + breath * 0.2);
  if (d < 1) put(d < 0.45 ? inner : outer, (1 - d) ** 1.1 * (0.5 + breath * 0.32));
};

export const JET_W = 92, JET_H = 112;
/** 모래에서 솟는 가는 물줄기와 젖은 둘레, 반짝임 */
export const jet: Plot = (x, y, t, put) => {
  const dx = x - JET_W / 2, foot = JET_H - 20, up = foot - y;
  const wet = Math.hypot(dx / 40, (y - foot) / 17);
  if (wet < 1) put(wet < 0.4 ? 0x4fa9cc : wet < 0.72 ? 0x8a6a3c : 0xa5813f, wet < 0.4 ? 0.9 : wet < 0.72 ? 0.62 : 0.4);
  const ripple = Math.hypot(dx / 14, (y - foot) / 6);
  const run = (t * 7) % 1;
  if (Math.abs(ripple - run) < 0.13) put(0xe6fbff, 0.9 * (1 - run));
  const tall = 62 + swell(t, 0.5, 0.5) * 20 + Math.sin(t * TAU * 6) * 2;
  const bend = Math.sin(up * 0.09 - t * TAU * 5) * (up / tall) * 1.6;
  const half = 2 + (1 - up / tall) * 1.6;
  const off = Math.abs(dx - bend);
  if (up >= 0 && up < tall && off <= half + 1) put(off > half ? 0x2b86ad : dx - bend < 0.2 ? 0xffffff : 0x8fe0f6, 1);
  // 꼭대기에서 벌어지는 물머리
  const crown = Math.hypot((dx - bend) / 11, (up - tall + 1) / 6);
  if (crown < 1 && up > tall - 5 + Math.abs(dx - bend) * 0.25) put(crown > 0.78 ? 0x2b86ad : (x + y + Math.floor(t * 56)) % 3 ? 0xffffff : 0xa6ecfa, 0.95);
  // 꼭대기에서 갈라져 떨어지는 물방울
  for (let i = 0; i < 30; i++) {
    const p = (lot(i) + t * 4) % 1;
    const mx = Math.round((lot(i + 40) - 0.5) * 58 * p), my = Math.round(tall + 5 * p - p * p * (tall + 5));
    const d = Math.abs(dx - mx) + Math.abs(up - my);
    if (d <= 1) put(d ? 0x3f9fc4 : 0xffffff, d ? 0.7 : 1);
  }
  // 햇빛에 반짝임
  for (let i = 0; i < 5; i++) {
    const on = swell(t, lot(i + 70), 0.07);
    if (on < 0.2) continue;
    const mx = Math.round((lot(i + 80) - 0.5) * 34), my = Math.round(18 + lot(i + 90) * 58);
    const ax = Math.abs(dx - mx), ay = Math.abs(up - my), long = Math.round(on * 5);
    if ((ax === 0 && ay <= long) || (ay === 0 && ax <= long)) put(0xffffff, 1);
  }
};

export const MIST_W = 130, MIST_H = 76;
/** 입구에서 느리게 새어 나와 바닥으로 깔리는 흰 숨. 왼쪽으로 흐르게 굽고 오른쪽은 뒤집는다 */
export const mist: Plot = (x, y, t, put) => {
  let v = 0;
  for (let i = 0; i < 15; i++) {
    const p = (lot(i) * 0.4 + i / 15 + t) % 1;
    const cx = MIST_W - 28 - p * 78 + Math.sin(i * 1.7 + p * 5) * 4;
    const cy = 24 + p * 30 + (lot(i + 9) - 0.5) * 20;
    const r = 7 + p * 14;
    const d = Math.hypot(x - cx, (y - cy) * 1.7) / r;
    if (d < 1) v += (1 - d) * Math.sin(Math.min(1, p * 1.05) * Math.PI);
  }
  if (v > 0.12) put(v > 0.62 ? 0xffffff : v > 0.34 ? 0xc6e2fb : 0x84b4e2, clamp(v * 1.15) * (0.66 + 0.34 * swell(t, 0.5, 0.5)));
};

export const VEIL_W = 184, VEIL_H = 88;
/** 지붕 위에 얇게 걸린 초록과 보라의 빛 */
export const veil: Plot = (x, y, t, put) => {
  const u = x / VEIL_W;
  const base = 62 + Math.sin(u * 7 + t * TAU) * 7 + Math.sin(u * 13 - t * TAU * 2) * 3;
  const up = base - y;
  if (up < -3) return;
  const tall = 48 + Math.sin(u * 9 + 2 + t * TAU) * 13;
  if (up > tall) return;
  const edge = ease(u, 0, 0.2) * ease(1 - u, 0, 0.2);
  const rib = 0.62 + 0.38 * Math.sin(u * 46 + Math.sin(t * TAU + u * 6) * 2);
  const v = (up < 0 ? 0.5 : (1 - up / tall) ** 0.9) * edge * rib * (0.62 + 0.38 * swell(t, 0.5, 0.5));
  const h = up / tall;
  put(h < 0.16 ? 0xe2ffe9 : h < 0.46 ? 0x52e6a0 : h < 0.7 ? 0x7f9cf4 : 0xb666f0, v * 1.25);
};
