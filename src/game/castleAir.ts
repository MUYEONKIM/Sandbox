import Phaser from 'phaser';
import { hash2 } from '../art/pixels';
import { sprite } from '../art/sprites';
import { dropHall, hallBits, type HallBits } from '../art/stillHall';
import { gridToWorld, projectView, turnPoint, viewRect, viewTurn } from '../iso';
import type { HillMap } from './hillMaps';

/**
 * 성 안의 작은 맵(Outland.still.hall)에서 움직이는 것(2026-12-28): 창유리에 흐르는 비, 아주 드문 옅은 번개, 화덕의 일렁임, 높이 매단 샹들리에, 윤나는 바닥의 비침.
 * 비와 비침은 벽을 구울 때 함께 나온 조각(art/stillHall.ts)을 방향이 바뀔 때 한 번 올리고, 그 뒤로는 장만 바꿔 끼운다. 움직임을 줄인 기기에서는 비가 멈춰 있고 번개가 없다.
 */
const RAIN_FRAMES = 6;
const RAIN_MS = 110;
const FIRE_MS = 140;
const FLASH_REST_MS = 24000;
const FLASH_MORE_MS = 22000;
/** 바깥 그림(-1) 위 */
const DEPTH_PANE = -0.9;
/** 바닥(0) 위, 그늘(0.65)과 선 것 아래 */
const DEPTH_MIRROR = 0.3;
/** 선 것 모두의 위, 시간대 덮개 아래 */
const DEPTH_LAMP = 40_000;
/** 사람이나 몬스터가 샹들리에 뒤에 올 때의 불투명도 */
const FAINT = 0.45;
/** 샹들리에 그림 위쪽에서 어둠으로 사라지는 사슬의 길이 */
const CHAIN = 56;
/** 뒤에 누가 있는지 살피는 사이(ms)와 몬스터를 찾는 점의 간격(px) */
const LOOK_MS = 160;
const LOOK_STEP = 18;
const MIRROR = 'castle-mirror';
const PANE = 'castle-pane';
const EMBER = 'castle-ember';
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

/** 빗줄기 여섯 장을 가로로 늘어놓고 맨 끝에 번개 때의 옅은 흰빛 한 장을 둔다. 유리 밖은 비운다. */
function paneArt({ w, h, mask }: HallBits['panes'][number]) {
  const c = document.createElement('canvas');
  c.width = w * (RAIN_FRAMES + 1);
  c.height = h;
  const g = c.getContext('2d')!;
  const image = g.createImageData(c.width, h);
  const put = (f: number, x: number, y: number, r: number, gg: number, b: number, a: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h || !mask[x + y * w]) return;
    const at = (f * w + x + y * c.width) * 4;
    image.data.set([r, gg, b, a], at);
  };
  const loop = RAIN_FRAMES * 14;
  for (let f = 0; f < RAIN_FRAMES; f++) {
    for (let x = 0; x < w; x++) {
      for (let n = 0; n * loop < h + loop; n++) {
        if (hash2(x * 3 + 7, n + 11) < 0.62) continue;
        const from = Math.floor(hash2(x + 31, n + 5) * loop) + n * loop - loop + f * 14;
        const long = 5 + Math.floor(hash2(x + 3, n + 90) * 8);
        for (let k = 0; k < long; k++) put(f, x - (k >> 2), from + (long - k), 206, 220, 232, 34 + Math.round((1 - k / long) * 92));
      }
    }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) put(RAIN_FRAMES, x, y, 206, 220, 240, 78);
  g.putImageData(image, 0, 0);
  return c;
}

/** 화덕 앞에 번지는 붉은 빛 */
function emberArt() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const fill = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  fill.addColorStop(0, 'rgba(255,176,92,.75)');
  fill.addColorStop(0.5, 'rgba(255,128,52,.28)');
  fill.addColorStop(1, 'rgba(255,110,40,0)');
  g.fillStyle = fill;
  g.fillRect(0, 0, 64, 64);
  return c;
}

/** 큰 가구 위의 촛불 자리: 그림에서 재어 그 가구의 칸으로 옮긴 값. back은 뒷모습 그림의 자리다. */
const CANDLES: Record<string, { look: string; at: [number, number][]; back?: [number, number][] }> = {
  'land/kc-banquet': { look: 'glow/castle-table', at: [[1.5, 1], [3.5, 1], [5.6, 1], [7.5, 1], [9.5, 1], [11.6, 1]] },
  'land/kc-throne': { look: 'glow/castle-dais', at: [[0.75, 2.12], [4.22, 1.53]], back: [[3.28, 1.22], [1.78, 3.72]] },
};

/** 큰 가구에 놓인 촛불을 등 빛 목록(lights.ts enter)에 넣을 꼴로 준다. */
export const hallGlows = (props: readonly { sprite: string; x: number; y: number; w: number; d: number }[]) =>
  props.flatMap(({ sprite: name, x, y, w, d }) => {
    const { look, back, at = [] } = CANDLES[name] ?? {};
    return at.map((front, i) => ({
      sprite: look!,
      x,
      y,
      at: () => {
        const v = viewRect(x, y, w, d);
        const face = turnPoint(0, 1, viewTurn(), 0);
        const [gx, gy] = back && (face.x < 0 || face.y < 0) ? back[i] : front;
        // 옆으로 돌린 그림은 좌우를 뒤집은 것이다.
        return v.a === w ? projectView(v.x0 + gx, v.y0 + gy) : projectView(v.x0 + gy, v.y0 + gx);
      },
    }));
  });

type Spot = { x: number; y: number };
type Keep = (image: Phaser.GameObjects.Image, at?: () => { x: number; y: number }) => void;

export class CastleAir {
  private data: HillMap | null = null;
  private keep: Keep | null = null;
  /** 지금 올려 둔 방향(-1: 아직 없음) */
  private shown = -1;
  private mirror: Phaser.GameObjects.Image | null = null;
  private panes: Phaser.GameObjects.Image[] = [];
  private fires: Phaser.GameObjects.Image[] = [];
  private lamps: { image: Phaser.GameObjects.Image; x: number; y: number; z: number; want: number }[] = [];
  private lookAt = 0;
  private keys: string[] = [];
  private frame = -1;
  private fire = -1;
  private flashAt = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  /** keep에 넘긴 그림은 맵을 떠날 때 부르는 쪽이 지운다. at을 함께 넘긴 것은 화면이 돌 때 그 땅 점을 따라간다. */
  enter(data: HillMap, keep: Keep) {
    this.leave();
    const hall = data.outland?.still?.hall;
    if (this.data && this.data !== data) dropHall(this.data);
    this.data = hall ? data : null;
    if (!hall) return;
    this.keep = keep;
    const { textures, add } = this.scene;
    if (!textures.exists(EMBER)) textures.addCanvas(EMBER, emberArt());
    for (const [name, x, y, z] of hall.lamps ?? []) {
      if (!textures.exists(name)) textures.addImage(name, sprite(name));
      const image = add.image(0, 0, name).setOrigin(0.5, 1).setDepth(DEPTH_LAMP);
      this.lamps.push({ image, x, y, z, want: 1 });
      keep(image, () => gridToWorld(x, y));
    }
    this.flashAt = this.scene.time.now + FLASH_REST_MS * 0.6;
    this.relayout();
  }

  /** 화면을 돌린 뒤 */
  relayout() {
    if (!this.data) return;
    for (const { image, x, y, z } of this.lamps) {
      const at = gridToWorld(x, y);
      image.setPosition(Math.round(at.x), Math.round(at.y) - z);
    }
    this.clear();
  }

  leave() {
    if (this.keep) this.clear();
    this.keep = null;
    this.lamps = [];
    this.lookAt = 0;
  }

  private clear() {
    for (const image of [this.mirror, ...this.panes, ...this.fires]) image?.destroy();
    for (const key of this.keys) if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    this.keys = [];
    this.mirror = null;
    this.panes = [];
    this.fires = [];
    this.shown = -1;
    this.frame = -1;
  }

  /** 이 방향의 벽이 다 구워졌으면 조각을 올린다. */
  private lay() {
    const made = hallBits(this.data!, viewTurn());
    if (!made) return;
    const { textures, add } = this.scene;
    this.shown = viewTurn();
    if (made.mirror) {
      const { canvas, x, y } = made.mirror;
      textures.addCanvas(MIRROR, canvas);
      this.keys.push(MIRROR);
      this.mirror = add.image(x, y, MIRROR).setOrigin(0, 0).setDepth(DEPTH_MIRROR);
      this.keep!(this.mirror);
    }
    made.panes.forEach((pane, i) => {
      const key = `${PANE}${i}`;
      const sheet = textures.addCanvas(key, paneArt(pane))!;
      this.keys.push(key);
      for (let f = 0; f <= RAIN_FRAMES; f++) sheet.add(f, 0, f * pane.w, 0, pane.w, pane.h);
      const image = add.image(pane.x, pane.y, key, 0).setOrigin(0, 0).setDepth(DEPTH_PANE);
      this.panes.push(image);
      this.keep!(image);
    });
    for (const { x, y, w, h } of made.fires) {
      const image = add.image(x, y, EMBER).setDisplaySize(w, h).setDepth(DEPTH_PANE).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.7);
      this.fires.push(image);
      this.keep!(image);
    }
  }

  /** 이 샹들리에 뒤에 사람이나 몬스터가 있는지 */
  private hides({ x, y, width, height }: Phaser.GameObjects.Image, me: Spot, others: ReadonlyMap<string, { anchor: Spot }>, beast: (x: number, y: number) => boolean) {
    const top = y - height + CHAIN;
    const under = (p: Spot) => Math.abs(p.x - x) < width / 2 + 10 && p.y > top && p.y - 44 < y;
    if (under(me)) return true;
    for (const one of others.values()) if (under(one.anchor)) return true;
    for (let i = x - width / 2 + 6; i < x + width / 2; i += LOOK_STEP) for (let j = top + 8; j < y; j += LOOK_STEP) if (beast(i, j)) return true;
    return false;
  }

  /** me와 others: 발의 화면 자리(월드 px). beast: 그 점에 몬스터 그림이 있는지 */
  update(time: number, me: Spot, others: ReadonlyMap<string, { anchor: Spot }>, beast: (x: number, y: number) => boolean) {
    if (!this.data || !this.keep) return;
    if (this.shown !== viewTurn()) {
      this.clear();
      this.lay();
    }
    const look = time > this.lookAt;
    if (look) this.lookAt = time + LOOK_MS;
    for (const lamp of this.lamps) {
      const { image } = lamp;
      if (look) lamp.want = this.hides(image, me, others, beast) ? FAINT : 1;
      const { want } = lamp;
      if (image.alpha !== want) image.setAlpha(Math.abs(image.alpha - want) < 0.06 ? want : image.alpha + (want > image.alpha ? 0.06 : -0.06));
    }
    if (calm?.matches) return;
    const fire = Math.floor(time / FIRE_MS);
    if (fire !== this.fire) {
      this.fire = fire;
      this.fires.forEach((image, i) => image.setAlpha(0.55 + hash2(fire, i + 3) * 0.3));
    }
    if (!this.panes.length) return;
    let frame = Math.floor(time / RAIN_MS) % RAIN_FRAMES;
    const past = time - this.flashAt;
    // 번개: 옅게 두 번, 창유리 안에서만
    if (past > 0) {
      if (past < 90 || (past > 260 && past < 420)) frame = RAIN_FRAMES;
      if (past > 420) this.flashAt = time + FLASH_REST_MS + Math.random() * FLASH_MORE_MS;
    }
    if (frame === this.frame) return;
    this.frame = frame;
    for (const image of this.panes) image.setFrame(frame, false, false);
  }
}
