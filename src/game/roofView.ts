import type Phaser from 'phaser';
import { hasSprite, sprite, spriteUrl, type SpriteName } from '../art/sprites';
import { assetUrl } from '../assetUrl';
import { gridToWorld, viewDir, viewRect, viewTurn } from '../iso';
import type { DayPhase } from './daylight';

/**
 * 백화점 옥상 난간 밖의 시내(2026-12-30 "백화점 옥상인데 왜 배경이 없나"). 크기와 색은 제가 정한 것이다.
 * - 가까운 시내는 번화가에 있는 건물 그림을 절반 크기로 줄 세운 것이다. 건물마다 맵의 자리와 앞이 정해져 있어 화면을 돌리면 같은 시내의 다른 쪽이 보인다.
 * - 그 뒤의 먼 시내와 산은 네 방향을 이은 그림 한 장(st-far.webp)이다. 줄은 위부터 시계탑, 강, 큰길, 눈 덮인 산 쪽이다.
 * - 들어올 때, 화면을 돌릴 때, 시간대가 바뀔 때, 화면이 커질 때만 한 번 굽는다. 걷는 동안에는 카메라 배율(scrollFactor)만으로 천천히 밀린다.
 */
const S = 0.5;
/** 카메라가 움직인 만큼에서 배경이 따라 밀리는 몫 */
const DRIFT = 0.35;
/** 건물 네 채와 길 세 칸이 한 구역이고, 세 구역마다 나무가 선 큰길이 지난다 */
const BLOCK = 13;
const EVERY = 3;
const WIDE = 9;
const at = (i: number) => i * BLOCK + Math.floor(i / EVERY) * WIDE - 5;
const FAR = { w: 768, h: 128 } as const;
/** 먼 그림의 아래 끝이 바닥 뒤 모서리에서 내려오는 px */
const FAR_DROP = 74;
const FACADE = 190;

const HOUSES = ['city/dt-row-a', 'city/dt-row-b', 'city/dt-row-c', 'city/dt-row-a', 'city/dt-row-b', 'city/dt-row-c', 'city/dt-cafe', 'city/dt-alley-a', 'city/dt-alley-b', 'city/dt-alley-c'] as const;

type Rgb = readonly [number, number, number];
interface Air {
  /** 하늘의 위, 가운데, 아래 */
  sky: readonly [string, string, string];
  haze: Rgb;
  street: string;
  avenue: string;
  /** 불이 켜지지 않은 곳에 곱하는 색. null이면 그대로 */
  shade: Rgb | null;
}

// 화면 전체를 덮는 시간대 색(daylight.ts LOOK)이 이 위에 한 번 더 덮인다.
const AIR: Readonly<Record<DayPhase, Air>> = {
  morning: { sky: ['#5fa8e0', '#93c9ee', '#d3e9f5'], haze: [196, 219, 236], street: '#c9d0d8', avenue: '#dcd6cb', shade: null },
  sunset: { sky: ['#6f78b4', '#e39a86', '#ffd59a'], haze: [240, 186, 150], street: '#c9bcc0', avenue: '#dcc9b8', shade: [0.93, 0.8, 0.8] },
  evening: { sky: ['#0b1236', '#1c2a5e', '#46548c'], haze: [54, 66, 120], street: '#3b4468', avenue: '#4b4d6c', shade: [0.42, 0.46, 0.74] },
  dawn: { sky: ['#3c5590', '#8c93bd', '#e6c3bd'], haze: [150, 160, 196], street: '#8d97b4', avenue: '#a29fb0', shade: [0.66, 0.7, 0.86] },
};

const hash = (x: number, y: number, k = 0) => {
  const n = Math.imul(x * 374761393 + y * 668265263 + k * 974711, 1274126177);
  return (((n ^ (n >>> 13)) >>> 0) % 65536) / 65536;
};
const css = ([r, g, b]: Rgb, a = 1) => `rgba(${r},${g},${b},${a})`;

function canvasOf(w: number, h: number, read = false) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  return [canvas, canvas.getContext('2d', { willReadFrequently: read })!] as const;
}

async function picture(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

/** 창과 등의 노란빛은 남기고 나머지를 어둡게 한다. */
function shadeInto(ctx: CanvasRenderingContext2D, w: number, h: number, shade: Rgb, glow: boolean) {
  const image = ctx.getImageData(0, 0, w, h);
  const p = image.data;
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const warm = p[i] - p[i + 2];
    if (p[i] > 178 && p[i + 1] > 112 && warm > 78 && p[i] - p[i + 1] < 92) {
      // 불 켜진 창: 밤에는 화면을 덮는 색에 묻히지 않게 더 밝힌다
      if (glow) {
        p[i] = 255;
        p[i + 1] = Math.min(255, p[i + 1] * 1.12 + 14);
        p[i + 2] = Math.min(190, p[i + 2] + 30);
      }
      continue;
    }
    p[i] *= shade[0];
    p[i + 1] *= shade[1];
    p[i + 2] *= shade[2];
  }
  ctx.putImageData(image, 0, 0);
}

interface Stamp {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
}

export interface RoofHost {
  scene: Phaser.Scene;
  phase(): DayPhase;
  depth: number;
  district?: RoofDistrict;
}

/** 옥상마다 다른 먼 풍경과 가까운 지붕. 하늘과 안개, 불빛, 굽는 시점은 공통이다. */
export interface RoofDistrict {
  load(): Promise<Map<string, HTMLImageElement>>;
  paint(view: {
    ctx: CanvasRenderingContext2D; w: number; h: number; foot: number; back: number;
    phase: DayPhase; air: Air; stamps: ReadonlyMap<string, Stamp>; hash: typeof hash;
  }): void;
}

export function roofPictures(far: string, names: readonly SpriteName[]) {
  let pictures: Promise<Map<string, HTMLImageElement>> | null = null;
  return () => {
    if (!pictures) {
      pictures = Promise.all([
        picture(assetUrl(far)).then((image) => ['far', image] as const),
        ...names.map(async (name) => [name as string, hasSprite(name) ? sprite(name) : await picture(spriteUrl(name))] as const),
      ]).then((all) => new Map(all));
      pictures.catch(() => (pictures = null));
    }
    return pictures;
  };
}

/** 백화점 3층에 들어서면 미리 부른다. */
const names: SpriteName[] = [...new Set(HOUSES)].flatMap((name) => [name, `${name}-back`] as SpriteName[]);
names.push('city/dt-clock', 'city/dt-exchange', 'city/dt-exchange-back', 'city/dt-casino', 'city/dt-casino-back', 'city/dt-tree', 'city/dt-lamp', 'city/dt-stall-a', 'city/dt-stall-a-back', 'city/dt-stall-c', 'city/dt-stall-c-back');
export const loadRoofView = roofPictures('sprites/city/st-far.webp', names);

export class RoofView {
  private view: Phaser.GameObjects.Image | null = null;
  private front: Phaser.GameObjects.Image | null = null;
  private art: Map<string, HTMLImageElement> | null = null;
  private stamps = new Map<string, Stamp>();
  private stampPhase: DayPhase | null = null;
  private room: readonly [x: number, y: number, w: number, d: number] = [0, 0, 1, 1];
  private baked = '';
  private serial = 0;
  /** 성능 확인용: 마지막으로 굽는 데 걸린 시간(ms) */
  cost = 0;

  constructor(private readonly host: RoofHost) {}

  enter(x: number, y: number, w: number, d: number) {
    this.leave();
    this.room = [x, y, w, d];
    const visit = ++this.serial;
    this.host.scene.cameras.main.setBackgroundColor(css(AIR[this.host.phase()].haze));
    this.host.scene.scale.on('resize', this.refresh, this);
    void (this.host.district?.load() ?? loadRoofView()).then((art) => {
      if (visit !== this.serial) return;
      this.art = art;
      // 맵을 펼치는 프레임에 겹치지 않게 다음 프레임에 굽는다
      this.host.scene.time.delayedCall(1, () => {
        if (visit === this.serial) this.refresh();
      });
    }).catch(() => undefined);
  }

  leave() {
    this.serial++;
    this.host.scene.scale.off('resize', this.refresh, this);
    for (const image of [this.view, this.front]) {
      if (!image) continue;
      const { key } = image.texture;
      image.destroy();
      this.host.scene.textures.remove(key);
    }
    this.view = this.front = null;
    this.stamps.clear();
    this.stampPhase = null;
    this.art = null;
    this.baked = '';
  }

  /** 방향, 시간대, 화면 크기가 바뀌었으면 다시 굽고 자리를 맞춘다. */
  refresh() {
    const { scene } = this.host;
    if (!this.art) return;
    const phase = this.host.phase();
    const cam = scene.cameras.main;
    const [x, y, w, d] = this.room;
    const box = viewRect(x, y, w, d);
    const half = ((box.a + box.b) / 2) * 16;
    // 가장 작은 배율(1)의 화면에, 방 끝에서 끝까지 걸을 때 밀리는 몫을 더한다.
    const wide = Math.ceil((cam.width + half * 2 * DRIFT + 96) / 64) * 64;
    const tall = Math.ceil((cam.height + half * DRIFT + 96) / 64) * 64;
    const key = `${phase}-${viewTurn()}-${wide}x${tall}`;
    // 보기 좌표에서 방의 뒤 모서리와 한가운데
    const mid = gridToWorld(x + w / 2, y + d / 2);
    if (key !== this.baked) {
      const from = performance.now();
      cam.setBackgroundColor(css(AIR[phase].haze));
      this.prepare(phase);
      const drop = ((box.a + box.b) / 2) * 8;
      const sky = this.paint(phase, wide, tall, tall / 2 - drop);
      const front = this.paintFront(phase, box.a, box.b);
      this.view = this.swap(this.view, `roof-view-${key}`, sky).setOrigin(0.5, 0.5).setScrollFactor(DRIFT).setDepth(this.host.depth);
      this.front = this.swap(this.front, `roof-front-${key}`, front).setOrigin(0, 0).setDepth(this.host.depth + 0.1);
      this.baked = key;
      this.cost = performance.now() - from;
    }
    // 카메라가 방 한가운데를 볼 때 그림의 한가운데가 화면 한가운데에 온다.
    this.view?.setPosition(mid.x * DRIFT + (1 - DRIFT) * (cam.width / 2), mid.y * DRIFT + (1 - DRIFT) * (cam.height / 2));
    this.front?.setPosition(mid.x - ((box.a + box.b) / 2) * 16, mid.y - ((box.a + box.b) / 2) * 8);
  }

  private swap(old: Phaser.GameObjects.Image | null, key: string, canvas: HTMLCanvasElement) {
    const { scene } = this.host;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    scene.textures.addCanvas(key, canvas);
    if (!old) return scene.add.image(0, 0, key);
    const before = old.texture.key;
    old.setTexture(key);
    scene.textures.remove(before);
    return old;
  }

  private prepare(phase: DayPhase) {
    if (this.stampPhase === phase || !this.art) return;
    this.stamps.clear();
    this.stampPhase = phase;
    const { shade } = AIR[phase];
    for (const [name, image] of this.art) {
      const k = name === 'far' ? 1 : S;
      const [canvas, ctx] = canvasOf(image.width * k, image.height * k, !!shade);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      if (shade) shadeInto(ctx, canvas.width, canvas.height, shade, phase === 'evening');
      this.stamps.set(name, { canvas, w: canvas.width, h: canvas.height });
    }
  }

  /** back은 그림 안에서 바닥 뒤 모서리의 높이다. */
  private paint(phase: DayPhase, w: number, h: number, back: number) {
    const [canvas, ctx] = canvasOf(w, h);
    const air = AIR[phase];
    const r = viewTurn();
    const foot = Math.round(back + FAR_DROP);
    const sky = ctx.createLinearGradient(0, Math.min(0, foot - 420), 0, foot - 60);
    air.sky.forEach((color, i) => sky.addColorStop(i / 2, color));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, foot);
    this.heavens(ctx, phase, r, w, foot);
    ctx.fillStyle = air.street;
    ctx.fillRect(0, foot - 30, w, h - foot + 30);
    this.far(ctx, r, w, foot);
    if (this.host.district) this.host.district.paint({ ctx, w, h, foot, back, phase, air, stamps: this.stamps, hash });
    else this.city(ctx, air, w, h, foot, back);
    // 멀수록 흐려진다
    const mist = ctx.createLinearGradient(0, foot - FAR.h, 0, foot + 300);
    mist.addColorStop(0, css(air.haze, 0));
    mist.addColorStop(0.24, css(air.haze, 0.36));
    mist.addColorStop(0.45, css(air.haze, 0.3));
    mist.addColorStop(1, css(air.haze, 0.06));
    ctx.fillStyle = mist;
    ctx.fillRect(0, foot - FAR.h, w, h);
    return canvas;
  }

  private heavens(ctx: CanvasRenderingContext2D, phase: DayPhase, r: number, w: number, foot: number) {
    const dark = phase === 'evening';
    if (dark || phase === 'dawn') {
      for (let i = 0; i < w / 7; i++) {
        const big = hash(i, r, 3) > 0.9;
        ctx.fillStyle = `rgba(255,250,225,${(dark ? 0.9 : 0.35) * (0.35 + hash(i, r, 4) * 0.65)})`;
        ctx.fillRect(Math.floor(hash(i, r) * w), Math.floor(hash(i, r, 2) * (foot - 110)), big ? 2 : 1, big ? 2 : 1);
      }
    }
    // 해는 큰길 쪽(방향 0)으로 지고, 달은 눈 덮인 산 쪽(방향 3)에 뜬다.
    const disc = phase === 'sunset' && r === 0 ? ['255,226,150', 26, foot - 112] as const : dark && r === 3 ? ['250,240,205', 20, foot - 190] as const : null;
    if (disc) {
      const [color, size, y] = disc;
      const x = w * 0.62;
      const glow = ctx.createRadialGradient(x, y, size * 0.8, x, y, size * 5);
      glow.addColorStop(0, `rgba(${color},.42)`);
      glow.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(x - size * 5, y - size * 5, size * 10, size * 10);
      ctx.fillStyle = `rgb(${color})`;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
    const [cr, cg, cb] = phase === 'sunset' ? [255, 206, 178] : dark ? [92, 104, 158] : phase === 'dawn' ? [222, 200, 212] : [255, 255, 255];
    for (let i = 0; i < Math.ceil(w / 300) + 1; i++) {
      const x = (i + hash(i, r, 7) * 0.8) * 300 - 120;
      const y = foot - 150 - hash(i, r, 8) * 210;
      const long = 60 + hash(i, r, 9) * 70;
      for (let k = 0; k < 7; k++) {
        const t = k / 6;
        const high = Math.round((6 + hash(i, k, 10) * 12) * Math.sin(Math.PI * (0.12 + t * 0.76)));
        ctx.fillStyle = `rgba(${cr},${cg},${cb},.72)`;
        ctx.fillRect(Math.round(x + t * long), Math.round(y - high), Math.round(long / 4), high + 4);
      }
      ctx.fillStyle = `rgba(${cr},${cg},${cb},.5)`;
      ctx.fillRect(Math.round(x - 8), Math.round(y + 4), Math.round(long * 1.25 + 14), 2);
    }
  }

  /** 네 방향을 이은 먼 시내: 지금 보는 쪽이 가운데에 오고 양옆으로 옆 방향이 이어진다. 이음매는 서로 겹쳐 흐린다. */
  private far(ctx: CanvasRenderingContext2D, r: number, w: number, foot: number) {
    const far = this.stamps.get('far');
    if (!far) return;
    const soft = 48;
    const at = (6 - r) % 4;
    const reach = Math.ceil((w / 2 + FAR.w / 2) / FAR.w);
    for (let k = -reach; k <= reach; k++) {
      const strip = (((at + k) % 4) + 4) % 4;
      const [piece, pen] = canvasOf(FAR.w + soft, FAR.h);
      pen.drawImage(far.canvas, 0, strip * FAR.h, FAR.w, FAR.h, 0, 0, FAR.w, FAR.h);
      // 오른쪽 끝을 뒤집어 이어 겹칠 몫을 만든다
      pen.save();
      pen.translate(FAR.w * 2, 0);
      pen.scale(-1, 1);
      pen.drawImage(far.canvas, FAR.w - soft, strip * FAR.h, soft, FAR.h, FAR.w - soft, 0, soft, FAR.h);
      pen.restore();
      pen.globalCompositeOperation = 'destination-in';
      const edge = pen.createLinearGradient(0, 0, soft, 0);
      edge.addColorStop(0, 'rgba(0,0,0,0)');
      edge.addColorStop(1, '#000');
      pen.fillStyle = edge;
      pen.fillRect(0, 0, FAR.w + soft, FAR.h);
      ctx.drawImage(piece, Math.round(w / 2 - FAR.w / 2 + k * FAR.w), foot - FAR.h);
    }
  }

  private city(ctx: CanvasRenderingContext2D, air: Air, w: number, h: number, foot: number, back: number) {
    const ax = viewDir(1, 0);
    const ay = viewDir(0, 1);
    // 시내의 (0, 0)은 백화점 한가운데다. 높은 곳에서 내려다보므로 화면에서 조금 아래에 둔다.
    const cy = back + 250;
    const point = (x: number, y: number) => {
      const vx = x * ax.dx + y * ay.dx;
      const vy = x * ax.dy + y * ay.dy;
      return { x: w / 2 + (vx - vy) * 16 * S, y: cy + (vx + vy) * 8 * S };
    };
    const span = Math.ceil((w / (32 * S) + h / (16 * S)) / BLOCK) + 1;
    const quad = (x0: number, y0: number, x1: number, y1: number) => {
      ctx.beginPath();
      for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as const) {
        const p = point(x, y);
        ctx.lineTo(p.x, p.y);
      }
      ctx.fill();
    };
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, foot - 16, w, h);
    ctx.clip();
    ctx.fillStyle = air.avenue;
    const long = span * (BLOCK + WIDE);
    for (let k = -span; k <= span; k++) {
      if (k % EVERY) continue;
      quad(-long, at(k) - 3 - WIDE, long, at(k));
      quad(at(k) - 3 - WIDE, -long, at(k), long);
    }
    // 큰길 가운데의 찻길
    ctx.fillStyle = air.street;
    for (let k = -span; k <= span; k++) {
      if (k % EVERY) continue;
      quad(-long, at(k) - 8.5, long, at(k) - 3.5);
      quad(at(k) - 8.5, -long, at(k) - 3.5, long);
    }
    // 건널목과 가운데 줄
    ctx.fillStyle = air.avenue;
    for (let k = -span; k <= span; k++) {
      if (k % EVERY) continue;
      const mid = at(k) - 6;
      for (let t = -span * 4; t <= span * 4; t++) {
        const u = t * 5.5;
        quad(u, mid - 0.12, u + 2.4, mid + 0.12);
        quad(mid - 0.12, u, mid + 0.12, u + 2.4);
      }
      for (let j = -span; j <= span; j++) {
        if (j % EVERY) continue;
        for (let t = 0; t < 5; t++) {
          quad(at(j) - 1.6, at(k) - 8.3 + t, at(j) + 0.4, at(k) - 7.8 + t);
          quad(at(k) - 8.3 + t, at(j) - 1.6, at(k) - 7.8 + t, at(j) + 0.4);
        }
      }
    }
    ctx.restore();

    const glows: { x: number; y: number; r: number }[] = [];
    const list: { y: number; x: number; stamp: Stamp; flip: boolean }[] = [];
    const stand = (name: string, x: number, y: number, size: number, face: number) => {
      const p = point(x + size / 2, y + size / 2);
      const base = p.y + size * 8 * S;
      if (p.x < -80 || p.x > w + 80 || base < foot + 6 || base > h + 130) return;
      const [dx, dy] = face === 0 ? [0, 1] : face === 1 ? [1, 0] : face === 2 ? [0, -1] : [-1, 0];
      const to = viewDir(dx, dy);
      const behind = to.dx + to.dy < 0;
      const stamp = this.stamps.get(behind ? `${name}-back` : name) ?? this.stamps.get(name);
      if (stamp) list.push({ y: base, x: p.x, stamp, flip: to.dx !== 0 });
      if (name === 'city/dt-lamp') glows.push({ x: p.x, y: base - 36, r: 15 }, { x: p.x, y: base - 2, r: 22 });
      else if (size === 5) glows.push({ x: p.x - 19, y: base - 14, r: 17 }, { x: p.x + 19, y: base - 14, r: 17 });
    };
    // 먼 그림의 아래 끝을 가리는 나무 줄
    const hedge = this.stamps.get('city/dt-tree');
    if (hedge) for (let x = -6; x < w + 20; x += 11) list.push({ y: foot + 4 + hash(x, 5, 40) * 10, x: x + hash(x, 5, 41) * 7, stamp: hedge, flip: false });
    for (let j = -span; j <= span; j++) {
      for (let i = -span; i <= span; i++) {
        const x = at(i);
        const y = at(j);
        const special = hash(i, j, 21);
        // 시계탑은 번화가에서처럼 백화점 앞 광장에 있다.
        if (i === 1 && j === 1) {
          stand('city/dt-clock', x + 2, y + 2, 6, 0);
          for (const [a, b] of [[0, 0], [9, 0], [0, 9], [9, 9]] as const) stand('city/dt-tree', x + a, y + b, 1, 0);
          continue;
        }
        if (special > 0.965) {
          stand(special > 0.982 ? 'city/dt-exchange' : 'city/dt-casino', x + 0.5, y + 0.5, special > 0.982 ? 9 : 8, Math.floor(hash(i, j, 22) * 4));
          continue;
        }
        if (special < 0.06) {
          // 나무가 있는 작은 광장
          for (let k = 0; k < 9; k++) stand('city/dt-tree', x + 1 + (k % 3) * 3.4, y + 1 + Math.floor(k / 3) * 3.4, 1, 0);
          continue;
        }
        for (const [a, b] of [[0, 0], [5, 0], [0, 5], [5, 5]] as const) {
          const kind = HOUSES[Math.floor(hash(x + a, y + b, 1) * HOUSES.length)];
          // 앞은 늘 길 쪽이다
          const face = hash(x + a, y + b, 2) < 0.5 ? (b ? 0 : 2) : a ? 1 : 3;
          stand(kind, x + a, y + b, 5, face);
        }
        if (hash(i, j, 31) > 0.55 && j % EVERY === 0) stand(hash(i, j, 32) > 0.5 ? 'city/dt-stall-a' : 'city/dt-stall-c', x + 4, y - 11.6, 2, 0);
        for (let a = 0; a < 12; a += 2) {
          const kind = a % 4 ? 'city/dt-tree' : 'city/dt-lamp';
          if (j % EVERY === 0) {
            stand(kind, x + a, y - 2.4, 1, 0);
            stand(kind, x + a, y - 11, 1, 0);
          }
          if (i % EVERY === 0) {
            stand(kind, x - 2.4, y + a, 1, 0);
            stand(kind, x - 11, y + a, 1, 0);
          }
        }
      }
    }
    list.sort((a, b) => a.y - b.y);
    for (const { x, y, stamp, flip } of list) {
      const left = Math.round(x - stamp.w / 2);
      const top = Math.round(y - stamp.h);
      if (!flip) {
        ctx.drawImage(stamp.canvas, left, top);
        continue;
      }
      ctx.setTransform(-1, 0, 0, 1, left + stamp.w, top);
      ctx.drawImage(stamp.canvas, 0, 0);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    if (this.stampPhase !== 'evening' && this.stampPhase !== 'dawn') return;
    // 가로등과 진열창의 빛무리
    const [spark, pen] = canvasOf(32, 32);
    const glow = pen.createRadialGradient(16, 16, 0, 16, 16, 16);
    glow.addColorStop(0, `rgba(255,196,96,${this.stampPhase === 'evening' ? 0.5 : 0.28})`);
    glow.addColorStop(1, 'rgba(255,160,60,0)');
    pen.fillStyle = glow;
    pen.fillRect(0, 0, 32, 32);
    ctx.globalCompositeOperation = 'lighter';
    for (const { x, y, r } of glows) ctx.drawImage(spark, x - r, y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = 'source-over';
  }

  /** 바닥 앞 두 변 아래로 보이는 바깥벽. 아래로 갈수록 흐려져 길에 묻힌다. */
  private paintFront(phase: DayPhase, a: number, b: number) {
    const w = (a + b) * 16;
    const campus = !!this.host.district;
    const height = campus ? 134 : FACADE;
    const h = (a + b) * 8 + height + 8;
    const [canvas, ctx] = canvasOf(w, h);
    const image = ctx.createImageData(w, h);
    const p = image.data;
    const { shade } = AIR[phase];
    const lit = phase === 'evening' || phase === 'dawn' || (campus && phase === 'sunset');
    for (let x = 0; x < w; x++) {
      // 왼쪽 앞 변은 왼쪽 모서리(b칸 내려온 곳)에서 앞 모서리로 내려오고, 오른쪽 앞 변은 거기서 다시 올라간다.
      const u = x < a * 16 ? x : x - a * 16;
      const side = x < a * 16;
      const edge = side ? b * 8 + Math.floor(x / 2) : (a + b) * 8 - Math.floor((x - a * 16) / 2);
      for (let v = 0; v < height; v++) {
        const y = edge + v;
        if (y >= h) break;
        const [red, green, blue, glow] = facade(u, v, side, campus, lit);
        const fade = v < height - 14 ? 1 : (height - v) / 14;
        const k = (y * w + x) * 4;
        const on = shade && !(lit && glow);
        p[k] = red * (on ? shade[0] : 1);
        p[k + 1] = green * (on ? shade[1] : 1);
        p[k + 2] = blue * (on ? shade[2] : 1);
        p[k + 3] = 255 * fade;
      }
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  }
}

/** 바깥벽 한 점의 색: 갓돌 아래로 아치 창이 층마다 있고 네 칸마다 벽기둥이 선다. */
function facade(u: number, v: number, side: boolean, school: boolean, lit: boolean): readonly [number, number, number, boolean] {
  const tone = (r: number, g: number, b: number, k = 1): readonly [number, number, number, boolean] => {
    const m = k * (side ? 1 : 0.88);
    return [r * m, g * m, b * m, false];
  };
  if (school && v < 8) return tone(60, 105, 86, v < 5 ? 1 : 0.74);
  if (v < 8) return tone(196, 176, 146);
  if (v < 14) return v === 13 ? tone(172, 136, 78) : tone(246, 236, 216);
  if (v < 18) return tone(206, 188, 160);
  const s = u % 64;
  if (s < 10) return s === 0 || s === 9 ? tone(188, 168, 140) : tone(244, 232, 212);
  if (v >= 134) {
    // 아래층: 붉은 줄무늬 차양과 진열창
    if (v < 137) return tone(214, 178, 112);
    if (v < 152) {
      const stripe = Math.floor(u / 8) % 2;
      if (v > 148 && (u % 8 < 2 || u % 8 > 5)) return tone(120, 84, 60, 0.8);
      return stripe ? tone(200, 58, 54, 1.06 - (v - 137) * 0.012) : tone(250, 240, 222, 1.02 - (v - 137) * 0.01);
    }
    const c = (s - 10) % 27;
    if (v < 178 && c > 2 && c < 25) {
      if (c === 3 || c === 24 || v < 154) return tone(150, 104, 58);
      const goods = v > 166 && Math.abs(((u * 7) % 13) - 6) > (v - 166) * 0.3;
      if (goods) return [[214, 92, 92, false], [96, 140, 168, false], [236, 214, 160, true], [120, 160, 96, false]][Math.floor(u / 7) % 4] as unknown as readonly [number, number, number, boolean];
      return [255, 214, 116, true];
    }
    return v < 180 ? tone(232, 214, 188) : tone(150, 132, 112);
  }
  const f = (v - 18) % 58;
  if (f < 3) return tone(250, 240, 222);
  if (f === 3) return tone(190, 170, 142);
  const c = (s - 10) % 27;
  const x = c - 13;
  const arch = f - 12;
  const inside = Math.abs(x) <= 8 && (arch >= 8 ? arch < 30 : arch >= 0 && x * x + (8 - arch) * (8 - arch) <= 70);
  const frame = Math.abs(x) <= 10 && (arch >= 8 ? arch < 32 : arch >= -3 && x * x + (8 - arch) * (8 - arch) <= 118);
  if (inside) {
    if (x === 0 || arch === 14) return tone(120, 84, 48);
    if (school && (!lit || (Math.floor(u / 64) + Math.floor(v / 58) * 3 + (side ? 1 : 0)) % 5 === 0)) {
      const reflection = x + arch;
      return arch < 14 || (reflection >= 17 && reflection < 21) ? tone(177, 214, 222) : tone(103, 159, 186);
    }
    return arch < 14 ? [255, 226, 132, true] : [250, 200, 92, true];
  }
  if (frame && arch >= 30) return x % 4 === 0 ? tone(206, 62, 58) : tone(74, 122, 66);
  if (frame) return tone(214, 178, 112);
  const brick = (v % 9 === 0 || (u + (Math.floor(v / 9) % 2) * 9) % 18 === 0) ? 0.93 : 1;
  return school ? tone(183, 106, 82, brick) : tone(232, 214, 188, brick);
}
