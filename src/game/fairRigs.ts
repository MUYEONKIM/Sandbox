import { gridToWorld } from '../iso';

/**
 * 놀이공원 탈것의 움직임(2026-12-30): 그린 부품을 어느 자리에 어떤 차례로 놓는지만 셈한다. 화면에 올리는 것은 fairRides.ts다.
 * - 자리는 모두 서버 시각에서 나온다. 누구 화면에서나 같은 때 같은 모습이다.
 * - 부른 차례가 곧 앞뒤다. 뒤에 있는 것부터 놓는다.
 * - 좌표는 맵 칸(x, z)과 높이(px). 방향을 돌려도 gridToWorld에서 셈하므로 따로 할 일이 없다.
 */
export interface Pen {
  /** 부품 한 장. cut: 위에서 이만큼(px)만 보인다. shift: 옆으로 긴 것의 앞뒤를 칸마다 맞추는 깊이 */
  put(name: string, x: number, y: number, flip?: boolean, cut?: number, shift?: number): void;
  /** 밤에만 더하기로 겹치는 불빛 */
  light(name: string, x: number, y: number, alpha?: number, flip?: boolean): void;
  /** 자리 n에 앉은 사람의 자리. 바로 앞에 놓은 부품과 다음 부품 사이에 앉는다. side: 둘이 탈 때 가운데에서 벌리는 px */
  seat(n: number, x: number, y: number, back: boolean, flip: boolean, side?: readonly [number, number], shift?: number): void;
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

function flow(pen: Pen, name: string, x: number, y: number, time: number) {
  const on = Math.floor(time / FLOW_MS) % 2;
  pen.light(name + '0', x, y, on ? 1 : 0.45);
  pen.light(name + '1', x, y, on ? 0.45 : 1);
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
