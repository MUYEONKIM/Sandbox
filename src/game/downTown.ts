import type Phaser from 'phaser';
import { spritePixels, sprite, type SpriteName } from '../art/sprites';
import { DOWN_STRINGS } from '../art/downLook';
import { depthOf, gridToWorld, viewTurn } from '../iso';
import { KST_OFFSET_MS } from './residentSchedule';

/** 큰 번화가에서 스스로 움직이는 것들(2026-12-30): 시계탑의 바늘, 뒷골목 마당을 가로지르는 붉은 등 줄 */
export interface DownHost {
  scene: Phaser.Scene;
  /** 그림을 쓸 수 있게 올리고 그 텍스처 이름을 준다. */
  texture(name: SpriteName): string;
  /** 맵을 떠날 때 지울 그림으로 맡긴다. */
  keep(image: Phaser.GameObjects.Image): void;
}

const CLOCK: SpriteName = 'city/dt-clock';
/** 두 시계판의 가운데와, 판 위에서 3시 쪽과 12시 쪽으로 테두리의 점까지(그림 px). 벽을 따라 비스듬히 누워 있다. */
const DIALS = [
  { x: 73.4, y: 103.6, right: [11.05, 3.4], up: [0, -11.9] },
  { x: 119.3, y: 103.6, right: [11.2, -3.4], up: [0, -11.9] },
] as const;
const HAND = 0x3a241c;

/** 등 줄의 기둥에서 땅까지(px), 가운데가 처지는 만큼 */
const TOP = 57;
const SAG = 9;
const STRINGS = 'down-strings';
const ROPE = 0x3b2a2a;
/** 등 기둥 그림에서 왼쪽 등 하나를 오려 쓰는 네모 [x, y, w, h]와 그 안에서 줄에 걸리는 x */
const LANTERN = [0, 13, 15, 25] as const;
/** 등과 등 사이(화면 px) */
const EVERY = 27;

/** 시계탑 안의 톱니 그림(tools gen_rooms.py): 네 장씩 세 줄, 장 크기, 가운데 땅 점의 높이, 놓는 가운데(맵 칸) */
const GEARS: SpriteName = 'city/dt-r-gears';
const GEAR_FRAMES = 12;
const GEAR_W = 184;
const GEAR_H = 208;
const GEAR_FOOT = 156;
const GEAR_AT = [15 + 13, 15 + 8.5] as const;
const GEAR_MS = 130;

export class DownTown {
  private clockRoom = false;
  private gears: Phaser.GameObjects.Image[] = [];
  private step = -1;
  private reversed = false;
  private on = false;
  private minute = -1;
  private clock: Phaser.Textures.Texture | null = null;
  private strings: Phaser.GameObjects.Image[] = [];

  constructor(private readonly host: DownHost) {}

  enter(map: string) {
    this.on = map === 'citydown';
    this.clockRoom = !this.on;
    this.relayout();
  }

  leave() {
    this.on = this.clockRoom = false;
    this.gears = [];
    this.strings = [];
    if (this.host.scene.textures.exists(STRINGS)) this.host.scene.textures.remove(STRINGS);
  }

  /** 들어왔을 때와 방향이 바뀌었을 때 */
  relayout() {
    if (this.on) this.hang();
    if (this.clockRoom) this.mesh();
  }

  update(now: number) {
    if (this.on) this.tellTime(now);
    if (!this.clockRoom) return;
    const step = Math.floor(now / GEAR_MS) % GEAR_FRAMES;
    if (step === this.step) return;
    this.step = step;
    this.gears.forEach((image, i) => image.setFrame(`${this.reversed ? GEAR_FRAMES - 1 - step : step}|${i}`, false, false));
  }

  /** 시계탑 안의 톱니 셋: 한 장을 16px 띠로 잘라 띠마다 그 칸의 깊이로 놓는다. 뒤에서 볼 때는 거꾸로 돈다. */
  private mesh() {
    const { scene } = this.host;
    const texture = scene.textures.get(this.host.texture(GEARS));
    const strips = Math.ceil(GEAR_W / 16);
    if (!texture.has('0|0'))
      for (let n = 0; n < GEAR_FRAMES; n++) for (let i = 0; i < strips; i++) texture.add(`${n}|${i}`, 0, (n % 4) * GEAR_W + i * 16, Math.floor(n / 4) * GEAR_H, Math.min(16, GEAR_W - i * 16), GEAR_H);
    for (const image of this.gears) image.destroy();
    const [cx, cy] = GEAR_AT;
    const o = gridToWorld(cx, cy);
    const along = gridToWorld(cx + 1, cy);
    const side = Math.sign(along.x - o.x);
    // 칸 x가 커지는 쪽이 화면에서 오른쪽 아래면 그림 그대로, 왼쪽 아래나 오른쪽 위면 뒤집는다.
    const flip = side !== Math.sign(along.y - o.y);
    this.reversed = viewTurn() === 1 || viewTurn() === 2;
    this.gears = Array.from({ length: strips }, (_, i) => {
      const from = i * 16 - GEAR_W / 2;
      const wide = Math.min(16, GEAR_W - i * 16);
      const left = flip ? -from - wide : from;
      const cell = cx + ((left + wide / 2) / 16) * side;
      const x = Math.max(cx - 5, Math.min(cx + 4, Math.floor(cell)));
      const image = scene.add.image(o.x + left, o.y - GEAR_FOOT, GEARS, `0|${i}`).setOrigin(0, 0).setFlipX(flip).setDepth(depthOf(x, Math.floor(cy)) + 0.4);
      this.host.keep(image);
      return image;
    });
    this.step = -1;
  }

  /** 시계 그림에 바늘을 그려 넣는다. 그림을 다시 올리는 것은 분이 바뀔 때 한 번이다(네 방향이 같은 그림이라 돌려도 그대로). */
  private tellTime(now: number) {
    const minute = Math.floor((now + KST_OFFSET_MS) / 60_000);
    const texture = this.host.scene.textures.get(this.host.texture(CLOCK));
    if (minute === this.minute && texture === this.clock) return;
    this.minute = minute;
    this.clock = texture;
    const art = sprite(CLOCK);
    const canvas = document.createElement('canvas');
    canvas.width = art.width;
    canvas.height = art.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(art, 0, 0);
    ctx.fillStyle = '#' + HAND.toString(16).padStart(6, '0');
    for (const { x, y, right, up } of DIALS) {
      const hand = (turn: number, long: number, thick: number) => {
        const s = Math.sin(turn * Math.PI * 2) * long;
        const c = Math.cos(turn * Math.PI * 2) * long;
        for (let i = -3; i <= 24; i++) {
          const t = i / 24;
          ctx.fillRect(Math.round(x + (right[0] * s + up[0] * c) * t - thick / 2), Math.round(y + (right[1] * s + up[1] * c) * t - thick / 2), thick, thick);
        }
      };
      hand((minute % 60) / 60, 0.8, 1);
      hand((minute % 720) / 720, 0.52, 2);
      ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
    }
    const source = texture.source[0];
    source.image = canvas;
    source.isCanvas = true;
    source.update();
  }

  /** 줄마다 등 하나씩으로 끊어, 등이 걸린 칸의 깊이로 놓는다(그 앞을 지나는 사람이 가려지지 않게). 조각은 한 장에 모은다. */
  private hang() {
    const { scene } = this.host;
    for (const image of this.strings) image.destroy();
    if (scene.textures.exists(STRINGS)) scene.textures.remove(STRINGS);
    const post = spritePixels('city/dt-redpost');
    const pieces: { cells: [number, number]; x0: number; y0: number; w: number; h: number; dots: [number, number, number][] }[] = [];
    for (const [x, y, u, v] of DOWN_STRINGS) {
      const a = gridToWorld(x + 0.5, y + 0.5);
      const b = gridToWorld(u + 0.5, v + 0.5);
      const at = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - TOP + SAG * 4 * t * (1 - t) });
      const count = Math.max(3, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / EVERY));
      for (let n = 0; n < count; n++) {
        const dots: [number, number, number][] = [];
        for (let i = 0; i <= 40; i++) {
          const p = at((n + i / 40) / count);
          dots.push([Math.round(p.x), Math.round(p.y), ROPE]);
        }
        const mid = at((n + 0.5) / count);
        const [lx, ly, lw, lh] = LANTERN;
        for (let j = 0; j < lh; j++) {
          for (let i = 0; i < lw; i++) {
            const k = (lx + i + (ly + j) * post.width) * 4;
            if (post.data[k + 3] > 127) dots.push([Math.round(mid.x) + i - (lw >> 1), Math.round(mid.y) + j, (post.data[k] << 16) | (post.data[k + 1] << 8) | post.data[k + 2]]);
          }
        }
        const xs = dots.map(([px]) => px);
        const ys = dots.map(([, py]) => py);
        const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
        const t = (n + 0.5) / count;
        pieces.push({ cells: [x + (u - x) * t, y + (v - y) * t], x0, y0, w: Math.max(...xs) - x0 + 1, h: Math.max(...ys) - y0 + 1, dots });
      }
    }
    const canvas = document.createElement('canvas');
    canvas.width = pieces.reduce((sum, { w }) => sum + w + 1, 0);
    canvas.height = Math.max(...pieces.map(({ h }) => h));
    const ctx = canvas.getContext('2d')!;
    const sheet = scene.textures.addCanvas(STRINGS, canvas)!;
    let left = 0;
    this.strings = pieces.map(({ cells, x0, y0, w, h, dots }, n) => {
      for (const [px, py, rgb] of dots) {
        ctx.fillStyle = '#' + rgb.toString(16).padStart(6, '0');
        ctx.fillRect(left + px - x0, py - y0, 1, 1);
      }
      sheet.add(n + 1, 0, left, 0, w, h);
      left += w + 1;
      const image = scene.add.image(x0, y0, STRINGS, n + 1).setOrigin(0, 0).setDepth(depthOf(cells[0], cells[1]) + 0.6);
      this.host.keep(image);
      return image;
    });
    sheet.refresh();
  }
}
