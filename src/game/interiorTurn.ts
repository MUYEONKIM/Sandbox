import type Phaser from 'phaser';
import { paintInteriorJob } from '../art/interior';
import { groundPoint, hasSprite, sprite, type SpriteName } from '../art/sprites';
import { TILE_W } from '../config';
import { projectView, turnPoint, viewRect, viewTurn } from '../iso';
import { bitmapFlipWorks } from './adventureBackdrop';
import type { MapId } from './maps';
import type { TowerId } from './tower';
import { HOME_IDS } from './homes';
import { HILL_MAP_IDS } from './hillMaps';
import { CITY_ROOM_IDS } from './cityRooms';

/**
 * Q/E 화면 회전 1.5단계(2026-12-06, 공유 노트 plan-rotate-1205.md): 건물 안 층 가운데 돌릴 수 있는 곳.
 * 같은 날 2단계 2부에 엘리베이터 둘(아이티공간·빌라)과 빌라 로비를 더했다(사용자 "엘리베이터, 빌라 1층도 마찬가지이다").
 * 빌라 로비는 바닥·벽이 그림 한 장(villa/lobby)이라 돌린 그림을 그 그림의 픽셀로 만든다(art/villaLobby.ts).
 * 바깥 계단, 숨은 방, 발코니, 옥상, 캠프파이어, 빌라 복도·옥상은 돌리지 않는다(PM 결정).
 * 7층 빈방(annex)은 2026-12-07 사용자 요청으로 더했다. 작은 층이라 들어오면 나머지 세 방향을 쉬는 프레임에 굽는다.
 * 시작마을 단독주택 안(2026-12-18, homes.ts)도 다른 가게 안처럼 돌린다.
 */
export const TURN_FLOORS: ReadonlySet<MapId> = new Set<MapId>(['tower1', 'tower4', 'tower7', 'tower8', 'mart', 'smithy', 'labor', 'farmcoop', 'clinic', 'kitchen', 'casino', 'exchange', 'elevator', 'villa_lift', 'villa1', 'annex', ...HOME_IDS, ...CITY_ROOM_IDS]);

/** 빌라 로비 그림(회전 0 바닥·벽). 돌린 방향은 interiorKey('villa1', r)다. */
export const LOBBY_ART = 'villa/lobby';

/**
 * 큰 층(7·8층, 목장의 큰 축사, 바닥 그림 2272 × 1250px 안팎, 한 장 약 11MB): 들어와서 미리 굽지 않고 Q/E를 누를 때 굽는다.
 * 지금 방향과 바로 앞 방향 두 장만 둔다(계획서 5.2·5.3, 제가 정한 것). 작은 층은 들어오면 나머지 세 방향을 쉬는 프레임에 굽는다.
 */
export const BIG_FLOORS: ReadonlySet<MapId> = new Set<MapId>(['tower7', 'tower8', 'ranch', 'fair_castle', 'school_hall', 'school_f2', 'school_f3', 'school_roof', 'school_lib', 'school_gym', 'school_canteen', 'school_pool']);

/** 층 그림 텍스처 이름. 회전 0은 예전 이름 그대로다. */
export const interiorKey = (id: MapId, r: number) => (r ? `interior-${id}-r${r}` : `interior-${id}`);

/**
 * Q/E 화면 회전 2단계 2부(2026-12-06, 사용자 "작업장에서도 화면이 돌아가도록 한다", "농장도 같이 돌아가게 해"): 작업장 넷과 농장. 시작마을은 돌리지 않는다(PM 결정).
 * 바닥은 코드로 칠한 그림이라 방향마다 다시 굽는다(workGround.ts paintWorkGroundSteps, FloorBaker가 여러 프레임에 나눔).
 * 높낮이가 있는 맵(2026-12-19, hillMaps.ts)도 같은 흐름이고, 절벽·비탈은 바닥 그림을 칠한 뒤 그 위에 칠한다(art/terrainArt.ts).
 */
export const TURN_WORKS: ReadonlySet<MapId> = new Set<MapId>(['quarry', 'logging', 'gathering', 'fishing', 'farm', ...HILL_MAP_IDS]);

/** 작업장 바닥 텍스처 이름. 회전 0은 예전 이름(ground-맵) 그대로다. */
export const workGroundKey = (id: MapId, r: number) => (r ? `ground-${id}-r${r}` : `ground-${id}`);

/** 돌리는 맵의 방향별 바닥 그림 텍스처 이름(건물 안 층이면 층 그림, 작업장이면 바닥 그림) */
export const floorKey = (id: MapId, r: number) => (TURN_WORKS.has(id) ? workGroundKey(id, r) : id === 'villa1' && !r ? LOBBY_ART : interiorKey(id, r));

/**
 * 낚시터 배경 B(2026-12-06, 2026-12-07 고침): 배경 그림이 돌지 않고 비치는 방향별 바닥 텍스처 이름(workGround.ts paintBackdropTurn).
 * 회전 0은 배경 그림 위 -bd 바닥이다.
 */
export const backdropTurnKey = (id: MapId, r: number) => (r ? `ground-${id}-r${r}-bd` : `ground-${id}-bd`);

/** 그림 한 장을 칠하는 데 이보다 오래 걸리면 느린 기기로 본다(ms, 제가 정한 것) */
const SLOW_BAKE_MS = 800;

interface BakeJob {
  id: MapId;
  r: number;
  /** 올릴 텍스처 이름(줄에 넣을 때 정함) */
  key: string;
  steps: Generator<void | null, HTMLCanvasElement, void>;
  /** 다 구운 캔버스. ImageBitmap으로 바꾸는 중이면 upload가 채워질 때까지 기다린다. */
  canvas?: HTMLCanvasElement;
  upload?: ImageBitmap | HTMLCanvasElement | null;
  started: number;
  paintMs: number;
  frames: number;
  maxStepMs: number;
}

export interface BakeStat {
  id: MapId;
  r: number;
  /** 올린 텍스처 이름 */
  key: string;
  /** 시작부터 올리기까지 걸린 시간(ms) */
  wallMs: number;
  /** 그리기만 더한 시간(ms) */
  paintMs: number;
  /** 한 프레임에 가장 오래 그린 시간(ms) */
  maxStepMs: number;
  frames: number;
  /** GPU로 올린 시간(ms) */
  uploadMs: number;
}

/**
 * 층 그림을 여러 프레임에 나눠 굽는다(interior.ts paintInteriorJob). update가 프레임마다 step(예산 ms)을 부른다.
 * 줄 맨 앞 것부터 굽고, 다 구우면 텍스처로 올린 뒤 ready를 부른다. 맵을 떠나면 drop으로 비운다.
 */
export class FloorBaker {
  private queue: BakeJob[] = [];
  /** 층 그림보다 먼저 하는 작은 일(사이 벽 다른 방향 그림 만들기 등). 한 번 멈출 때마다 작은 그림 하나 정도다. */
  private tasks: Generator<void, void, void>[] = [];
  readonly stats: BakeStat[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly ready: (id: MapId, r: number) => void,
    /** 코드로 칠하는 건물 안 층 말고 다른 맵(작업장·농장 바닥, 빌라 로비)의 방향별 바닥 그림을 굽는 일. 그 밖의 맵이면 null */
    private readonly other?: (id: MapId, r: number) => Generator<void | null, HTMLCanvasElement, void> | null,
    /** 그 방향 그림의 텍스처 이름(낚시터 배경 B는 배경 그림을 다 합친 뒤 이름이 바뀜). 없으면 floorKey */
    private readonly keyOf: (id: MapId, r: number) => string = floorKey,
  ) {}

  private get textures() {
    return this.scene.textures;
  }

  /** 이 방향 그림이 있으면 true. 없으면 굽기 줄에 넣고(urgent면 맨 앞) false. */
  want(id: MapId, r: number, n: number, urgent = false) {
    return this.wantKey(id, r, this.keyOf(id, r), () => this.other?.(id, r) ?? paintInteriorJob(id as TowerId, r, n), urgent);
  }

  /** want와 같은 줄에 그림 하나를 이름과 굽는 일로 바로 넣는다(맵 바깥 땅처럼 바닥에 딸린 그림). */
  wantKey(id: MapId, r: number, key: string, work: () => Generator<void | null, HTMLCanvasElement, void>, urgent = false) {
    if (this.textures.exists(key)) return true;
    const at = this.queue.findIndex((job) => job.key === key);
    if (at >= 0) {
      if (urgent && at > 0) this.queue.unshift(...this.queue.splice(at, 1));
      return false;
    }
    const job: BakeJob = { id, r, key, steps: work(), started: performance.now(), paintMs: 0, frames: 0, maxStepMs: 0 };
    if (urgent) this.queue.unshift(job);
    else this.queue.push(job);
    return false;
  }

  /** 이 기기가 굽는 데 느린지: 바닥이나 바깥 땅 한 장에 SLOW_BAKE_MS 넘게 든 적이 있으면(개발 PC는 0.15~0.35초) */
  slow = false;

  /** 굽는 중이거나 기다리는 것 */
  pending(id: MapId, r: number) {
    return this.pendingKey(this.keyOf(id, r));
  }

  /** 이 텍스처를 굽는 중이거나 기다리는지 */
  pendingKey(key: string) {
    return this.queue.some((job) => job.key === key);
  }

  /** 줄 맨 앞이 지금 보이는 방향 r의 그림인지(걷는 중에도 바로 구워야 함) */
  needed(r: number) {
    return this.queue[0]?.r === r;
  }

  /** 작은 일을 줄에 넣는다(맵을 떠나면 drop이 버림). */
  addTask(task: Generator<void, void, void>) {
    this.tasks.push(task);
  }

  /** 줄에 있는 작은 일 하나를 맨 앞으로 옮긴다. */
  hurryTask(task: Generator<void, void, void>) {
    const at = this.tasks.indexOf(task);
    if (at > 0) this.tasks.unshift(...this.tasks.splice(at, 1));
  }

  /** 더 쓰지 않을 그림 하나를 줄에서 뺀다(굽던 것이면 버린다). */
  forget(key: string) {
    const at = this.queue.findIndex((job) => job.key === key);
    if (at < 0) return;
    const [{ upload }] = this.queue.splice(at, 1);
    if (upload instanceof ImageBitmap) upload.close();
  }

  /** 맵을 떠날 때: 굽던 것을 모두 버린다. keep은 들어갈 맵의 것이라 이어서 굽는 텍스처 이름들이다. */
  drop(...keep: string[]) {
    for (const job of this.queue) if (!keep.includes(job.key) && job.upload instanceof ImageBitmap) job.upload.close();
    this.queue = this.queue.filter((job) => keep.includes(job.key));
    this.tasks = [];
  }

  /** 이번 프레임에 budget ms까지 굽는다. 할 일이 없으면 바로 돌아온다. tasks가 false면 작은 일은 두고 그림만 굽는다. */
  step(budget: number, tasks = true) {
    const t0 = performance.now();
    while (tasks && this.tasks.length && performance.now() - t0 < budget / 2) {
      if (this.tasks[0].next().done) this.tasks.shift();
    }
    const job = this.queue[0];
    if (!job) return;
    if (!job.canvas) {
      job.frames++;
      for (;;) {
        const s0 = performance.now();
        const next = job.steps.next();
        const spent = performance.now() - s0;
        job.paintMs += spent;
        job.maxStepMs = Math.max(job.maxStepMs, spent);
        if (next.done) {
          job.canvas = next.value;
          break;
        }
        // 그림 파일이나 작업 스레드의 답을 기다리는 동안에는 프레임 예산을 비워 둔다.
        if (next.value === null) return;
        // 다음 한 단계도 방금 것만큼 걸린다고 보고, 예산을 넘길 것 같으면 다음 프레임으로 미룬다(한 프레임 ≈ 예산 안).
        if (performance.now() - t0 + spent >= budget) return;
      }
      // 위아래를 뒤집은 ImageBitmap으로 바꿔(메인 스레드 밖) 다음 프레임에 올린다(adventureBackdrop.ts decodeBackdrop과 같은 규칙).
      // 캔버스를 그대로 올리면(textures.addCanvas) 그 자리에서 멈춘다: 2026-12-06 잰 값 상점 10ms, 4층 23ms, 7층 60~77ms.
      // ImageBitmap은 만들기 0.3ms, 올리기(처음 그리는 프레임) 약 1ms였다. 뒤집기가 안 되는 브라우저는 캔버스 그대로.
      const canvas = job.canvas;
      bitmapFlipWorks()
        .then((ok): Promise<ImageBitmap | HTMLCanvasElement> | HTMLCanvasElement => (ok ? createImageBitmap(canvas, { imageOrientation: 'flipY' }) : canvas))
        .catch((): HTMLCanvasElement => canvas)
        .then((image) => {
          if (this.queue.includes(job)) job.upload = image;
          else if (image instanceof ImageBitmap) image.close();
        });
      job.upload = null;
      return;
    }
    if (job.upload) this.finish(job, job.upload);
  }

  private finish(job: BakeJob, image: HTMLCanvasElement | ImageBitmap) {
    this.queue.shift();
    const key = job.key;
    const t0 = performance.now();
    if (!this.textures.exists(key)) {
      if (image instanceof HTMLCanvasElement) this.textures.addCanvas(key, image);
      else this.textures.addImage(key, image as unknown as HTMLImageElement);
    } else if (image instanceof ImageBitmap) image.close();
    const stat: BakeStat = {
      id: job.id,
      r: job.r,
      key,
      wallMs: performance.now() - job.started,
      paintMs: job.paintMs,
      maxStepMs: job.maxStepMs,
      frames: job.frames,
      uploadMs: performance.now() - t0,
    };
    this.stats.push(stat);
    if (job.paintMs > SLOW_BAKE_MS) this.slow = true;
    if (this.stats.length > 40) this.stats.shift();
    if (import.meta.env.DEV) {
      console.info(
        `[turn] bake ${key} paint ${stat.paintMs.toFixed(1)}ms (max step ${stat.maxStepMs.toFixed(1)}ms, ${stat.frames} frames) upload ${stat.uploadMs.toFixed(1)}ms`,
      );
    }
    this.ready(job.id, job.r);
  }
}

/** 층 그림 텍스처를 지운다. ImageBitmap으로 올린 것은 닫는다. */
export function removeFloorTexture(textures: Phaser.Textures.TextureManager, key: string) {
  if (!textures.exists(key)) return;
  const source = textures.get(key).getSourceImage();
  textures.remove(key);
  if (source instanceof ImageBitmap) source.close();
}

/** 소품 하나가 세워진 칸 사각형(건물과 같음) */
export interface PropSpot {
  sprite: SpriteName;
  x: number;
  y: number;
  w: number;
  d: number;
}

/** 소품 세로 띠 하나: 텍스처 name의 프레임 frame을 (x, y)에 왼쪽 위를 맞춰 depth로 그린다. flip이면 좌우를 뒤집는다. */
export interface StripSpec {
  name: SpriteName;
  frame: string;
  /** 프레임이 아직 없으면 텍스처에 더할 자리: 원본 그림의 [sx, sx + width) 열 */
  sx: number;
  width: number;
  height: number;
  x: number;
  y: number;
  depth: number;
  flip: boolean;
}

/**
 * 지금 보기에서 소품 그림 고르기(계획서 1.6, 1단계 가구와 같은 규칙):
 * - 앞을 보는 소품은 이름에 -x가 붙으면 월드 +x, 아니면 +y를 본다. 그 방향을 보기로 돌려 보기 x축(±x)이면 -x 그림, y축이면 기본 그림을 쓴다.
 * - 뒤를 보게 되면(보기 −y면 `<기본>-back`, −x면 `<기본>-x-back`) 뒷모습 그림을 쓴다. 그 그림이 없으면 다른 축 뒷모습을 좌우로 뒤집고,
 *   그것도 없으면 같은 축의 앞모습을 쓴다(뒷모습 그림은 2026-12-06 회전 2단계에서 작업장·농장 소품과 작업장 건물에 ChatGPT 그림으로 더함).
 * - 그 축 그림이 없으면 다른 축 그림을 좌우로 뒤집는다(뒤집으면 두 축이 바뀐다).
 * - 앞뒤가 없는 소품(-x 짝도 뒷모습도 없고 정사각형인 것, 황소만 뺌)은 늘 기본 그림이다. 짝은 없고 뒷모습만 있는 정사각형 소품
 *   (낚싯대 걸이, 낚시 도구)은 -x 자리에 기본 그림을 뒤집어 쓴다.
 *   시작마을 건물은 방향마다 따로 받으므로(2026-12-07, sprites.ts villageViewFiles) -x 뒷모습만 받은 때도 앞뒤가 있는 소품으로 본다.
 */
export function propArt(name: SpriteName, w: number, d: number, loaded: (name: string) => boolean = hasSprite, r = viewTurn()): { name: SpriteName; flip: boolean } {
  const xArt = name.endsWith('-x');
  const base = (xArt ? name.slice(0, -2) : name) as SpriteName;
  const pair = `${base}-x` as SpriteName;
  const hasBase = loaded(base);
  const hasPair = loaded(pair);
  // 한 장뿐인 그림(돌린 판이 없는 정사각 소품)은 그대로 쓴다. 단, 이름이 -x인데 읽은 것이 짝(기본 그림)뿐이면 아래에서 그 짝을 고른다:
  // 시작마을 건물은 기억한 방향 그림만 먼저 읽어서(sprites.ts skipped), 동굴(cave-x)은 방향 1로 새로 열면 cave만 읽혀 있다.
  if (!hasPair && !(xArt && hasBase) && w === d && name !== 'bull' && !loaded(`${base}-back`) && !loaded(`${pair}-back`)) return { name, flip: false };
  const side = xArt ? turnPoint(1, 0, r, 0) : turnPoint(0, 1, r, 0);
  const facing = { dx: side.x, dy: side.y };
  const wantX = facing.dx !== 0;
  if (facing.dx < 0 || facing.dy < 0) {
    const own = `${wantX ? pair : base}-back` as SpriteName;
    const other = `${wantX ? base : pair}-back` as SpriteName;
    if (loaded(own)) return { name: own, flip: false };
    if (loaded(other)) return { name: other, flip: true };
  }
  const pick = wantX ? (hasPair ? { name: pair, flip: false } : { name: base, flip: true }) : hasBase ? { name: base, flip: false } : { name: pair, flip: true };
  if (loaded(pick.name)) return pick;
  // 고른 그림을 아직 못 읽었을 때(시작마을은 기억한 방향 건물 그림만 먼저 읽는다): 읽어 둔 판으로 대신한다. 그 방향 그림을 받으면 다시 고른다(GameScene.villageArtsReady).
  for (const other of [`${base}-back`, `${pair}-back`, base, pair] as SpriteName[]) if (loaded(other)) return { name: other, flip: false };
  return pick;
}

/**
 * 소품(건물과 같이 여러 칸) 그림을 화면 세로 띠(16px)로 잘라 띠마다 가장 앞 칸의 깊이를 준다(GameScene.showBuilding과 같은 셈을 보기 좌표로).
 * 회전 0이고 뒤집지 않으면 showBuilding과 같은 프레임('strip-sx')·자리·깊이다. 뒤집은 띠는 원본의 거울 열을 'flip-sx-폭' 프레임으로 잘라 setFlipX로 그린다.
 */
export function propStrips({ x, y, w, d }: PropSpot, art: { name: SpriteName; flip: boolean }): StripSpec[] {
  const image = sprite(art.name);
  const width = image.width;
  const stripW = TILE_W / 2;
  const view = viewRect(x, y, w, d);
  const a = view.a;
  const b = view.b;
  const span = (a + b) * stripW;
  // 그림 안에서 바닥 왼쪽 끝 위치(보이는 그림 기준). 뒤집으면 원본 바닥 자리의 거울이다.
  const sourceLeft = Math.floor((width - (w + d) * stripW) / 2);
  const baseLeft = art.flip ? width - sourceLeft - span : sourceLeft;
  const left = projectView(view.x0, view.y0 + b).x - baseLeft;
  const top = projectView(view.x0 + a, view.y0 + b).y - groundPoint(art.name).y;
  const frontmost = (column: number) => {
    const c = Math.max(-b, Math.min(a - 1, column));
    let best = 0;
    for (let j = 0; j < b; j++) {
      for (let i = 0; i < a; i++) if (i - j === c || i - j === c + 1) best = Math.max(best, i + j);
    }
    return best;
  };
  const strips: StripSpec[] = [];
  for (let edge = (baseLeft % stripW) - stripW; edge < width; edge += stripW) {
    const sx = Math.max(edge, 0);
    const piece = Math.min(edge + stripW, width) - sx;
    if (piece <= 0) continue;
    const column = Math.round((edge - baseLeft) / stripW) - b;
    const depth = 100 + (view.x0 + view.y0 + frontmost(column)) * 10;
    const from = art.flip ? width - sx - piece : sx;
    strips.push({
      name: art.name,
      frame: art.flip ? `flip-${from}-${piece}` : `strip-${sx}`,
      sx: from,
      width: piece,
      height: image.height,
      x: left + sx,
      y: top,
      depth,
      flip: art.flip,
    });
  }
  return strips;
}
