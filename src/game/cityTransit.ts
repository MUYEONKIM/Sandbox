import Phaser from 'phaser';
import { VIEW3D_ON } from '../view3d/on';
import { closeOnBack } from '../view3d/look';
import type { Options } from '../view3d';
import { gridToWorld } from '../iso';
import { Modal } from '../ui/modal';
import type { Tile } from './world';
import { roomBoards, roomRides } from './cityRooms';
import { experience } from './experience';
import { hillMap, isHillMap, rideKey, type HillMapId, type HillRide, type HillStop } from './hillMaps';
import { gateOpen, MAP_LINKS, TOWN_LINKS, type LinkGate } from './mapLinks';
import { arrivalFor, type MapId } from './maps';
import { markPressed, type Press } from './pressMarks';
import { RideView, type Passenger, type RideHost } from './rideView';
import { TOWN_STOPS } from './townPlan';

/**
 * 정류장과 탈것(2026-12-24 건물 틀). 자료는 맵 자료(hillMaps.ts HillStop·HillRide)에 있고 여기는 맵 id를 모른다.
 * - 정류장: 정류장 표지판 옆에서 F(휴대폰은 표지판을 누름) → 걸어서도 닿는 맵들의 다른 정류장 이름이 뜨고, 고르면 그 정류장 앞 칸으로 넘어간다.
 * - 탈것: 타는 곳 옆 칸에서 F(휴대폰은 타는 곳을 누름) → 탈것 그림이 정해진 길을 따라가고 화면이 그것을 따라간다. 끝나면 내리는 칸에 선다.
 *   타고 있는 동안 서버의 내 자리는 탄 칸 그대로다. 도중에 끊기거나 새로고침하면 탄 칸에서 다시 시작하고, 내릴 때 내리는 칸이 저장된다.
 *   그래서 서버에 저장되는 자리는 늘 걸을 수 있는 칸이다.
 * - 내리기(2026-12-27 사용자 "놀이기구, 탈것등 타다가 중간에 다시 내릴수 있도록"): 타는 동안 F(휴대폰은 뜬 글)로 내려 탄 칸에 선다. 도장은 끝까지 타야 찍힌다.
 * - 2026-12-25: 가는 쪽에 맞춘 앞뒤 그림과 뒤집기(carBack), 탄 사람을 앉혀 보이기(seat, rim), 물 위 탈것이 다리 밑을 지나기(afloat),
 *   다 타고 내릴 때 부르는 자리(experience, HillRide.id). 넷 다 자료에 적은 탈것만 달라지고 적지 않으면 예전과 같다.
 * - 2026-12-25: 공중 줄에 매달린 탈것(straight), 방 안의 타는 곳(cityRooms.ts RoomDef.boards: 맵으로 나가자마자 탄다),
 *   타는 동안 쓰러지면 탈것을 치우는 길(drop). 쓰러지면 서버의 내 자리는 탄 칸 그대로이고, 일어나는 자리는 다른 때와 같다.
 * - 2026-12-26: 그림은 rideView.ts가 그린다. 탈 때 한 번 알리고(boarded), 남의 화면은 otherRides.ts가 같은 길을 스스로 그린다.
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
    for (const [a, b] of [...MAP_LINKS, ...TOWN_LINKS.filter(([, , lock]) => !lock || gateOpen(lock.gate)), ...(gateOpen('ranch') ? [[{ map: 'plains' }, { map: 'ranch' }]] : [])]) {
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
/** 정류장 표지판 없이 들어서는 자리로 바로 가는 곳: 농장 거리의 두 곳. 닫혀 있으면 목록에도 없다. */
const YARDS: readonly { map: LinkGate & MapId; name: string }[] = [
  { map: 'ranch', name: '목장' },
  { map: 'orchard', name: '과수원' },
];
const stopsOf = (map: string): readonly HillStop[] => (isHillMap(map) ? (hillMap(map).stops ?? []) : map === TOWN ? TOWN_STOPS : []);
export const ridesOf = (map: string): readonly HillRide[] => (isHillMap(map) ? (hillMap(map).rides ?? []) : roomRides(map));

/** from 맵의 정류장 here에서 갈 수 있는 정류장들: 걸어서도 닿는 맵의 것만, 시작마을을 앞에 두고 맵 자료에 적은 차례로 */
export function busStopsFrom(from: string, here: HillStop, maps: readonly HillMapId[]): BusStop[] {
  const yards = YARDS.filter(({ map }) => map !== from && gateOpen(map) && walkable(from, map)).map(({ map, name }) => ({ map, name, stand: arrivalFor(map, TOWN) }));
  const places = [TOWN, ...maps.filter((map) => !YARDS.some((yard) => yard.map === map))].flatMap((map) =>
    walkable(from, map)
      ? stopsOf(map)
          .filter((s) => s !== here)
          .map((s) => ({ map, name: s.name, stand: { x: s.stand[0], y: s.stand[1] } }))
      : [],
  );
  return [...places, ...yards];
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
  return modal;
}

export interface TransitHost extends RideHost {
  mapId(): string;
  here(): Tile;
  /** 걷는 중이 아니고 창이 열려 있지 않아 새 일을 받을 수 있는지 */
  free(): boolean;
  isWalkable(x: number, y: number): boolean;
  /** 맵을 옮겨(같은 맵이면 그 자리로) at에 선다. 화면이 어두워졌다 밝아지고 자리를 서버에 저장한다. then은 그 칸에 선 뒤에 한 번 부른다(옮기지 못했으면 부르지 않는다). */
  go(map: string, at: Tile, then?: () => void): void;
  /** 같은 맵 안에서 at에 내려선다(화면은 그대로). 자리를 서버에 저장한다. */
  land(at: Tile): void;
  /** 타다가 내린다: 화면이 어두워진 사이에 drop을 부르고 at에 세운다. */
  getOff(at: Tile): void;
  walkTo(tile: Tile): void;
  /** 타기 직전: 앉아 있었으면 자세를 푼다. */
  boarding(): void;
  /** 탔다(타는 동안 한 번). 남에게 탈것과 탄 때를 한 번 알린다. */
  boarded(): void;
  /** 이번에 함께 탈 사람들: 첫째가 나, 데리고 다니는 사람이 있으면 둘째 */
  riders(): readonly Passenger[];
  /** 도는 놀이 기구에서 타는 칸에 가장 가까운 빈자리 번호 */
  pickSeat(ride: HillRide): number;
  neighbor(ride: HillRide, n: number, wrap: number): Passenger | undefined;
  cover(on: boolean): void;
  /** 때맞춰 오는 탈것(번화가의 전차): 지금 탈 수 있으면 내리기까지의 ms와 내리는 칸, 아니면 올 때까지의 ms. 언제나 탈 수 있는 것은 undefined */
  due?(ride: string): { ms: number; at: readonly [number, number] } | { wait: number } | undefined;
  /** 아직 오지 않은 탈것을 기다린다(초). */
  waiting?(name: string, seconds: number): void;
  serverNow(): number;
  /** 밤에 탈것을 따라가는 빛(HillRide.lit). at은 탈것의 바닥 점(월드 px), null이면 끈다. */
  lamp?(at: { x: number; y: number } | null): void;
  /** 화면이 따라갈 것. null이면 다시 나를 따라간다. */
  follow(target: Phaser.GameObjects.Image | null): void;
  /** 칸 위에 뜨는 이름표 */
  sign(name: string, x: number, y: number, up: number): void;
  root(): HTMLElement;
  maps(): readonly HillMapId[];
}

const fixed = () => 0;
const turn = (count: number) => (seat: number) => seat * 2 * Math.PI / count;
const views: Partial<Record<string, { map?: string; id: Options['id']; angle(seat: number): number; wrap?: number }>> = {
  'tower-cable-up': { map: 'citytower', id: 'cable-car', angle: fixed },
  'tower-cable-down': { map: 'citytower', id: 'cable-car', angle: () => Math.PI },
  'river-boat': { map: 'cityriver', id: 'river-boat', angle: fixed },
  'tram-west': { map: 'citydown', id: 'tram', angle: fixed },
  'tram-mid': { map: 'citydown', id: 'tram', angle: fixed },
  'tram-east': { map: 'citydown', id: 'tram', angle: fixed },
  'tram-north': { map: 'citydown', id: 'tram', angle: () => Math.PI / 2 },
  'tram-south': { map: 'citydown', id: 'tram', angle: () => Math.PI / 2 },
  'park-swan': { map: 'citypark', id: 'park-swan', angle: fixed },
  'fair-wheel': { id: 'fair-wheel', wrap: 12, angle: turn(12) },
  'fair-carousel': { id: 'fair-carousel', wrap: 6, angle: n => (n % 6 + (n >= 6 ? .5 : 0)) * Math.PI / 3 },
  'roof-carousel': { map: 'down_roof', id: 'roof-carousel', wrap: 6, angle: n => (n % 6 + (n >= 6 ? .5 : 0)) * Math.PI / 3 },
  'fair-swing': { id: 'fair-swing', wrap: 12, angle: turn(12) },
  'fair-cups': { id: 'fair-cups', wrap: 8, angle: turn(8) },
  'fair-bump': { id: 'fair-bump', angle: fixed },
  'fair-coaster': { id: 'fair-coaster', angle: fixed },
  'fair-train': { id: 'fair-train', angle: fixed },
  'fair-flume': { id: 'fair-flume', wrap: 4, angle: turn(4) },
  'fair-swan': { id: 'fair-swan', wrap: 5, angle: turn(5) },
  'fair-ship': { id: 'fair-ship', angle: fixed },
  'fair-drop': { id: 'fair-drop', angle: fixed },
};

function viewFor(map: string, id: string) {
  const view = views[id];
  return view && (view.map ?? 'fairgate') === map ? view : undefined;
}

interface Riding {
  start: number;
  origin?: Tile;
  ride: HillRide;
  view: RideView;
  /** 탄 때(performance.now). 탭이 숨었다 돌아와도 실제 시간으로 이어 가서 남의 화면과 어긋나지 않는다. */
  since: number;
}

/** 타고 이만큼(ms) 지나야 내릴 수 있다. 타려고 누른 F가 이어져 바로 내리지 않게 한다. */
const OFF_AFTER_MS = 800;
const OPEN_AFTER_MS = 600;
/** 내린 뒤 이만큼(ms)은 다시 타지 않는다. 내리려고 두 번 누른 F가 다시 태우지 않게 한다. */
const AGAIN_AFTER_MS = 600;
/** 정류장 표지판 그림에서 누르기를 받는 폭의 절반과 높이(px) */
const SIGN_HALF = 12;
const SIGN_TALL = 40;

export class CityTransit {
  private stops: readonly HillStop[] = [];
  private rides: readonly HillRide[] = [];
  private riding: Riding | null = null;
  /** 때맞춰 오는 탈것을 기다리는 중: 이 칸에 그대로 서 있으면 왔을 때 탄다 */
  private wait: { ride: HillRide; at: Tile } | null = null;
  private inside?: { close(): void; readonly isOpen?: boolean };
  private unhook?: () => void;
  private parkWarmed = false;
  private readonly warmed = new Set<Options['id']>();
  private lastX = -1;
  private lastY = -1;
  /** 마지막으로 내린 때(performance.now) */
  private offAt = -AGAIN_AFTER_MS;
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
    const allRides = ridesOf(map);
    this.rides = allRides.filter((ride) => !ride.closed);
    for (const s of this.stops) this.host.sign(s.sign ?? s.name, s.x + 0.5, s.y + 0.5, 34);
    for (const r of allRides) this.host.sign(r.name, r.x + r.w / 2, r.y + r.d / 2, 64);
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
    this.wait = null;
    this.lastX = this.lastY = -1;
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
    this.offAt = performance.now();
    this.host.follow(null);
  }

  /** 타고 있는 동안은 걷기와 뛰기를 받지 않고 F는 내리기다. */
  get locked() {
    return this.riding !== null;
  }

  /** 매 프레임 볼 것이 있는지: 타고 있거나 올 것을 기다린다. */
  get busy() {
    return this.riding !== null || this.wait !== null;
  }

  /** 지금 내릴 수 있는지 */
  get canGetOff() {
    return this.riding !== null && performance.now() - this.riding.since >= (this.riding.origin ? OPEN_AFTER_MS : OFF_AFTER_MS);
  }

  /** 타다가 내린다. 탄 칸으로 돌아온다(서버의 내 자리가 그 칸이다). */
  getOff() {
    if (!this.riding || !this.canGetOff) return;
    const [x, y] = this.riding.ride.stand;
    this.closeView();
    this.host.getOff(this.riding.origin ?? { x, y });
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

  /** 느낌표를 붙일 곳(pressMarks.ts): 타는 곳의 이름표 위. 정류장에는 붙이지 않는다 */
  presses(): Press[] {
    const at = (x: number, y: number, id: string, up: number, cell: Tile): Press =>
      ({ id, x, y, lift: this.host.lift(Math.floor(x), Math.floor(y)) + up, press: () => void this.tap(cell, NaN, NaN) });
    return [
      ...this.rides.map((r) => at(r.x + (r.w - 1) / 2, r.y + (r.d - 1) / 2, `${this.host.mapId()}:${r.id}`, 78, r)),
      ...this.boards.map((b) => at(b.x, b.y, `${b.map}:${b.ride}`, 54, b)),
    ];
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
    const wanted = (hillMap(board.map).rides ?? []).find((r) => !r.closed && r.id === board.ride);
    if (!wanted) return;
    this.host.go(board.map, { x: wanted.stand[0], y: wanted.stand[1] }, () => {
      const ride = this.host.mapId() === board.map ? this.rides.find((r) => r.id === wanted.id) : undefined;
      const tile = this.host.here();
      if (ride && tile.x === ride.stand[0] && tile.y === ride.stand[1]) this.board(ride);
    });
  }

  get viewing() {
    return this.inside?.isOpen === true;
  }

  closeView() {
    this.inside?.close();
    this.inside = undefined;
    this.unhook?.();
    this.unhook = undefined;
  }

  /** 3D로 타는 동안 휴대폰의 뒤로 가기는 내리기다. 아직 내릴 수 없는 때였으면 다시 건다. */
  private hookBack() {
    this.unhook = closeOnBack(() => (this.canGetOff ? this.getOff() : this.hookBack()));
  }

  preload({ x, y }: Tile) {
    if (!VIEW3D_ON || (this.lastX === x && this.lastY === y)) return;
    this.lastX = x;
    this.lastY = y;
    for (const ride of this.rides) {
      const scene = viewFor(this.host.mapId(), rideKey(ride));
      if (!scene || this.warmed.has(scene.id)) continue;
      const dx = x - ride.stand[0], dy = y - ride.stand[1];
      const distance2 = dx * dx + dy * dy;
      // 공원에서는 첫 승강장이 보일 때 공통 풍경과 3D 코드를 겹쳐 받는다.
      // 기구마다 다른 부품은 종전처럼 여섯 칸 안에서만 받는다.
      if (!this.parkWarmed && distance2 <= 225 && scene.id.startsWith('fair-')) {
        this.parkWarmed = true;
        void Promise.all([import('../view3d/viewer'), import('../view3d/scenes/scenery').then(m => m.load())])
          .catch(() => { this.parkWarmed = false; });
      }
      if (distance2 > 36) continue;
      this.warmed.add(scene.id);
      void import('../view3d').then(m => m.preloadView3D(scene.id)).catch(() => this.warmed.delete(scene.id));
    }
  }

  private rideBeside(tile: Tile) {
    return this.rides.find((r) => (tile.x === r.stand[0] && tile.y === r.stand[1]) || beside(tile, r.x, r.y, r.w, r.d));
  }

  /** 지금 F를 누르면 하는 일의 이름(GameScene.nextUse). key()와 같은 차례로 본다. 할 일이 없으면 undefined, F를 받지만 보일 말이 없으면 '' */
  hint(): string | undefined {
    if (this.riding) return '';
    const tile = this.host.here();
    if (this.stopBeside(tile)) return '정류장 이용';
    const ride = this.rideBeside(tile) ?? this.boardBeside(tile);
    return ride && `타기 · ${ride.name}`;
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
    if (this.riding || !this.host.free() || performance.now() - this.offAt < AGAIN_AFTER_MS) return;
    const due = this.host.due?.(ride.id);
    if (due && 'wait' in due) {
      if (this.wait?.ride !== ride) this.host.waiting?.(ride.name, Math.max(1, Math.ceil(due.wait / 1000)));
      this.wait = { ride, at: { ...this.host.here() } };
      markPressed(`${this.host.mapId()}:${ride.id}`);
      return;
    }
    this.wait = null;
    if (due) ride = { ...ride, ms: due.ms, to: { at: due.at } };
    this.host.boarding();
    markPressed(`${this.host.mapId()}:${ride.id}`);
    const view = new RideView(this.host, ride, this.host.riders(), ride.spin ? this.host.pickSeat(ride) : 0);
    const scene = VIEW3D_ON ? viewFor(this.host.mapId(), rideKey(ride)) : undefined;
    const riding = this.riding = {
      ride, view, since: performance.now(), start: Math.round(this.host.serverNow()),
      origin: scene ? { ...this.host.here() } : undefined,
    };
    view.place(0);
    this.host.follow(view.car);
    this.host.boarded();
    if (!VIEW3D_ON || !scene) return;
    this.hookBack();
    const timer = window.setTimeout(() => {
      void import('../view3d').then(({ openView3D, daylight }) => {
        if (this.inside !== pending || this.riding !== riding || performance.now() - riding.since >= ride.ms) return;
        this.inside = openView3D({
          root: this.host.root(), id: scene.id, since: riding.since, ms: ride.ms,
          start: ride.leg ? undefined : riding.start, seat: view.n, angle: ride.leg ? ride.leg[0] * 2 * Math.PI : scene.angle(view.n),
          neighbor: () => view.riders[1]?.portrait() ?? this.host.neighbor(ride, view.n, scene.wrap ?? 0)?.portrait(),
          ...daylight(), cover: on => this.host.cover(on), onLeave: () => this.getOff(),
        });
      }).catch(() => {});
    }, OPEN_AFTER_MS);
    const pending = this.inside = { close: () => window.clearTimeout(timer) };
  }

  /** 지금 탄 것과 탄 시간(남에게 알리는 값). 타지 않았으면 null */
  get now(): { id: string; n: number; start: number; age: number } | null {
    const riding = this.riding;
    return riding && { id: riding.ride.id, n: riding.view.n, start: riding.start, age: Math.round(performance.now() - riding.since) };
  }

  /** 지금 탄 탈것의 그림(화면을 돌리는 동안 함께 옮긴다) */
  get view() {
    return this.riding?.view;
  }

  /** 탈것 그림을 치우고 캐릭터를 다시 세운다. */
  private unseat(riding: Riding) {
    this.closeView();
    riding.view.destroy();
    if (riding.ride.lit) this.host.lamp?.(null);
  }

  /** 매 프레임: 타고 있거나 기다릴 때만 부른다(busy). */
  update() {
    const { riding, wait } = this;
    if (!riding) {
      if (!wait) return;
      const here = this.host.here();
      if (here.x !== wait.at.x || here.y !== wait.at.y) this.wait = null;
      else if (this.host.free() && !('wait' in (this.host.due?.(wait.ride.id) ?? {}))) this.board(wait.ride);
      return;
    }
    const t = Math.min(1, (performance.now() - riding.since) / riding.ride.ms);
    riding.view.place(t);
    if (riding.ride.lit) this.host.lamp?.(riding.view.car);
    this.host.follow(riding.view.car);
    if (t < 1) return;
    const { to } = riding.ride;
    this.riding = null;
    this.offAt = performance.now();
    this.unseat(riding);
    this.host.follow(null);
    experience(rideKey(riding.ride));
    const at = { x: to.at[0], y: to.at[1] };
    if (to.map && to.map !== this.host.mapId()) this.host.go(to.map, at);
    else this.host.land(riding.ride.straight || riding.ride.leg || riding.ride.id.startsWith('tram-') ? at : riding.origin ?? at);
  }
}
