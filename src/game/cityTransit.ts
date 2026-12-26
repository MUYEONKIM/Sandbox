import Phaser from 'phaser';
import type { SpriteName } from '../art/sprites';
import { depthOf, gridToWorld } from '../iso';
import { Modal } from '../ui/modal';
import { byInput } from '../ui/touch';
import type { Tile } from './world';
import { roomBoards } from './cityRooms';
import { experience } from './experience';
import { hillMap, isHillMap, type HillMapId, type HillRide, type HillStop } from './hillMaps';
import { MAP_LINKS, TOWN_LINKS } from './mapLinks';
import { TOWN_STOPS } from './townPlan';

/**
 * 정류장과 탈것(2026-12-24 건물 틀). 자료는 맵 자료(hillMaps.ts HillStop·HillRide)에 있고 여기는 맵 id를 모른다.
 * - 정류장: 정류장 표지판 옆에서 F(휴대폰은 표지판을 누름) → 걸어서도 닿는 맵들의 다른 정류장 이름이 뜨고, 고르면 그 정류장 앞 칸으로 넘어간다.
 * - 탈것: 타는 곳 옆 칸에서 F(휴대폰은 타는 곳을 누름) → 탈것 그림이 정해진 길을 따라가고 화면이 그것을 따라간다. 끝나면 내리는 칸에 선다.
 *   타고 있는 동안 서버의 내 자리는 탄 칸 그대로다. 도중에 끊기거나 새로고침하면 탄 칸에서 다시 시작하고, 내릴 때 내리는 칸이 저장된다.
 *   그래서 서버에 저장되는 자리는 늘 걸을 수 있는 칸이다.
 * - 2026-12-25: 가는 쪽에 맞춘 앞뒤 그림과 뒤집기(carBack), 탄 사람을 앉혀 보이기(seat, rim), 물 위 탈것이 다리 밑을 지나기(afloat),
 *   다 타고 내릴 때 부르는 자리(experience, HillRide.id). 넷 다 자료에 적은 탈것만 달라지고 적지 않으면 예전과 같다.
 * - 2026-12-25: 공중 줄에 매달린 탈것(straight), 방 안의 타는 곳(cityRooms.ts RoomDef.boards: 맵으로 나가자마자 탄다),
 *   타는 동안 쓰러지면 탈것을 치우는 길(drop). 쓰러지면 서버의 내 자리는 탄 칸 그대로이고, 일어나는 자리는 다른 때와 같다.
 */

export interface BusStop {
  map: string;
  name: string;
  stand: Tile;
}

/** 걸어서 이어진 맵 묶음(길 끝 이음 MAP_LINKS와 시작마을 이음 TOWN_LINKS). 처음 물을 때 한 번 셈한다. */
let groups: Map<string, number> | null = null;

function walkGroup(map: string) {
  if (!groups) {
    groups = new Map();
    const next = new Map<string, string[]>();
    for (const [a, b] of [...MAP_LINKS, ...TOWN_LINKS]) {
      next.set(a.map, [...(next.get(a.map) ?? []), b.map]);
      next.set(b.map, [...(next.get(b.map) ?? []), a.map]);
    }
    let n = 0;
    for (const start of next.keys()) {
      if (groups.has(start)) continue;
      const queue = [start];
      groups.set(start, n);
      while (queue.length) for (const to of next.get(queue.pop()!) ?? []) if (!groups.has(to)) groups.set(to, n), queue.push(to);
      n++;
    }
  }
  return groups.get(map);
}

/** 두 맵이 걸어서 이어지는지. 같은 맵이면 늘 참이다. */
export const walkable = (a: string, b: string) => a === b || (walkGroup(a) !== undefined && walkGroup(a) === walkGroup(b));

/** 시작마을(옛 방식 맵)의 정류장은 townPlan.ts TOWN_STOPS다. 표지판 그림은 그쪽 소품으로 선다. */
const TOWN = 'plains';
const stopsOf = (map: string): readonly HillStop[] => (isHillMap(map) ? (hillMap(map).stops ?? []) : map === TOWN ? TOWN_STOPS : []);
const ridesOf = (map: string): readonly HillRide[] => (isHillMap(map) ? (hillMap(map).rides ?? []) : []);

/** from 맵의 정류장 here에서 갈 수 있는 정류장들: 걸어서도 닿는 맵의 것만, 시작마을을 앞에 두고 맵 자료에 적은 차례로 */
export function busStopsFrom(from: string, here: HillStop, maps: readonly HillMapId[]): BusStop[] {
  return [TOWN, ...maps].flatMap((map) =>
    walkable(from, map)
      ? stopsOf(map)
          .filter((s) => s !== here)
          .map((s) => ({ map, name: s.name, stand: { x: s.stand[0], y: s.stand[1] } }))
      : [],
  );
}

const beside = (tile: Tile, x: number, y: number, w = 1, d = 1) => tile.x >= x - 1 && tile.x <= x + w && tile.y >= y - 1 && tile.y <= y + d;

/**
 * 고르는 창(정류장, 건물 엘리베이터): 제목과 이름 단추만 있다. 고르면 닫히고 onPick이 불린다.
 */
export function openPickList(root: HTMLElement, title: string, items: readonly { label: string; here?: boolean }[], onPick: (index: number) => void) {
  const modal = new Modal(root, 'pick-list', title);
  const list = document.createElement('div');
  list.className = 'pick-list-items';
  modal.box.append(list);
  items.forEach((item, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = item.here ? 'modal-button pick-item here' : 'modal-button pick-item';
    button.textContent = item.label;
    button.disabled = item.here === true;
    button.addEventListener('click', () => {
      modal.close();
      onPick(i);
    });
    list.append(button);
  });
  modal.button(byInput('닫기 (Esc)', '닫기'), () => undefined);
  return modal;
}

export interface TransitHost {
  mapId(): string;
  here(): Tile;
  /** 걷는 중이 아니고 창이 열려 있지 않아 새 일을 받을 수 있는지 */
  free(): boolean;
  lift(x: number, y: number): number;
  isWalkable(x: number, y: number): boolean;
  /** 맵을 옮겨(같은 맵이면 그 자리로) at에 선다. 화면이 어두워졌다 밝아지고 자리를 서버에 저장한다. then은 그 칸에 선 뒤에 한 번 부른다(옮기지 못했으면 부르지 않는다). */
  go(map: string, at: Tile, then?: () => void): void;
  /** 같은 맵 안에서 at에 내려선다(화면은 그대로). 자리를 서버에 저장한다. */
  land(at: Tile): void;
  walkTo(tile: Tile): void;
  /** 내 캐릭터를 숨기거나 다시 보인다(탈것에 탄 동안). */
  hide(hidden: boolean): void;
  /** 내 캐릭터를 탈것의 앉는 자리(월드 px)에 앉은 모습으로 둔다. back이면 뒷모습, flip이면 뒤집은 모습. null이면 일어난다. */
  seat(at: { x: number; y: number; back: boolean; flip: boolean; depth: number } | null): void;
  /** 물 위 탈것이 지나는 칸: 물 높이(px)와, 그 칸 위에 높은 다리가 걸려 있는지. under는 다리 밑에서 쓸 깊이(둘레 상판 그림보다 뒤) */
  afloat(x: number, y: number): { lift: number; bridged: boolean; under?: number; over?: number };
  /** 밤에 탈것을 따라가는 빛(HillRide.lit). at은 탈것의 바닥 점(월드 px), null이면 끈다. */
  lamp?(at: { x: number; y: number } | null): void;
  /** 제자리에서 도는 놀이 기구(HillRide.spin)의 지금 탈것 자리(월드 px, 탈것 그림의 가운데 아래). ride가 null이면 다 탔다. */
  spin?(ride: HillRide | null): { x: number; y: number; depth: number; flip: boolean } | null;
  /** 화면이 따라갈 것. null이면 다시 나를 따라간다. */
  follow(target: Phaser.GameObjects.Image | null): void;
  /** 탈것 그림 한 장(가운데 아래가 자리) */
  image(sprite: SpriteName): Phaser.GameObjects.Image;
  /** 그림을 쓸 수 있게 올리고 그 텍스처 이름을 준다(가는 쪽이 바뀌어 그림을 바꿀 때). */
  texture(sprite: SpriteName): string;
  /** 칸 위에 뜨는 이름표 */
  sign(name: string, x: number, y: number, up: number): void;
  root(): HTMLElement;
  maps(): readonly HillMapId[];
}

interface Riding {
  ride: HillRide;
  car: Phaser.GameObjects.Image;
  /** 탄 사람 위에 덧그리는 앞 테두리(없으면 null) */
  rim: Phaser.GameObjects.Image | null;
  /** 지금 그림: 뒷모습인지, 뒤집었는지. 화면에서 가는 쪽이 바뀔 때만 바꾼다. */
  back: boolean;
  flip: boolean;
  /** 길 마디마다 그 마디 끝까지의 길이(칸) */
  ends: number[];
  t: number;
}

/** 정류장 표지판 그림에서 누르기를 받는 폭의 절반과 높이(px) */
const SIGN_HALF = 12;
const SIGN_TALL = 40;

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

export class CityTransit {
  private stops: readonly HillStop[] = [];
  private rides: readonly HillRide[] = [];
  private riding: Riding | null = null;
  /** 휴대폰에서 눌러 걸어가는 중인 정류장이나 탈것 */
  private goal: HillStop | HillRide | null = null;
  /** 방 안의 타는 곳들(방에 있을 때만) */
  private boards: ReturnType<typeof roomBoards> = [];
  private boardGoal: ReturnType<typeof roomBoards>[number] | null = null;

  constructor(private readonly host: TransitHost) {}

  /** 맵을 올릴 때: 이 맵의 정류장과 탈것 이름표를 단다. */
  enter(map: string) {
    this.leave();
    this.stops = stopsOf(map);
    this.rides = ridesOf(map);
    for (const s of this.stops) this.host.sign(s.sign ?? s.name, s.x + 0.5, s.y + 0.5, 34);
    for (const r of this.rides) this.host.sign(r.name, r.x + r.w / 2, r.y + r.d / 2, 64);
    this.boards = roomBoards(map);
    for (const b of this.boards) this.host.sign(b.name, b.x + 0.5, b.y + 0.5, 40);
    if (import.meta.env.DEV) {
      for (const s of this.stops) if (!this.host.isWalkable(s.stand[0], s.stand[1])) console.error(`[city] ${map} 정류장 '${s.name}'의 서는 칸에 설 수 없습니다.`);
      for (const r of this.rides) {
        if (!this.host.isWalkable(r.stand[0], r.stand[1])) console.error(`[city] ${map} 탈것 '${r.name}'의 타는 칸에 설 수 없습니다.`);
        if (!r.to.map && !this.host.isWalkable(r.to.at[0], r.to.at[1])) console.error(`[city] ${map} 탈것 '${r.name}'의 내리는 칸에 설 수 없습니다.`);
        if (r.to.map && !walkable(map, r.to.map)) console.error(`[city] ${map} 탈것 '${r.name}'이 가는 ${r.to.map}는 걸어서 이어지지 않은 맵입니다.`);
      }
    }
  }

  leave() {
    if (this.riding) {
      this.unseat(this.riding);
      this.riding = null;
      this.host.follow(null);
    }
    this.stops = [];
    this.rides = [];
    this.boards = [];
    this.goal = null;
    this.boardGoal = null;
  }

  /** 타는 동안 쓰러졌다: 탈것을 치우고 캐릭터를 다시 보인다. 자리는 옮기지 않는다(탄 칸 그대로). 탄 것으로 치지 않는다. */
  drop() {
    if (!this.riding) return;
    this.unseat(this.riding);
    this.riding = null;
    this.host.follow(null);
  }

  /** 타고 있는 동안은 걷기·뛰기·F를 받지 않는다. */
  get locked() {
    return this.riding !== null;
  }

  /** 이 칸에서 F로 쓸 정류장이나 타는 곳에서 가장 가까운 칸(없으면 undefined). GameScene이 사람과의 거리와 견준다. */
  near(tile: Tile): Tile | undefined {
    const spot = this.stopBeside(tile) ?? this.boardBeside(tile);
    if (spot) return { x: spot.x, y: spot.y };
    const ride = this.rideBeside(tile);
    if (!ride) return undefined;
    if (tile.x === ride.stand[0] && tile.y === ride.stand[1]) return tile;
    const clamp = (v: number, from: number, size: number) => Math.min(Math.max(v, from), from + size - 1);
    return { x: clamp(tile.x, ride.x, ride.w), y: clamp(tile.y, ride.y, ride.d) };
  }

  private stopBeside(tile: Tile) {
    return this.stops.find((s) => beside(tile, s.x, s.y));
  }

  private boardBeside(tile: Tile) {
    return this.boards.find((b) => Math.abs(tile.x - b.x) <= 1 && Math.abs(tile.y - b.y) <= 1);
  }

  /**
   * 방 안의 타는 곳에서 탄다: 그 맵의 타는 칸으로 나가고, 들어서자마자 탈것이 떠난다.
   * 탈 것을 들고 있지 않고 닿은 뒤에 한 번만 본다: 그 맵의 그 탈것이고 선 칸이 타는 칸이며 움직일 수 있을 때만 탄다(옮기지 못했거나 그사이 쓰러졌으면 타지 않는다).
   */
  private leaveToBoard(board: ReturnType<typeof roomBoards>[number]) {
    if (!this.host.free() || !isHillMap(board.map)) return;
    const wanted = (hillMap(board.map).rides ?? []).find((r) => r.id === board.ride);
    if (!wanted) return;
    this.host.go(board.map, { x: wanted.stand[0], y: wanted.stand[1] }, () => {
      const ride = this.host.mapId() === board.map ? this.rides.find((r) => r.id === wanted.id) : undefined;
      const tile = this.host.here();
      if (ride && tile.x === ride.stand[0] && tile.y === ride.stand[1]) this.board(ride);
    });
  }

  private rideBeside(tile: Tile) {
    return this.rides.find((r) => (tile.x === r.stand[0] && tile.y === r.stand[1]) || beside(tile, r.x, r.y, r.w, r.d));
  }

  /** F: 정류장 옆이면 고르는 창, 타는 곳 옆이면 탄다. 한 일이 있으면 true */
  key() {
    if (this.riding) return true;
    const tile = this.host.here();
    const stop = this.stopBeside(tile);
    if (stop) {
      this.openStops(stop);
      return true;
    }
    const ride = this.rideBeside(tile);
    if (ride) {
      this.board(ride);
      return true;
    }
    const board = this.boardBeside(tile);
    if (board) {
      this.leaveToBoard(board);
      return true;
    }
    return false;
  }

  /** 휴대폰에서 칸을 눌렀다: 표지판이나 타는 곳이면 옆에 있을 때 바로, 아니면 서는 칸까지 걸어가서 연다. 받았으면 true */
  tap(cell: Tile, wx: number, wy: number) {
    this.goal = null;
    this.boardGoal = null;
    const board = this.boards.find((b) => b.x === cell.x && b.y === cell.y);
    if (board) {
      if (this.boardBeside(this.host.here()) === board) this.leaveToBoard(board);
      else {
        this.boardGoal = board;
        this.host.walkTo({ x: board.x, y: board.y });
      }
      return true;
    }
    // 표지판은 한 칸이지만 그림이 칸 위로 솟아 있어, 그림을 눌러도 받는다(그림 둘레 네모).
    const onSign = (s: { x: number; y: number }) => {
      const at = gridToWorld(s.x + 0.5, s.y + 0.5);
      const foot = at.y - this.host.lift(s.x, s.y);
      return Math.abs(wx - at.x) <= SIGN_HALF && wy <= foot + 8 && wy >= foot - SIGN_TALL;
    };
    const stop = this.stops.find((s) => (s.x === cell.x && s.y === cell.y) || onSign(s));
    // 타는 곳 표지도 표지판처럼 그림을 눌러도 받는다. 여러 칸짜리(물에 매어 둔 배)는 발자리 가운데에서 그 폭만큼 넓게 본다.
    const onRide = (r: HillRide) => {
      if (r.w === 1 && r.d === 1) return onSign(r);
      const wide = (r.w + r.d) / 2;
      const at = gridToWorld(r.x + r.w / 2, r.y + r.d / 2);
      const foot = at.y - this.host.lift(r.x, r.y);
      return Math.abs(wx - at.x) <= SIGN_HALF * wide && wy <= foot + 8 * wide && wy >= foot - SIGN_TALL;
    };
    const ride = stop ? undefined : this.rides.find((r) => (cell.x >= r.x && cell.x < r.x + r.w && cell.y >= r.y && cell.y < r.y + r.d) || onRide(r));
    const hit = stop ?? ride;
    if (!hit) return false;
    const here = this.host.here();
    if (stop ? this.stopBeside(here) === stop : this.rideBeside(here) === ride) {
      if (stop) this.openStops(stop);
      else this.board(ride!);
      return true;
    }
    this.goal = hit;
    this.host.walkTo({ x: hit.stand[0], y: hit.stand[1] });
    return true;
  }

  /** 걷다가 멈춘 칸: 눌러서 걸어온 정류장·탈것의 서는 칸이면 연다. */
  arrived(tile: Tile) {
    const board = this.boardGoal;
    this.boardGoal = null;
    if (board && tile.x === board.x && tile.y === board.y) return this.leaveToBoard(board);
    const goal = this.goal;
    if (!goal) return;
    this.goal = null;
    if (tile.x !== goal.stand[0] || tile.y !== goal.stand[1]) return;
    if ('path' in goal) this.board(goal);
    else this.openStops(goal);
  }

  private openStops(stop: HillStop) {
    const from = this.host.mapId();
    const stops = busStopsFrom(from, stop, this.host.maps());
    openPickList(
      this.host.root(),
      stop.name,
      stops.map((s) => ({ label: s.name })),
      (i) => this.host.go(stops[i].map, stops[i].stand),
    );
  }

  /** 탈것에 탄다. 이미 타고 있거나 조작을 받지 않을 때는 타지 않는다. */
  private board(ride: HillRide) {
    if (this.riding || !this.host.free()) return;
    const ends: number[] = [];
    let total = 0;
    for (let i = 1; i < ride.path.length; i++) {
      total += Math.hypot(ride.path[i][0] - ride.path[i - 1][0], ride.path[i][1] - ride.path[i - 1][1]) || 0.001;
      ends.push(total);
    }
    const car = this.host.image(ride.car).setOrigin(0.5, 1);
    const rim = ride.seat && ride.rim ? this.host.image(ride.rim).setOrigin(0.5, 1) : null;
    this.riding = { ride, car, rim, back: false, flip: false, ends, t: 0 };
    if (!ride.seat) this.host.hide(true);
    this.place();
    this.host.follow(car);
  }

  /** 탈것 그림을 치우고 캐릭터를 다시 세운다. */
  private unseat(riding: Riding) {
    riding.car.destroy();
    riding.rim?.destroy();
    if (riding.ride.lit) this.host.lamp?.(null);
    if (riding.ride.spin) this.host.spin?.(null);
    if (riding.ride.seat) this.host.seat(null);
    else this.host.hide(false);
  }

  /** 지금 t의 탈것 자리와 깊이 */
  private place() {
    const riding = this.riding!;
    const { path } = riding.ride;
    const total = riding.ends[riding.ends.length - 1] ?? 0;
    const at = riding.t * total;
    let i = riding.ends.findIndex((end) => at <= end);
    if (i < 0) i = riding.ends.length - 1;
    const from = path[i];
    const to = path[i + 1] ?? from;
    const start = i ? riding.ends[i - 1] : 0;
    const k = Phaser.Math.Clamp((at - start) / ((riding.ends[i] ?? 1) - start || 1), 0, 1);
    const x = from[0] + (to[0] - from[0]) * k;
    const y = from[1] + (to[1] - from[1]) * k;
    const up = from[2] + (to[2] - from[2]) * k;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    const world = gridToWorld(x + 0.5, y + 0.5);
    const { ride, car, rim } = riding;
    if (ride.spin) {
      // 도는 놀이 기구: 자리와 깊이, 좌우를 그쪽에서 받는다.
      const s = this.host.spin?.(ride);
      if (!s) return;
      car.setPosition(s.x, s.y).setDepth(s.depth).setFlipX(s.flip);
      riding.flip = s.flip;
      if (ride.seat) this.host.seat({ x: s.x + (s.flip ? -ride.seat[0] : ride.seat[0]), y: s.y + ride.seat[1], back: false, flip: s.flip, depth: s.depth + 0.001 });
      rim?.setPosition(s.x, s.y).setDepth(s.depth + 0.002).setFlipX(s.flip);
      return;
    }
    if (ride.straight) {
      // 줄에 매달린 탈것: 땅 높이를 두 점에서만 재서 그 사이를 곧게 간다.
      const high = (p: readonly [number, number, number]) => this.host.lift(Math.floor(p[0]), Math.floor(p[1])) + p[2];
      const h = high(from) + (high(to) - high(from)) * k;
      car.setPosition(Math.round(world.x), Math.round(world.y - h)).setDepth(depthOf(x + HANG_FRONT, y + HANG_FRONT));
      return;
    }
    // 화면에서 가는 쪽(화면을 돌린 뒤 기준): 위로 가면 뒷모습, 오른쪽으로 가면 뒤집는다.
    if (ride.carBack) {
      const a = gridToWorld(from[0], from[1]);
      const b = gridToWorld(to[0], to[1]);
      const back = Math.abs(b.y - a.y) < TURN_MIN ? riding.back : b.y < a.y;
      const flip = Math.abs(b.x - a.x) < TURN_MIN ? riding.flip : b.x > a.x;
      if (back !== riding.back) {
        car.setTexture(this.host.texture(back ? ride.carBack : ride.car));
        const front = back ? ride.rimBack : ride.rim;
        if (rim && front) rim.setTexture(this.host.texture(front));
        rim?.setVisible(front !== undefined);
      }
      if (flip !== riding.flip) {
        car.setFlipX(flip);
        rim?.setFlipX(flip);
      }
      riding.back = back;
      riding.flip = flip;
    }
    const water = ride.afloat ? this.host.afloat(cx, cy) : null;
    const lift = water ? water.lift : this.host.lift(cx, cy);
    const own = depthOf(cx, cy) + (water ? (water.bridged ? UNDER_DEPTH : AFLOAT_DEPTH) : 5);
    const depth = up > AIR ? AIR_DEPTH : water?.under !== undefined ? Math.min(own, water.under) : water?.over !== undefined ? Math.max(own, water.over) : own;
    car.setPosition(Math.round(world.x), Math.round(world.y - lift - up)).setDepth(depth);
    if (ride.lit) this.host.lamp?.(car);
    if (!ride.seat) return;
    this.host.seat({ x: car.x + (riding.flip ? -ride.seat[0] : ride.seat[0]), y: car.y + ride.seat[1], back: riding.back, flip: riding.flip, depth: depth + 0.01 });
    rim?.setPosition(car.x, car.y).setDepth(depth + 0.02);
  }

  /** 매 프레임: 타고 있을 때만 일한다. */
  update(delta: number) {
    const riding = this.riding;
    if (!riding) return;
    riding.t = Math.min(1, riding.t + delta / riding.ride.ms);
    this.place();
    this.host.follow(riding.car);
    if (riding.t < 1) return;
    const { to } = riding.ride;
    this.riding = null;
    this.unseat(riding);
    this.host.follow(null);
    experience(riding.ride.id);
    const at = { x: to.at[0], y: to.at[1] };
    if (to.map && to.map !== this.host.mapId()) this.host.go(to.map, at);
    else this.host.land(at);
  }
}
