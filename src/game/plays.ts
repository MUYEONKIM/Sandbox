import { gridToWorld } from '../iso';
import { experience } from './experience';
import { VIEW3D_ON } from '../view3d/on';
import { loadSoon } from '../view3d/look';
import { FAIR_FUN } from './fairFun';
import { openGramophone, stopGramophone } from './gramophone';
import { STORE_SPOTS } from './storeLife';
import { markPressed, type Press } from './pressMarks';
import { ARTS_SPOTS } from './rooms/arts';
import type { StallId } from '../net/stalls';

/**
 * 해 보는 것(2026-12-25): 방이나 맵의 물건(놀이 기계, 사진기, 피아노, 서가, 출발선) 옆에서 F(휴대폰은 물건 누르기)를 하면 그 화면이 열린다.
 * 화면과 소리는 src/play/ 아래에 있고 열 때 처음 읽는다(import()). 여기는 누르는 자리와 어느 화면인지만 안다.
 * 끝까지 하면 experience(id)를 부른다. 보상은 도장뿐이다.
 * 자리는 맵 칸이다(방은 뒤 모서리가 (15, 15)). 물건 그림은 방과 맵이 따로 놓는다.
 */
export type PlayKind = 'beat' | 'photo' | 'piano' | 'book' | 'track' | 'pottery' | 'replay' | 'stamps' | 'stall' | 'trip' | 'camp' | 'nook';

export interface PlaySpot {
  /** 바뀌지 않는 짧은 영문 이름(experience에 넘긴다) */
  id: string;
  kind: PlayKind;
  /** 물건 위에 뜨는 이름표 */
  name: string;
  /** 이름표 높이(px). 없으면 종류마다 정한 높이 */
  up?: number;
  /** 물건의 칸들(맞닿으면 F로 열린다) */
  cells: readonly (readonly [number, number])[];
  /** 눌리는 그림의 반 너비(px). 없으면 HALF */
  half?: number;
  /** 그 앞에 서는 칸(휴대폰에서 물건을 누르면 여기로 걸어간다) */
  stand: readonly [number, number];
  /** 맞닿지 않아도 F로 열리는 칸들(돌문 앞 길) */
  front?: readonly (readonly [number, number])[];
  /** 지나다니는 문(돌문): 두 기둥 칸. 그 사이로 보이는 곳(바닥과 문 안쪽)을 눌러도 이 물건을 누른 것이다. */
  gate?: readonly [readonly [number, number], readonly [number, number]];
  /** 서가 번호처럼 화면에 넘기는 값 */
  arg?: number;
  /** 극장(replay): 앉은 채로 누르면 열리는 칸들(무대). cells는 의자 칸이고, 그 의자에 앉아 있을 때만 열린다. */
  touch?: readonly (readonly [number, number])[];
  /** 음식을 사 먹는 가게(stall): 어느 가게인지, 앉은 채로도 열리는 거리(칸) */
  stall?: StallId;
  seats?: number;
  /** 있으면 화면을 읽지 않고 이것을 부른다(깃발, 평원의 쉼터와 낯선 곳) */
  run?: () => void;
  /** F 안내에 쓰는 말. 있으면 여럿이 맞닿아 있을 때 바라보는 것이 먼저다(갈림길의 작은 맵) */
  hint?: string;
  /** 지금 쓸 수 있는지. 없으면 늘 쓸 수 있다 */
  live?: () => boolean;
  /** 해 본 뒤에는 느낌표가 옅어진다(nook은 이것이 없으면 늘 금색이다) */
  tried?: boolean;
  /** 입구를 쓰는 동안 따로 받아 두는 개인 소품. */
  nearby?: Promise<PlaySpot[]>;
  /** 말을 걸 사람을 가리지 않는 소품. 그림이 칸보다 높아도 직접 누를 수 있다. */
  inspect?: { line: string; left: number; top: number; right: number; bottom: number };
}

const line = (x: number, y: number, w: number, d: number) => {
  const cells: [number, number][] = [];
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) cells.push([x + i, y + j]);
  return cells;
};

const shelf = (n: number, x: number, y: number): PlaySpot => ({ id: 'school-book', kind: 'book', name: '서가', cells: line(x, y, 1, 3), stand: [x + 1, y + 1], arg: n });

/** 음식을 사 먹는 자리(2026-12-26, stalls.ts). 방의 계산대는 사람이 지키므로 이름표를 세우지 않는다. */
const stall = (id: StallId, x: number, y: number, w: number, stand: readonly [number, number], seats: number, name = ''): PlaySpot => ({ id: `stall-${id}`, kind: 'stall', name, cells: line(x, y, w, 1), stand, stall: id, seats });

const wheel = (x: number): PlaySpot => ({ id: 'market-pottery', kind: 'pottery', name: '물레', cells: line(x, 20, 2, 1), stand: [x, 21] });

// 방 안 좌표에서 물건과 그 앞 칸을 잡는다. 눌렀을 때만 한 번 나타났다가 사라진다.
function hauntedObject(name: string, x: number, y: number, w: number, d: number, face: number): PlaySpot {
  return {
    id: `haunted-${face}`, kind: 'nook', name: `!  ${name}`, hint: '살펴보기',
    cells: line(x + 15, y + 15, w, d), stand: [x + 15 + Math.floor(w / 2), y + 15 + d],
    run: () => {
      document.getElementById('fair-shadow')?.remove();
      const shadow = document.createElement('div');
      shadow.id = 'fair-shadow';
      shadow.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:80;display:grid;place-items:center;background:#13102370';
      const mask = document.createElement('canvas');
      mask.width = mask.height = 32;
      mask.style.cssText = 'width:min(44vmin,256px);image-rendering:pixelated';
      const g = mask.getContext('2d')!;
      g.fillStyle = ['#403247', '#dfdfdc', '#54334c', '#c4ebea', '#171c31', '#e7d1a4'][face];
      for (let y = 2; y < 30; y++) {
        const r = Math.floor(Math.sqrt(Math.max(0, 169 - (Math.max(0, 15 - y)) ** 2)));
        for (let x = 16 - r; x < 16 + r; x++) if (y < 26 + (x >> 2) % 2 * 4) g.fillRect(x, y, 1, 1);
      }
      g.fillStyle = face % 2 ? '#251b37' : '#ffca75';
      for (const a of [8, 20]) {
        g.fillRect(a, 10, 5, 6);
        g.fillRect(a + (a === 8 ? 3 : -1), 12, 3, 4);
      }
      g.fillRect(13, 19, 6, face % 3 + 3);
      shadow.append(mask);
      document.body.append(shadow);
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const pop = reduced ? 'none' : `scale(1.2) rotate(${face % 2 ? 7 : -7}deg)`;
      shadow.animate([{ opacity: 0, transform: reduced ? 'none' : 'scale(.6)' }, { opacity: 1, transform: pop, offset: .23 }, { opacity: 0 }], 850).onfinish = () => shadow.remove();
    },
  };
}

export const PLAY_SPOTS: Readonly<Record<string, readonly PlaySpot[]>> = {
  ...STORE_SPOTS,
  down_arcade: [{ id: 'down-arcade', kind: 'beat', name: '박자 놀이', cells: [[15, 17]], stand: [16, 17] }],
  // 사진기와 서는 칸이 세 칸 떨어져 마주 본다: 배경지 위 서는 칸에서도 열린다.
  down_record: [{ id: 'down-gramophone', kind: 'nook', name: '축음기', hint: '음악 고르기', up: 74, cells: [[25, 23]], stand: [25, 24], run: openGramophone }],
  down_photo: [{ id: 'down-photo', kind: 'photo', name: '사진기', cells: [[17, 20], [17, 17]], stand: [17, 17] }],
  school_music: [{ id: 'school-piano', kind: 'piano', name: '피아노', cells: line(17, 17, 3, 2), stand: [18, 19] }],
  school_f2: [{ id: 'school-browse', kind: 'book', name: '그림책', cells: [[20, 24], [21, 24]], stand: [20, 23], arg: 1 }],
  school_f3: [{ id: 'school-science', kind: 'book', name: '새 책', cells: [[48, 24], [49, 24]], stand: [48, 23], arg: 2 }],
  school_lib: [shelf(0, 18, 18), shelf(1, 22, 18), shelf(2, 18, 23), shelf(3, 22, 23)],
  schoolyard: [{ id: 'school-track', kind: 'track', name: '출발선', cells: [[19, 70]], stand: [19, 70] }],
  // 그릇 공방의 물레 셋(2026-12-25, rooms/market.ts): 가운데 것이 먼저라 이름표는 가운데 물레 위에 뜬다.
  mk_pottery: [wheel(21), wheel(18), wheel(24)],
  // 작은 극장 객석: 의자(rooms/arts.ts ARTS_SPOTS)에 앉아 F를 하거나 무대를 누르면 본 장면 목록이 열린다.
  arts_stage: [{ id: 'arts-theater', kind: 'replay', name: '무대', cells: ARTS_SPOTS.arts_stage.seats.map(([x, y]) => [x + 15, y + 15] as const), stand: [22, 18], touch: line(16, 15, 13, 3) }],
  // 역 대합실의 관광 안내소 창구(2026-12-25, rooms/gate.ts): 도감의 도시 도장 쪽을 본다. 도장은 없다.
  // 음식을 사 먹는 곳(2026-12-26). 방 안에서는 어느 의자에 앉아 있어도 열린다.
  citymarket: [stall('pojang', 29, 16, 2, [29, 17], 5, '포장마차'), stall('pojang', 32, 16, 2, [32, 17], 5, '포장마차')],
  fair_haunted: [hauntedObject('갑옷', 4, 4, 1, 1, 0), hauntedObject('초상화', 9, 3, 2, 1, 1)],
  fair_gallery: [hauntedObject('상자', 5, 3, 1, 1, 2), hauntedObject('오르골', 12, 3, 2, 1, 3)],
  fair_organ: [hauntedObject('오르간', 6, 2, 3, 2, 4), hauntedObject('관', 2, 6, 3, 2, 5)],
  ...FAIR_FUN,
  fairgate: [stall('cotton', 40, 57, 2, [40, 58], 24, '솜사탕'), ...FAIR_FUN.fairgate],
  mk_noodle: [stall('noodle', 18, 17, 2, [18, 18], 20), stall('noodle', 22, 17, 2, [22, 18], 20)],
  fair_snack: [stall('snack', 21, 16, 3, [21, 17], 20)],
  gate_station: [{ id: 'gate-info', kind: 'stamps', name: '관광 안내소', cells: line(25, 16, 3, 1), stand: [26, 17] }],
};

/** F 안내에 쓰는 말(GameScene.nextUse) */
export const PLAY_HINTS: Readonly<Record<PlayKind, string>> = {
  beat: '박자 놀이 하기',
  photo: '사진 찍기',
  piano: '피아노 치기',
  book: '책 보기',
  track: '달리기',
  pottery: '그릇 빚기',
  replay: '장면 보기',
  stamps: '도장 보기',
  stall: '음식 보기',
  trip: '동료 원정 떠나기',
  camp: '쉬기',
  nook: '살펴보기',
};

interface Tile {
  x: number;
  y: number;
}

/** 열린 화면: 맵을 옮기거나 쓰러지면 닫는다. */
export interface PlayWindow {
  close(): void;
  readonly isOpen: boolean;
  /** 열려 있는 동안 매 프레임(운동장 한 바퀴만 쓴다) */
  tick?(tile: Tile): void;
}

export interface PlayHost {
  here(): Tile;
  /** 내가 바라보는 쪽(칸) */
  facing(): { dx: number; dy: number };
  lift(x: number, y: number): number;
  isWalkable(x: number, y: number): boolean;
  walkTo(tile: Tile): void;
  /** 건너편으로 가려고 잠시 멈춰 기다리는 중인지(오가는 발판) */
  waiting?(): boolean;
  sign(name: string, x: number, y: number, up: number): void;
  root(): HTMLElement;
  /** 사진관이 쓰는 것: 내 캐릭터와 펫을 그린 그림 */
  portrait(opts: { pose: string; face: number; pet: boolean }): Promise<HTMLCanvasElement | null>;
  /** 탈것을 타고 있는지(운동장은 타고 시작하지 않는다) */
  riding(): boolean;
  /** 극장이 쓰는 것: 앉아 있는지, 본 하트 장면 다시 보기(아무것도 바꾸지 않는다) */
  seated(): boolean;
  standUp(): void;
  coverArts(on: boolean): void;
  now(): number;
  people(): { x: number; y: number; image: HTMLCanvasElement }[];
  /** 의자까지 걸어가 앉는다 */
  sit(tile: Tile): void;
  replay(npc: string, seq: number): void;
  /** 음식을 사 먹는 가게의 차림표를 연다 */
  stall(id: StallId): void;
  /** 화면을 다 덮는 창(동료 원정)이 열려 있는 동안 뒤의 게임 화면을 그리지 않는다 */
  cover(on: boolean): void;
  /** 서버에서 친밀도가 바뀌었다 */
  affinityChanged(): void;
}

export interface PlayContext {
  root: HTMLElement;
  spot: PlaySpot;
  host: PlayHost;
  /** 끝까지 했다 */
  done(): void;
}

/** 느낌표를 붙이지 않는 것: 갈림길 작은 맵의 문과 상자와 싸움 장치, 앉은 동료(쉼터와 낯선 곳만 붙인다) */
const UNMARKED = /^run-(?!fire$|pack$|tent$|odd$)/;
/** 한 번 쓰면 없어져 볼 때마다 새것인 것 */
const ONCE = /^(run-(fire|pack|odd)|between-talk)$/;

const HALF = 14;
const TALL = 46;
/** 문 안쪽으로 치는 높이(바닥 선 위 px)와 바닥 선 아래로 치는 만큼(가운데 칸 마름모의 아래끝) */
const GATE_UP = 88;
const GATE_DOWN = 16;

export class Plays {
  private list: PlaySpot[] = [];
  private goal: PlaySpot | null = null;
  private current: PlayWindow | null = null;
  private note?: HTMLElement;
  private opening = false;
  private map = '';

  constructor(private readonly host: PlayHost) {}

  enter(map: string) {
    this.shut();
    this.map = map;
    this.goal = null;
    this.list = [...(PLAY_SPOTS[map] ?? [])];
    this.signUp(this.list);
  }

  /** 화면 점이 물건 그림 위가 아니어도 그 물건을 누른 것으로 친다(앉은 동료). 받았으면 true */
  use(id: string) {
    const spot = this.list.find((s) => s.id === id && (!s.live || s.live()));
    return spot !== undefined && this.tap({ x: spot.cells[0][0], y: spot.cells[0][1] }, Infinity, Infinity);
  }

  /** 맵에 들어온 뒤에 서는 것(서버 설정을 받고 나서 세우는 동료 원정 입구) */
  add(spot: PlaySpot) {
    this.list.push(spot);
    this.signUp([spot]);
    void spot.nearby?.then((more) => {
      if (this.list.includes(spot)) this.list.push(...more);
    });
  }

  private signUp(spots: readonly PlaySpot[]) {
    const named = new Set<string>();
    for (const s of spots) {
      // 같은 이름표(서가 넷)는 하나만 세운다(이름표는 이름으로 찾는다).
      if (!s.name || named.has(s.name)) continue;
      named.add(s.name);
      const xs = s.cells.map((c) => c[0]);
      const ys = s.cells.map((c) => c[1]);
      if (s.kind === 'replay' && s.touch) {
        // 극장의 이름표는 무대 위에 세운다.
        const tx = s.touch.map((c) => c[0]);
        const ty = s.touch.map((c) => c[1]);
        this.host.sign(s.name, (Math.min(...tx) + Math.max(...tx)) / 2 + 0.5, (Math.min(...ty) + Math.max(...ty)) / 2 + 0.5, this.signUpOf(s));
        continue;
      }
      const [x, y] = s.kind === 'photo' ? s.cells[0] : [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
      this.host.sign(s.name, x + 0.5, y + 0.5, this.signUpOf(s));
    }
  }

  private signUpOf(s: PlaySpot) {
    return s.up ?? (s.kind === 'replay' ? 30 : s.kind === 'book' ? 58 : s.kind === 'track' || s.kind === 'pottery' ? 40 : 50);
  }

  leave() {
    this.shut();
    stopGramophone();
    this.note?.remove();
    this.note = undefined;
    this.list = [];
    this.goal = null;
  }

  /** 열린 화면을 닫는다(맵 이동, 쓰러짐). */
  shut() {
    const open = this.current;
    this.current = null;
    if (open?.isOpen) open.close();
  }

  /** 이 맵 음식 가게의 이름표(지키는 사람이 없을 때 말풍선이 뜨는 곳) */
  get stallSign() {
    return this.list.find((s) => s.stall && s.name)?.name;
  }

  get isOpen() {
    return this.current?.isOpen === true;
  }

  /** 운동장 한 바퀴처럼 걷는 동안 이어지는 것이 있는지 */
  get running() {
    return this.current?.isOpen === true && this.current.tick !== undefined;
  }

  tick(tile: Tile) {
    this.current?.tick?.(tile);
  }

  private beside(tile: Tile) {
    const first = this.list.find((s) => this.at(s, tile));
    if (!first?.hint) return first;
    if (first.inspect) {
      const stand = this.list.find((s) => s.inspect && s.stand[0] === tile.x && s.stand[1] === tile.y);
      if (stand) return stand;
    }
    const { dx, dy } = this.host.facing();
    return this.list.find((s) => this.at(s, tile) && s.cells.some(([x, y]) => x === tile.x + dx && y === tile.y + dy)) ?? first;
  }

  private at(s: PlaySpot, tile: Tile) {
    return (
      s.live && !s.live()
        ? false
        : s.kind === 'replay'
        ? this.host.seated() && s.cells.some(([x, y]) => tile.x === x && tile.y === y)
        : s.kind === 'stall' && this.host.seated()
        ? s.cells.some(([x, y]) => Math.max(Math.abs(tile.x - x), Math.abs(tile.y - y)) <= (s.seats ?? 1))
        : (tile.x === s.stand[0] && tile.y === s.stand[1]) || s.front?.some(([x, y]) => tile.x === x && tile.y === y) || s.cells.some(([x, y]) => Math.abs(tile.x - x) <= 1 && Math.abs(tile.y - y) <= 1)
    );
  }

  pianoKey() {
    const spot = this.beside(this.host.here());
    if (spot?.kind !== 'piano' || this.host.seated()) return false;
    this.open(spot);
    return true;
  }

  artsNear() {
    const t = this.host.here();
    return this.list.find(
      (s) => (s.kind === 'piano' || s.kind === 'replay' || s.kind === 'pottery' || s.kind === 'beat') && s.cells.some(([x, y]) => Math.max(Math.abs(x - t.x), Math.abs(y - t.y)) <= 2),
    )?.kind;
  }

  /** 앉은 채로 누른 F: 극장 의자나 음식 가게 가까이의 자리에 앉아 있으면 연다(일어나기보다 먼저 본다). 서 있어도 음식 가게를 바라보면 옆 벤치보다 먼저다. 받았으면 true */
  seatKey() {
    const spot = this.seatSpot();
    if (spot) this.open(spot);
    return spot !== undefined;
  }

  private seatSpot() {
    if (this.map === 'down_record' && !this.host.seated()) {
      const { x, y } = this.host.here();
      return this.list.find((s) => s.run === openGramophone && x === s.stand[0] && y === s.stand[1]);
    }
    const spot = this.host.seated() ? this.beside(this.host.here()) : this.facedStall();
    return spot?.kind === 'replay' || spot?.kind === 'stall' ? spot : undefined;
  }

  private nameOf(s: PlaySpot) {
    return `${this.map}:${s.id}${s.arg ?? ''}`;
  }

  /** 느낌표를 붙일 곳(pressMarks.ts). 물레 셋처럼 같은 것이 여럿이면 하나에만 붙인다 */
  presses(): Press[] {
    if (this.running || this.isOpen) return [];
    const list = new Map<string, Press>();
    for (const s of this.list) {
      const id = this.nameOf(s);
      if (list.has(id) || UNMARKED.test(s.id) || (s.live && !s.live())) continue;
      const cells = s.kind === 'replay' && s.touch ? s.touch : s.kind === 'photo' ? s.cells.slice(0, 1) : s.cells;
      const mid = (i: 0 | 1) => (Math.min(...cells.map((c) => c[i])) + Math.max(...cells.map((c) => c[i]))) / 2;
      const [x, y] = [mid(0), mid(1)];
      const ground = this.host.lift(Math.floor(x), Math.floor(y));
      const up = s.inspect ? gridToWorld(x + 0.5, y + 0.5).y - s.inspect.top : ground + (s.name ? this.signUpOf(s) + 14 : s.id === 'run-pack' ? 28 : (s.up ?? 44));
      list.set(id, { id, x, y, lift: up, seen: (s.kind === 'nook' && !s.tried) || ONCE.test(s.id) ? false : undefined, press: () => this.pressMark(s) });
    }
    return [...list.values()];
  }

  /** 느낌표를 눌렀다. 극장은 의자에 앉아야 열리므로 먼저 앉힌다 */
  private pressMark(s: PlaySpot) {
    if (s.kind === 'replay' && !this.host.seated()) {
      const me = this.host.here();
      const far = ([x, y]: readonly [number, number]) => Math.hypot(x - me.x, y - me.y);
      const [x, y] = s.cells.reduce((best, cell) => (far(cell) < far(best) ? cell : best));
      this.host.sit({ x, y });
      return;
    }
    const [x, y] = (s.touch ?? s.cells)[0];
    this.tap({ x, y }, NaN, NaN);
  }

  /** 지금 F를 누르면 하는 일의 이름(GameScene.nextUse): seatKey가 받는 것과 key가 받는 것 */
  seatHint(): string | undefined {
    const spot = this.seatSpot();
    return spot && (spot.hint ?? PLAY_HINTS[spot.kind]);
  }

  atTripGate() {
    return this.beside(this.host.here())?.id === 'trip';
  }

  hint(): string | undefined {
    if (this.running) return '그만두기';
    const spot = this.beside(this.host.here());
    return spot && (spot.hint ?? PLAY_HINTS[spot.kind]);
  }

  private facedStall() {
    const { x, y } = this.host.here();
    const { dx, dy } = this.host.facing();
    return this.list.find((s) => s.stall && s.cells.some(([cx, cy]) => cx === x + dx && cy === y + dy));
  }

  /** 옆에 있는 물건에서 내게 가장 가까운 칸(사람과 어느 쪽이 가까운지 견줄 때 쓴다, GameScene.handier) */
  near(tile: Tile): Tile | undefined {
    const spot = this.beside(tile);
    if (!spot || spot.inspect) return undefined;
    const far = ([x, y]: readonly [number, number]) => Math.abs(x - tile.x) + Math.abs(y - tile.y);
    const [x, y] = spot.cells.reduce((best, cell) => (far(cell) < far(best) ? cell : best));
    return { x, y };
  }

  /** F: 물건 옆이면 연다. 받았으면 true */
  key() {
    // 운동장 한 바퀴를 도는 동안의 F는 그만두기다.
    if (this.running) {
      this.shut();
      return true;
    }
    const spot = this.beside(this.host.here());
    if (spot) this.open(spot);
    return spot !== undefined;
  }

  /** 화면 점이 그 문의 두 기둥 사이인지. 화면을 돌리면 기둥의 좌우가 바뀐다 */
  private inGate(s: PlaySpot, wx: number, wy: number) {
    if (!s.gate) return false;
    const [a, b] = s.gate.map(([x, y]) => {
      const at = gridToWorld(x + 0.5, y + 0.5);
      return { x: at.x, y: at.y - this.host.lift(x, y) };
    });
    const [left, right] = a.x < b.x ? [a, b] : [b, a];
    if (wx < left.x || wx > right.x) return false;
    const base = left.y + ((right.y - left.y) * (wx - left.x)) / (right.x - left.x);
    return wy <= base + GATE_DOWN && wy >= base - GATE_UP;
  }

  /** 문 안쪽을 눌렀는지(GameScene.tap: 문 안에 선 펫보다 문이 먼저다) */
  onGate(wx: number, wy: number) {
    return this.list.some((s) => this.inGate(s, wx, wy));
  }

  /**
   * 누르는 폭(half)이 적힌 것 가운데 누른 자리에 가장 가까운 것. 넓은 그림은 앞에 선 다른 물건의 자리까지 덮는다.
   * sure면 앞에 서 있거나 그 물건의 칸을 바로 눌렀을 때만 준다.
   */
  private wideAt(cell: Tile, wx: number, wy: number, sure = false): PlaySpot | undefined {
    let best: PlaySpot | undefined;
    let distance = Infinity;
    for (const s of this.list) {
      if (!s.half || (s.live && !s.live())) continue;
      const inCell = s.cells.some(([x, y]) => x === cell.x && y === cell.y);
      if (sure && !inCell && !this.at(s, this.host.here())) continue;
      for (const [x, y] of s.cells) {
        const at = gridToWorld(x + 0.5, y + 0.5);
        const foot = at.y - this.host.lift(x, y);
        if (!inCell && (Math.abs(wx - at.x) > s.half || wy > foot + 8 || wy < foot - TALL)) continue;
        const d = Math.hypot(wx - at.x, wy - foot + 14);
        if (d < distance) {
          best = s;
          distance = d;
        }
      }
    }
    return best;
  }

  /** 탈것의 넓은 그림보다 먼저 받을 것: 앞에 서서 누른 물건이나 칸을 바로 누른 물건 */
  tapWide(cell: Tile, wx: number, wy: number) {
    return !this.running && !!this.wideAt(cell, wx, wy, true) && this.tap(cell, wx, wy);
  }

  /** 휴대폰에서 칸이나 물건 그림을 눌렀다: 옆에 있으면 바로, 아니면 서는 칸까지 걸어가서 연다. 받았으면 true */
  tap(cell: Tile, wx: number, wy: number) {
    this.goal = null;
    if (this.running) return false;
    const onArt = (s: PlaySpot) =>
      s.kind !== 'track' &&
      s.cells.some(([x, y]) => {
        const at = gridToWorld(x + 0.5, y + 0.5);
        const foot = at.y - this.host.lift(x, y);
        return Math.abs(wx - at.x) <= (s.half ?? HALF) && wy <= foot + 8 && wy >= foot - TALL;
      });
    // 극장: 의자에 앉은 채 무대를 누르면 연다. 앉지 않았으면 받지 않는다(의자 누르기는 앉기가 받는다).
    const show = this.list.find((s) => s.kind === 'replay');
    if (show && (!VIEW3D_ON || this.host.seated())) {
      if (this.beside(this.host.here()) !== show || !show.touch?.some(([x, y]) => x === cell.x && y === cell.y)) return false;
      this.open(show);
      return true;
    }
    // 돌린 화면에서는 작은 그림 뒤에 다른 물건의 바닥 칸이 올 수 있다.
    // 그림을 직접 눌렀을 때만 가까운 그림부터 본다. F는 원래 차례대로다.
    let picked: PlaySpot | undefined;
    let distance = Infinity;
    for (const s of this.list) {
      if (!s.inspect) continue;
      const { left, right, top, bottom } = s.inspect;
      if (wx < left || wx > right || wy < top || wy > bottom) continue;
      const d = Math.hypot(wx - (left + right) / 2, wy - (top + bottom) / 2);
      if (d < distance) {
        picked = s;
        distance = d;
      }
    }
    const spot = picked ?? this.wideAt(cell, wx, wy, true) ?? this.wideAt(cell, wx, wy) ?? this.list.find((s) => s.kind !== 'replay' && (!s.inspect || !Number.isFinite(wx)) && (!s.live || s.live()) && (s.cells.some(([x, y]) => x === cell.x && y === cell.y) || onArt(s) || this.inGate(s, wx, wy)));
    if (!spot) return false;
    const near = this.beside(this.host.here());
    // 나란한 포장마차 둘처럼 같은 가게의 다른 칸을 눌러도 바로 연다.
    if (near === spot || (spot.hint && this.at(spot, this.host.here())) || (spot.stall && near?.stall === spot.stall)) {
      this.open(spot);
      return true;
    }
    const stand = this.standFor(spot);
    if (!stand) return false;
    this.goal = spot;
    this.host.walkTo(stand);
    return true;
  }

  /** 걸어갈 칸: 정해 둔 칸, 음식 가게는 그 칸이 막혔으면 맞닿은 빈 칸 가운데 내게 가까운 곳 */
  private standFor(spot: PlaySpot): Tile | undefined {
    const [x, y] = spot.stand;
    if (this.host.isWalkable(x, y)) return { x, y };
    if (!spot.stall) return undefined;
    const me = this.host.here();
    const far = (t: Tile) => Math.abs(t.x - me.x) + Math.abs(t.y - me.y);
    return spot.cells
      .flatMap(([cx, cy]) => [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => ({ x: cx + dx, y: cy + dy }))))
      .filter((t) => this.host.isWalkable(t.x, t.y))
      .sort((p, q) => far(p) - far(q))[0];
  }

  /** 걷다가 멈춘 칸: 눌러서 걸어온 물건 옆이면 연다. */
  arrived(tile: Tile) {
    // 발판을 기다리느라 잠시 멈춘 것이면 가던 곳을 잊지 않는다.
    if (this.host.waiting?.()) return;
    const goal = this.goal;
    this.goal = null;
    if (goal && (this.beside(tile) === goal || (goal.hint && this.at(goal, tile)))) this.open(goal);
  }

  private open(spot: PlaySpot) {
    if (!UNMARKED.test(spot.id) && !ONCE.test(spot.id) && (spot.kind !== 'nook' || spot.tried)) markPressed(this.nameOf(spot));
    if (spot.inspect) {
      this.note?.remove();
      const note = document.createElement('div');
      note.className = 'toast camp-note';
      note.textContent = spot.inspect.line;
      this.host.root().append(note);
      this.note = note;
      window.setTimeout(() => note.remove(), 3500);
      return;
    }
    if (spot.stall) {
      this.host.stall(spot.stall);
      return;
    }
    if (spot.run) {
      spot.run();
      return;
    }
    if (this.opening || this.isOpen) return;
    this.show(spot);
  }

  /** 화면을 읽어 연다 */
  show(spot: PlaySpot) {
    this.opening = true;
    const ctx: PlayContext = { root: this.host.root(), spot, host: this.host, done: () => experience(spot.id) };
    const here = this.list;
    const startWindow = load(spot.kind as Exclude<PlayKind, 'stall' | 'camp' | 'nook'>);
    if (VIEW3D_ON && (spot.kind === 'piano' || spot.kind === 'replay')) {
      const tile = { ...this.host.here() };
      const theater = spot.kind === 'replay';
      // 받는 사이에 일어났거나 다른 칸으로 걸어갔으면 열지 않는다.
      const still = () => this.list === here && (!theater || this.host.seated()) && this.host.here().x === tile.x && this.host.here().y === tile.y;
      void Promise.all([startWindow, import('../view3d/artsVisit'), loadSoon(theater ? 'theater' : 'piano')])
        .then(([start, { visit }]) => {
          if (!still()) return;
          this.current = visit(
            ctx.root,
            theater ? 'theater' : 'piano',
            {
              x: tile.x - 15,
              y: tile.y - 15,
              done: ctx.done,
              now: this.host.now,
              people: this.host.people,
              upright: spot.arg === 1,
            },
            this.host.coverArts,
            () => start(ctx),
            theater ? this.host.standUp : undefined,
          );
        })
        .catch(async () => {
          const start = await startWindow;
          if (still()) this.current = start(ctx);
        })
        .finally(() => (this.opening = false));
      return;
    }
    void startWindow
      .then((start) => {
        // 읽는 사이에 맵을 옮겼으면 열지 않는다.
        if (this.list === here) this.current = start(ctx);
      })
      .catch(() => undefined)
      .finally(() => (this.opening = false));
  }
}

async function load(kind: Exclude<PlayKind, 'stall' | 'camp' | 'nook'>): Promise<(ctx: PlayContext) => PlayWindow> {
  switch (kind) {
    case 'beat':
      return (await import('../play/beat')).openBeat;
    case 'photo':
      return (await import('../play/photo')).openPhoto;
    case 'piano':
      return (await import('../play/piano')).openPiano;
    case 'book':
      return (await import('../play/book')).openBook;
    case 'track':
      return (await import('../play/track')).openTrack;
    case 'pottery':
      return (await import('../play/pottery')).open;
    case 'replay':
      return (await import('../play/replay')).openReplay;
    case 'stamps':
      return (await import('../play/stamps')).openStamps;
    case 'trip':
      return (await import('../play/trip/open')).openTripWindow;
  }
}
