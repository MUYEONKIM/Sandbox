/**
 * 작은 맵 장치의 셈과 상태(2026-12-27). 화면을 모르고 때(ms)와 칸만 다루므로 브라우저 없이 시험할 수 있다. 그리는 것과 소리는 run/의 지역마다 파일이 한다.
 */
export type XY = readonly [x: number, y: number];

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.max(0, Math.min(1, t));

/** post를 가운데 두고 120도씩 k번 돌린 자리 */
export function spun([px, py]: XY, x: number, y: number, k: number): { x: number; y: number } {
  const a = (k * Math.PI * 2) / 3;
  const [dx, dy] = [x - px, y - py];
  return { x: px + dx * Math.cos(a) - dy * Math.sin(a), y: py + dx * Math.sin(a) + dy * Math.cos(a) };
}

/** 한 바퀴 이어진 칸들을 u칸만큼 간 자리 */
export function roundAt(cells: readonly XY[], u: number): { x: number; y: number } {
  const n = cells.length;
  const i = ((Math.floor(u) % n) + n) % n;
  const [a, b] = [cells[i], cells[(i + 1) % n]];
  const k = u - Math.floor(u);
  return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k };
}

/** 빛다리: 끝에 서면 펴지고, 끝과 다리 위에 아무도 없으면 잠시 뒤 거둔다. 다 펴진 동안만 건넌다 */
export class Bridge {
  static readonly OUT_MS = 620;
  static readonly IN_MS = 420;
  static readonly STAY_MS = 500;
  /** 펴진 만큼(0~1) */
  k = 0;
  private idle = 0;

  get open() {
    return this.k >= 1;
  }

  /** wanted는 끝이나 다리 위에 누가 있는지. 펴진 만큼이 바뀌었으면 true */
  step(passed: number, wanted: boolean): boolean {
    const was = this.k;
    this.idle = wanted ? 0 : this.idle + passed;
    if (wanted) this.k = Math.min(1, this.k + passed / Bridge.OUT_MS);
    else if (this.k && this.idle > Bridge.STAY_MS) this.k = Math.max(0, this.k - passed / Bridge.IN_MS);
    return this.k !== was;
  }
}

/** 가라앉는 징검돌: 밟으면 가라앉기 시작하고, 다 가라앉으면 잠시 뒤 다시 떠오른다 */
export class Stones {
  static readonly SINK_MS = 900;
  static readonly DOWN_MS = 1100;
  static readonly RISE_MS = 500;
  /** 돌마다 밟힌 때. -1이면 떠 있다 */
  private readonly at: number[];

  constructor(count: number) {
    this.at = Array.from({ length: count }, () => -1);
  }

  /** on은 내가 선 돌(-1이면 없음). 내가 선 돌이 다 가라앉았으면 true */
  step(now: number, on: number): boolean {
    this.at.forEach((t, i) => {
      if (t >= 0 && now - t >= Stones.SINK_MS + Stones.DOWN_MS + Stones.RISE_MS) this.at[i] = -1;
    });
    if (on < 0) return false;
    if (this.at[on] < 0) this.at[on] = now;
    return !this.dry(on, now);
  }

  /** 디딜 수 있는지 */
  dry(i: number, now: number) {
    const t = this.at[i];
    return t < 0 || now - t < Stones.SINK_MS || now - t >= Stones.SINK_MS + Stones.DOWN_MS + Stones.RISE_MS;
  }

  /** 잠긴 만큼(0 떠 있음, 1 다 잠김) */
  depth(i: number, now: number) {
    const t = this.at[i];
    if (t < 0) return 0;
    const past = now - t;
    if (past < Stones.SINK_MS) return (past / Stones.SINK_MS) ** 1.6;
    return 1 - smooth(clamp((past - Stones.SINK_MS - Stones.DOWN_MS) / Stones.RISE_MS));
  }
}

/** 버섯 셋의 차례: 차례대로 반짝이고, 같은 차례로 다가가면 풀린다. 두 번 틀려도 풀린다(clean이 아니다) */
export class CapOrder {
  static readonly LIT_MS = 520;
  static readonly GAP_MS = 180;
  static readonly AGAIN_MS = 2600;
  readonly order: readonly number[];
  private from: number;
  /** 맞게 다가간 수와 틀린 수 */
  got = 0;
  missed = 0;

  constructor(order: readonly number[], now: number) {
    this.order = order;
    this.from = now + 500;
  }

  get open() {
    return this.got >= this.order.length || this.missed >= 2;
  }
  get clean() {
    return this.got >= this.order.length;
  }

  /** 지금 반짝이는 버섯. 없으면 -1. 하나라도 맞게 갔으면 더 보이지 않는다 */
  shown(now: number): number {
    if (this.open || this.got || now < this.from) return -1;
    const one = CapOrder.LIT_MS + CapOrder.GAP_MS;
    const t = (now - this.from) % (one * this.order.length + CapOrder.AGAIN_MS);
    const i = Math.floor(t / one);
    return i < this.order.length && t % one < CapOrder.LIT_MS ? this.order[i] : -1;
  }

  /** 버섯 i에 다가갔다. 이미 맞게 간 것이면 null */
  touch(i: number, now: number): 'good' | 'bad' | null {
    if (this.open || this.order.slice(0, this.got).includes(i)) return null;
    if (this.order[this.got] === i) {
      this.got++;
      return 'good';
    }
    this.missed++;
    this.got = 0;
    this.from = now + 900;
    return 'bad';
  }
}

/** 도깨비불: 처음 자리에서 떠나 상자 위를 옮겨 다니다 하나에 앉고 꺼진다 */
export class WispWay {
  static readonly REST_MS = 600;
  static readonly HOP_MS = 520;
  static readonly HOVER_MS = 180;
  static readonly SIT_MS = 900;
  static readonly OUT_MS = 500;
  private readonly stops: readonly XY[];
  /** 앉는 상자 */
  readonly pick: number;

  /** seats는 상자들의 칸, hops는 옮기는 횟수, random은 0 이상 1 미만 */
  constructor(rest: XY, seats: readonly XY[], hops: number, random: () => number) {
    let last = -1;
    const way: number[] = [];
    for (let i = 0; i < hops; i++) {
      const free = seats.map((_, n) => n).filter((n) => n !== last || seats.length < 2);
      last = free[Math.floor(random() * free.length)];
      way.push(last);
    }
    this.pick = last;
    this.stops = [rest, ...way.map((n) => seats[n])];
  }

  /** 떠난 뒤 t ms의 자리. k는 진하기, over는 다 꺼졌는지 */
  at(t: number): { x: number; y: number; k: number; over: boolean } {
    const one = WispWay.HOP_MS + WispWay.HOVER_MS;
    const u = Math.max(0, t - WispWay.REST_MS);
    const n = this.stops.length - 1;
    const i = Math.min(n - 1, Math.floor(u / one));
    const s = smooth(clamp((u - i * one) / WispWay.HOP_MS));
    const [a, b] = [this.stops[i], this.stops[i + 1]];
    const out = clamp((u - n * one - WispWay.SIT_MS) / WispWay.OUT_MS);
    return { x: a[0] + (b[0] - a[0]) * s, y: a[1] + (b[1] - a[1]) * s, k: 1 - out, over: out >= 1 };
  }
}

/** 달빛 줄기: 길을 천천히 오간다 */
export const MOON_CELL_MS = 800;
export const MOON_R = 1.1;
export function moonAt(path: readonly XY[], t: number): { x: number; y: number } {
  if (path.length < 2) return { x: path[0][0], y: path[0][1] };
  const n = path.length - 1;
  const u = (t / MOON_CELL_MS) % (n * 2);
  const v = u > n ? n * 2 - u : u;
  const i = Math.min(n - 1, Math.floor(v));
  const k = v - i;
  return { x: path[i][0] + (path[i + 1][0] - path[i][0]) * k, y: path[i][1] + (path[i + 1][1] - path[i][1]) * k };
}

/** 0부터 n-1까지를 섞은 것 */
export function shuffled(n: number, random: () => number): number[] {
  const list = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
