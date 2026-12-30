import Phaser from 'phaser';
import type { SpriteName } from '../art/sprites';
import { depthOf, gridToWorld, viewTurn } from '../iso';
import type { FairSpot } from './fairRides';
import type { HillRide } from './hillMaps';

/**
 * 탈것 한 대의 그림과 탄 사람들의 자리(2026-12-26, cityTransit.ts에서 떼어 냄). 내가 탄 것과 남이 탄 것이 같은 길을 이 코드로 그린다.
 * 어디까지 갔는지(t 0~1)는 부르는 쪽이 준다. 화면 밖이면(host.seen) 다리 밑 깊이 같은 비싼 셈과 탄 사람 옮기기를 건너뛴다.
 */

/** 앉은 자리(월드 px)와 보는 쪽 */
export interface SeatAt {
  x: number;
  y: number;
  back: boolean;
  flip: boolean;
  depth: number;
}

/** 탈것에 탄 사람 하나(나, 다른 사람, 데리고 다니는 사람) */
export interface Passenger {
  portrait(): Phaser.Textures.Frame | undefined;
  /** 앉은 모습으로 둔다. null이면 일어난다. */
  seat(at: SeatAt | null): void;
  /** 탈것 안에 있어 보이지 않는다(케이블카, 유람선) */
  hide(hidden: boolean): void;
}

export interface RideHost {
  lift(x: number, y: number): number;
  /** 물 위 탈것이 지나는 칸: 물 높이(px)와, 그 칸 위에 높은 다리가 걸려 있는지. under는 다리 밑에서 쓸 깊이(둘레 상판 그림보다 뒤) */
  afloat(x: number, y: number): { lift: number; bridged: boolean; under?: number; over?: number };
  /** 제자리에서 도는 놀이 기구(HillRide.spin)의 자리 n이 지금 있는 곳(월드 px, 탈것 그림의 가운데 아래) */
  spin(ride: HillRide, n: number): FairSpot | null;
  /** 그 자리를 잡거나(원래 그림을 숨김) 돌려준다. */
  hold(ride: HillRide, n: number, on: boolean): void;
  /** 탈것 그림 한 장 */
  image(sprite: SpriteName): Phaser.GameObjects.Image;
  /** 그림을 쓸 수 있게 올리고 그 텍스처 이름을 준다. */
  texture(sprite: SpriteName): string;
  /** 이 자리(월드 px)의 탈것이 화면에 걸치는지 */
  seen(x: number, y: number): boolean;
}

/** 탈것이 뜬 높이가 이보다 높으면 세워 둔 모든 것 위에 그린다(공중). 밤 덮개(GameScene DEPTH_DAYLIGHT 50_000)보다는 아래여야 밤에 함께 어두워진다. */
const AIR = 12;
const AIR_DEPTH = 40_010;
/** 줄에 매달린 탈것의 깊이를 매기는 자리: 탈것 자리에서 화면 앞으로 이만큼(칸) 나온 곳에 선 것처럼 */
const HANG_FRONT = 1.5;
/** 화면에서 이만큼(px)도 움직이지 않는 축으로는 그림의 앞뒤·좌우를 바꾸지 않는다(곧게 위아래나 옆으로 갈 때 떨지 않게). */
const TURN_MIN = 1;
/** 물 위 탈것의 깊이: 그 칸에 선 것보다 조금 앞, 다리 칸에서는 다리 상판 조각(hillLayer.ts COVER_DEPTH -8)보다 뒤 */
const AFLOAT_DEPTH = 1;
const UNDER_DEPTH = -8.5;
/** 외륜: 한 칸 가는 동안 넘기는 장 수(한 바퀴는 64장이라 여덟 칸에 한 바퀴) */
const PADDLE_STEPS = 8;

export class RideView {
  readonly car: Phaser.GameObjects.Image;
  /** 탄 사람 위에 덧그리는 앞 테두리(없으면 null) */
  private readonly rim: Phaser.GameObjects.Image | null;
  /** 배 옆에서 도는 바퀴(HillRide.paddle) */
  private readonly paddle: Phaser.GameObjects.Image | null;
  private turn = -1;
  /** 지금 그림: 뒷모습인지, 뒤집었는지. 화면에서 가는 쪽이 바뀔 때만 바꾼다. */
  private back = false;
  private flip = false;
  /** 길 마디마다 그 마디 끝까지의 길이(칸) */
  private readonly ends: number[] = [];
  /** 물 위 칸의 높이와 깊이는 칸이나 보는 방향이 바뀔 때만 다시 묻는다. */
  private waterKey = '';
  private water: ReturnType<RideHost['afloat']> | null = null;
  /** 자리에 앉은 모습이 보이는 놀이 기구에 앉혔는지 */
  private sitting = false;
  /** 앉아 있지만 지금은 보이지 않는지(굴 안, 뒤집힌 칸) */
  private unseen = true;

  constructor(
    private readonly host: RideHost,
    readonly ride: HillRide,
    /** 첫째가 탄 사람, 둘째는 함께 탄 사람 */
    readonly riders: readonly Passenger[],
    /** 도는 놀이 기구에서 잡은 자리 번호(그 밖은 0) */
    readonly n = 0,
  ) {
    let total = 0;
    for (let i = 1; i < ride.path.length; i++) {
      total += Math.hypot(ride.path[i][0] - ride.path[i - 1][0], ride.path[i][1] - ride.path[i - 1][1]) || 0.001;
      this.ends.push(total);
    }
    this.car = host.image(ride.car).setOrigin(0.5, 1);
    this.rim = ride.seat && ride.rim ? host.image(ride.rim).setOrigin(0.5, 1) : null;
    this.paddle = ride.paddle ? host.image(`${ride.paddle.front}0` as SpriteName) : null;
    if (ride.spin) host.hold(ride, n, true);
    if (!ride.seat) for (const rider of riders) rider.hide(true);
  }

  /** 탈것 그림들(화면을 돌리는 동안 함께 옮길 것) */
  get parts() {
    return [this.car, ...(this.rim ? [this.rim] : []), ...(this.paddle ? [this.paddle] : [])];
  }

  /** 그림을 치우고 탄 사람들을 다시 세운다. */
  destroy() {
    this.car.destroy();
    this.rim?.destroy();
    this.paddle?.destroy();
    if (this.ride.spin) this.host.hold(this.ride, this.n, false);
    for (const rider of this.riders) {
      if (this.ride.seat || this.sitting) rider.seat(null);
      if (!this.ride.seat) rider.hide(false);
    }
  }

  /** 탄 사람들을 앉힌다. 둘이면 pair의 두 자리에, 하나면 seat에. */
  private sit(x: number, y: number, depth: number) {
    const { seat, pair } = this.ride;
    if (!seat) return;
    this.riders.forEach((rider, i) => {
      if (i && !pair) return;
      const [dx, dy] = this.riders.length > 1 && pair ? pair[Math.min(i, 1)] : seat;
      // 뒷모습에서는 앞뒤 자리가 서로 바뀌므로 화면에서 위에 있는 사람을 뒤에 둔다.
      rider.seat({ x: x + (this.flip ? -dx : dx), y: y + dy, back: this.back, flip: this.flip, depth: depth + 0.01 + (dy - seat[1]) * 0.0001 });
    });
  }

  /** 놀이공원의 기구: 자리와 앞뒤를 그쪽에서 받아 앉힌다. 둘이면 한자리에 나란히(side), 아니면 둘째는 다음 자리에. */
  private settle(s: FairSpot, { back, side, hidden = false }: NonNullable<FairSpot['sit']>) {
    if (this.unseen !== hidden) for (const rider of this.riders) rider.hide(hidden);
    this.unseen = hidden;
    this.sitting = true;
    this.riders.forEach((rider, i) => {
      if (i && !side) {
        const next = this.host.spin(this.ride, this.n + i);
        if (next?.sit) rider.seat({ x: next.x, y: next.y, back: next.sit.back, flip: next.flip, depth: next.depth });
        return;
      }
      const k = side && this.riders.length > 1 ? (i ? 1 : -1) : 0;
      rider.seat({ x: s.x + k * (side?.[0] ?? 0), y: s.y + k * (side?.[1] ?? 0), back, flip: s.flip, depth: s.depth + (k * (side?.[1] ?? 0) > 0 ? 0.001 : 0) });
    });
  }

  /** 바퀴를 배의 축에 맞추고, 간 길이만큼 돌린다. */
  private row(gone: number, depth: number) {
    const { paddle, car } = this;
    const spec = this.ride.paddle;
    if (!paddle || !spec) return;
    const step = Math.floor(gone * PADDLE_STEPS) % 8;
    const look = this.back ? step : 7 - step;
    const key = look + (this.back ? 8 : 0);
    if (key !== this.turn) {
      this.turn = key;
      paddle.setTexture(this.host.texture(`${this.back ? spec.back : spec.front}${look}` as SpriteName));
    }
    const [ax, ay] = this.back ? spec.backAt : spec.at;
    const dx = ax - car.width / 2;
    paddle.setFlipX(this.flip).setPosition(car.x + (this.flip ? -dx : dx), car.y - car.height + ay).setDepth(depth + 0.03);
  }

  /** t(0~1)의 자리와 깊이에 그린다. */
  place(t: number) {
    const { ride, car, rim, ends, host } = this;
    if (ride.spin) {
      // 도는 놀이 기구: 자리와 깊이, 좌우를 그쪽에서 받는다.
      const s = host.spin(ride, this.n);
      if (!s) return;
      this.flip = s.flip;
      car.setPosition(s.x, s.y).setDepth(s.depth).setFlipX(s.flip);
      if (s.sit) return this.settle(s, s.sit);
      this.sit(s.x, s.y, s.depth - 0.009);
      // 한 자리짜리 기구(회전목마)는 함께 탄 사람이 옆자리의 원래 그림 위에 앉는다.
      if (ride.seat && !ride.pair && this.riders.length > 1) {
        const next = host.spin(ride, this.n + 1);
        if (next) this.riders[1].seat({ x: next.x + (next.flip ? -ride.seat[0] : ride.seat[0]), y: next.y + ride.seat[1], back: false, flip: next.flip, depth: next.depth + 0.001 });
      }
      rim?.setPosition(s.x, s.y).setDepth(s.depth + 0.002).setFlipX(s.flip);
      return;
    }
    const { path } = ride;
    const at = t * (ends[ends.length - 1] ?? 0);
    let i = ends.findIndex((end) => at <= end);
    if (i < 0) i = ends.length - 1;
    const from = path[i];
    const to = path[i + 1] ?? from;
    const start = i ? ends[i - 1] : 0;
    const k = Phaser.Math.Clamp((at - start) / ((ends[i] ?? 1) - start || 1), 0, 1);
    const x = from[0] + (to[0] - from[0]) * k;
    const y = from[1] + (to[1] - from[1]) * k;
    const up = from[2] + (to[2] - from[2]) * k;
    const world = gridToWorld(x + 0.5, y + 0.5);
    if (ride.straight) {
      // 줄에 매달린 탈것: 땅 높이를 두 점에서만 재서 그 사이를 곧게 간다.
      const high = (p: readonly [number, number, number]) => host.lift(Math.floor(p[0]), Math.floor(p[1])) + p[2];
      const h = high(from) + (high(to) - high(from)) * k;
      car.setPosition(Math.round(world.x), Math.round(world.y - h)).setDepth(depthOf(x + HANG_FRONT, y + HANG_FRONT));
      return;
    }
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    // 화면 밖이면 자리만 옮긴다(이름표와 카메라가 자리를 쓴다).
    const rough = host.lift(cx, cy) + up;
    if (!host.seen(world.x, world.y - rough)) {
      car.setPosition(Math.round(world.x), Math.round(world.y - rough));
      this.paddle?.setPosition(car.x, car.y);
      rim?.setPosition(car.x, car.y);
      this.sit(car.x, car.y, car.depth);
      return;
    }
    // 화면에서 가는 쪽(화면을 돌린 뒤 기준): 위로 가면 뒷모습, 오른쪽으로 가면 뒤집는다.
    if (ride.carBack) {
      const a = gridToWorld(from[0], from[1]);
      const b = gridToWorld(to[0], to[1]);
      const back = Math.abs(b.y - a.y) < TURN_MIN ? this.back : b.y < a.y;
      const flip = Math.abs(b.x - a.x) < TURN_MIN ? this.flip : b.x > a.x;
      if (back !== this.back) {
        car.setTexture(host.texture(back ? ride.carBack : ride.car));
        const front = back ? ride.rimBack : ride.rim;
        if (rim && front) rim.setTexture(host.texture(front));
        rim?.setVisible(front !== undefined);
      }
      if (flip !== this.flip) {
        car.setFlipX(flip);
        rim?.setFlipX(flip);
      }
      this.back = back;
      this.flip = flip;
    }
    if (ride.afloat) {
      const key = `${cx},${cy},${viewTurn()}`;
      if (key !== this.waterKey) {
        this.waterKey = key;
        this.water = host.afloat(cx, cy);
      }
    }
    const { water } = this;
    const lift = water ? water.lift : host.lift(cx, cy);
    const own = depthOf(cx, cy) + (water ? (water.bridged ? UNDER_DEPTH : AFLOAT_DEPTH) : 5);
    const depth = up > AIR ? AIR_DEPTH : water?.under !== undefined ? Math.min(own, water.under) : water?.over !== undefined ? Math.max(own, water.over) : own;
    car.setPosition(Math.round(world.x), Math.round(world.y - lift - up)).setDepth(depth);
    this.sit(car.x, car.y, depth);
    rim?.setPosition(car.x, car.y).setDepth(depth + 0.02);
    this.row(at, depth);
  }
}
