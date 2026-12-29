import { gridToWorld, viewTurn } from '../iso';

/**
 * 놀이공원 탈것의 움직임(2026-12-30): 그린 부품을 어느 자리에 어떤 차례로 놓는지만 셈한다. 화면에 올리는 것은 fairRides.ts다.
 * - 자리는 모두 서버 시각에서 나온다. 누구 화면에서나 같은 때 같은 모습이다.
 * - 부른 차례가 곧 앞뒤다. 뒤에 있는 것부터 놓는다.
 * - 좌표는 맵 칸(x, z)과 높이(px). 방향을 돌려도 gridToWorld에서 셈하므로 따로 할 일이 없다.
 */
/** 위에서 이만큼(px)만, 놓는 점에서 잰 [왼쪽, 오른쪽] 사이만, 또는 놓는 점에서 잰 이 줄부터 아래만 */
export type Cut = number | readonly [number, number] | { below: number };

export interface Pen {
  /** 부품 한 장. cut: 보이는 만큼. shift: 옆으로 긴 것의 앞뒤를 칸마다 맞추는 깊이 */
  put(name: string, x: number, y: number, flip?: boolean, cut?: Cut, shift?: number): void;
  /** 밤에만 더하기로 겹치는 불빛 */
  light(name: string, x: number, y: number, alpha?: number, flip?: boolean): void;
  /** 자리 n에 앉은 사람의 자리. 바로 앞에 놓은 부품과 다음 부품 사이에 앉는다. side: 둘이 탈 때 가운데에서 벌리는 px */
  seat(n: number, x: number, y: number, back: boolean, flip: boolean, side?: readonly [number, number], shift?: number, hidden?: boolean): void;
  /** 지금 보는 방향에 이 부품이 있는지 */
  has(name: string): boolean;
  /** 자리 n에 누가 앉아 있는지 */
  busy(n: number): boolean;
}

/** t: 한 번 타는 동안의 진행(0~1), time: 서버 시각(ms) */
export type Rig = (t: number, time: number, pen: Pen) => void;

const TAU = 2 * Math.PI;
/** 전구가 한 칸 흐르는 시간 */
const FLOW_MS = 420;

const mod = (v: number, n: number) => ((v % n) + n) % n;

/** 중심에서 각도 a, 반지름 r칸인 곳의 화면 자리. far는 화면에서 중심보다 얼마나 앞인지(px) */
function around(x: number, z: number, r: number, a: number) {
  const c = gridToWorld(x, z);
  const p = gridToWorld(x + r * Math.cos(a), z + r * Math.sin(a));
  return { x: p.x, y: p.y, dx: p.x - c.x, dy: p.y - c.y };
}

/** 맵에서 a쪽을 보는 것이 화면에서 보는 각도: 0은 앞(아래), 오른쪽이 + */
function heading(a: number) {
  const o = gridToWorld(0, 0);
  const p = gridToWorld(Math.cos(a), Math.sin(a));
  return Math.atan2(p.x - o.x, 2 * (p.y - o.y));
}

function flow(pen: Pen, name: string, x: number, y: number, time: number, flip = false) {
  const on = Math.floor(time / FLOW_MS) % 2;
  pen.light(name + '0', x, y, on ? 1 : 0.45, flip);
  pen.light(name + '1', x, y, on ? 0.45 : 1, flip);
}

/** 천천히 돌기 시작해 천천히 멎는 회전(바퀴 수) */
const ease = (t: number) => t - Math.sin(TAU * t) / TAU;

const SWINGS = 12;
export function swingRig(cx: number, cz: number): Rig {
  const deck = 11;
  const rim = 104;
  const chain = 62;
  return (t, time, pen) => {
    const o = gridToWorld(cx, cz);
    const speed = (1 - Math.cos(TAU * t)) / 2;
    const tilt = ((50 * Math.PI) / 180) * speed ** 1.4;
    const out = (chain * Math.sin(tilt)) / 19.6;
    const down = chain * Math.cos(tilt);
    const turn = 6 * ease(t) * TAU;
    pen.put('base', o.x, o.y - deck);
    const seats = Array.from({ length: SWINGS }, (_, n) => {
      const a = turn + (n / SWINGS) * TAU;
      return { n, a, top: around(cx, cz, 2.7, a), end: around(cx, cz, 2.7 + out, a) };
    }).sort((p, q) => p.top.dy - q.top.dy);
    let pole = false;
    const top = o.y - deck - rim;
    for (const { n, a, top: p, end } of seats) {
      if (!pole && p.dy > 0) {
        pole = true;
        pen.put('pole', o.x, o.y - deck);
      }
      const hang = p.y - deck - rim + 6;
      const at = end.y - deck - rim + 6 + down;
      const wide = around(cx, cz, 0.36, a);
      const face = heading(a + Math.PI / 2);
      const i = mod(Math.round((face / TAU) * 8), 8);
      const line = (side: number) => {
        // 뒤쪽 사슬의 윗부분은 천막에 가린다. 천막 위로 삐져나오지 않게 가리는 만큼 빼고 그린다.
        const x0 = p.x + side * wide.dx * 0.7;
        const y0 = hang + side * wide.dy * 0.7;
        const x1 = end.x + side * wide.dx;
        const y1 = at + side * wide.dy;
        const skip = p.dy < -8 ? 0.45 : 0;
        const m = (x1 - x0) / Math.max(4, y1 - y0);
        pen.put('chain' + Math.min(31, Math.round(Math.abs(m) / 0.06)), x0 + (x1 - x0) * skip, y0 + (y1 - y0) * skip, m < 0, (y1 - y0) * (1 - skip));
      };
      const back = wide.dy > 0 ? -1 : 1;
      line(back);
      pen.put('chair' + i, end.x, at + 21);
      const behind = i > 2 && i < 6;
      pen.seat(n, end.x, at + 13, behind, i > 0 && i < 4);
      if (pen.busy(n)) pen.put('seat' + i, end.x, at + 21);
      line(-back);
    }
    pen.put('tent', o.x, top);
    flow(pen, 'base-light', o.x, o.y - deck, time);
    flow(pen, 'tent-light', o.x, top, time);
  };
}

export function cupsRig(cx: number, cz: number): Rig {
  const deck = 10;
  return (t, time, pen) => {
    const o = gridToWorld(cx, cz);
    const y = o.y - deck;
    const turn = 3 * ease(t) * TAU;
    pen.put('base', o.x, y);
    pen.put('floor' + (Math.round((mod(heading(turn), TAU / 8) / (TAU / 8)) * 24) % 24), o.x, y);
    const cups = Array.from({ length: 8 }, (_, n) => ({ n, p: around(cx, cz, 2.8, turn + (n / 8) * TAU) })).sort((a, b) => a.p.dy - b.p.dy);
    let pot = false;
    for (const { n, p } of cups) {
      if (!pot && p.dy > 0) {
        pot = true;
        pen.put('pot', o.x, y);
      }
      // 이웃한 잔은 서로 반대로, 저마다 다른 빠르기로 돈다.
      const spin = (n % 2 ? -1 : 1) * (9 + (n % 3) * 2) * ease(t) * TAU + n * 1.7;
      const face = mod(spin + Math.PI, TAU) - Math.PI;
      const grip = Math.round((Math.abs(face) / Math.PI) * 12);
      const px = p.x;
      const py = p.y - deck;
      if (grip > 7) pen.put('handle' + grip, px, py, face < 0);
      pen.put('cup', px, py);
      pen.seat(n, px, py - 14, false, face > 0, [8, 0]);
      pen.put('cup' + (n % 4) + '-' + (Math.round((mod(spin, TAU / 3) / (TAU / 3)) * 12) % 12), px, py);
      if (grip <= 7) pen.put('handle' + grip, px, py, face < 0);
      pen.light('cup-light', px, py, 0.8);
    }
    flow(pen, 'base-light', o.x, y, time);
  };
}

/** 길 위의 한 점: 칸 x, 높이, 칸 z, 보는 쪽(0은 -Z, 시계 반대 방향) */
export type Point = [x: number, height: number, z: number, angle: number];

export function along(path: readonly Point[], t: number): Point {
  const step = (path.length - 1) * mod(t, 1);
  const i = Math.floor(step);
  const a = path[i];
  const b = path[i + 1] ?? a;
  const f = step - i;
  const turn = b[3] - a[3];
  return [
    a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1]), a[2] + f * (b[2] - a[2]),
    a[3] + f * (turn - Math.round(turn / TAU) * TAU),
  ];
}

/** 길쭉한 탈것이 화면에서 놓인 꼴. side: 긴 변(맵의 x쪽)이 화면 아래로 가면 1. front: 손님이 서는 쪽(+z)이 앞이다. flip: 그림을 뒤집는다 */
function facing() {
  const o = gridToWorld(0, 0);
  const x = gridToWorld(1, 0);
  const z = gridToWorld(0, 1);
  return { side: Math.sign(x.y - o.y), front: z.y > o.y, flip: (x.x - o.x) * (x.y - o.y) < 0 };
}

/** 여덟 방향 그림 다섯 장(앞, 오른쪽 앞, 오른쪽, 오른쪽 뒤, 뒤) 가운데 하나. 왼쪽은 뒤집는다 */
function octant(face: number) {
  const i = Math.round((mod(face + Math.PI, TAU) - Math.PI) / (TAU / 8));
  return { i: Math.abs(i), flip: i < 0, back: Math.abs(i) > 2 };
}

/** 때마다 정한 자리 사이를 고르게 잇는다. keys: [때, x, y] */
function keyed(keys: readonly (readonly [number, number, number])[], t: number) {
  let i = 1;
  while (i < keys.length - 1 && keys[i][0] < t) i++;
  const [t0, x0, y0] = keys[i - 1];
  const [t1, x1, y1] = keys[i];
  const f = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  return { x: x0 + f * (x1 - x0), y: y0 + f * (y1 - y0), dx: x1 - x0, dy: y1 - y0 };
}

const smooth = (t: number) => {
  const f = Math.min(1, Math.max(0, t));
  return f * f * (3 - 2 * f);
};

export function dropLift(t: number) {
  if (t < 0.56) return smooth((t - 0.1) / 0.46);
  if (t < 0.63) return 1;
  if (t < 0.665) return 1 - ((t - 0.63) / 0.035) ** 2;
  const hop = (from: number, long: number, high: number) => {
    const f = (t - from) / long;
    return f > 0 && f < 1 ? 4 * high * f * (1 - f) : 0;
  };
  return hop(0.665, 0.03, 0.07) + hop(0.695, 0.02, 0.025);
}

/** 자이로드롭: 천천히 올라가 멈췄다가 떨어지고 두 번 튄다. */
export function dropRig(cx: number, cz: number): Rig {
  const LOW = 24;
  const TRAVEL = 252;
  // 왼쪽부터 차례로 앉는다.
  const seats = [[-40.7, -1.4], [-25.3, 11.6], [0.1, 13.7], [25.6, 11.6], [40.8, -1.4]] as const;

  return (t, time, pen) => {
    const o = gridToWorld(cx, cz);
    const y = o.y - 8;
    const at = y - LOW - TRAVEL * dropLift(t);
    pen.put('base', o.x, y);
    pen.put('ring', o.x, at);
    pen.put('tower', o.x, y);
    pen.put('front', o.x, at);
    seats.forEach(([dx, dy], n) => pen.seat(n, o.x + dx, at + dy, false, dx > 0));
    pen.light('base-light', o.x, y);
    pen.light('ring-light', o.x, at);
    flow(pen, 'crown-light', o.x, y, time);
  };
}

/** 바이킹: 배는 세로로 선 한 평면 위에서 굴대를 가운데로 흔들린다(그림 41장, 3도마다). */
export function shipRig(cx: number, cz: number): Rig {
  const AXLE = 165;
  const benches = [[-34.9, 70.1], [-11.9, 81], [8.5, 91.4], [28.5, 102]] as const;
  return (t, _time, pen) => {
    const o = gridToWorld(cx, cz);
    const { side, flip } = facing();
    const m = flip ? -1 : 1;
    const deg = side * 60 * Math.sin(8 * TAU * t) * Math.max(0, Math.sin(Math.PI * t)) ** 0.58;
    const i = Math.round((deg + 60) / 3);
    const a = ((i * 3 - 60) * Math.PI) / 180;
    const top = o.y - AXLE;
    pen.put('base', o.x, o.y, flip);
    pen.put('hull' + i, o.x, top, flip);
    benches.forEach(([bx, by], b) => {
      for (let half = 0; half < 2; half++) {
        const p0 = (bx + (half ? -6 : 6)) / 16;
        const h0 = (8 * p0 - (by + (half ? 3 : -3))) / 19.6;
        const p = Math.cos(a) * p0 - Math.sin(a) * h0;
        const h = Math.sin(a) * p0 + Math.cos(a) * h0;
        pen.seat(b * 2 + half, o.x + m * 16 * p, top + 8 * p - 19.6 * h - 5, false, !flip);
      }
    });
    pen.put('leg', o.x, o.y, flip);
    pen.light('base-light', o.x, o.y, 1, flip);
  };
}

/** 관람차: 바퀴는 세로 조각으로 나눠 놓아, 양옆으로 멀리 뻗은 곳도 앞뒤가 맞는다. */
export function wheelRig(cx: number, cz: number): Rig {
  const HUB = 162;
  const R = 5.5;
  const deep = (p: number) => Math.sign(p) * Math.max(0, Math.abs(p) - 1) * 10;
  return (t, time, pen) => {
    const o = gridToWorld(cx, cz);
    const { side, flip } = facing();
    const m = flip ? -1 : 1;
    const y = o.y - HUB;
    const turn = t * TAU;
    pen.put('base', o.x, o.y, flip);
    const rim = 'rim' + (mod(Math.round((mod(-side * turn, TAU / 24) / (TAU / 24)) * 20), 20));
    for (let i = -6; i < 6; i++) pen.put(rim, o.x, y, flip, [i * 16, i * 16 + 16], deep(i + 0.5));
    const cabins = Array.from({ length: 12 }, (_, n) => {
      const a = turn + (n / 12) * TAU;
      return { n, p: side * R * Math.cos(a), h: R * Math.sin(a) };
    }).sort((a, b) => a.p - b.p);
    for (const { n, p, h } of cabins) {
      const x = o.x + m * 16 * p;
      const top = y + 8 * p - 19.6 * h - 3;
      const shift = h < 0 && p < 1.2 ? Math.min(0, deep(p + 1.8)) : deep(p + 1.8);
      pen.put('cabin' + (n % 4), x, top, false, 0, shift);
      pen.seat(n, x, top + 38, false, false, [8, 0], shift);
      if (pen.busy(n)) pen.put('pane' + (n % 4), x, top, false, 0, shift);
      pen.light('cabin-light', x, top, 0.6);
    }
    pen.put('leg', o.x, o.y, flip);
    pen.light('base-light', o.x, o.y, 1, flip);
    const on = Math.floor(time / FLOW_MS) % 3;
    for (let i = 0; i < 24; i++) {
      const a = turn + (i / 24) * TAU;
      const p = side * R * 0.99 * Math.cos(a);
      pen.light('spark', o.x + m * 16 * p, y + 8 * p - 19.6 * 0.99 * R * Math.sin(a), i % 3 === on ? 1 : 0.45);
    }
  };
}

/** 후룸라이드: 앞에서는 미끄럼과 물길이, 뒤에서는 오르막이 보인다. 통나무는 산에 가린 곳에서는 그리지 않는다. */
export function flumeRig(cx: number, cz: number): Rig {
  const FRONT = [[0, -58, -36], [0.1, -58, -36], [0.13, -71.5, -46.6], [0.16, -79.4, -69.5], [0.42, 1.1, -112.7], [0.46, 15.3, -107.5], [0.5, 27.1, -97.8], [0.525, 33.4, -85.9], [0.535, 35.5, -70.1], [0.56, 60.3, -8.6], [0.6, 56.3, 4.1], [0.68, 42.1, 6.4], [0.71, 31.1, 6.8], [0.9, -43.1, -28.9], [0.93, -58, -36], [1, -58, -36]] as const;
  const BACK = [[0, 20, -5], [0.13, 60, 20], [0.149, 78, 30], [0.15, 81.3, 15], [0.16, 81.3, 15], [0.19, 68.9, 9.3], [0.42, -43.8, -111.9], [0.5, -40, -60], [0.6, -30, -30], [1, 20, -5]] as const;
  const LOGS = 4;
  return (t, time, pen) => {
    const o = gridToWorld(cx, cz);
    const { front, flip } = facing();
    const m = flip ? -1 : 1;
    const name = front ? 'a' : 'b';
    const deep = (x: number) => x * 0.17;
    const plate = (part: string, more: number) => {
      for (let i = -3; i < 3; i++) pen.put(part, o.x, o.y, flip, [i * 32, i * 32 + 32], deep(i * 32 + 16) + more);
    };
    const logs = Array.from({ length: LOGS }, (_, n) => {
      const at = mod(t + n / LOGS, 1);
      return { n, at, hidden: !front && (at < 0.15 || at > 0.43), ...keyed(front ? FRONT : BACK, at) };
    }).sort((a, b) => a.y - b.y);
    for (const { n, x, y, hidden } of logs) if (hidden) pen.seat(n, o.x + m * x, o.y + y, true, false, [0, 0], -40);
    plate(name, -8);
    for (const { n, at, x, y, dx, dy, hidden } of logs) {
      if (hidden) continue;
      const { i, flip: left, back } = octant(Math.atan2(m * dx, 2 * dy || 1));
      const px = o.x + m * x;
      const py = o.y + y + (at > 0.6 || at < 0.1 ? Math.sin(time / 380 + n) * 0.6 : 0);
      pen.put('log' + i, px, py, left, 0, deep(x));
      pen.seat(n, px, py - 5, back, !left && i > 0, [i === 2 ? 7 : 5, i === 2 ? 0 : 2], deep(x));
      if (pen.busy(n)) pen.put('log' + i + '-f', px, py, left, 0, deep(x));
      const splash = Math.floor((at - 0.553) / 0.004);
      if (front && splash >= 0 && splash < 6) pen.put('splash' + splash, o.x + m * 60, o.y + 4, false, 0, deep(60) + 6);
    }
    plate(name + '-f', 8);
    if (front) flow(pen, 'a-light', o.x, o.y, time, flip);
    else flow(pen, 'b-light', o.x, o.y, time, flip);
  };
}

/** 오리배: 연못을 한 바퀴 돈다. 선착장은 가로로 길어 조각마다 앞뒤를 맞춘다. */
export function swanRig(cx: number, cz: number): Rig {
  const BOATS = 5;
  return (t, time, pen) => {
    const o = gridToWorld(cx, cz);
    const { flip } = facing();
    for (let i = -2; i < 2; i++) pen.put('dock', o.x, o.y, flip, [i * 30, i * 30 + 30], (i * 30 + 15) * 0.27);
    pen.light('dock-light', o.x, o.y, 1, flip);
    const boats = Array.from({ length: BOATS }, (_, n) => {
      const a = Math.PI / 2 - (t + n / BOATS) * TAU;
      const p = gridToWorld(cx + 5 * Math.cos(a), cz - 5.2 + 3 * Math.sin(a));
      return { n, x: p.x, ground: p.y, y: p.y + 4, face: heading(Math.atan2(-3 * Math.cos(a), 5 * Math.sin(a))) };
    }).sort((a, b) => a.ground - b.ground);
    for (const { n, x, ground, y, face } of boats) {
      const { i, flip: left, back } = octant(face);
      const shift = (ground - o.y) * 1.25;
      const at = y + Math.sin(time / 520 + n * 1.3) * 0.8;
      pen.put('wave' + (Math.floor(time / 300 + n) % 3), x, y + 3, false, 0, shift);
      pen.put('swan' + i, x, at, left, 0, shift);
      pen.seat(n, x, at - 8, back, !left && i > 0, [7, 0], shift);
      if (pen.busy(n)) pen.put('swan' + i + '-f', x, at, left, 0, shift);
      pen.light('swan' + i + '-light', x, at, 0.8, left);
    }
  };
}

/** 회전목마: 두 층. 층마다 말이 뒤, 기둥, 앞, 난간 차례로 놓인다. */
export function carouselRig(cx: number, cz: number): Rig {
  const HORSES = 6;
  const floors = [{ y: -9, rx: 48, ry: 14 }, { y: -60, rx: 48, ry: 13 }];
  return (t, time, pen) => {
    const o = gridToWorld(cx, cz);
    pen.put('body', o.x, o.y);
    floors.forEach((floor, f) => {
      const horses = Array.from({ length: HORSES }, (_, i) => {
        const a = (4 * t + (i + f / 2) / HORSES) * TAU;
        const s = heading(a);
        return { i, x: Math.sin(s) * floor.rx, y: Math.cos(s) * floor.ry, face: heading(a + Math.PI / 2) };
      }).sort((a, b) => a.y - b.y);
      let mid = false;
      for (const { i, x, y, face } of horses) {
        if (!mid && y > 0) {
          mid = true;
          pen.put('mid' + f, o.x, o.y);
        }
        const { i: way, flip, back } = octant(face);
        const px = o.x + x;
        const py = o.y + floor.y + y - 5 + Math.sin(time / 420 + i * 2.1) * 2.5;
        pen.put('horse' + (i % 2) + '-' + Math.min(3, way), px, py, flip);
        pen.seat(i + f * HORSES, px, py, back, !flip && way > 0);
      }
      pen.put('front' + f, o.x, o.y);
    });
    flow(pen, 'light', o.x, o.y, time);
  };
}

export function bumperAt(n: number, t: number) {
  const inner = n > 4;
  const a = inner ? -(4 * t + n / 2) * TAU : (3 * t + n / 5) * TAU + 0.3 * Math.sin((5 * t + n * 0.37) * TAU);
  const r = inner ? 0.36 : 1 - 0.09 * (1 + Math.sin((7 * t + n * 0.61) * TAU));
  return { x: 4.4 * r * Math.cos(a), z: 0.6 + 3.2 * r * Math.sin(a) };
}

/** 범퍼카: 앞에서는 홀 안을 도는 차가 보인다. 뒤에서는 벽에 가려 타는 사람도 보이지 않는다. */
export function bumpRig(cx: number, cz: number): Rig {
  const CARS = 7;
  return (t, time, pen) => {
    const o = gridToWorld(cx, cz);
    const { front, flip } = facing();
    // 그림의 놓는 점은 발자리의 앞 꼭짓점이다.
    const x = o.x + (flip ? -16 : 16);
    const y = o.y + 88;
    const halves = (part: string) => {
      pen.put(part, x, y, flip, [-200, -16], -8);
      pen.put(part, x, y, flip, [-16, 200], 8);
    };
    const cars = Array.from({ length: CARS }, (_, n) => {
      const p = bumperAt(n, t);
      const q = bumperAt(n, t + 0.002);
      return { n, ...gridToWorld(cx + p.x, cz + p.z), face: heading(Math.atan2(q.z - p.z, q.x - p.x)) };
    }).sort((a, b) => a.y - b.y);
    if (!front) for (const car of cars) pen.seat(car.n, car.x, car.y, false, false, [0, 0], -14);
    if (front) {
      pen.put('hall', x, y, flip, 0, -14);
      for (const { n, x: px, y: py, face } of cars) {
        const { i, flip: left, back } = octant(face);
        const car = 'car' + (n % 2) + '-' + i;
        pen.put(car, px, py - 3, left, 0, -12);
        pen.seat(n, px, py - 12, back, !left && i > 0, [6, 0], -12);
        if (pen.busy(n)) pen.put(car + '-f', px, py - 3, left, 0, -12);
      }
      halves('hall-f');
      flow(pen, 'hall-light', x, y, time, flip);
    } else {
      halves('back');
      pen.light('back-light', x, y, 1, flip);
    }
  };
}

/** 기차: 기관차와 객차 셋이 길을 따라간다. 칸마다 선 자리로 앞뒤를 정한다. */
export function trainRig(cx: number, cz: number, path: readonly Point[]): Rig {
  const benches = [[[-12.9, -15], [12, -9]], [[-9.5, -9], [14.6, -17.5]]] as const;
  let long = 0;
  for (let i = 1; i < path.length; i++) long += Math.hypot(path[i][0] - path[i - 1][0], path[i][2] - path[i - 1][2]);
  const gap = 3.35 / long;
  return (t, _time, pen) => {
    const o = gridToWorld(cx, cz);
    const at = (s: number) => {
      const [x, h, z, a] = along(path, s);
      const p = gridToWorld(x, z);
      const face = heading(Math.atan2(-Math.cos(a), -Math.sin(a)));
      return { x: p.x, y: p.y - 19.6 * h, shift: (p.y - o.y) * 1.25, up: Math.abs(face) > Math.PI / 2 ? 1 : 0, flip: face < 0 };
    };
    const cars = ['loco', 'car', 'car', 'tail'].map((name, i) => ({ name, i, ...at(t - i * gap) })).sort((a, b) => a.y - b.y);
    for (const { name, i, x, y, shift, up, flip } of cars) {
      const m = flip ? -1 : 1;
      pen.put(name + up, x, y, flip, 0, shift);
      if (i) {
        const first = (i - 1) * 2;
        benches[up].forEach(([bx, by], b) => pen.seat(first + b, x + m * bx, y + by, !!up, !flip, [4, 0], shift));
        if (pen.busy(first) || pen.busy(first + 1)) pen.put(name + up + '-f', x, y, flip, 0, shift);
      }
      pen.light(name + up + '-light', x, y, 1, flip);
    }
    for (let j = 0; j < 4; j++) {
      // 연기는 나온 자리에 남아 떠오른다.
      const age = j + mod(t * 160, 1);
      const p = at(t - (age * 0.9) / 160);
      pen.put('puff' + Math.min(3, Math.floor(age)), p.x + (p.flip ? -1 : 1) * (p.up ? 14 : 17), p.y - (p.up ? 58 : 48) - age * 6, false, 0, p.shift + 4);
    }
  };
}

/** 롤러코스터 열차의 자세와 가리는 자리(공유 노트 big-fair-1230/rides-iso/coaster3d/data.py가 만든다) */
export interface Train {
  /** 방향마다 길을 고르게 나눈 자리의 자세: [자세 번호, 이어지는 수, ...]. 음수는 좌우를 뒤집은 -번호-1 */
  use: number[][];
  /** 방향마다 열차가 통째로 가려지는 구간 */
  hide: number[][];
  /** 자세마다: 앉는 점 x, y, 옆자리 쪽 x, y, 보는 쪽 x, 뒷모습인지, 전구 둘의 x, y, 사람을 가리는 앞부분이 시작하는 줄(가운데 칸, 머리 칸. 99는 뒤집힌 자세) */
  poses: number[][];
}

/** 열차가 가리는 조각 하나가 맡는 자리 수(길 전체는 948) */
const HIDE_STEP = 4;
/** 칸 사이(길의 길이에서 차지하는 몫) */
const CAR_GAP = 2.05 / 237.1;
/** 승강장과 바위산: 롤러코스터 가운데에서 잰 x0, x1, z0, z1(칸). 앞에 선 사람과의 앞뒤를 세로 조각마다 맞춘다. */
const BLOCKS = [
  { name: 'station', box: [-15.2, -10.8, 5.7, 13.5] },
  { name: 'hill', box: [-13.6, -5.8, 13.7, 18] },
] as const;
const STRIP = 24;

export function coasterRig(cx: number, cz: number, path: readonly Point[], train: Train): Rig {
  // 길은 시각마다의 자리다. 칸은 길을 따라 같은 거리만큼 떨어져 가므로 거리로 바꿔 찾는다.
  const far = [0];
  for (let i = 1; i < path.length; i++) far.push(far[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]));
  const long = far[far.length - 1];
  const use = train.use.map((runs) => {
    const list: number[] = [];
    for (let i = 0; i < runs.length; i += 2) for (let k = 0; k < runs[i + 1]; k++) list.push(runs[i]);
    return list;
  });
  const hide = train.hide.map((list) => new Set(list));
  const point = (d: number) => {
    let lo = 0;
    let hi = far.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (far[m] > d) hi = m;
      else lo = m;
    }
    const f = (d - far[lo]) / (far[hi] - far[lo] || 1);
    return [0, 1, 2].map((k) => path[lo][k] + (path[hi][k] - path[lo][k]) * f);
  };
  let turned = -1;
  let strips: { name: string; from: number; shift: number }[] = [];
  const layout = () => {
    const o = gridToWorld(cx, cz);
    strips = [];
    for (const { name, box: [x0, x1, z0, z1] } of BLOCKS) {
      const corner = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => {
        const p = gridToWorld(cx + x, cz + z);
        return { x: p.x - o.x, y: p.y - o.y };
      });
      const left = corner.reduce((a, b) => (b.x < a.x ? b : a));
      const right = corner.reduce((a, b) => (b.x > a.x ? b : a));
      const near = corner.reduce((a, b) => (b.y > a.y ? b : a));
      for (let from = left.x - 2 * STRIP; from < right.x + 2 * STRIP; from += STRIP) {
        const x = from + STRIP / 2;
        const y = near.y - Math.abs(x - near.x) / 2;
        strips.push({ name, from, shift: y * 1.25 - 2 });
      }
    }
  };
  return (t, _time, pen) => {
    const o = gridToWorld(cx, cz);
    if (turned !== viewTurn()) {
      turned = viewTurn();
      layout();
    }
    const view = (4 - turned) % 4;
    pen.put('track', o.x, o.y);
    for (const s of strips) pen.put(s.name, o.x, o.y, false, [s.from, s.from + STRIP], s.shift);
    pen.light('track-light', o.x, o.y);
    const head = far[Math.min(path.length - 2, Math.floor(t * (path.length - 1)))];
    const next = far[Math.min(path.length - 1, Math.floor(t * (path.length - 1)) + 1)];
    const front = (head + (next - head) * mod(t * (path.length - 1), 1)) / long;
    const cars = [0, 1, 2, 3].map((i) => {
      const s = mod(front - i * CAR_GAP, 1);
      const [x, h, z] = point(s * long);
      const g = gridToWorld(x, z);
      const y = g.y - 19.6 * h;
      const at = Math.min(use[view].length - 1, Math.floor(s * use[view].length));
      const inside = BLOCKS.some(({ box: b }) => h < 4 && x - cx > b[0] - 0.5 && x - cx < b[1] + 0.5 && z - cz > b[2] - 0.5 && z - cz < b[3] + 0.5);
      let shift = inside ? -Infinity : Math.max(0.1, (g.y - o.y) * 1.25 + 1);
      for (const b of strips) if (b.from + STRIP > g.x - o.x - 26 && b.from < g.x - o.x + 26) shift = Math.max(shift, b.shift + 0.1);
      return { i, x: g.x, y, deep: g.y - o.y + 0.8 * h * 8, part: Math.floor(at / HIDE_STEP), pose: use[view][at], shift };
    });
    cars.sort((a, b) => a.deep - b.deep);
    for (const { i, x, y, part, pose, shift } of cars) {
      const flip = pose < 0;
      const p = flip ? -pose - 1 : pose;
      const m = flip ? -1 : 1;
      const [sx, sy, dx, dy, face, back, ax, ay, bx, by, cutMid, cutHead] = train.poses[p];
      const gone = hide[view].has(part);
      const over = cutMid === 99;
      if (!gone) {
        pen.put('m' + p, x, y, flip, 0, shift);
        if (!i) pen.put('h' + p, x, y, flip, 0, shift);
      }
      const pair = pen.busy(2 * i) && pen.busy(2 * i + 1);
      for (const n of [2 * i, 2 * i + 1]) {
        const k = pair ? (n % 2 ? 1 : -1) : 0;
        pen.seat(n, x + m * (sx + k * dx), y + sy + k * dy * m, !!back, m * face > 0, pair ? [0, 0] : [m * dx, dy], shift, gone || over);
      }
      if (gone) continue;
      if (pen.busy(2 * i) || pen.busy(2 * i + 1)) {
        const guest = (i ? 'm' : 'h') + p + '-g' + (pair ? 2 : 1);
        if (over) {
          if (pen.has(guest)) pen.put(guest, x, y, flip, 0, shift);
        } else {
          pen.put('m' + p, x, y, flip, { below: cutMid }, shift);
          if (!i) pen.put('h' + p, x, y, flip, { below: cutHead }, shift);
        }
      }
      if (pen.has('p' + part)) pen.put('p' + part, o.x, o.y, false, 0, shift);
      if (!over) {
        pen.light('bulb-light', x + m * ax, y + ay);
        pen.light('bulb-light', x + m * bx, y + by);
      }
    }
  };
}
