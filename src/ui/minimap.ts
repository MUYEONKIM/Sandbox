import { MAP_SIZE } from '../config';
import { toView, viewTurn } from '../iso';
import { onHillRoad, type HillRoad } from '../game/hillMaps';
import type { Hill } from '../game/terrain';
import type { Area } from '../game/maps';
import type { Tile } from '../game/world';
import { element } from './dom';
import { FoldBox } from './fold';
import { closeHelpFrom, helpButton } from './help';
import type { HelpId } from './helpText';

/** 칸 하나를 미니맵에서 몇 픽셀 옮길지. 맵처럼 2:1 마름모로 그린다. 2026-12-28 평소 화면을 비우며 3/4로 줄였다. */
const STEP_X = 1.5;
const STEP_Y = 0.75;
const PADDING = 6;
const WIDTH = MAP_SIZE * STEP_X * 2 + PADDING * 2;
const HEIGHT = MAP_SIZE * STEP_Y * 2 + PADDING * 2;

const COLOR_ME = '#ffe14d';
const COLOR_OTHER = '#ff4d4d';
const COLOR_PORTAL = '#5fe3ff';
/** 아직 안 해 본 것(느낌표, game/pressMarks.ts) */
const COLOR_PRESS = '#ffc83c';
const COLOR_BLOCK = '#d7d9dd';
/** 모험 보스·중간 보스 점(2026-11-23 사용자 "모험 미니맵에 보스들 위치 표시되게 해라."). 색은 맵 바닥 고리·이름표 테두리와 같다(제가 정한 것). */
const COLOR_BOSS = '#ff3b30';
const COLOR_MINI = '#ffa53a';
const COLOR_EDGE = '#1f1510';
/** 언덕 맵의 비탈·계단 칸, 개울, 다리 칸, 단이 하나 오를 때마다 바닥색을 밝히는 배수 */
const COLOR_SLOPE = '#c79c66';
const COLOR_WATER = '#4b8fb8';
const COLOR_BRIDGE = '#a9764a';
const RELIEF_LIGHT = 1.13;
/** 크게 본 그림의 배수. 길 끝 이름은 크게 볼 때만 적는다(작을 때는 서로 겹친다, 2026-12-28). */
const WIDE = 2;
/** 길 끝 이름의 글자 크기와 줄 높이(px, style.css .minimap-ways) */
const WAY_FONT = 12;
const WAY_LINE = 13;
/** 미니맵에 이름을 적는 길 끝(waySigns.ts). x·y는 칸 좌표(소수 가능) */
export interface MapWay {
  name: string;
  x: number;
  y: number;
}
/** 언덕 맵의 큰길 칸(HillMap.roads)과 시작마을의 포장한 길 */
const COLOR_ROAD = '#e6dab8';

/** 미니맵 보스 점: 보스는 큰 빨강 마름모, 중간 보스·수문장은 작은 주황 마름모(네모인 나·유저·포탈과 모양으로 갈림) */
export interface BossDot extends Tile {
  kind: 'boss' | 'mini';
}

/** 주인이 갈리는 네모난 자리(칸) */
export interface MapYard {
  x: number;
  y: number;
  w: number;
  h: number;
  look: 'mine' | 'other' | 'empty';
  /** 둥근 뜰(과수원) */
  round?: true;
}
const YARD_COLORS = { mine: COLOR_ME, other: '#8d5c35', empty: '#d9cfa2' } as const;

export interface MinimapState {
  me: Tile;
  others: Tile[];
  blocks: Tile[];
  portals: Tile[];
  /** 아직 안 해 본 것의 칸 */
  presses: Tile[];
  /** 과수원의 땅과 목장의 구역: 내 것은 노랑, 남의 것은 나무빛, 빈 것은 옅은 빛 */
  yards?: readonly MapYard[];
  /** 모험 맵의 보스·중간 보스·수문장(이번 판에 이긴 것은 빠짐) */
  bosses: BossDot[];
}


/** 우측 상단 미니맵: 나는 노란색, 다른 유저는 빨간색, 포탈은 하늘색 네모, 모험 보스는 빨강·주황 마름모로 표시한다. */
export class Minimap {
  private readonly title: HTMLElement;
  /** 범례 '보스' 칸. 모험 맵에서만 보인다. */
  private readonly bossKey: HTMLElement;
  private readonly ctx: CanvasRenderingContext2D;
  private ground = '#5bab43';
  /** 바닥이 있는 범위. 건물 안처럼 좁은 맵은 이 범위를 미니맵 가득 키워 그린다. */
  private bounds: Area = [0, 0, MAP_SIZE - 1, MAP_SIZE - 1];
  /** 접으면 맵 이름 한 줄만 남는다. 접혀 있는 동안 GameScene은 그리지 않는다. */
  readonly fold: FoldBox;
  /**
   * 모험 맵 윤곽(2026-11-25 사용자 "맵 지형이 미니맵에 윤곽만 나오게", 디자인 세션 6 minimap-v8.md 2절): 걷는 땅의 테두리 1픽셀.
   * 맵에 들어갈 때 한 번 굽고 draw는 이것을 붙이기만 한다. 모험 맵이 아니면 null(지금처럼 바닥 마름모와 블록 점).
   */
  private outline: HTMLCanvasElement | null = null;
  /** 마지막으로 윤곽을 구운 시간(ms, 확인용) */
  lastOutlineMs = 0;
  /** 왼쪽 위 지도 버튼(모험 지역 맵은 지역 전체지도, 언덕 맵과 시작마을은 대륙 지도) */
  private readonly mapButton: HTMLButtonElement;
  /** 지도 버튼을 눌렀을 때 */
  onMapButton: (() => void) | null = null;
  /** 맵 이름 옆 콘텐츠 설명 ?(2026-12-05): 지금 맵의 글. 글이 없는 맵(숨은 방 등)에서는 숨긴다. */
  private readonly helpBtn: HTMLButtonElement;
  private help: HelpId | null = null;
  private hill: Hill | null = null;
  private roads: readonly HillRoad[] | null = null;
  /** 길 끝 이름(DOM)과 자리, 마지막으로 놓은 보기 방향. 맵이 바뀌거나 화면을 돌릴 때만 다시 놓는다. */
  private readonly wayNames: HTMLElement;
  private ways: readonly MapWay[] = [];
  private wayTurn = -1;
  /** 평평한 맵의 길 칸(시작마을) */
  private flatRoad: ((x: number, y: number) => boolean) | null = null;
  private flatArt: { turn: number; canvas: HTMLCanvasElement } | null = null;
  private relief: { turn: number; canvas: HTMLCanvasElement } | null = null;

  constructor(parent: HTMLElement) {
    const box = element('minimap', parent);
    this.mapButton = element('minimap-mapbtn', box, 'button') as HTMLButtonElement;
    this.mapButton.type = 'button';
    // 눌러도 초점을 가져가지 않아 Space(점프)·Enter(채팅)가 버튼을 다시 누르지 않는다(접기 버튼과 같음).
    this.mapButton.tabIndex = -1;
    this.mapButton.title = '전체지도 (M)';
    this.mapButton.hidden = true;
    this.mapButton.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onMapButton?.();
    });
    this.title = element('minimap-title', box);
    const view = element('minimap-view', box);
    const canvas = element('minimap-canvas', view, 'canvas') as HTMLCanvasElement;
    this.wayNames = element('minimap-ways', view);
    view.addEventListener('click', () => box.classList.toggle('wide'));
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    this.ctx = canvas.getContext('2d')!;

    const legend = element('minimap-legend', box);
    for (const [label, color] of [
      ['나', COLOR_ME],
      ['유저', COLOR_OTHER],
      ['포탈', COLOR_PORTAL],
    ]) {
      const item = element('minimap-key', legend, 'span');
      item.textContent = label;
      item.style.setProperty('--dot', color);
    }
    this.bossKey = element('minimap-key boss', legend, 'span');
    this.bossKey.textContent = '보스';
    this.bossKey.style.setProperty('--dot', COLOR_BOSS);
    this.bossKey.hidden = true;
    this.fold = new FoldBox('minimap', box, this.title);
    this.fold.onChange((folded) => {
      if (!folded && !this.away) for (const fn of this.shownListeners) fn();
    });
    this.helpBtn = helpButton(box, () => this.help, { place: 'fold' });
    this.helpBtn.hidden = true;
  }

  /** 맵에 들어갈 때 그 맵의 설명 글(helpText.ts mapHelp). null이면 ?를 숨긴다. */
  setHelp(id: HelpId | null) {
    if (id === this.help) return;
    closeHelpFrom(this.helpBtn);
    this.help = id;
    this.helpBtn.hidden = !id;
  }

  /** 휴대폰 메뉴가 미니맵을 숨겼는지(2026-12-22). 숨긴 동안에도 접힌 것처럼 GameScene이 그리지 않는다. */
  private away = false;
  private readonly shownListeners: (() => void)[] = [];

  /** 접혀 있지도 메뉴에서 닫혀 있지도 않게 된 때(펴거나 휴대폰 메뉴에서 열었을 때) 부른다. */
  onShown(fn: () => void) {
    this.shownListeners.push(fn);
  }

  /** 휴대폰 메뉴에서 숨기거나 다시 보인다. 보일 때는 접혀 있으면 편다. */
  setAway(away: boolean) {
    if (away === this.away) return;
    this.away = away;
    if (away) return;
    if (this.fold.folded) this.fold.open();
    else for (const fn of this.shownListeners) fn();
  }

  get folded() {
    return this.away || this.fold.folded;
  }

  /**
   * adventure: 모험 맵이면 범례에 '보스' 칸을 보인다. terrain을 주면(모험 맵) 걷는 땅 윤곽을 한 번 굽는다.
   * mapButton: 왼쪽 위 지도 버튼이 여는 지도 이름. 모험 지역 맵(입구 맵 말고)은 '전체지도', 언덕 맵과 시작마을은 '대륙 지도'(2026-12-22), 도시 구역과 그 건물 안은 '도시 지도'(2026-12-25), 그 밖은 null(버튼 숨김).
   */
  setMap(name: string, ground: number, bounds: Area, adventure = false, terrain?: { cells: Uint8Array; size: number; ground: number }, mapButton: string | null = null) {
    this.title.textContent = name;
    this.ground = `#${ground.toString(16).padStart(6, '0')}`;
    this.bounds = bounds;
    this.bossKey.hidden = !adventure;
    this.mapButton.hidden = !mapButton;
    if (mapButton) this.mapButton.title = `${mapButton} (M)`;
    this.outline = terrain ? this.bakeOutline(terrain) : null;
  }

  /** 땅 높낮이가 있는 맵이면 단마다 밝기를 달리해 보인다(2026-12-19 언덕). 평평한 맵은 null */
  setRelief(hill: Hill | null, roads: readonly HillRoad[] | null = null) {
    this.hill = hill;
    this.roads = roads;
    this.relief = null;
  }

  /** 길 끝의 이름과 평평한 맵의 길 칸을 정한다(맵에 들어갈 때). setMap 뒤에 부른다. */
  setWays(ways: readonly MapWay[], road: ((x: number, y: number) => boolean) | null) {
    this.ways = ways;
    this.wayTurn = -1;
    this.flatRoad = road;
    this.flatArt = null;
    this.wayNames.replaceChildren(
      ...ways.map(({ name }) => {
        const label = document.createElement('span');
        label.textContent = name;
        return label;
      }),
    );
  }

  /** 길 끝 이름을 그 끝의 바깥쪽에 놓는다. 글자끼리 겹치면 위아래로 민다. */
  private placeWays() {
    if (this.wayTurn === viewTurn()) return;
    this.wayTurn = viewTurn();
    const placed: { x0: number; x1: number; y: number }[] = [];
    const W = WIDTH * WIDE;
    const H = HEIGHT * WIDE;
    const spots = this.ways.map((way, i) => ({ p: this.wide(way), label: this.wayNames.children[i] as HTMLElement }));
    // 위에 있는 것부터 놓는다. 위쪽 반은 위로, 아래쪽 반은 아래로 민다.
    spots.sort((a, b) => Math.abs(b.p.y - H / 2) - Math.abs(a.p.y - H / 2));
    for (const { p, label } of spots) {
      const w = (label.textContent ?? '').length * WAY_FONT + 4;
      const left = p.x < W / 2;
      const up = p.y < H / 2;
      const x0 = Math.max(0, Math.min(W - w, left ? p.x - w - 1 : p.x + 1));
      let y = p.y + (up ? -7 : 7);
      const hit = () => placed.some((o) => x0 < o.x1 && o.x0 < x0 + w && Math.abs(o.y - y) < WAY_LINE);
      for (let k = 0; k < 20 && hit(); k++) y += up ? 1 : -1;
      y = Math.max(WAY_LINE / 2, Math.min(H - WAY_LINE / 2, y));
      placed.push({ x0, x1: x0 + w, y });
      label.style.left = `${Math.round(x0)}px`;
      label.style.top = `${Math.round(y - WAY_LINE / 2)}px`;
      label.style.width = `${w}px`;
    }
  }

  /** 평평한 맵의 길을 칠한 그림. 보기 방향마다 한 번 굽는다. */
  private roadArt(road: (x: number, y: number) => boolean) {
    const turn = viewTurn();
    if (this.flatArt?.turn === turn) return this.flatArt.canvas;
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = COLOR_ROAD;
    const [x0, y0, x1, y1] = this.bounds;
    ctx.beginPath();
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (!road(x, y)) continue;
        [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], i) => {
          const p = this.project(x + u, y + v);
          if (i) ctx.lineTo(p.x, p.y);
          else ctx.moveTo(p.x, p.y);
        });
        ctx.closePath();
      }
    }
    ctx.fill();
    this.flatArt = { turn, canvas };
    return canvas;
  }

  private lighter(by: number) {
    const c = Number.parseInt(this.ground.slice(1), 16);
    const ch = (shift: number) => Math.min(255, Math.round(((c >> shift) & 255) * by));
    return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
  }

  /** 높은 칸을 단마다 밝게, 비탈·계단은 흙빛, 개울은 파랗게 칠한 그림. 보기 방향마다 한 번 굽는다. */
  private reliefArt(hill: Hill) {
    const turn = viewTurn();
    if (this.relief?.turn === turn) return this.relief.canvas;
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d')!;
    for (let y = 0; y < hill.size; y++) {
      for (let x = 0; x < hill.size; x++) {
        if (hill.isOutside(x, y)) continue;
        const cross = hill.crossingAt(x, y);
        const water = hill.isWater(x, y);
        const road = this.roads !== null && !cross && !water && onHillRoad(this.roads, x + 0.5, y + 0.5);
        if (!hill.ragged && !cross && !water && !road && !hill.isRaised(x, y)) continue;
        ctx.fillStyle = cross ? COLOR_BRIDGE : water ? COLOR_WATER : road ? COLOR_ROAD : hill.slopeAt(x, y) ? COLOR_SLOPE : this.lighter(RELIEF_LIGHT ** hill.levelAt(x, y));
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const p = this.project(x + u, y + v);
          ctx.lineTo(p.x, p.y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    if (hill.ragged) this.strokeShore(ctx, hill);
    this.relief = { turn, canvas };
    return canvas;
  }

  /** 정사각형이 아닌 맵의 테두리: 땅 칸과 맵 밖 칸이 맞닿은 변마다 긋는다(굵기와 색은 draw의 마름모와 같음). */
  private strokeShore(ctx: CanvasRenderingContext2D, hill: Hill) {
    ctx.beginPath();
    for (let y = 0; y < hill.size; y++) {
      for (let x = 0; x < hill.size; x++) {
        if (hill.isOutside(x, y)) continue;
        for (const [dx, dy, u0, v0, u1, v1] of [[-1, 0, 0, 0, 0, 1], [1, 0, 1, 0, 1, 1], [0, -1, 0, 0, 1, 0], [0, 1, 0, 1, 1, 1]]) {
          if (!hill.isOutside(x + dx, y + dy)) continue;
          const a = this.project(x + u0, y + v0);
          const b = this.project(x + u1, y + v1);
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
      }
    }
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1f1510';
    ctx.stroke();
  }

  /** 지역 전체지도나 대륙 지도가 열려 있으면 지도 버튼을 눌린 모양으로 */
  setMapPressed(pressed: boolean) {
    this.mapButton.classList.toggle('pressed', pressed);
  }

  /**
   * 그림판 픽셀마다 project를 거꾸로 해서 덮는 칸을 찾아 걷는 땅 가면을 만들고, 네 이웃에 땅이 아닌 픽셀이 있는 땅 픽셀만 선 색으로 칠한다.
   * 선 색 #efe2c2(디자인 세션 6). 196 × 104 픽셀이라 한 번에 수 ms다.
   */
  private bakeOutline({ cells, size, ground }: { cells: Uint8Array; size: number; ground: number }) {
    const t0 = performance.now();
    const [x0, y0, x1, y1] = this.bounds;
    const w = x1 - x0 + 1;
    const d = y1 - y0 + 1;
    const zoom = MAP_SIZE / Math.max(w, d);
    const backX = WIDTH / 2 - ((w - d) / 2) * zoom * STEP_X;
    const backY = HEIGHT / 2 - ((w + d) / 2) * zoom * STEP_Y;
    const mask = new Uint8Array(WIDTH * HEIGHT);
    for (let py = 0; py < HEIGHT; py++) {
      for (let px = 0; px < WIDTH; px++) {
        const a = (px + 0.5 - backX) / STEP_X;
        const b = (py + 0.5 - backY) / STEP_Y;
        const gx = Math.floor(x0 + (a + b) / 2 / zoom);
        const gy = Math.floor(y0 + (b - a) / 2 / zoom);
        if (gx < x0 || gy < y0 || gx > x1 || gy > y1 || gx >= size || gy >= size) continue;
        if (cells[gx + gy * size] === ground) mask[px + py * WIDTH] = 1;
      }
    }
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d')!;
    const img = ctx.createImageData(WIDTH, HEIGHT);
    for (let py = 0; py < HEIGHT; py++) {
      for (let px = 0; px < WIDTH; px++) {
        const i = px + py * WIDTH;
        const edge =
          mask[i] === 1 && (px === 0 || py === 0 || px === WIDTH - 1 || py === HEIGHT - 1 || !mask[i - 1] || !mask[i + 1] || !mask[i - WIDTH] || !mask[i + WIDTH]);
        // 미니맵 상자는 밝은 양피지 그림이라 크림색 선이 묻힌다. 그림판 안을 어두운 판(#1f1510, 92%)으로 깔아 디자인 시안처럼 보이게 한다(제가 정한 것).
        img.data[i * 4] = edge ? 0xef : 0x1f;
        img.data[i * 4 + 1] = edge ? 0xe2 : 0x15;
        img.data[i * 4 + 2] = edge ? 0xc2 : 0x10;
        img.data[i * 4 + 3] = edge ? 255 : 235;
      }
    }
    ctx.putImageData(img, 0, 0);
    this.lastOutlineMs = performance.now() - t0;
    return canvas;
  }

  /** 격자 위의 점을 미니맵 좌표로 옮긴다. 바닥 범위를 미니맵 가운데에 가득 차게 키운다. */
  private project(gx: number, gy: number) {
    const [x0, y0, x1, y1] = this.bounds;
    // 화면 회전(Q/E): 점과 바닥 범위를 보기 좌표로 돌려 화면과 같이 돈다(제가 정한 것, 회전 0이면 그대로).
    const p = toView(gx, gy);
    const a = toView(x0, y0);
    const b = toView(x1 + 1, y1 + 1);
    const w = Math.abs(b.x - a.x);
    const d = Math.abs(b.y - a.y);
    const zoom = MAP_SIZE / Math.max(w, d);
    const u = (p.x - Math.min(a.x, b.x)) * zoom;
    const v = (p.y - Math.min(a.y, b.y)) * zoom;
    const backX = WIDTH / 2 - ((w - d) / 2) * zoom * STEP_X;
    const backY = HEIGHT / 2 - ((w + d) / 2) * zoom * STEP_Y;
    return { x: backX + (u - v) * STEP_X, y: backY + (u + v) * STEP_Y };
  }

  /** 크게 본 그림 위의 자리(px) */
  private wide({ x, y }: MapWay) {
    const p = this.project(x, y);
    return { x: p.x * WIDE, y: p.y * WIDE };
  }

  private toScreen({ x, y }: Tile) {
    return this.project(x + 0.5, y + 0.5);
  }

  private dot(tile: Tile, color: string, size: number) {
    const { x, y } = this.toScreen(tile);
    const half = Math.floor(size / 2);
    this.ctx.fillStyle = '#1f1510';
    this.ctx.fillRect(x - half - 1, y - half - 1, size + 2, size + 2);
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x - half, y - half, size, size);
  }

  /** 마름모 점: 가운데에서 위아래 h픽셀. 한 줄씩 정수 픽셀로 채워 흐려지지 않게 하고, 한 픽셀 큰 어두운 마름모를 먼저 깔아 테두리로 쓴다. */
  private diamond(tile: Tile, color: string, h: number) {
    const { x, y } = this.toScreen(tile);
    const cx = Math.round(x);
    const cy = Math.round(y);
    const { ctx } = this;
    for (const [r, fill] of [
      [h + 1, COLOR_EDGE],
      [h, color],
    ] as const) {
      ctx.fillStyle = fill;
      for (let dy = -r; dy <= r; dy++) {
        const w = r - Math.abs(dy);
        ctx.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
      }
    }
  }

  /** 땅이나 구역 하나를 맵과 같은 마름모로 칠한다. */
  private yard({ x, y, w, h, look, round }: MapYard) {
    const { ctx } = this;
    const inset = 0.5;
    ctx.beginPath();
    const corners = round
      ? Array.from({ length: 14 }, (_, i) => [x + w / 2 + Math.cos((i / 7) * Math.PI) * (w / 2 - inset), y + h / 2 + Math.sin((i / 7) * Math.PI) * (h / 2 - inset)])
      : [[x + inset, y + inset], [x + w - inset, y + inset], [x + w - inset, y + h - inset], [x + inset, y + h - inset]];
    for (const [gx, gy] of corners) {
      const p = this.project(gx, gy);
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.fillStyle = YARD_COLORS[look];
    ctx.fill();
  }

  draw({ me, others, blocks, portals, presses, bosses, yards }: MinimapState) {
    const { ctx } = this;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    if (this.ways.length) this.placeWays();

    if (this.outline) {
      // 모험 맵: 구워 둔 윤곽만 붙이고 막힌 칸 점은 그리지 않는다(윤곽과 겹쳐 지저분함, 디자인 세션 6).
      ctx.drawImage(this.outline, 0, 0);
      this.drawDots(portals, presses, bosses, others, me);
      return;
    }

    if (this.hill?.ragged) {
      // 정사각형이 아닌 맵은 땅 칸과 테두리가 모두 구운 그림에 있다.
      ctx.drawImage(this.reliefArt(this.hill), 0, 0);
    } else {
      const [x0, y0, x1, y1] = this.bounds;
      const corners = [
        this.project(x0, y0),
        this.project(x1 + 1, y0),
        this.project(x1 + 1, y1 + 1),
        this.project(x0, y1 + 1),
      ];
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      for (const { x, y } of corners.slice(1)) ctx.lineTo(x, y);
      ctx.closePath();
      ctx.fillStyle = this.ground;
      ctx.fill();
      if (this.hill) ctx.drawImage(this.reliefArt(this.hill), 0, 0);
      if (this.flatRoad) ctx.drawImage(this.roadArt(this.flatRoad), 0, 0);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#1f1510';
      ctx.stroke();
    }

    ctx.fillStyle = COLOR_BLOCK;
    for (const block of blocks) {
      const { x, y } = this.toScreen(block);
      ctx.fillRect(x - 1, y, 2, 1);
    }
    if (yards) for (const yard of yards) this.yard(yard);
    this.drawDots(portals, presses, bosses, others, me);
  }

  private drawDots(portals: Tile[], presses: Tile[], bosses: BossDot[], others: Tile[], me: Tile) {
    for (const portal of portals) this.dot(portal, COLOR_PORTAL, 4);
    for (const press of presses) this.dot(press, COLOR_PRESS, 3);
    for (const boss of bosses) {
      if (boss.kind === 'boss') this.diamond(boss, COLOR_BOSS, 4);
      else this.diamond(boss, COLOR_MINI, 3);
    }
    for (const other of others) this.dot(other, COLOR_OTHER, 4);
    this.dot(me, COLOR_ME, 5);
  }
}
