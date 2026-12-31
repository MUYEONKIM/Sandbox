import { isCityMap } from '../game/cityRoam';
import { residentCityLeg, residentLeg, residentRoomLeg, isRoomMap } from '../game/residentSchedule';
import { quests } from '../net/quests';
import { paintTagMark } from './nametags';
import { dotFont } from './dotFont';
import { noise } from '../art/workGround';
import { chartHere, CHART_NAMES, cityAtlas, cityPlace, citySights } from '../game/cityAtlas';
import { continent, TOWN, type Continent, type ContinentId, type ContinentSpot } from '../game/continent';
import { hillMap, isHillMap } from '../game/hillMaps';
import { VILLAGE_DOORS } from '../game/maps';
import { talkId } from '../game/npcLines';
import { NPCS } from '../game/npcs';
import { wayEnds } from '../game/waySigns';
import type { Tile } from '../game/world';
import { arrowUrl } from '../art/guideArt';
import { spriteUrl } from '../art/sprites';
import { sound } from '../sound/engine';
import { paintCity } from './cityMapArt';
import { element } from './dom';
import { canvasOf, clamp, compass, prepareSteps, Q, rng, softNoise, type MiniOptions, type Prepared } from './mapMini';
import './worldMap.css';

/**
 * 대륙 지도(2026-12-22, 공유 노트 world-map-1222.md, 사용자 "추천대로"): 언덕 맵과 시작마을에서 M·미니맵 지도 단추·휴대폰 메뉴 '대륙 지도'로 연다.
 * 양피지 위에 다녀온 맵만 대륙 위 제자리(continent.ts)에 그 맵의 실제 땅 모양과 색으로 그리고, 나머지 대륙은 고른 안개로 덮는다.
 * 안 가 본 맵은 이름·윤곽·자리 가운데 어느 것도 그리지 않는다. 시작마을의 길 끝에는 그 길이 닿는 곳의 이름만 작게 적는다(2026-12-26, 마을 표지에 적힌 이름이다. waySigns.ts). 길은 두 맵을 모두 다녀왔을 때만 잇는다. 숫자는 "다녀온 곳 N"(시작마을은 세지 않음)뿐이다.
 *
 * 성능(렌더링 우선): 맵 작은 그림과 둘레 색 번짐은 맵마다 처음 한 번만 굽고 둔다. 밑그림은 다녀온 목록·지금 맵·창 크기가 바뀔 때만 다시 굽고,
 * 닫아도 버리지 않아 다시 열 때는 굽지 않는다. 노란 네모(나)는 GameScene이 0.1초마다 견주어 칸이 바뀌었을 때만 덧그림에 다시 그린다. 닫혀 있으면 아무것도 돌지 않는다.
 * 그림판은 CSS 픽셀 크기다(지역 전체지도와 같음). 맵 이름은 휴대폰에서도 또렷하게 DOM 글자로 단다.
 * 맵 작은 그림을 굽는 코드는 mapMini.ts에 있다(2026-12-25, 도시 지도와 함께 쓰려고 떼어 냄. 대륙 지도의 그림은 그대로다).
 */

const PHONE_QUERY = '(max-width: 620px)';

/**
 * 지도 두 장(2026-12-25): 대륙 지도와 도시 지도. 창, 끌기, 미리 굽기, 이름 달기, 노란 네모는 함께 쓰고 자리표와 밑그림만 다르다.
 * 도시 지도는 대륙 지도에 없는 구역(hillMaps.ts offMap)과 그 건물 안에서 먼저 열리고, 머리의 단추로 서로 넘긴다(다른 쪽에 다녀온 곳이 있을 때만 보임).
 * 도시 지도의 규칙도 같다: 다녀온 구역만 그리고, 길은 두 구역을 모두 다녀왔을 때만 잇는다. 자리표는 game/cityAtlas.ts, 밑그림은 cityMapArt.ts다.
 */
type ChartId = 'land' | 'city';

interface Chart {
  title: string;
  layout: () => Continent;
  /** 맵 작은 그림을 굽는 방법(mapMini.ts) */
  mini: MiniOptions;
  /** PC: 지도 둘레에 남기는 틈(픽셀). 휴대폰: 맵 한 칸을 그리는 픽셀과 지도 둘레 틈(제가 정한 것) */
  pcMargin: number;
  phoneScale: number;
  phoneMargin: number;
}

const CHARTS: Record<ChartId, Chart> = {
  // 작은 그림은 맵 한 칸을 한 픽셀로 굽는다(PC는 한 칸이 1픽셀보다 작게, 휴대폰은 1.3픽셀로 그려져 1이면 넉넉함).
  land: { title: CHART_NAMES.land, layout: continent, mini: {}, pcMargin: 26, phoneScale: 1.3, phoneMargin: 40 },
  // 도시 구역은 한 칸이 2~3픽셀로 그려져 세 픽셀로 굽고, 차도와 보도(바닥 종류)까지 칠하고, 맵 끝을 번지게 하지 않는다. 둘레 색 번짐은 쓰지 않아 굽지 않는다.
  city: { title: CHART_NAMES.city, layout: cityAtlas, mini: { sub: 3, built: true, fade: false, halo: false }, pcMargin: 46, phoneScale: 2.4, phoneMargin: 44 },
};
const OTHER: Record<ChartId, ChartId> = { land: 'city', city: 'land' };
/** 굽는 것의 이름: 지도와 맵 */
type BakeKey = `${ChartId}:${ContinentId}`;

const C = {
  paper: '#e8d5ac',
  ink: 'rgba(64,40,20,0.75)',
  road: 'rgba(84,52,24,0.85)',
  me: '#ffe14d',
  edge: '#1f1510',
};

/**
 * 구름 덩이: 값 노이즈 두 겹(둘째 겹은 비스듬히 돌려 격자 결이 보이지 않게)을 4픽셀 격자로 셈하고 문턱을 넘는 곳만 남긴 낮은 해상도 그림.
 * 그릴 때 4배로 부드럽게 늘린다.
 */
function puffs(w: number, h: number, cell: number, seed: number, alpha: number) {
  const step = 4;
  const lw = Math.ceil(w / step) + 1;
  const lh = Math.ceil(h / step) + 1;
  const big = step / cell;
  const fine = big * 2.1;
  const cos = Math.cos(0.62);
  const sin = Math.sin(0.62);
  const img = new ImageData(lw, lh);
  for (let y = 0; y < lh; y++) {
    for (let x = 0; x < lw; x++) {
      const n = noise(x * big, y * big, seed) * 0.62 + noise((x * cos - y * sin) * fine + 17.3, (x * sin + y * cos) * fine + 5.1, seed + 50) * 0.38;
      const o = (x + y * lw) * 4;
      img.data[o] = 251;
      img.data[o + 1] = 251;
      img.data[o + 2] = 248;
      img.data[o + 3] = Math.round(clamp((n - 0.45) * 3.6, 0, 1) * alpha * 255);
    }
  }
  const small = canvasOf(lw, lh);
  small.getContext('2d')!.putImageData(img, 0, 0);
  return { small, step };
}

let grainTile: HTMLCanvasElement | null = null;
/** 종이 결 한 장(128px, 반복해 깐다) */
function grain() {
  if (grainTile) return grainTile;
  const size = 128;
  const img = new ImageData(size, size);
  const random = rng(5);
  for (let i = 0; i < size * size; i++) {
    img.data[i * 4] = 120;
    img.data[i * 4 + 1] = 84;
    img.data[i * 4 + 2] = 44;
    img.data[i * 4 + 3] = Math.round(random() * 22);
  }
  grainTile = canvasOf(size, size);
  grainTile.getContext('2d')!.putImageData(img, 0, 0);
  return grainTile;
}

export interface WorldMapState {
  /** 지금 맵 id(언덕 맵, 시작마을, 도시 구역의 건물 안) */
  now: string;
  me: Tile;
  /** 다녀온 언덕 맵 id(지금 맵 포함) */
  visited: ReadonlySet<string>;
}

/** 대륙 지도에서 짚어 보일 맵과 칸 */
export interface MapPin {
  map: ContinentId;
  x: number;
  y: number;
}

/** 그 사람이 그 맵에 있으면 지도 위의 자리. 주민은 시간표를 본다. 건물 안이면 그 건물의 문이다 */
export function personPin(id: string, map: string, ms: number): MapPin | undefined {
  let tile: Tile | undefined = NPCS[map as keyof typeof NPCS]?.find((npc) => talkId(npc.id) === id);
  if (id.startsWith('resident_')) {
    const leg = map === TOWN ? residentLeg(id, ms) : isCityMap(map) ? residentCityLeg(id, map, ms) : isRoomMap(map) ? residentRoomLeg(id, map, ms) : null;
    if (!leg || !(leg.to.kind === 'spot' || leg.to.kind === 'seat' || leg.through)) return undefined;
    if (leg.to.kind === 'spot') tile = leg.to;
  }
  const door = VILLAGE_DOORS.find(({ to }) => to === map)?.front;
  const spot = (at: ContinentId) => {
    const size = (continent().spots.get(at) ?? cityAtlas().spots.get(at))?.size ?? 0;
    return { map: at, x: tile?.x ?? size / 2, y: tile?.y ?? size / 2 };
  };
  if (map === TOWN) return spot(TOWN);
  return cityPlace(map, spot(map as ContinentId)) ?? (isHillMap(map) ? spot(map as ContinentId) : { map: TOWN, ...(door ?? townCenter()) });
}

const townCenter = () => {
  const half = (continent().spots.get(TOWN)?.size ?? 0) / 2;
  return { x: half, y: half };
};

const pinChart = (pin: MapPin): ChartId => (continent().spots.has(pin.map) ? 'land' : 'city');

interface Frame {
  small: boolean;
  /** 지도 좌표(맵 칸) → 그림판 픽셀 */
  k: number;
  u0: number;
  v0: number;
  /** 그림판 크기와 창 몸통 크기 */
  w: number;
  h: number;
  bw: number;
  bh: number;
}

export class WorldMap {
  private readonly root: HTMLElement;
  private readonly count: HTMLElement;
  private readonly title: HTMLElement;
  /** 다른 쪽 지도로 넘기는 단추 */
  private readonly flip: HTMLButtonElement;
  /** 지금 보는 지도 */
  private view: ChartId = 'land';
  /** 도시 지도의 대표 건물 그림(읽는 중이면 null) */
  private readonly pictures = new Map<string, HTMLImageElement | null>();
  private picturesReady = 0;
  private readonly body: HTMLElement;
  /** 끌어서 옮기는 판(밑그림·덧그림·이름) */
  private readonly sheet: HTMLElement;
  private readonly base: HTMLCanvasElement;
  private readonly over: HTMLCanvasElement;
  private readonly names: HTMLElement;
  private open = false;
  private state: WorldMapState | null = null;
  /** 짚어 보일 자리(하던 이야기의 랜드마크). 닫으면 없어진다 */
  private pin?: MapPin;
  private frame: Frame | null = null;
  /** 밑그림을 마지막으로 구운 조건(다녀온 목록, 지금 맵, 크기). 같으면 굽지 않는다. */
  private baseKey = '';
  /** 마지막으로 그린 노란 네모(지울 자리) */
  private meBox: [number, number, number, number] | null = null;
  /** 맵마다 한 번 구운 작은 그림과 둘레 색 번짐, 굽는 중인 것, 미리 구울 차례 */
  private readonly ready = new Map<BakeKey, Prepared>();
  private readonly pending = new Map<BakeKey, Generator<void, Prepared, void>>();
  private queue: BakeKey[] = [];
  private idle = 0;
  /** 끌어서 옮긴 만큼(픽셀, 0 이하) */
  private pan = { x: 0, y: 0 };
  private drag: { id: number; x: number; y: number; px: number; py: number } | null = null;
  private panFrame = 0;
  /** 확인용: 마지막 밑그림 굽기, 그 안에서 기다리지 못하고 바로 구운 작은 그림(ms), 쉬는 틈에 미리 구운 시간의 합과 가장 긴 한 조각(ms) */
  lastBakeMs = 0;
  lastMiniMs = 0;
  prepMs = 0;
  prepLongest = 0;
  /** 확인용: 밑그림 굽기의 차례마다 걸린 시간(ms) */
  lastParts: Record<string, number> = {};
  onToggle: ((open: boolean) => void) | null = null;

  constructor(parent: HTMLElement) {
    quests.onChange(() => {
      this.baseKey = '';
      if (this.open && this.state) this.render(this.state, false);
    });
    // 창 틀·머리·닫기 단추는 지역 전체지도(.chapter-map)와 같은 모양과 자리다.
    this.root = element('chapter-map world-map', parent);
    this.root.hidden = true;
    const head = element('chapter-map-head', this.root);
    this.count = element('world-map-count', head);
    this.title = element('world-map-title', head);
    this.title.textContent = CHARTS.land.title;
    this.flip = element('world-map-flip', head, 'button') as HTMLButtonElement;
    this.flip.type = 'button';
    this.flip.tabIndex = -1;
    this.flip.hidden = true;
    this.flip.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!this.state) return;
      this.view = OTHER[this.view];
      sound.play('ui_open');
      this.render(this.state, true);
    });
    const close = element('chapter-map-close', head, 'button') as HTMLButtonElement;
    close.type = 'button';
    close.tabIndex = -1;
    close.title = '닫기';
    close.addEventListener('click', (e) => {
      e.stopPropagation();
      this.close();
    });
    this.body = element('chapter-map-body world-map-body', this.root);
    this.sheet = element('world-map-sheet', this.body);
    this.base = element('world-map-canvas', this.sheet, 'canvas') as HTMLCanvasElement;
    this.over = element('world-map-canvas', this.sheet, 'canvas') as HTMLCanvasElement;
    this.names = element('world-map-names', this.sheet);
    this.body.addEventListener('pointerdown', (e) => this.dragStart(e));
    this.body.addEventListener('pointermove', (e) => this.dragMove(e));
    this.body.addEventListener('pointerup', (e) => this.dragEnd(e));
    this.body.addEventListener('pointercancel', (e) => this.dragEnd(e));
    window.addEventListener('resize', () => {
      if (this.open && this.state) this.render(this.state, true);
    });
  }

  get isOpen() {
    return this.open;
  }

  /** 연다. 이미 열려 있으면 지금 상태로 맞춘다. */
  show(state: WorldMapState, pin?: MapPin) {
    const home = pin ? pinChart(pin) : chartHere(state.now);
    if (!home) return;
    this.pin = pin;
    if (pin) this.baseKey = '';
    const opening = !this.open;
    if (pin) this.view = home;
    if (opening) {
      if (quests.book && Object.keys(quests.book.marks).some(id => id.startsWith('resident_'))) this.baseKey = '';
      this.view = home;
      this.open = true;
      sound.play('ui_open');
      this.root.hidden = false;
      this.onToggle?.(true);
    }
    this.render(state, opening);
  }

  /** 열려 있을 때 상태가 바뀌었다(GameScene이 바뀐 것이 있을 때만 부름). */
  update(state: WorldMapState) {
    if (!this.open) return;
    const home = chartHere(state.now) ?? (this.pin && pinChart(this.pin));
    if (!home) {
      this.close();
      return;
    }
    const moved = state.now !== this.state?.now;
    // 보던 지도에 있던 내 자리가 없어졌으면(걸어서 다른 쪽 맵으로 넘어감) 그쪽 지도로 넘긴다.
    if (moved && this.state && this.placeOf(this.state) && !this.placeOf(state)) this.view = home;
    this.render(state, moved);
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.drag = null;
    sound.play('ui_close');
    this.root.hidden = true;
    if (this.pin) this.baseKey = '';
    this.pin = undefined;
    this.onToggle?.(false);
  }

  /** 지금 보는 지도에서 내가 있는 맵 자리와 칸. 그 지도에 없는 곳이면 undefined. 도시 지도에서 건물 안이면 그 건물 문 앞 칸이다. */
  private placeOf(state: WorldMapState): { spot: ContinentSpot; x: number; y: number } | undefined {
    if (this.view === 'city') {
      const at = cityPlace(state.now, state.me);
      const spot = at && cityAtlas().spots.get(at.map);
      return spot && at ? { spot, x: at.x, y: at.y } : undefined;
    }
    const spot = isHillMap(state.now) || state.now === TOWN ? continent().spots.get(state.now as ContinentId) : undefined;
    return spot ? { spot, x: state.me.x, y: state.me.y } : undefined;
  }

  /** 창 크기에 맞춰 배율을 정하고, 밑그림이 달라졌을 때만 굽는다. 덧그림(나)은 늘 다시 그린다. */
  private render(state: WorldMapState, center: boolean) {
    this.state = state;
    const chart = CHARTS[this.view];
    const land = chart.layout();
    const small = matchMedia(PHONE_QUERY).matches;
    const bw = this.body.clientWidth;
    const bh = this.body.clientHeight;
    if (bw < 10 || bh < 10) return;
    const U = land.u1 - land.u0;
    const V = land.v1 - land.v0;
    const cu = (land.u0 + land.u1) / 2;
    const cv = (land.v0 + land.v1) / 2;
    let k: number;
    let w: number;
    let h: number;
    if (small) {
      k = chart.phoneScale;
      w = Math.max(bw, Math.ceil(U * k + chart.phoneMargin * 2));
      h = Math.max(bh, Math.ceil(V * k + chart.phoneMargin * 2));
    } else {
      k = Math.min((bw - chart.pcMargin * 2) / U, (bh - chart.pcMargin * 2) / V);
      w = bw;
      h = bh;
    }
    const frame: Frame = { small, k, u0: cu - w / 2 / k, v0: cv - h / 2 / k, w, h, bw, bh };
    const seen = [...state.visited].filter((id) => land.spots.has(id as ContinentId));
    const visited = new Set<ContinentId>([...seen, TOWN] as ContinentId[]);
    const here = this.placeOf(state);
    if (here) visited.add(here.spot.id);
    const count = visited.size - 1; // 시작마을과 안내용으로만 보이는 곳은 세지 않는다.
    if (this.pin && land.spots.has(this.pin.map)) visited.add(this.pin.map);
    const now = here?.spot.id ?? '';
    const key = `${this.view}${this.view === 'city' ? this.picturesReady : ''}|${w}x${h}|${k.toFixed(4)}|${now}|${count}|${[...visited].sort().join(',')}`;
    if (key !== this.baseKey) {
      this.frame = frame;
      this.bake(land, frame, visited, now);
      this.baseKey = key;
      this.count.textContent = `다녀온 곳 ${count}`;
      this.title.textContent = chart.title;
      this.root.classList.toggle('city', this.view === 'city');
    }
    // 넘기는 단추: 다른 쪽 지도에 다녀온 곳(시작마을 말고)이 있을 때만
    const other = OTHER[this.view];
    const there = CHARTS[other].layout().spots;
    const known = chartHere(state.now) === other || [...state.visited].some((id) => id !== TOWN && there.has(id as ContinentId));
    if (this.flip.hidden === known) this.flip.hidden = !known;
    if (known && this.flip.textContent !== CHARTS[other].title) this.flip.textContent = CHARTS[other].title;
    if (center) this.centerOn(state);
    this.paintMe(state);
  }

  /** 휴대폰: 지금 있는 곳을 가운데로(끌 수 있는 범위 안에서). 이 지도에 없는 곳에 있으면 시작마을을 가운데로 */
  private centerOn(state: WorldMapState) {
    const f = this.frame;
    const town = CHARTS[this.view].layout().spots.get(TOWN);
    const { pin } = this;
    const pinned = pin && CHARTS[this.view].layout().spots.get(pin.map);
    const at = (pinned && { spot: pinned, x: pin.x, y: pin.y }) ?? this.placeOf(state) ?? (town && { spot: town, x: town.size / 2, y: town.size / 2 });
    if (!f || !at) return;
    const x = (at.spot.ox + at.x + 0.5 - f.u0) * f.k;
    const y = (at.spot.oy + at.y + 0.5 - f.v0) * f.k;
    this.setPan(f.bw / 2 - x, f.bh / 2 - y);
  }

  private setPan(x: number, y: number) {
    const f = this.frame;
    if (!f) return;
    this.pan = { x: Math.round(clamp(x, f.bw - f.w, 0)), y: Math.round(clamp(y, f.bh - f.h, 0)) };
    this.sheet.style.transform = `translate(${this.pan.x}px, ${this.pan.y}px)`;
  }

  // ───────── 끌기(그림판이 창보다 클 때만: 휴대폰) ─────────
  private dragStart(e: PointerEvent) {
    const f = this.frame;
    if (!f || (f.w <= f.bw && f.h <= f.bh) || this.drag) return;
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, px: this.pan.x, py: this.pan.y };
    this.body.setPointerCapture(e.pointerId);
    e.preventDefault();
  }

  private dragMove(e: PointerEvent) {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const x = d.px + e.clientX - d.x;
    const y = d.py + e.clientY - d.y;
    // 손가락 움직임은 화면 그리기 한 번에 한 번만 옮긴다.
    if (this.panFrame) cancelAnimationFrame(this.panFrame);
    this.panFrame = requestAnimationFrame(() => {
      this.panFrame = 0;
      this.setPan(x, y);
    });
  }

  private dragEnd(e: PointerEvent) {
    if (this.drag?.id !== e.pointerId) return;
    this.drag = null;
    if (this.body.hasPointerCapture(e.pointerId)) this.body.releasePointerCapture(e.pointerId);
  }

  /**
   * 다녀온 맵의 작은 그림과 둘레 색 번짐을 게임이 쉬는 틈에 조금씩 미리 굽는다(지도를 처음 열 때 기다리지 않게).
   * 한 조각은 1ms 안팎이고, 쉬는 틈이 2ms보다 짧으면 다음 틈으로 미룬다. 이미 구운 맵은 다시 굽지 않는다.
   */
  prepare(ids: Iterable<string>) {
    const add = (key: BakeKey) => {
      if (!this.ready.has(key) && !this.queue.includes(key)) this.queue.push(key);
    };
    for (const id of ids) {
      const spot = id as ContinentId;
      if (continent().spots.has(spot)) add(`land:${spot}`);
      // 도시 지도의 시작마을 그림은 도시 구역을 하나라도 다녀왔을 때만 함께 굽는다.
      if (spot === TOWN || !cityAtlas().spots.has(spot)) continue;
      add(`city:${spot}`);
      add(`city:${TOWN}`);
      for (const sight of citySights(spot)) this.picture(sight.sprite);
    }
    this.schedule();
  }

  private schedule() {
    if (this.idle || !this.queue.length) return;
    const run = (left: () => number) => {
      this.idle = 0;
      while (this.queue.length && left() > 2) {
        const t0 = performance.now();
        this.step(this.queue[0]);
        const spent = performance.now() - t0;
        this.prepMs += spent;
        this.prepLongest = Math.max(this.prepLongest, spent);
      }
      this.schedule();
    };
    if (typeof requestIdleCallback === 'function') this.idle = requestIdleCallback((d) => run(() => d.timeRemaining()));
    // 쉬는 틈을 알려 주지 않는 브라우저(iOS Safari 등): 0.1초마다 3ms까지
    else
      this.idle = window.setTimeout(() => {
        const end = performance.now() + 3;
        run(() => end - performance.now());
      }, 100);
  }

  /** 한 조각 굽는다. 그 맵을 다 구웠으면 true */
  private step(id: BakeKey) {
    let job = this.pending.get(id);
    if (!job) {
      const cut = id.indexOf(':');
      this.pending.set(id, (job = prepareSteps(id.slice(cut + 1) as ContinentId, CHARTS[id.slice(0, cut) as ChartId].mini)));
    }
    const next = job.next();
    if (!next.done) return false;
    this.pending.delete(id);
    this.ready.set(id, next.value);
    this.queue = this.queue.filter((q) => q !== id);
    return true;
  }

  /** 다 구운 것을 돌려준다. 아직이면 남은 조각을 바로 굽는다. */
  private prepared(spot: ContinentId) {
    const id: BakeKey = `${this.view}:${spot}`;
    let done = this.ready.get(id);
    if (!done) {
      const t0 = performance.now();
      while (!this.step(id));
      this.lastMiniMs += performance.now() - t0;
      done = this.ready.get(id)!;
    }
    return done;
  }

  /** 도시 지도의 대표 건물 그림: 다 읽은 것만 돌려준다. 처음 물으면 읽기 시작하고, 읽고 나면 열려 있는 도시 지도를 다시 굽는다. */
  private picture(name: string) {
    const had = this.pictures.get(name);
    if (had !== undefined) return had ?? undefined;
    this.pictures.set(name, null);
    const img = new Image();
    img.onload = () => {
      this.pictures.set(name, img);
      this.picturesReady++;
      if (this.open && this.view === 'city' && this.state) this.render(this.state, false);
    };
    img.src = spriteUrl(name);
    return undefined;
  }

  /** 짚어 보일 자리에 금빛 화살표를 세운다 */
  private placePin(land: Continent, X: (u: number) => number, Y: (v: number) => number) {
    const spot = this.pin && land.spots.get(this.pin.map);
    if (!this.pin || !spot) return undefined;
    const mark = document.createElement('span');
    mark.className = 'world-map-pin';
    const x = Math.round(X(spot.ox + this.pin.x));
    const y = Math.round(Y(spot.oy + this.pin.y));
    mark.style.left = `${x}px`;
    mark.style.top = `${y}px`;
    mark.style.backgroundImage = `url(${arrowUrl()})`;
    const box: [number, number, number, number] = [x - 17, y - 47, x + 17, y];
    return { mark, box };
  }

  /** 밑그림을 굽는다: 그림판 크기를 맞추고, 보는 지도의 밑그림을 그리고, 이름(DOM)을 단다. */
  private bake(land: Continent, f: Frame, visited: ReadonlySet<ContinentId>, now: string) {
    const t0 = performance.now();
    this.lastMiniMs = 0;
    this.lastParts = {};
    let tp = t0;
    const lap = (name: string) => {
      const now = performance.now();
      this.lastParts[name] = Math.round((now - tp) * 10) / 10;
      tp = now;
    };
    const { w, h, k } = f;
    const X = (u: number) => (u - f.u0) * k;
    const Y = (v: number) => (v - f.v0) * k;
    for (const c of [this.base, this.over]) {
      if (c.width !== w) c.width = w;
      if (c.height !== h) c.height = h;
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
    }
    this.sheet.style.width = `${w}px`;
    this.sheet.style.height = `${h}px`;
    this.meBox = null;
    const g = this.base.getContext('2d')!;
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    // 주민은 여러 맵을 오간다. 지도를 펼치거나 표시가 달라졌을 때 시간표를 한 번 본다.
    const marked = new Set<string>();
    const ms = Date.now();
    for (const [id, maps] of Object.entries(quests.book?.marks ?? {})) {
      for (const map of maps) {
        const at = personPin(id, map, ms);
        if (at) marked.add(at.map);
      }
    }
    const spots = [...visited].map((id) => land.spots.get(id)).filter((s): s is ContinentSpot => s !== undefined);
    let avoid: [number, number, number, number][] = [];
    if (this.view === 'city') {
      avoid = paintCity({
        g,
        w,
        h,
        k,
        small: f.small,
        X,
        Y,
        spots,
        roads: land.roads.filter((road) => visited.has(road.a) && visited.has(road.b)),
        prepared: (s) => this.prepared(s.id),
        picture: (name) => this.picture(name),
        lap,
      });
    } else this.paintLand(g, land, f, spots, visited, lap);
    const pin = this.placePin(land, X, Y);
    // 짚은 곳의 이름은 화살표를 비켜 선다
    this.placeNames(spots, f, now, g, pin ? [...avoid, pin.box] : avoid, marked);
    if (pin) this.names.append(pin.mark);
    this.over.getContext('2d')!.clearRect(0, 0, w, h);
    lap('names');
    this.lastBakeMs = performance.now() - t0;
  }

  /** 대륙 지도의 밑그림: 종이 → 둘레 색 → 안개 → 길 → 맵 → 종이 결·테두리·나침반 */
  private paintLand(g: CanvasRenderingContext2D, land: Continent, f: Frame, spots: ContinentSpot[], visited: ReadonlySet<ContinentId>, lap: (name: string) => void) {
    const { w, h, k } = f;
    const X = (u: number) => (u - f.u0) * k;
    const Y = (v: number) => (v - f.v0) * k;

    // 종이
    g.fillStyle = C.paper;
    g.fillRect(0, 0, w, h);
    for (const [cell, rgb, a, seed] of [
      [90, [150, 104, 52], 0.22, 11],
      [30, [255, 246, 222], 0.25, 12],
      [10, [140, 96, 50], 0.1, 13],
    ] as const) {
      const n = softNoise(w, h, cell, rgb, a, seed);
      g.drawImage(n.small, -cell, -cell, n.sw * cell, n.sh * cell);
    }
    g.fillStyle = g.createPattern(grain(), 'repeat')!;
    g.fillRect(0, 0, w, h);
    lap('paper');

    // 둘레 색(다녀온 맵 둘레의 땅이 이어져 보이게, 옅게)과 안개를 걷는 가면
    const reveal = canvasOf(w, h);
    const rg = reveal.getContext('2d')!;
    rg.imageSmoothingQuality = 'high';
    g.globalAlpha = 0.55;
    for (const s of spots) {
      const halo = this.prepared(s.id).halo!;
      const x = X(s.ox - halo.pad);
      const y = Y(s.oy - halo.pad);
      const size = halo.canvas.width * Q * k;
      g.drawImage(halo.canvas, x, y, size, size);
      rg.drawImage(halo.canvas, x, y, size, size);
    }
    g.globalAlpha = 1;
    lap('halo');

    // 안개: 대륙 전체를 고르게 덮고 다녀온 곳 둘레만 걷힌다(구름 덩이와 그 밑 옅은 그늘).
    const fog = canvasOf(w, h);
    const fg = fog.getContext('2d')!;
    fg.imageSmoothingQuality = 'high';
    fg.fillStyle = 'rgba(238,236,228,0.55)';
    fg.fillRect(0, 0, w, h);
    for (const [cell, seed, alpha] of [
      [f.small ? 52 : 46, 21, 1],
      [f.small ? 22 : 19, 22, 0.6],
    ] as const) {
      const p = puffs(w, h, cell, seed, alpha);
      const pw = p.small.width * p.step;
      const ph = p.small.height * p.step;
      const shadow = canvasOf(p.small.width, p.small.height);
      const sg = shadow.getContext('2d')!;
      sg.drawImage(p.small, 0, 0);
      sg.globalCompositeOperation = 'source-in';
      sg.fillStyle = 'rgba(118,114,120,0.28)';
      sg.fillRect(0, 0, shadow.width, shadow.height);
      fg.drawImage(shadow, 2, 3, pw, ph);
      fg.drawImage(p.small, 0, 0, pw, ph);
    }
    fg.globalCompositeOperation = 'destination-out';
    fg.drawImage(reveal, 0, 0);
    fg.drawImage(reveal, 0, 0);
    g.globalAlpha = 0.9;
    g.drawImage(fog, 0, 0);
    g.globalAlpha = 1;
    lap('fog');

    // 길: 두 맵을 모두 다녀왔을 때만 점선으로
    g.save();
    g.setLineDash(f.small ? [4, 3] : [5, 3]);
    g.lineWidth = f.small ? 1.6 : 1.8;
    g.strokeStyle = C.road;
    g.lineCap = 'round';
    for (const road of land.roads) {
      if (!visited.has(road.a) || !visited.has(road.b)) continue;
      const a = { x: X(road.from.x), y: Y(road.from.y) };
      const b = { x: X(road.to.x), y: Y(road.to.y) };
      const bend = Math.max(8, Math.hypot(b.x - a.x, b.y - a.y) * 0.4);
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.bezierCurveTo(a.x + road.out[0] * bend, a.y + road.out[1] * bend, b.x + road.into[0] * bend, b.y + road.into[1] * bend, b.x, b.y);
      g.stroke();
    }
    g.restore();
    lap('roads');

    // 맵: 떠 있는 섬은 그림자 먼저, 그 위에 작은 그림, 땅 둘레 먹선
    const scratch = canvasOf(8, 8);
    const sc = scratch.getContext('2d')!;
    for (const s of spots) {
      const m = this.prepared(s.id).mini;
      const x = X(s.ox);
      const y = Y(s.oy);
      const size = m.size * k;
      if (m.sky !== null) {
        scratch.width = Math.ceil(size);
        scratch.height = Math.ceil(size);
        sc.drawImage(m.land, 0, 0, size, size);
        sc.globalCompositeOperation = 'source-in';
        sc.fillStyle = 'rgba(70,90,110,0.35)';
        sc.fillRect(0, 0, scratch.width, scratch.height);
        sc.globalCompositeOperation = 'source-over';
        g.drawImage(scratch, x + 3 * (k + 0.5), y + 5 * (k + 0.5));
      }
      g.drawImage(m.art, x, y, size, size);
      scratch.width = Math.ceil(size) + 4;
      scratch.height = Math.ceil(size) + 4;
      sc.imageSmoothingEnabled = true;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) sc.drawImage(m.land, 2 + dx, 2 + dy, size, size);
      sc.globalCompositeOperation = 'destination-out';
      sc.drawImage(m.land, 2, 2, size, size);
      sc.globalCompositeOperation = 'source-in';
      sc.fillStyle = C.ink;
      sc.fillRect(0, 0, scratch.width, scratch.height);
      sc.globalCompositeOperation = 'source-over';
      g.drawImage(scratch, x - 2, y - 2);
    }
    lap('maps');

    // 종이에 칠한 느낌(종이 결을 얇게 곱함), 가장자리 그늘과 테두리, 나침반
    const paper = softNoise(w, h, 40, [214, 190, 150], 0.6, 31);
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = 0.35;
    g.drawImage(paper.small, -40, -40, paper.sw * 40, paper.sh * 40);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    const shadeEdge = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.58);
    shadeEdge.addColorStop(0, 'rgba(110,70,30,0)');
    shadeEdge.addColorStop(1, 'rgba(110,70,30,0.42)');
    g.fillStyle = shadeEdge;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(92,58,28,0.6)';
    g.lineWidth = 2;
    g.strokeRect(6, 6, w - 12, h - 12);
    g.lineWidth = 1;
    g.strokeRect(10.5, 10.5, w - 21, h - 21);
    if (f.small) {
      g.globalAlpha = 0.8;
      compass(g, 30, 32, 14);
      g.globalAlpha = 1;
    } else compass(g, 42, h - 44, 22);

    lap('finish');
  }

  /** 다녀온 맵의 이름: 맵 위, 아래, 안쪽 위 차례로 다른 이름과 겹치지 않는 자리에 단다. 지금 맵은 진한 빨강. */
  private placeNames(spots: ContinentSpot[], f: Frame, now: string, g: CanvasRenderingContext2D, avoid: readonly [number, number, number, number][], marked: Set<string>) {
    const { px: size, font } = dotFont(12);
    g.font = font;
    const taken: [number, number, number, number][] = [...avoid];
    const hit = (b: [number, number, number, number]) => taken.some((t) => b[0] < t[2] && t[0] < b[2] && b[1] < t[3] && t[1] < b[3]);
    const list = document.createElement('div');
    for (const s of spots) {
      const name = s.id === TOWN ? '시작마을' : hillMap(s.id).info.name;
      const tw = g.measureText(name).width;
      const left = (s.ox + s.x0 - f.u0) * f.k;
      const right = (s.ox + s.x1 + 1 - f.u0) * f.k;
      const top = (s.oy + s.y0 - f.v0) * f.k;
      const bottom = (s.oy + s.y1 + 1 - f.v0) * f.k;
      const cx = clamp((left + right) / 2, tw / 2 + 14, f.w - tw / 2 - 14);
      const tries = [top - 6, bottom + size + 4, top + size + 4];
      const base = tries.find((y) => !hit([cx - tw / 2 - 3, y - size - 2, cx + tw / 2 + 3, y + 3]) && y - size > 2 && y < f.h - 2) ?? tries[0];
      taken.push([cx - tw / 2 - 3, base - size - 2, cx + tw / 2 + 3, base + 3]);
      const label = element(`world-map-name${s.id === now ? ' now' : ''}`, list, 'span');
      label.textContent = name;
      if (marked.has(s.id)) paintTagMark(element('', label, 'canvas') as HTMLCanvasElement, 'favor');
      label.style.left = `${Math.round(cx - g.measureText(name).width / 2)}px`;
      label.style.top = `${Math.round(base - size)}px`;
    }
    this.placeWays(spots, f, g, hit, taken, list);
    this.names.replaceChildren(...list.childNodes);
  }

  /** 시작마을의 길 끝마다 점과 곳 이름. 그곳이 이 지도에 이미 그려져 있으면(길 점선과 이름이 있음) 적지 않는다. */
  private placeWays(spots: ContinentSpot[], f: Frame, g: CanvasRenderingContext2D, hit: (b: [number, number, number, number]) => boolean, taken: [number, number, number, number][], list: HTMLElement) {
    const town = spots.find((s) => s.id === TOWN);
    if (!town) return;
    const { px: size, font } = dotFont(12);
    g.font = font;
    // 이웃한 맵 그림도 덮지 않는다.
    for (const s of spots) {
      if (s === town) continue;
      taken.push([(s.ox + s.x0 - f.u0) * f.k, (s.oy + s.y0 - f.v0) * f.k, (s.ox + s.x1 + 1 - f.u0) * f.k, (s.oy + s.y1 + 1 - f.v0) * f.k]);
    }
    for (const { to, name, at } of wayEnds(TOWN)) {
      if (spots.some((s) => s.id === to)) continue;
      const x = (town.ox + at[0] - f.u0) * f.k;
      const y = (town.oy + at[1] - f.v0) * f.k;
      // 길이 나가는 쪽
      const out = at[0] < 1 ? [-1, 0] : at[0] > town.size - 1 ? [1, 0] : at[1] < 1 ? [0, -1] : [0, 1];
      const tw = g.measureText(name).width;
      let cx = clamp(x + (out[0] ? out[0] * (tw / 2 + 7) : tw / 2 - 6), tw / 2 + 4, f.w - tw / 2 - 4);
      const mid = y + out[1] * (size / 2 + 6);
      const box = (cy: number): [number, number, number, number] => [cx - tw / 2 - 2, cy - size / 2 - 1, cx + tw / 2 + 2, cy + size / 2 + 1];
      let cy = mid;
      // 위아래 끝의 이름은 옆으로 비킨다(시작마을 이름과 나란히 선다).
      if (out[1]) for (let d = 0; d <= 40 && hit(box(mid)); d += 4) cx += 4;
      for (let d = 0; d <= 72; d += 4) {
        const free = [mid + d, mid - d].find((v) => !hit(box(v)));
        if (free === undefined) continue;
        cy = free;
        break;
      }
      // 이름이 길 끝에서 멀어졌으면 가는 선으로 잇는다.
      if (out[0] && Math.abs(cy - y) > 14) {
        g.strokeStyle = C.ink;
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + out[0] * 6, y);
        g.lineTo(x + out[0] * 6, cy);
        g.stroke();
      }
      g.fillStyle = C.edge;
      g.fillRect(Math.round(x) - 2, Math.round(y) - 2, 5, 5);
      g.fillStyle = C.paper;
      g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
      taken.push(box(cy));
      const label = element('world-map-name way', list, 'span');
      label.textContent = name;
      label.style.left = `${Math.round(cx - g.measureText(name).width / 2)}px`;
      label.style.top = `${Math.round(cy - size / 2)}px`;
    }
  }

  /** 노란 네모(나): 예전 자리만 지우고 새 자리에 그린다. */
  private paintMe(state: WorldMapState) {
    const f = this.frame;
    if (!f) return;
    const g = this.over.getContext('2d')!;
    if (this.meBox) g.clearRect(...this.meBox);
    this.meBox = null;
    const at = this.placeOf(state);
    if (!at) return;
    const s = f.small ? 7 : 6;
    const x = Math.round((at.spot.ox + at.x + 0.5 - f.u0) * f.k);
    const y = Math.round((at.spot.oy + at.y + 0.5 - f.v0) * f.k);
    const half = Math.floor(s / 2);
    g.fillStyle = C.edge;
    g.fillRect(x - half - 1, y - half - 1, s + 2, s + 2);
    g.fillStyle = C.me;
    g.fillRect(x - half, y - half, s, s);
    this.meBox = [x - half - 2, y - half - 2, s + 4, s + 4];
  }
}

/** 이 맵에서 M으로 여는 지도의 이름(언덕 맵과 시작마을은 대륙 지도, 도시 구역과 그 건물 안은 도시 지도). 지도를 열지 않는 맵이면 null */
export function worldMapHere(id: string) {
  const chart = chartHere(id);
  return chart ? CHARTS[chart].title : null;
}

